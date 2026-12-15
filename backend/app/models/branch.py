"""app/models/branch.py"""
import uuid
from typing import TYPE_CHECKING

from sqlalchemy import JSON, Boolean, CheckConstraint, Float, ForeignKey, SmallInteger, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base_model import active_unique_index
from app.models.tenant_base import TenantEntity

if TYPE_CHECKING:
    from app.models.region import Region


class Branch(TenantEntity):
    """An organization's office / outlet inside a region (a region has many branches).

    Location fields follow the Region model so the map can plot both:
    a centre point for the pin, a bounding box to frame the branch area, and an optional
    GeoJSON Polygon / MultiPolygon for the exact outline.
    Tenant-owned: each NGO manages its own branches. If branches should be shared across
    organizations, change the base class to BaseEntity and drop tenant_id.
    """

    __tablename__ = "branches"

    region_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("regions.id"), index=True, nullable=False)
    code: Mapped[str] = mapped_column(String(30), nullable=False)
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    name_am: Mapped[str | None] = mapped_column(String(200))  # Amharic name
    address: Mapped[str | None] = mapped_column(String(255))
    phone: Mapped[str | None] = mapped_column(String(40))

    # Centre point (map pin)
    latitude: Mapped[float | None] = mapped_column(Float)
    longitude: Mapped[float | None] = mapped_column(Float)

    # Bounding box (frames the branch area on the map)
    south_lat: Mapped[float | None] = mapped_column(Float)
    north_lat: Mapped[float | None] = mapped_column(Float)
    west_lon: Mapped[float | None] = mapped_column(Float)
    east_lon: Mapped[float | None] = mapped_column(Float)
    default_zoom: Mapped[int] = mapped_column(SmallInteger, nullable=False, default=14, server_default="14")

    # Exact outline of the service area: GeoJSON Polygon or MultiPolygon (optional)
    boundary: Mapped[dict | None] = mapped_column(JSON)
    area_km2: Mapped[float | None] = mapped_column(Float)

    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True, server_default="true")
    description: Mapped[str | None] = mapped_column(Text)

    region: Mapped["Region"] = relationship()

    __table_args__ = (
        active_unique_index("uq_branches_tenant_code", "tenant_id", "code"),
        CheckConstraint("latitude BETWEEN -90 AND 90", name="ck_branches_lat_range"),
        CheckConstraint("longitude BETWEEN -180 AND 180", name="ck_branches_lon_range"),
        CheckConstraint("(latitude IS NULL) = (longitude IS NULL)", name="ck_branches_point_pair"),
        CheckConstraint("south_lat <= north_lat", name="ck_branches_bbox_lat"),
        CheckConstraint("west_lon <= east_lon", name="ck_branches_bbox_lon"),
        CheckConstraint("default_zoom BETWEEN 1 AND 20", name="ck_branches_zoom"),
    )
