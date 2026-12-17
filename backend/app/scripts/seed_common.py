"""Shared helpers for the seed scripts."""
from sqlalchemy import select
from sqlalchemy.orm import Session

def get_or_create(db: Session, model, where: dict, **extra):
    obj = db.scalar(select(model).filter_by(**where))
    if obj is None:
        obj = model(**where, **extra)
        db.add(obj)
        db.flush()
    return obj
