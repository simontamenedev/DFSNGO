"""Dev seed:  python -m scripts.seed   (run from the backend folder)

Region coordinates/bounding boxes are APPROXIMATE (good for framing a map, not
for surveying). Refine them in the Regions page.
"""

from sqlalchemy import select
from sqlalchemy.orm import Session

import app.models  # noqa: F401  (register every table)
from app.core.permissions import default_permissions
from app.core.security import hash_password
from app.database import Base, engine
from app.models import Beneficiary, Donor, Program, Region, Tenant, User
from app.models.enums import UserRole

PASSWORD = "ChangeMe123!"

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


def get_or_create(db: Session, model, where: dict, **extra):
    obj = db.scalar(select(model).filter_by(**where))
    if obj is None:
        obj = model(**where, **extra)
        db.add(obj)
        db.flush()
    return obj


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
        regions = {r[0]: seed_region(db, *r) for r in REGIONS}

        hope = get_or_create(db, Tenant, {"slug": "hope-ethiopia"}, name="Hope Ethiopia",
                             country="ET", primary_color="#1b4d3e", secondary_color="#d9c48f")
        water = get_or_create(db, Tenant, {"slug": "clearwater"}, name="Clearwater Initiative",
                              country="ET", primary_color="#0f4c81", secondary_color="#f2b134")

        def user(email, name, role, tenant=None, region=None):
            get_or_create(db, User, {"email": email}, full_name=name, role=role,
                          tenant_id=tenant.id if tenant else None,
                          region_id=region.id if region else None,
                          permissions=default_permissions(role),
                          password_hash=hash_password(PASSWORD))

        user("admin@fundra.io", "Platform Admin", UserRole.PLATFORM_ADMIN)
        user("abebe@hope.et", "Abebe Kebede", UserRole.TENANT_ADMIN, hope)
        user("sara@hope.et", "Sara Tesfaye", UserRole.FUND_MANAGER, hope)
        user("hana@hope.et", "Hana Alemu", UserRole.FIELD_OFFICER, hope, regions["OR"])
        user("auditor@hope.et", "Mulu Auditor", UserRole.AUDITOR, hope)
        user("admin@clearwater.et", "Dawit Haile", UserRole.TENANT_ADMIN, water)

        for tenant, code, name, region in [
            (hope, "FOOD-OR", "Food Aid Oromia", "OR"),
            (hope, "WASH-AM", "Clean Water Amhara", "AM"),
            (hope, "LIVE-SO", "Livelihoods Somali", "SO"),
            (water, "BORE-AF", "Borehole Rehabilitation Afar", "AF"),
        ]:
            get_or_create(db, Program, {"tenant_id": tenant.id, "code": code},
                          name=name, region_id=regions[region].id)

        # Donors: unique per (tenant, name)
        for tenant, name, kind, email in [
            (hope, "Global Relief Foundation", "org", "grants@globalrelief.example"),
            (hope, "Ministry of Agriculture", "gov", None),
            (hope, "Tigist Bekele", "individual", "tigist@example.com"),
            (water, "Blue Planet Trust", "org", "info@blueplanet.example"),
        ]:
            get_or_create(db, Donor, {"tenant_id": tenant.id, "name": name},
                          donor_type=kind, email=email)

        # Beneficiaries: unique per (tenant, external_ref)
        for tenant, ref, name, region, size, phone in [
            (hope, "HE-0001", "Almaz Worku", "Oromia", 6, "+251911000001"),
            (hope, "HE-0002", "Kebede Alemu", "Oromia", 4, "+251911000002"),
            (hope, "HE-0003", "Fatuma Ali", "Somali", 7, "+251911000003"),
            (hope, "HE-0004", "Yohannes Gebre", "Amhara", 5, "+251911000004"),
            (water, "CW-0001", "Ahmed Mohammed", "Afar", 8, "+251922000001"),
        ]:
            get_or_create(db, Beneficiary, {"tenant_id": tenant.id, "external_ref": ref},
                          full_name=name, region=region, household_size=size, phone=phone)
        db.commit()
    print(f"Seeded. Every user's password: {PASSWORD}")


if __name__ == "__main__":
    run()