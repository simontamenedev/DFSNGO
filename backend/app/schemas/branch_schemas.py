"""app/schemas/branch.py"""
import uuid
from datetime import datetime

from pydantic import BaseModel, Field, model_validator

from app.schemas.common import ORM


class BranchBase(BaseModel):
    region_id: uuid.UUID
    code: str = Field(min_length=2, max_length=30)
    name: str = Field(min_length=2, max_length=200)
    name_am: str | None = Field(None, max_length=200)
    address: str | None = Field(None, max_length=255)
    phone: str | None = Field(None, max_length=40)

    latitude: float | None = Field(None, ge=-90, le=90)
    longitude: float | None = Field(None, ge=-180, le=180)
    south_lat: float | None = Field(None, ge=-90, le=90)
    north_lat: float | None = Field(None, ge=-90, le=90)
    west_lon: float | None = Field(None, ge=-180, le=180)
    east_lon: float | None = Field(None, ge=-180, le=180)
    default_zoom: int = Field(14, ge=1, le=20)

    boundary: dict | None = None          # GeoJSON Polygon / MultiPolygon
    area_km2: float | None = Field(None, ge=0)
    is_active: bool = True
    description: str | None = None

    @model_validator(mode="after")
    def _check_geometry(self):
        if (self.latitude is None) != (self.longitude is None):
            raise ValueError("Set both latitude and longitude, or neither")
        box = (self.south_lat, self.north_lat, self.west_lon, self.east_lon)
        if any(v is not None for v in box):
            if any(v is None for v in box):
                raise ValueError("Set all four bounding-box values, or none")
            if self.south_lat > self.north_lat or self.west_lon > self.east_lon:
                raise ValueError("Bounding box is inverted (south must be <= north, west <= east)")
        if self.boundary is not None:
            if self.boundary.get("type") not in ("Polygon", "MultiPolygon") or "coordinates" not in self.boundary:
                raise ValueError("boundary must be a GeoJSON Polygon or MultiPolygon")
        return self


class BranchCreate(BranchBase):
    tenant_id: uuid.UUID | None = None


class BranchUpdate(BranchBase):
    pass


class BranchOut(ORM):
    """List shape (also used for dropdowns and map pins). The heavy boundary is only in the detail."""
    id: uuid.UUID
    tenant_id: uuid.UUID
    tenant_name: str = ""
    region_id: uuid.UUID
    region_name: str = ""
    code: str
    name: str
    name_am: str | None = None
    address: str | None = None
    phone: str | None = None
    latitude: float | None = None
    longitude: float | None = None
    south_lat: float | None = None
    north_lat: float | None = None
    west_lon: float | None = None
    east_lon: float | None = None
    default_zoom: int = 14
    area_km2: float | None = None
    is_active: bool = True
    disbursement_count: int = 0
    created_at: datetime


class BranchDetail(BranchOut):
    updated_at: datetime | None = None
    description: str | None = None
    boundary: dict | None = None
