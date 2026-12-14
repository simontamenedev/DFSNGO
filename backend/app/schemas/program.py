import uuid
from datetime import date

from pydantic import BaseModel, Field, model_validator


class _ProgramFields(BaseModel):
    name: str = Field(min_length=2, max_length=200)
    code: str = Field(min_length=2, max_length=30)
    region_id: uuid.UUID | None = None
    start_date: date | None = None
    end_date: date | None = None
    description: str | None = None

    @model_validator(mode="after")
    def check_dates(self):
        if self.start_date and self.end_date and self.end_date < self.start_date:
            raise ValueError("end_date must be on or after start_date")
        return self


class ProgramCreate(_ProgramFields):
    # Platform admins choose the owning organization; for everyone else the API uses the caller's tenant.
    tenant_id: uuid.UUID | None = None


class ProgramUpdate(_ProgramFields):
    """Same editable fields as create, but never tenant_id (a program can't change organization)."""


class ProgramOut(BaseModel):
    id: uuid.UUID
    tenant_id: uuid.UUID
    tenant_name: str
    name: str
    code: str
    region_id: uuid.UUID | None
    region_name: str | None
    start_date: date | None
    end_date: date | None
    description: str | None