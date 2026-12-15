# app/schemas/dashboard.py
import uuid

from pydantic import BaseModel


class Slice(BaseModel):
    """One bar or pie segment: who got how much."""
    label: str
    beneficiaries: int       # distinct people
    disbursements: int       # number of payments
    amount: float


class AgeBucket(BaseModel):
    label: str               # "0-4", "5-17", "18-34", "35-49", "50-64", "65+", "Unknown"
    male: int = 0
    female: int = 0
    unknown: int = 0         # sex not recorded
    amount: float = 0.0


class MonthPoint(BaseModel):
    month: str               # "2026-12"
    disbursements: int
    amount: float


class ProgramRow(BaseModel):
    id: uuid.UUID
    name: str
    code: str
    region: str | None
    beneficiaries: int
    disbursements: int
    allocated: float
    disbursed: float
class BranchPoint(BaseModel):
    id: uuid.UUID
    name: str
    code: str
    region: str
    latitude: float
    longitude: float
    is_active: bool
    beneficiaries: int        # distinct people paid through this branch (current filters)
    disbursements: int
    amount: float

class SummaryOut(BaseModel):
    # headline numbers
    contributions_total: float
    allocated_total: float
    disbursed_total: float
    pending_total: float
    funds_count: int
    programs_count: int
    tenants_count: int | None  # only for platform admins
    beneficiaries_registered: int
    beneficiaries_reached: int
    disbursements_count: int
    pending_count: int

    # breakdowns for the charts
    by_status: list[Slice]
    by_region: list[Slice]
    by_branch: list[Slice]
    by_sex: list[Slice]
    by_age: list[AgeBucket]
    by_month: list[MonthPoint]
    by_program: list[ProgramRow]
    branch_points: list[BranchPoint]