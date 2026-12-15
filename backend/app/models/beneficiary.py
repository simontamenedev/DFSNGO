# app/models/beneficiary.py
from datetime import date
from typing import TYPE_CHECKING

from sqlalchemy import CheckConstraint, Date, Index, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base_model import active_unique_index
from app.models.tenant_base import TenantEntity

if TYPE_CHECKING:
    from app.models.disbursement import Disbursement


class Beneficiary(TenantEntity):
    __tablename__ = "beneficiaries"

    external_ref: Mapped[str] = mapped_column(String(60), nullable=False)  # NGO's own ID
    full_name: Mapped[str] = mapped_column(String(200), nullable=False)
    sex: Mapped[str | None] = mapped_column(String(10))           # "male" | "female"
    date_of_birth: Mapped[date | None] = mapped_column(Date)
    national_id: Mapped[str | None] = mapped_column(String(60))
    phone: Mapped[str | None] = mapped_column(String(30))
    region: Mapped[str | None] = mapped_column(String(120))
    household_size: Mapped[int | None]
    bank_account: Mapped[str | None] = mapped_column(String(60))
    mobile_money_number: Mapped[str | None] = mapped_column(String(30))

    disbursements: Mapped[list["Disbursement"]] = relationship(back_populates="beneficiary")

    __table_args__ = (
        active_unique_index("uq_beneficiaries_tenant_ref", "tenant_id", "external_ref"),
        Index("ix_beneficiaries_tenant_name", "tenant_id", "full_name"),
        CheckConstraint("sex IN ('male', 'female')", name="ck_beneficiaries_sex"),
    )