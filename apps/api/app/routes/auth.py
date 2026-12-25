import hashlib
import secrets
from datetime import datetime, timedelta, timezone
from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.orm import Session

from ..audit import log_audit
from ..auth import create_access_token, get_current_user, hash_password, verify_password
from ..config import ENV
from ..database import get_db
from ..email_service import send_email, validate_real_email
from ..models import AuthToken, Team, TeamInvite, User
from ..rate_limit import auth_limiter
from ..schemas import (
    ChangePasswordRequest,
    ForgotPasswordRequest,
    LoginRequest,
    ProfileUpdateRequest,
    ResetPasswordRequest,
    SignupRequest,
    TokenResponse,
    UserOut,
    VerifyEmailRequest,
)

router = APIRouter(prefix="/v1/auth", tags=["Auth"])


def _hash_code(code: str) -> str:
    return hashlib.sha256(code.strip().encode("utf-8")).hexdigest()


def _issue_6_digit_token(db: Session, user_id: str, purpose: str, ttl_minutes: int) -> str:
    # Invalidate older unused tokens for this purpose
    db.query(AuthToken).filter(
        AuthToken.user_id == user_id,
        AuthToken.purpose == purpose,
        AuthToken.used_at.is_(None),
    ).update({"used_at": datetime.now(timezone.utc)})

    code = f"{secrets.randbelow(900000) + 100000}"
    db.add(
        AuthToken(
            user_id=user_id,
            purpose=purpose,
            token_hash=_hash_code(code),
            expires_at=datetime.now(timezone.utc) + timedelta(minutes=ttl_minutes),
        )
    )
    return code


def _verify_6_digit_token(db: Session, user_id: str, purpose: str, code: str) -> bool:
    now = datetime.now(timezone.utc)
    record = (
        db.query(AuthToken)
        .filter(
            AuthToken.user_id == user_id,
            AuthToken.purpose == purpose,
            AuthToken.token_hash == _hash_code(code),
            AuthToken.used_at.is_(None),
        )
        .order_by(AuthToken.created_at.desc())
        .first()
    )
    if not record:
        return False
    exp = record.expires_at
    if exp.tzinfo is None:
        exp = exp.replace(tzinfo=timezone.utc)
    if exp < now:
        return False
    record.used_at = now
    return True


@router.post("/signup", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
def signup(body: SignupRequest, db: Session = Depends(get_db)):
    try:
        email = validate_real_email(body.email)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    if db.query(User).filter(User.email == email).first():
        raise HTTPException(status_code=409, detail="An account with this email already exists.")

    user = User(
        email=email,
        email_verified=False,
        full_name=body.full_name.strip(),
        password_hash=hash_password(body.password),
        plan="free",
    )
    db.add(user)
    db.flush()

    # Auto-accept any pending team invite for this email
    pending = (
        db.query(TeamInvite)
        .filter(TeamInvite.email == email, TeamInvite.status == "pending")
        .order_by(TeamInvite.created_at.asc())
        .first()
    )
    if pending:
        team = db.query(Team).filter(Team.id == pending.team_id).first()
        if team and len(team.members) < team.max_seats:
            user.team_id = team.id
            user.team_role = "member"
            user.plan = "pro"
            pending.status = "accepted"
            pending.accepted_at = datetime.now(timezone.utc)
            log_audit(
                db,
                action="team.invite_auto_accepted",
                actor_id=user.id,
                target_type="team",
                target_id=team.id,
                details={"email": email},
            )

    code = _issue_6_digit_token(db, user.id, "verify_email", ttl_minutes=15)
    sent = send_email(
        email,
        "Verify your Inkpipe email",
        f"<p>Welcome to Inkpipe! Your 6-digit verification code is: <strong>{code}</strong></p><p>Expires in 15 minutes.</p>",
        f"Welcome to Inkpipe! Your 6-digit verification code is: {code} (expires in 15 minutes).",
    )

    log_audit(db, action="auth.signup", actor_id=user.id, target_type="user", target_id=user.id)
    db.commit()
    db.refresh(user)

    token = create_access_token(user.id, user.email)
    return TokenResponse(
        access_token=token,
        user=UserOut.model_validate(user),
        dev_verification_code=(code if (ENV != "production" and not sent) else None),
    )


@router.post("/verify-email", response_model=UserOut)
def verify_email_code(
    request: Request,
    body: VerifyEmailRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    auth_limiter.check(request, "verify_email")
    if current_user.email_verified:
        return UserOut.model_validate(current_user)
    if not _verify_6_digit_token(db, current_user.id, "verify_email", body.code):
        raise HTTPException(status_code=400, detail="Invalid or expired verification code.")
    current_user.email_verified = True
    log_audit(db, action="auth.email_verified", actor_id=current_user.id, target_type="user", target_id=current_user.id)
    db.commit()
    db.refresh(current_user)
    return UserOut.model_validate(current_user)


@router.post("/resend-verification")
def resend_verification(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if current_user.email_verified:
        return {"status": "already_verified"}
    code = _issue_6_digit_token(db, current_user.id, "verify_email", ttl_minutes=15)
    sent = send_email(
        current_user.email,
        "Your new Inkpipe verification code",
        f"<p>Your 6-digit code is: <strong>{code}</strong> (expires in 15 minutes).</p>",
        f"Your 6-digit verification code is: {code} (expires in 15 minutes).",
    )
    db.commit()
    return {
        "status": "sent",
        "dev_verification_code": code if (ENV != "production" and not sent) else None,
    }


@router.post("/forgot-password")
def forgot_password(request: Request, body: ForgotPasswordRequest, db: Session = Depends(get_db)):
    auth_limiter.check(request, "forgot_password")
    email = body.email.strip().lower()
    user = db.query(User).filter(User.email == email).first()
    dev_code = None
    if user:
        code = _issue_6_digit_token(db, user.id, "reset_password", ttl_minutes=30)
        sent = send_email(
            email,
            "Reset your Inkpipe password",
            f"<p>Your password reset code is: <strong>{code}</strong></p><p>Expires in 30 minutes. If you didn't ask for this, ignore this email.</p>",
            f"Your password reset code is: {code} (expires in 30 minutes).",
        )
        log_audit(db, action="auth.forgot_password", actor_id=user.id, target_type="user", target_id=user.id)
        db.commit()
        if ENV != "production" and not sent:
            dev_code = code

    return {
        "status": "ok",
        "message": "If an account exists for that email, a 6-digit reset code has been sent.",
        "dev_reset_code": dev_code,
    }


@router.post("/reset-password")
def reset_password(request: Request, body: ResetPasswordRequest, db: Session = Depends(get_db)):
    auth_limiter.check(request, "reset_password")
    email = body.email.strip().lower()
    user = db.query(User).filter(User.email == email).first()
    if not user or not _verify_6_digit_token(db, user.id, "reset_password", body.code):
        raise HTTPException(status_code=400, detail="Invalid or expired reset code.")

    user.password_hash = hash_password(body.new_password)
    log_audit(db, action="auth.password_reset", actor_id=user.id, target_type="user", target_id=user.id)
    db.commit()
    return {"status": "ok", "message": "Password updated! You can now sign in with your new password."}


@router.post("/change-password")
def change_password(
    body: ChangePasswordRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not verify_password(body.current_password, current_user.password_hash):
        raise HTTPException(status_code=400, detail="Current password is incorrect.")
    current_user.password_hash = hash_password(body.new_password)
    log_audit(db, action="auth.password_changed", actor_id=current_user.id, target_type="user", target_id=current_user.id)
    db.commit()
    return {"status": "ok"}


@router.post("/login", response_model=TokenResponse)
def login(request: Request, body: LoginRequest, db: Session = Depends(get_db)):
    auth_limiter.check(request, "login")
    email = body.email.strip().lower()
    user = db.query(User).filter(User.email == email).first()
    if not user or not verify_password(body.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Wrong email or password.")

    log_audit(db, action="auth.login", actor_id=user.id, target_type="user", target_id=user.id)
    db.commit()
    token = create_access_token(user.id, user.email)
    return TokenResponse(access_token=token, user=UserOut.model_validate(user))


@router.get("/me", response_model=UserOut)
def me(current_user: User = Depends(get_current_user)):
    return UserOut.model_validate(current_user)


@router.patch("/me", response_model=UserOut)
def update_profile(
    body: ProfileUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    current_user.full_name = body.full_name.strip()
    log_audit(db, action="auth.profile_updated", actor_id=current_user.id, target_type="user", target_id=current_user.id)
    db.commit()
    db.refresh(current_user)
    return UserOut.model_validate(current_user)


@router.delete("/me", status_code=status.HTTP_204_NO_CONTENT)
def delete_account(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if current_user.team_id and current_user.team_role == "owner":
        members = db.query(User).filter(User.team_id == current_user.team_id, User.id != current_user.id).all()
        for m in members:
            m.team_id = None
            m.team_role = None
            if m.plan == "pro" and not m.billing_customer_id:
                m.plan = "free"
        team = db.query(Team).filter(Team.id == current_user.team_id).first()
        if team:
            db.delete(team)

    log_audit(db, action="auth.account_deleted", actor_id=current_user.id, target_type="user", target_id=current_user.id)
    db.delete(current_user)
    db.commit()
