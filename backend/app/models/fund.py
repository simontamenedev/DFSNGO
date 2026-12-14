from typing import TYPE_CHECKING

from sqlalchemy import String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base_model import active_unique_index, enum_column
from app.models.enums import FundType
from app.models.tenant_base import TenantEntity

if TYPE_CHECKING:
    from app.models.allocation import Allocation
    from app.models.contribution import Contribution


class Fund(TenantEntity):
    """A pool of money with rules (e.g. 'Drought Relief 2026')."""

    __tablename__ = "funds"

    name: Mapped[str] = mapped_column(String(200), nullable=False)
    code: Mapped[str] = mapped_column(String(30), nullable=False)
    fund_type: Mapped[FundType] = mapped_column(
        enum_column(FundType), default=FundType.UNRESTRICTED, nullable=False
    )
    currency: Mapped[str] = mapped_column(String(3), nullable=False)
    description: Mapped[str | None] = mapped_column(Text)

    contributions: Mapped[list["Contribution"]] = relationship(back_populates="fund")
    allocations: Mapped[list["Allocation"]] = relationship(back_populates="fund")

    __table_args__ = (active_unique_index("uq_funds_tenant_code", "tenant_id", "code"),)
