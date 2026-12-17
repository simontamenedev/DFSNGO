"""Seed regions:  python -m app.scripts.seed_regions

Coordinates and bounding boxes are APPROXIMATE. Refine them in the Regions page.
"""
from sqlalchemy.orm import Session

import app.models  # noqa: F401  (register every table)
from app.database import Base, engine
from app.models import Region
from app.scripts.seed_common import get_or_create

# code, name, Amharic, capital, centre lat, centre lon, (south, north, west, east), zoom
REGIONS = [
    ("AA", "Addis Ababa", "አዲስ አበባ", "Addis Ababa", 9.03, 38.74, (8.83, 9.12, 38.63, 38.93), 11),
    ("AF", "Afar", "ዓፋር", "Semera", 11.75, 41.00, (8.80, 14.50, 39.40, 42.40), 7),
    ("AM", "Amhara", "አማራ", "Bahir Dar", 11.50, 38.00, (9.20, 13.80, 35.30, 40.20), 7),
    ("BG", "Benishangul-Gumuz", "ቤንሻንጉል ጉሙዝ", "Asosa", 10.80, 35.50, (9.40, 12.70, 34.10, 36.90), 8),
    ("DD", "Dire Dawa", "ድሬዳዋ", "Dire Dawa", 9.60, 41.85, (9.40, 9.80, 41.60, 42.20), 10),
    ("GA", "Gambela", "ጋምቤላ", "Gambela", 7.90, 34.30, (6.80, 8.70, 33.00, 35.30), 8),
    ("HA", "Harari", "ሐረሪ", "Harar", 9.31, 42.15, (9.25, 9.40, 42.05, 42.25), 11),
    ("OR", "Oromia", "ኦሮሚያ", "Addis Ababa", 7.80, 39.00, (3.40, 10.60, 34.10, 43.30), 6),
    ("SI", "Sidama", "ሲዳማ", "Hawassa", 6.70, 38.50, (5.90, 7.20, 38.10, 39.30), 9),
    ("SO", "Somali", "ሶማሌ", "Jigjiga", 7.00, 44.00, (3.90, 11.00, 41.00, 48.00), 6),
    ("TI", "Tigray", "ትግራይ", "Mekelle", 13.90, 38.90, (12.20, 14.90, 36.50, 40.00), 8),
    ("CE", "Central Ethiopia", "ማዕከላዊ ኢትዮጵያ", "Hosaena", 7.70, 37.90, (7.00, 8.70, 37.20, 38.60), 8),
    ("SE", "South Ethiopia", "ደቡብ ኢትዮጵያ", "Wolaita Sodo", 5.90, 36.90, (4.30, 7.20, 35.80, 38.20), 8),
    ("SW", "South West Ethiopia", "ደቡብ ምዕራብ ኢትዮጵያ", "Bonga", 7.20, 36.10, (6.20, 8.00, 35.30, 37.20), 8),
]

def seed_region(db: Session, code, name, name_am, capital, lat, lon, box, zoom) -> Region:
    region = get_or_create(db, Region, {"code": code}, name=name)
    if region.latitude is None:  # only fill location once; never overwrite admin edits
        region.name_am, region.capital = name_am, capital
        region.latitude, region.longitude = lat, lon
        region.south_lat, region.north_lat, region.west_lon, region.east_lon = box
        region.default_zoom = zoom
    return region


def run() -> None:
    Base.metadata.create_all(engine)  # dev convenience; use Alembic in real environments
    with Session(engine) as db:
        for row in REGIONS:
            seed_region(db, *row)
        db.commit()
    print(f"Regions: {len(REGIONS)} ready.")

if __name__ == "__main__":
    run()
