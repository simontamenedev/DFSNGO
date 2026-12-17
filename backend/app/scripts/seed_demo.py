"""Seed demo programs, donors and beneficiaries:  python -m app.scripts.seed_demo

Run after seed_regions and seed_users.
"""
from sqlalchemy import select
from sqlalchemy.orm import Session

import app.models  # noqa: F401  (register every table)
from app.database import engine
from app.models import Beneficiary, Donor, Program, Region, Tenant
from app.scripts.seed_common import get_or_create


def run() -> None:
    with Session(engine) as db:
        regions = {r.code: r for r in db.scalars(select(Region))}
        tenants = {t.slug: t for t in db.scalars(select(Tenant))}
        hope, water = tenants["hope-ethiopia"], tenants["clearwater"]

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
    print("Demo data ready.")

if __name__ == "__main__":
    run()
