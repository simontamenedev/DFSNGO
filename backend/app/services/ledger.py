from app.models import LedgerEntry


def post_entry(db, source, entry_type, currency, user, **links):
    """Adds the entry to the current transaction; the caller commits."""
    db.add(LedgerEntry(
        tenant_id=source.tenant_id, entry_type=entry_type, amount=source.amount,
        currency=currency, created_by=user.id, **links,
    ))