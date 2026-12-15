"""Seed every PostFinance outlet as a Branch:  python -m scripts.seed_branches   (run from the backend folder)

    python -m scripts.seed_branches                      # into the demo tenant (hope-ethiopia)
    python -m scripts.seed_branches --tenant clearwater  # into another tenant, by slug

Run `python -m scripts.seed` first: it creates the regions and tenants this script needs.

Data: scripts/data/postfinance_branches.json (628 outlets from PostFinance_outlets_filtered.pdf).
Each branch gets the code "PF" + the PDF's source row number (e.g. PF531), so the script is
idempotent: existing codes are skipped and admin edits are never overwritten.

Regions are NOT in the PDF. Each branch is placed in the region whose bounding box contains its
coordinates (the smallest box wins, so Addis Ababa beats Oromia). The boxes are approximate, so
branches near a border can land in the wrong region. Fix those on the Branches page.
"""
import argparse
import json
from collections import Counter
from pathlib import Path

from sqlalchemy import select
from sqlalchemy.orm import Session

import app.models  # noqa: F401  (register every table)
from app.database import engine
from app.models import Branch, Region, Tenant

DATA = Path(__file__).parent / "data" / "postfinance_branches.json"
DEFAULT_TENANT = "hope-ethiopia"


def _box_area(r: Region) -> float:
    return (r.north_lat - r.south_lat) * (r.east_lon - r.west_lon)


def _has_box(r: Region) -> bool:
    return None not in (r.south_lat, r.north_lat, r.west_lon, r.east_lon)


def pick_region(regions: list[Region], lat: float, lon: float) -> Region:
    """Smallest bounding box containing the point; otherwise the nearest region centre."""
    inside = [r for r in regions if _has_box(r) and r.south_lat <= lat <= r.north_lat and r.west_lon <= lon <= r.east_lon]
    if inside:
        return min(inside, key=_box_area)
    located = [r for r in regions if r.latitude is not None and r.longitude is not None]
    return min(located, key=lambda r: (r.latitude - lat) ** 2 + (r.longitude - lon) ** 2)


def run(tenant_slug: str) -> None:
    rows = json.loads(DATA.read_text(encoding="utf-8"))
    with Session(engine) as db:
        tenant = db.scalar(select(Tenant).where(Tenant.slug == tenant_slug))
        if tenant is None:
            raise SystemExit(f"Tenant '{tenant_slug}' not found. Run `python -m scripts.seed` first.")

        regions = [r for r in db.scalars(select(Region)) if getattr(r, "deleted_at", None) is None]
        if not any(r.latitude is not None for r in regions):
            raise SystemExit("No regions with coordinates found. Run `python -m scripts.seed` first.")

        existing = set(db.scalars(
            select(Branch.code).where(Branch.tenant_id == tenant.id, Branch.deleted_at.is_(None))
        ))

        created, skipped, per_region = 0, 0, Counter()
        for row in rows:
            if row["code"] in existing:
                skipped += 1
                continue
            region = pick_region(regions, row["latitude"], row["longitude"])
            db.add(Branch(
                tenant_id=tenant.id, region_id=region.id, code=row["code"],
                name=row["name"], name_am=row["name_am"],
                latitude=row["latitude"], longitude=row["longitude"],
                default_zoom=14, is_active=True,
            ))
            per_region[region.name] += 1
            created += 1
        db.commit()

    print(f"Branches for '{tenant_slug}': {created} created, {skipped} already existed.")
    for name, n in per_region.most_common():
        print(f"  {name:<22}{n}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Seed PostFinance outlets as branches.")
    parser.add_argument("--tenant", default=DEFAULT_TENANT, help="tenant slug (default: %(default)s)")
    run(parser.parse_args().tenant)
