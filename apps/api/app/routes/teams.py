from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from ..audit import log_audit
from ..auth import get_current_user
from ..config import TEAM_MAX_SEATS
from ..database import get_db
from ..email_service import validate_real_email
from ..models import Recipe, Team, TeamInvite, User
from ..schemas import (
    RecipeOut,
    TeamCreate,
    TeamInviteOut,
    TeamInviteRequest,
    TeamMemberOut,
    TeamOut,
)

router = APIRouter(prefix="/v1/teams", tags=["Teams"])


def _to_team_out(team: Team, db: Session) -> TeamOut:
    members = [TeamMemberOut.model_validate(m) for m in team.members]
    pending = (
        db.query(TeamInvite)
        .filter(TeamInvite.team_id == team.id, TeamInvite.status == "pending")
        .order_by(TeamInvite.created_at.desc())
        .all()
    )
    return TeamOut(
        id=team.id,
        name=team.name,
        owner_id=team.owner_id,
        max_seats=team.max_seats,
        used_seats=len(members),
        members=members,
        pending_invites=[TeamInviteOut.model_validate(i) for i in pending],
    )


@router.post("", response_model=TeamOut, status_code=status.HTTP_201_CREATED)
def create_team(
    body: TeamCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if current_user.plan != "team":
        raise HTTPException(
            status_code=403,
            detail="Creating a team requires the Team plan (5 seats included).",
        )
    if current_user.team_id:
        raise HTTPException(status_code=409, detail="You are already part of a team.")

    team = Team(name=body.name.strip(), owner_id=current_user.id, max_seats=TEAM_MAX_SEATS)
    db.add(team)
    db.flush()

    current_user.team_id = team.id
    current_user.team_role = "owner"
    log_audit(db, action="team.created", actor_id=current_user.id, target_type="team", target_id=team.id, details={"name": team.name})
    db.commit()
    db.refresh(team)
    return _to_team_out(team, db)


@router.get("/me", response_model=TeamOut)
def get_my_team(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not current_user.team_id:
        raise HTTPException(status_code=404, detail="You don't belong to a team yet.")
    team = db.query(Team).filter(Team.id == current_user.team_id).first()
    if not team:
        raise HTTPException(status_code=404, detail="Team not found.")
    return _to_team_out(team, db)


@router.post("/invite", response_model=TeamOut)
def invite_member(
    body: TeamInviteRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not current_user.team_id or current_user.team_role != "owner":
        raise HTTPException(status_code=403, detail="Only the team owner can add members.")

    try:
        email = validate_real_email(body.email)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    team = db.query(Team).filter(Team.id == current_user.team_id).first()
    pending_count = (
        db.query(TeamInvite)
        .filter(TeamInvite.team_id == team.id, TeamInvite.status == "pending")
        .count()
    )
    if len(team.members) + pending_count >= team.max_seats:
        raise HTTPException(
            status_code=400,
            detail=f"All {team.max_seats} seats are used or reserved by pending invites.",
        )

    target = db.query(User).filter(User.email == email).first()
    if target:
        if target.team_id:
            raise HTTPException(status_code=409, detail="That person is already in a team.")
        target.team_id = team.id
        target.team_role = "member"
        target.plan = "pro"
        log_audit(db, action="team.member_added", actor_id=current_user.id, target_type="user", target_id=target.id)
    else:
        existing_invite = (
            db.query(TeamInvite)
            .filter(TeamInvite.team_id == team.id, TeamInvite.email == email)
            .first()
        )
        if existing_invite and existing_invite.status == "pending":
            raise HTTPException(status_code=409, detail="An invite is already pending for this email.")
        if existing_invite:
            existing_invite.status = "pending"
        else:
            db.add(
                TeamInvite(
                    team_id=team.id,
                    email=email,
                    invited_by_id=current_user.id,
                    status="pending",
                )
            )
        log_audit(db, action="team.invite_created", actor_id=current_user.id, target_type="team", target_id=team.id, details={"email": email})

    db.commit()
    db.refresh(team)
    return _to_team_out(team, db)


@router.delete("/invites/{invite_id}", response_model=TeamOut)
def revoke_invite(
    invite_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not current_user.team_id or current_user.team_role != "owner":
        raise HTTPException(status_code=403, detail="Only the team owner can revoke invites.")
    invite = (
        db.query(TeamInvite)
        .filter(TeamInvite.id == invite_id, TeamInvite.team_id == current_user.team_id)
        .first()
    )
    if not invite:
        raise HTTPException(status_code=404, detail="Invite not found.")
    invite.status = "revoked"
    db.commit()
    team = db.query(Team).filter(Team.id == current_user.team_id).first()
    if not team:
        raise HTTPException(status_code=404, detail="Team not found.")
    return _to_team_out(team, db)


@router.delete("/members/{user_id}", response_model=TeamOut)
def remove_member(
    user_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not current_user.team_id or current_user.team_role != "owner":
        raise HTTPException(status_code=403, detail="Only the team owner can remove members.")
    if user_id == current_user.id:
        raise HTTPException(status_code=400, detail="Owner cannot remove themselves.")

    target = db.query(User).filter(User.id == user_id, User.team_id == current_user.team_id).first()
    if not target:
        raise HTTPException(status_code=404, detail="Teammate not found.")

    target.team_id = None
    target.team_role = None
    if not target.billing_customer_id:
        target.plan = "free"
    log_audit(db, action="team.member_removed", actor_id=current_user.id, target_type="user", target_id=target.id)
    db.commit()

    team = db.query(Team).filter(Team.id == current_user.team_id).first()
    if not team:
        raise HTTPException(status_code=404, detail="Team not found.")
    return _to_team_out(team, db)


@router.get("/recipes", response_model=list[RecipeOut])
def list_team_recipes(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not current_user.team_id:
        raise HTTPException(status_code=404, detail="You don't belong to a team yet.")
    return (
        db.query(Recipe)
        .filter(Recipe.team_id == current_user.team_id, Recipe.is_team_shared.is_(True))
        .order_by(Recipe.updated_at.desc())
        .all()
    )
