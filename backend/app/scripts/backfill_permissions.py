"""One-off:  python -m scripts.backfill_permissions   (run from the backend folder)

Gives EXISTING users the role defaults for the modules added with donors / beneficiaries /
contributions / allocations / disbursements / ledger. Stored permissions are the source of
truth, so without this existing non-admins get 403 on every new endpoint.
Only the new modules are touched; anything already stored is left alone. Safe to re-run.
"""
from sqlalchemy import select
from sqlalchemy.orm import Session

import app.models  # noqa: F401  (register every table)
from app.core.permissions import NEW_MODULES, default_permissions
from app.database import engine
from app.models import User


def backfill(db: Session) -> int:
    changed = 0
    for user in db.scalars(select(User).where(User.deleted_at.is_(None))):
        current = dict(user.permissions or {})
        defaults = default_permissions(user.role)
        missing = {m: defaults[m] for m in NEW_MODULES if m in defaults and m not in current}
        if missing:
            user.permissions = {**current, **missing}  # new dict so SQLAlchemy sees it and audits it
            changed += 1
    db.commit()
    return changed


if __name__ == "__main__":
    with Session(engine) as db:
        print(f"Updated {backfill(db)} users")