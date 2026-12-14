from typing import TYPE_CHECKING

from sqlalchemy import String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base_model import active_unique_index
from app.models.tenant_base import TenantEntity

if TYPE_CHECKING:
    from app.models.contribution import Contribution


class Donor(TenantEntity):
    __tablename__ = "donors"

    name: Mapped[str] = mapped_column(String(200), nullable=False)
    donor_type: Mapped[str | None] = mapped_column(String(20))  # individual / org / gov
    email: Mapped[str | None] = mapped_column(String(255))
    phone: Mapped[str | None] = mapped_column(String(30))
    notes: Mapped[str | None] = mapped_column(Text)

    contributions: Mapped[list["Contribution"]] = relationship(back_populates="donor")

    __table_args__ = (active_unique_index("uq_donors_tenant_name", "tenant_id", "name"),)
