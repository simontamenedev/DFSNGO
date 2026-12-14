from sqlalchemy import CheckConstraint, Float, Integer, SmallInteger, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base_model import BaseEntity, active_unique_index


class Region(BaseEntity):
    """Administrative region (global reference data, shared by all tenants).

    Location fields mirror the Ethiopost outlet map: bilingual name, a centre
    point for the pin, and a bounding box used to frame the region on the map.
    """

    __tablename__ = "regions"

    code: Mapped[str] = mapped_column(String(10), nullable=False)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    name_am: Mapped[str | None] = mapped_column(String(120))  # Amharic name
    capital: Mapped[str | None] = mapped_column(String(120))  # administrative centre

    # Centre point (map pin)
    latitude: Mapped[float | None] = mapped_column(Float)
    longitude: Mapped[float | None] = mapped_column(Float)

    # Bounding box (map viewport / outline)
    south_lat: Mapped[float | None] = mapped_column(Float)
    north_lat: Mapped[float | None] = mapped_column(Float)
    west_lon: Mapped[float | None] = mapped_column(Float)
    east_lon: Mapped[float | None] = mapped_column(Float)
    default_zoom: Mapped[int] = mapped_column(SmallInteger, nullable=False, default=7, server_default="7")

    # Profile
    area_km2: Mapped[float | None] = mapped_column(Float)
    population: Mapped[int | None] = mapped_column(Integer)
    description: Mapped[str | None] = mapped_column(Text)

    __table_args__ = (
        active_unique_index("uq_regions_code_active", "code"),
        CheckConstraint("latitude BETWEEN -90 AND 90", name="ck_regions_lat_range"),
        CheckConstraint("longitude BETWEEN -180 AND 180", name="ck_regions_lon_range"),
        CheckConstraint("south_lat <= north_lat", name="ck_regions_bbox_lat"),
        CheckConstraint("west_lon <= east_lon", name="ck_regions_bbox_lon"),
        CheckConstraint("default_zoom BETWEEN 1 AND 20", name="ck_regions_zoom"),
    )