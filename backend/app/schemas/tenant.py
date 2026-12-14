import uuid

from pydantic import BaseModel, ConfigDict, EmailStr, Field
from typing import Optional
HEX_COLOR = r"^#[0-9a-fA-F]{6}$"


class TenantOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    name: str
    slug: str
    default_currency: str
    country: str | None
    contact_email: str | None
    primary_color: str
    secondary_color: str
    logo_url: str | None


class TenantCreate(BaseModel):
    name: str = Field(min_length=2, max_length=200)
    slug: str = Field(max_length=80, pattern=r"^[a-z0-9]+(?:-[a-z0-9]+)*$")
    default_currency: str = Field(default="ETB", min_length=3, max_length=3)
    country: str | None = Field(default=None, min_length=2, max_length=2)
    contact_email: EmailStr | None = None


class BrandingUpdate(BaseModel):
    name: Optional[str] = Field(default=None, max_length=255)
    primary_color: Optional[str] = None
    secondary_color: Optional[str] = None
    welcome_message: Optional[str] = None
    remove_logo: bool = False

class TenantUpdate(BaseModel):
    name: str = Field(min_length=2, max_length=200)
    default_currency: str = Field(min_length=3, max_length=3)
    country: str | None = Field(default=None, min_length=2, max_length=2)
    contact_email: EmailStr | None = None    