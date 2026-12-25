import uuid
from datetime import datetime, timezone
from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Column,
    Date,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    JSON,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import relationship
from .database import Base


def _uuid() -> str:
    return str(uuid.uuid4())


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


class Team(Base):
    __tablename__ = "teams"
    __table_args__ = (
        CheckConstraint("max_seats >= 1 AND max_seats <= 50", name="ck_teams_max_seats"),
    )

    id = Column(String(36), primary_key=True, default=_uuid)
    name = Column(String(120), nullable=False)
    owner_id = Column(String(36), nullable=False, index=True)
    max_seats = Column(Integer, default=5, nullable=False)
    created_at = Column(DateTime(timezone=True), default=_utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=_utcnow, onupdate=_utcnow, nullable=False)

    members = relationship("User", back_populates="team", foreign_keys="User.team_id")
    recipes = relationship("Recipe", back_populates="team")
    invites = relationship("TeamInvite", back_populates="team", cascade="all, delete-orphan")


class User(Base):
    __tablename__ = "users"
    __table_args__ = (
        CheckConstraint("plan IN ('free', 'pro', 'team')", name="ck_users_plan"),
        CheckConstraint(
            "team_role IS NULL OR team_role IN ('owner', 'member')",
            name="ck_users_team_role",
        ),
    )

    id = Column(String(36), primary_key=True, default=_uuid)
    email = Column(String(255), unique=True, nullable=False, index=True)
    email_verified = Column(Boolean, default=False, nullable=False)
    full_name = Column(String(120), nullable=False, default="")
    password_hash = Column(String(255), nullable=False)
    plan = Column(String(20), nullable=False, default="free", index=True)
    team_id = Column(String(36), ForeignKey("teams.id", ondelete="SET NULL"), nullable=True, index=True)
    team_role = Column(String(20), nullable=True)
    billing_provider = Column(String(30), nullable=True)
    billing_customer_id = Column(String(120), nullable=True)
    plan_expires_at = Column(DateTime(timezone=True), nullable=True)
    daily_runs_count = Column(Integer, default=0, nullable=False)
    daily_runs_date = Column(Date, nullable=True)
    created_at = Column(DateTime(timezone=True), default=_utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=_utcnow, onupdate=_utcnow, nullable=False)

    team = relationship("Team", back_populates="members", foreign_keys=[team_id])
    recipes = relationship("Recipe", back_populates="owner")
    brand_assets = relationship("BrandAsset", back_populates="owner", cascade="all, delete-orphan")
    auth_tokens = relationship("AuthToken", back_populates="user", cascade="all, delete-orphan")


class AuthToken(Base):
    """Stores SHA-256 hashed 6-digit codes for email verification & password resets."""
    __tablename__ = "auth_tokens"
    __table_args__ = (
        CheckConstraint(
            "purpose IN ('verify_email', 'reset_password')",
            name="ck_auth_tokens_purpose",
        ),
        Index("ix_auth_tokens_lookup", "user_id", "purpose"),
    )

    id = Column(String(36), primary_key=True, default=_uuid)
    user_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    purpose = Column(String(30), nullable=False)
    token_hash = Column(String(128), nullable=False)
    expires_at = Column(DateTime(timezone=True), nullable=False)
    used_at = Column(DateTime(timezone=True), nullable=True)
    created_at = Column(DateTime(timezone=True), default=_utcnow, nullable=False)

    user = relationship("User", back_populates="auth_tokens")


class TeamInvite(Base):
    __tablename__ = "team_invites"
    __table_args__ = (
        UniqueConstraint("team_id", "email", name="uq_team_invite_email"),
        CheckConstraint(
            "status IN ('pending', 'accepted', 'revoked')",
            name="ck_team_invites_status",
        ),
    )

    id = Column(String(36), primary_key=True, default=_uuid)
    team_id = Column(String(36), ForeignKey("teams.id", ondelete="CASCADE"), nullable=False, index=True)
    email = Column(String(255), nullable=False, index=True)
    invited_by_id = Column(String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    status = Column(String(20), nullable=False, default="pending")
    created_at = Column(DateTime(timezone=True), default=_utcnow, nullable=False)
    accepted_at = Column(DateTime(timezone=True), nullable=True)

    team = relationship("Team", back_populates="invites")


class Recipe(Base):
    __tablename__ = "recipes"
    __table_args__ = (
        Index("ix_recipes_public_gallery", "is_public", "category", "fork_count"),
        Index("ix_recipes_team_shared", "team_id", "is_team_shared"),
    )

    id = Column(String(36), primary_key=True, default=_uuid)
    owner_id = Column(String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    team_id = Column(String(36), ForeignKey("teams.id", ondelete="SET NULL"), nullable=True)
    slug = Column(String(140), unique=True, nullable=False, index=True)
    title = Column(String(160), nullable=False)
    description = Column(Text, default="", nullable=False)
    category = Column(String(40), default="Personal", nullable=False)
    schema_version = Column(Integer, default=1, nullable=False)
    nodes_json = Column(JSON, nullable=False)
    is_public = Column(Boolean, default=False, nullable=False)
    is_team_shared = Column(Boolean, default=False, nullable=False)
    fork_count = Column(Integer, default=0, nullable=False)
    run_count = Column(Integer, default=0, nullable=False)
    created_at = Column(DateTime(timezone=True), default=_utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=_utcnow, onupdate=_utcnow, nullable=False)

    owner = relationship("User", back_populates="recipes")
    team = relationship("Team", back_populates="recipes")


class BrandAsset(Base):
    __tablename__ = "brand_assets"
    __table_args__ = (
        CheckConstraint("asset_type IN ('png', 'svg', 'jpg', 'font')", name="ck_brand_assets_type"),
    )

    id = Column(String(36), primary_key=True, default=_uuid)
    owner_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    team_id = Column(String(36), ForeignKey("teams.id", ondelete="SET NULL"), nullable=True, index=True)
    label = Column(String(120), nullable=False)
    asset_type = Column(String(16), nullable=False)
    storage_key = Column(String(255), nullable=False)
    size_bytes = Column(Integer, default=0, nullable=False)
    created_at = Column(DateTime(timezone=True), default=_utcnow, nullable=False)

    owner = relationship("User", back_populates="brand_assets")


class BillingEvent(Base):
    __tablename__ = "billing_events"
    __table_args__ = (
        CheckConstraint(
            "provider IN ('lemonsqueezy', 'paypal', 'paymob', 'dev')",
            name="ck_billing_events_provider",
        ),
    )

    id = Column(String(36), primary_key=True, default=_uuid)
    user_id = Column(String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    provider = Column(String(30), nullable=False)
    event_id = Column(String(160), unique=True, nullable=False, index=True)
    event_type = Column(String(80), nullable=False)
    user_email = Column(String(255), nullable=True)
    payload_json = Column(JSON, nullable=False)
    processed_at = Column(DateTime(timezone=True), default=_utcnow, nullable=False)


class AuditLog(Base):
    __tablename__ = "audit_logs"
    __table_args__ = (
        Index("ix_audit_logs_actor_time", "actor_id", "created_at"),
    )

    id = Column(String(36), primary_key=True, default=_uuid)
    actor_id = Column(String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    action = Column(String(80), nullable=False, index=True)
    target_type = Column(String(40), nullable=True)
    target_id = Column(String(64), nullable=True)
    details_json = Column(JSON, default=dict, nullable=False)
    created_at = Column(DateTime(timezone=True), default=_utcnow, nullable=False)
