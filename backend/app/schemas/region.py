import uuid
from datetime import datetime
from typing import Any

from pydantic import BaseModel, ConfigDict, Field, model_validator

# Same sanity box the outlet map uses to reject bad coordinates.
ET_LAT = (3.2, 15.2)
ET_LON = (32.5, 48.2)


def _lat():
    return Field(None, ge=ET_LAT[0], le=ET_LAT[1])


def _lon():
    return Field(None, ge=ET_LON[0], le=ET_LON[1])


class RegionBase(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    name_am: str | None = Field(None, max_length=120)
    capital: str | None = Field(None, max_length=120)
    latitude: float | None = _lat()
    longitude: float | None = _lon()
    south_lat: float | None = _lat()
    north_lat: float | None = _lat()
    west_lon: float | None = _lon()
    east_lon: float | None = _lon()
    default_zoom: int = Field(7, ge=1, le=20)
    area_km2: float | None = Field(None, gt=0)
    population: int | None = Field(None, ge=0)
    description: str | None = Field(None, max_length=2000)

    @model_validator(mode="after")
    def _check_geo(self):
        if (self.latitude is None) != (self.longitude is None):
            raise ValueError("latitude and longitude must be provided together")
        box = [self.south_lat, self.north_lat, self.west_lon, self.east_lon]
        if any(v is not None for v in box):
            if any(v is None for v in box):
                raise ValueError("bounding box needs all four edges")
            if self.south_lat >= self.north_lat or self.west_lon >= self.east_lon:
                raise ValueError("bounding box edges are in the wrong order")
            if self.latitude is not None and not (
                self.south_lat <= self.latitude <= self.north_lat
                and self.west_lon <= self.longitude <= self.east_lon
            ):
                raise ValueError("centre point must be inside the bounding box")
        return self


class RegionCreate(RegionBase):
    code: str = Field(min_length=2, max_length=10, pattern=r"^[A-Za-z0-9-]+$")


class RegionUpdate(RegionBase):
    """Full replace of editable fields. `code` is immutable."""


class RegionOut(RegionBase):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    code: str
    created_at: datetime | None = None
    updated_at: datetime | None = None


class RegionDetail(RegionOut):
    program_count: int = 0
    user_count: int = 0


class RegionHistoryItem(BaseModel):
    id: uuid.UUID
    action: str
    user_name: str | None
    created_at: datetime
    old_values: dict[str, Any] | None
    new_values: dict[str, Any] | None