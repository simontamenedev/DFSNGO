"""Seed every PostFinance outlet as a shared Branch:  python -m app.scripts.seed_branches

Data: scripts/data/postfinance_branches.json. Existing codes are skipped, so admin
edits are never overwritten. Each branch goes in the smallest region bounding box
containing it, else the nearest region centre. Boxes are approximate: check borders.
"""
import json
from pathlib import Path

from sqlalchemy import select
from sqlalchemy.orm import Session

import app.models  # noqa: F401  (register every table)
from app.database import engine
from app.models import Branch, Region

DATA = Path(__file__).parent / "data" / "postfinance_branches.json"


def _box_area(r: Region) -> float:
    return (r.north_lat - r.south_lat) * (r.east_lon - r.west_lon)


def _has_box(r: Region) -> bool:
    return None not in (r.south_lat, r.north_lat, r.west_lon, r.east_lon)


def pick_region(regions: list[Region], lat: float, lon: float) -> Region:
    inside = [r for r in regions if _has_box(r) and r.south_lat <= lat <= r.north_lat and r.west_lon <= lon <= r.east_lon]
    if inside:
        return min(inside, key=_box_area)
    located = [r for r in regions if r.latitude is not None and r.longitude is not None]
    return min(located, key=lambda r: (r.latitude - lat) ** 2 + (r.longitude - lon) ** 2)


def run() -> None:
    rows = json.loads(DATA.read_text(encoding="utf-8"))
    with Session(engine) as db:
        regions = [r for r in db.scalars(select(Region)) if getattr(r, "deleted_at", None) is None]
        if not any(r.latitude is not None for r in regions):
            raise SystemExit("No regions with coordinates found. Run `python -m app.scripts.seed` first.")

        existing = set(db.scalars(select(Branch.code).where(Branch.deleted_at.is_(None))))
        new = [row for row in rows if row["code"] not in existing]
        for row in new:
            region = pick_region(regions, row["latitude"], row["longitude"])
            db.add(Branch(
                region_id=region.id, code=row["code"], name=row["name"], name_am=row["name_am"],
                latitude=row["latitude"], longitude=row["longitude"],
                default_zoom=14, is_active=True,
            ))
        db.commit()
    print(f"Branches: {len(new)} created, {len(rows) - len(new)} already existed.")


if __name__ == "__main__":
    run()
