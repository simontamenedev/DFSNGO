from sqlalchemy import String
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base_model import BaseEntity, active_unique_index

DEFAULT_PRIMARY = "#17324d"
DEFAULT_SECONDARY = "#d9c48f"


class Tenant(BaseEntity):
    """An NGO / organisation using the platform (not itself tenant-scoped)."""

    __tablename__ = "tenants"

    name: Mapped[str] = mapped_column(String(200), nullable=False)
    slug: Mapped[str] = mapped_column(String(80), nullable=False)
    default_currency: Mapped[str] = mapped_column(String(3), default="ETB", nullable=False)
    country: Mapped[str | None] = mapped_column(String(2))
    contact_email: Mapped[str | None] = mapped_column(String(255))

    # --- branding (shown in the UI for this tenant only) ---
    primary_color: Mapped[str] = mapped_column(
        String(7), default=DEFAULT_PRIMARY, server_default=DEFAULT_PRIMARY, nullable=False
    )
    secondary_color: Mapped[str] = mapped_column(
        String(7), default=DEFAULT_SECONDARY, server_default=DEFAULT_SECONDARY, nullable=False
    )
    logo_url: Mapped[str | None] = mapped_column(String(500))

    __table_args__ = (active_unique_index("uq_tenants_slug_active", "slug"),)