"""Seed tenants and users:  python -m app.scripts.seed_users"""
from sqlalchemy.orm import Session

import app.models  # noqa: F401  (register every table)
from app.core.permissions import default_permissions
from app.core.security import hash_password
from app.database import engine
from app.models import Tenant, User
from app.models.enums import UserRole
from app.scripts.seed_common import get_or_create

PASSWORD = "12345678"  # dev only


def run() -> None:
    with Session(engine) as db:
        hope = get_or_create(db, Tenant, {"slug": "hope-ethiopia"}, name="Hope Ethiopia",
                             country="ET", primary_color="#1b4d3e", secondary_color="#d9c48f")
        water = get_or_create(db, Tenant, {"slug": "clearwater"}, name="Clearwater Initiative",
                              country="ET", primary_color="#0f4c81", secondary_color="#f2b134")

        def user(email, name, role, tenant=None):
            get_or_create(db, User, {"email": email}, full_name=name, role=role,
                          tenant_id=tenant.id if tenant else None,
                          permissions=default_permissions(role),
                          password_hash=hash_password(PASSWORD))

        user("admin@fundra.io", "Platform Admin", UserRole.PLATFORM_ADMIN)
        user("abebe@hope.et", "Abebe Kebede", UserRole.TENANT_ADMIN, hope)
        user("sara@hope.et", "Sara Tesfaye", UserRole.FUND_MANAGER, hope)
        user("auditor@hope.et", "Mulu Auditor", UserRole.AUDITOR, hope)
        user("admin@clearwater.et", "Dawit Haile", UserRole.TENANT_ADMIN, water)

        db.commit()
    print(f"Users ready. Password for newly seeded users: {PASSWORD}")


if __name__ == "__main__":
    run()