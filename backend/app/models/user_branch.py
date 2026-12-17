"""app/models/user_branch.py"""
import uuid

from sqlalchemy import ForeignKey
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base_model import active_unique_index
from app.models.tenant_base import TenantEntity


class UserBranch(TenantEntity):
    """Branches granted to a user. Used only when User.branch_scope is SELECTED."""

    __tablename__ = "user_branches"

    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id"), index=True, nullable=False)
    branch_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("branches.id"), index=True, nullable=False)

    __table_args__ = (
        active_unique_index("uq_user_branches_active", "user_id", "branch_id"),
    )
