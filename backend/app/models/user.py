"""app/models/user.py"""
import uuid
from datetime import datetime

from sqlalchemy import CheckConstraint, DateTime, ForeignKey, String, Uuid
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base_model import BaseEntity, active_unique_index, enum_column
from app.models.enums import BranchScope, UserRole
from app.models.types import JsonType


class User(BaseEntity):
    """Tenant users. tenant_id is NULL only for platform admins.
    region_id (optional) limits a user, typically a field officer, to one region.
    branch_scope says WHERE a user can act; it applies on top of permissions.
    permissions: {"module": ["view","create","update","delete"]}. ALWAYS assign a
    new dict (never mutate in place) so SQLAlchemy sees the change and it is audited."""

    __tablename__ = "users"

    tenant_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid, ForeignKey("tenants.id", use_alter=True, name="fk_users_tenant_id"), index=True
    )
    region_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid, ForeignKey("regions.id", use_alter=True, name="fk_users_region_id"), index=True
    )
    email: Mapped[str] = mapped_column(String(255), nullable=False)
    full_name: Mapped[str] = mapped_column(String(200), nullable=False)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    role: Mapped[UserRole] = mapped_column(enum_column(UserRole), nullable=False)
    branch_scope: Mapped[BranchScope] = mapped_column(
        enum_column(BranchScope),
        nullable=False,
        default=BranchScope.ALL,
        server_default="all",
    )
    permissions: Mapped[dict[str, list[str]]] = mapped_column(JsonType, nullable=False, default=dict)
    last_login_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    __table_args__ = (
        active_unique_index("uq_users_email_active", "email"),
        CheckConstraint(
            "(role = 'platform_admin') = (tenant_id IS NULL)", name="ck_users_role_tenant"
        ),
        CheckConstraint(
            "branch_scope <> 'region' OR region_id IS NOT NULL", name="ck_users_region_scope"
        ),
    )
