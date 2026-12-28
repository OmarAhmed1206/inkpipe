from datetime import datetime
from typing import Any
from pydantic import BaseModel, Field, field_validator

ALLOWED_NODE_TYPES = {
    "filter",
    "stamp",
    "watermark",
    "pageNumbers",
    "rotate",
    "metadata",
    "merge",
    "rename",
    "split",
    "coverPage",
    "batesNumber",
    "reorder",
    "twoUp",
    "booklet",
    "toc",
    "redact",
}


def _validate_nodes(nodes: list[dict[str, Any]]) -> list[dict[str, Any]]:
    if not nodes:
        raise ValueError("Recipe must include at least one step.")
    if len(nodes) > 20:
        raise ValueError("Recipe cannot have more than 20 steps.")
    for node in nodes:
        ntype = node.get("type")
        if ntype not in ALLOWED_NODE_TYPES:
            raise ValueError(f"Unsupported pipeline step type: {ntype}")
    return nodes


class SignupRequest(BaseModel):
    email: str = Field(..., min_length=5, max_length=255)
    password: str = Field(..., min_length=6, max_length=128)
    full_name: str = Field(default="", max_length=120)


class LoginRequest(BaseModel):
    email: str
    password: str


class ProfileUpdateRequest(BaseModel):
    full_name: str = Field(..., min_length=1, max_length=120)


class VerifyEmailRequest(BaseModel):
    code: str = Field(..., min_length=6, max_length=6)


class ForgotPasswordRequest(BaseModel):
    email: str = Field(..., min_length=5, max_length=255)


class ResetPasswordRequest(BaseModel):
    email: str = Field(..., min_length=5, max_length=255)
    code: str = Field(..., min_length=6, max_length=6)
    new_password: str = Field(..., min_length=6, max_length=128)


class ChangePasswordRequest(BaseModel):
    current_password: str
    new_password: str = Field(..., min_length=6, max_length=128)


class UserOut(BaseModel):
    id: str
    email: str
    email_verified: bool
    full_name: str
    plan: str
    team_id: str | None = None
    team_role: str | None = None
    billing_provider: str | None = None
    daily_runs_count: int = 0

    model_config = {"from_attributes": True}


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut
    dev_verification_code: str | None = None


class RecipeCreate(BaseModel):
    title: str = Field(..., min_length=2, max_length=160)
    description: str = Field(default="", max_length=600)
    category: str = Field(default="Personal", max_length=40)
    nodes_json: list[dict[str, Any]]
    is_public: bool = False
    is_team_shared: bool = False

    @field_validator("nodes_json")
    @classmethod
    def check_nodes(cls, v: list[dict[str, Any]]) -> list[dict[str, Any]]:
        return _validate_nodes(v)


class RecipeUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=2, max_length=160)
    description: str | None = Field(default=None, max_length=600)
    category: str | None = Field(default=None, max_length=40)
    nodes_json: list[dict[str, Any]] | None = None
    is_public: bool | None = None
    is_team_shared: bool | None = None

    @field_validator("nodes_json")
    @classmethod
    def check_nodes(cls, v: list[dict[str, Any]] | None) -> list[dict[str, Any]] | None:
        if v is None:
            return None
        return _validate_nodes(v)


class RecipeOut(BaseModel):
    id: str
    slug: str
    title: str
    description: str
    category: str
    schema_version: int
    nodes_json: list[dict[str, Any]]
    is_public: bool
    is_team_shared: bool
    fork_count: int
    run_count: int
    owner_id: str | None
    team_id: str | None
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class TeamCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=120)


class TeamInviteRequest(BaseModel):
    email: str = Field(..., min_length=5, max_length=255)


class TeamInviteOut(BaseModel):
    id: str
    email: str
    status: str
    created_at: datetime

    model_config = {"from_attributes": True}


class TeamMemberOut(BaseModel):
    id: str
    email: str
    full_name: str
    team_role: str | None

    model_config = {"from_attributes": True}


class TeamOut(BaseModel):
    id: str
    name: str
    owner_id: str
    max_seats: int
    used_seats: int
    members: list[TeamMemberOut]
    pending_invites: list[TeamInviteOut] = []


class ConsumeRunRequest(BaseModel):
    file_count: int = Field(..., ge=1, le=500)


class UsageLimitsOut(BaseModel):
    plan: str
    max_files_per_batch: int
    max_daily_runs: int | None
    runs_used_today: int
    remaining_runs_today: int | None
    max_cloud_recipes: int | None
    team_seats: int


class CheckoutRequest(BaseModel):
    plan: str = Field(..., pattern="^(pro|team)$")
    billing_cycle: str = Field(default="yearly", pattern="^(monthly|yearly)$")
    provider: str = Field(..., pattern="^(paypal|lemonsqueezy|paymob)$")


class DevUpgradeRequest(BaseModel):
    plan: str = Field(..., pattern="^(free|pro|team)$")
