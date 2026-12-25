from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials
from sqlalchemy.orm import Session
import jwt

from ..auth import bearer_scheme
from ..config import (
    FREE_MAX_CLOUD_RECIPES,
    FREE_MAX_DAILY_RUNS,
    FREE_MAX_FILES_PER_BATCH,
    JWT_ALGORITHM,
    JWT_SECRET,
    PRO_MAX_FILES_PER_BATCH,
    TEAM_MAX_SEATS,
)
from ..database import get_db
from ..models import User
from ..schemas import ConsumeRunRequest, UsageLimitsOut

router = APIRouter(prefix="/v1/usage", tags=["Usage"])


def _optional_user(
    creds: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> User | None:
    if not creds:
        return None
    try:
        payload = jwt.decode(creds.credentials, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        uid = payload.get("sub")
        return db.query(User).filter(User.id == uid).first() if uid else None
    except jwt.PyJWTError:
        return None


def _reset_if_new_day(user: User) -> int:
    today = datetime.now(timezone.utc).date()
    if user.daily_runs_date != today:
        user.daily_runs_date = today
        user.daily_runs_count = 0
    return user.daily_runs_count


def _limits_for(user: User | None) -> UsageLimitsOut:
    plan = user.plan if user else "free"
    if plan in ("pro", "team"):
        return UsageLimitsOut(
            plan=plan,
            max_files_per_batch=PRO_MAX_FILES_PER_BATCH,
            max_daily_runs=None,
            runs_used_today=_reset_if_new_day(user) if user else 0,
            remaining_runs_today=None,
            max_cloud_recipes=None,
            team_seats=TEAM_MAX_SEATS if plan == "team" else 0,
        )
    used = _reset_if_new_day(user) if user else 0
    return UsageLimitsOut(
        plan="free",
        max_files_per_batch=FREE_MAX_FILES_PER_BATCH,
        max_daily_runs=FREE_MAX_DAILY_RUNS,
        runs_used_today=used,
        remaining_runs_today=max(0, FREE_MAX_DAILY_RUNS - used),
        max_cloud_recipes=FREE_MAX_CLOUD_RECIPES,
        team_seats=0,
    )


@router.get("/limits", response_model=UsageLimitsOut)
def get_limits(
    user: User | None = Depends(_optional_user),
    db: Session = Depends(get_db),
):
    limits = _limits_for(user)
    if user:
        db.commit()
    return limits


@router.post("/consume-run", response_model=UsageLimitsOut)
def consume_run(
    body: ConsumeRunRequest,
    user: User | None = Depends(_optional_user),
    db: Session = Depends(get_db),
):
    limits = _limits_for(user)
    if body.file_count > limits.max_files_per_batch:
        raise HTTPException(
            status_code=403,
            detail=f"Free plan supports up to {limits.max_files_per_batch} PDFs per run (you selected {body.file_count}). Upgrade to Pro for batches up to {PRO_MAX_FILES_PER_BATCH} files!",
        )

    if user and user.plan == "free":
        used = _reset_if_new_day(user)
        if used >= FREE_MAX_DAILY_RUNS:
            raise HTTPException(
                status_code=429,
                detail=f"You hit today's Free limit ({FREE_MAX_DAILY_RUNS} runs/day). Upgrade to Pro for unlimited daily runs!",
            )
        user.daily_runs_count = used + 1
        db.commit()
        db.refresh(user)

    return _limits_for(user)
