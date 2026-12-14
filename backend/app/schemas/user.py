import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, EmailStr, Field

from app.core.enum import Status
from app.models.enums import UserRole


class UserAdminOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID
    email: str
    full_name: str
    role: UserRole
    status: Status
    tenant_id: uuid.UUID | None
    tenant_name: str | None
    region_id: uuid.UUID | None
    region_name: str | None
    last_login_at: datetime | None
    created_at: datetime


class UserAdminDetail(UserAdminOut):
    permissions: dict[str, list[str]]
    updated_at: datetime


class UserCreate(BaseModel):
    tenant_id: uuid.UUID | None = None  # platform admins pick the organization
    email: EmailStr
    full_name: str = Field(min_length=2, max_length=200)
    role: UserRole
    region_id: uuid.UUID | None = None
    password: str = Field(min_length=8, max_length=128)


class UserUpdate(BaseModel):
    full_name: str = Field(min_length=2, max_length=200)
    role: UserRole
    region_id: uuid.UUID | None = None
    status: Status


class PasswordResetIn(BaseModel):
    new_password: str | None = Field(default=None, min_length=8, max_length=128)  # None -> generate


class PasswordResetOut(BaseModel):
    temporary_password: str | None  # only set when the server generated it


class ChangePasswordIn(BaseModel):
    current_password: str
    new_password: str = Field(min_length=8, max_length=128)