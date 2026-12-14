from pydantic import BaseModel


class RegionCount(BaseModel):
    region: str
    programs: int


class SummaryOut(BaseModel):
    contributions_total: float
    allocated_total: float
    disbursed_total: float
    funds_count: int
    programs_count: int
    tenants_count: int | None  # only for platform admins
    programs_by_region: list[RegionCount]