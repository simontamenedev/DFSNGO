"""Generic, whitelisted search for list endpoints.

All of these are optional and combined with AND:

  q=ali bekele                 every word must match at least one text column
  field=value                  equality; repeat the key for OR  (status=a&status=b)
  field__op=value              amount__gte=100  name__contains=ab  status__in=a,b
                               created_at__between=2026-01-01,2026-03-31  notes__isnull=true
  filter={json}                boolean tree, e.g.
                               {"or":[{"field":"amount","op":"gt","value":500},
                                      {"not":{"field":"currency","op":"eq","value":"ETB"}}]}
  sort=-created_at,name        multi-column, '-' = descending
  page=1&page_size=25

Only fields listed in SearchSpec.fields can be filtered or sorted, so nothing is exposed by accident.
A field can be any SQL expression (a joined column, a correlated count, ...).
"""
import json
import operator
import uuid
from dataclasses import dataclass
from datetime import date, datetime, timedelta, timezone
from decimal import Decimal, InvalidOperation
from typing import Any, Generic, TypeVar

from fastapi import HTTPException, Query, Request, status
from pydantic import BaseModel
from sqlalchemy import and_, func, not_, or_, select
from sqlalchemy.sql import ColumnElement

T = TypeVar("T")

RESERVED = {"q", "sort", "filter", "page", "page_size"}
OPS = {"eq", "ne", "gt", "gte", "lt", "lte", "in", "nin", "between",
       "contains", "startswith", "endswith", "isnull"}
TEXT_OPS = {"contains", "startswith", "endswith"}
CMP = {"gt": operator.gt, "gte": operator.ge, "lt": operator.lt, "lte": operator.le}
MAX_TERMS, MAX_NODES, MAX_DEPTH = 8, 50, 5


class Page(BaseModel, Generic[T]):
    items: list[T]
    total: int
    page: int
    page_size: int
    pages: int


@dataclass
class SearchSpec:
    pk: ColumnElement                       # stable tiebreaker + count
    fields: dict[str, ColumnElement]        # filterable / sortable
    text: list[ColumnElement]               # searched by ?q=
    default_sort: str = "-created_at"


class SearchQuery:
    """FastAPI dependency:  sq: Annotated[SearchQuery, Depends()]"""

    def __init__(
        self,
        request: Request,
        q: str | None = Query(None, max_length=200, description="Free text; every word must match"),
        sort: str | None = Query(None, max_length=200, description="e.g. -created_at,name"),
        filter_json: str | None = Query(None, alias="filter", max_length=4000,
                                        description="JSON boolean filter tree"),
        page: int = Query(1, ge=1),
        page_size: int = Query(25, ge=1, le=200),
    ):
        self.params = list(request.query_params.multi_items())
        self.q, self.sort, self.filter_json = q, sort, filter_json
        self.page, self.page_size = page, page_size


def _bad(msg: str) -> HTTPException:
    return HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, msg)


def _like(raw: str) -> str:
    return raw.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")


def _col(spec: SearchSpec, name: str):
    try:
        return spec.fields[name]
    except KeyError:
        raise _bad(f"Unknown field '{name}'. Allowed: {', '.join(sorted(spec.fields))}") from None


def _coerce(col, raw: str, name: str) -> Any:
    t = col.type
    try:
        enum_cls = getattr(t, "enum_class", None)
        if enum_cls is not None:
            try:
                return enum_cls(raw)
            except ValueError:
                return enum_cls[raw.upper()]
        try:
            py = t.python_type
        except NotImplementedError:
            return raw
        if py is bool:
            return raw.lower() in ("1", "true", "yes")
        if py is datetime:
            v = datetime.fromisoformat(raw)
            return v if v.tzinfo else v.replace(tzinfo=timezone.utc)
        if py is date:
            return date.fromisoformat(raw)
        if py is Decimal:
            return Decimal(raw)
        if py is uuid.UUID:
            return uuid.UUID(raw)
        return py(raw)
    except (ValueError, KeyError, TypeError, InvalidOperation):
        raise _bad(f"Invalid value {raw!r} for '{name}'") from None


def _is_text(col) -> bool:
    try:
        return col.type.python_type is str
    except NotImplementedError:
        return False


def _build(col, name: str, op: str, vals: list[str]):
    if op not in OPS:
        raise _bad(f"Unknown operator '{op}'. Allowed: {', '.join(sorted(OPS))}")
    if op == "isnull":
        flag = vals[0].lower() in ("1", "true", "yes") if vals else True
        return col.is_(None) if flag else col.is_not(None)
    if not vals or vals == [""]:
        raise _bad(f"'{name}__{op}' needs a value")
    if op in ("in", "nin"):
        c = col.in_([_coerce(col, v, name) for v in vals])
        return c if op == "in" else not_(c)
    if op == "between":
        if len(vals) != 2:
            raise _bad(f"'{name}__between' needs exactly two values: from,to")
        return and_(_build(col, name, "gte", [vals[0]]), _build(col, name, "lte", [vals[1]]))
    raw = vals[0]
    if op in TEXT_OPS:
        if not _is_text(col):
            raise _bad(f"'{name}' is not a text field; '{op}' does not apply")
        esc = _like(raw)
        pattern = {"contains": f"%{esc}%", "startswith": f"{esc}%", "endswith": f"%{esc}"}[op]
        return col.ilike(pattern, escape="\\")
    v = _coerce(col, raw, name)
    if op == "eq":
        return col == v
    if op == "ne":
        return or_(col != v, col.is_(None))
    if op == "lte" and isinstance(v, datetime) and len(raw) == 10:
        return col < v + timedelta(days=1)  # date-only upper bound means the whole day
    return CMP[op](col, v)


def _from_params(spec: SearchSpec, params: list[tuple[str, str]]) -> list:
    groups: dict[tuple[str, str], list[str]] = {}
    for key, raw in params:
        if key in RESERVED:
            continue
        if "__" in key:
            name, op = key.rsplit("__", 1)
        elif key in spec.fields:
            name, op = key, "eq"
        else:
            continue  # not a search param (e.g. tenant_id, handled by the endpoint)
        groups.setdefault((name, op), []).append(raw)
    conds = []
    for (name, op), raws in groups.items():
        col = _col(spec, name)
        if op == "eq" and len(raws) > 1:
            conds.append(_build(col, name, "in", raws))
            continue
        for raw in raws:
            vals = raw.split(",") if op in ("in", "nin", "between") else [raw]
            conds.append(_build(col, name, op, vals))
    return conds


def _tree(spec: SearchSpec, node: Any, depth: int, budget: list[int]):
    budget[0] -= 1
    if budget[0] < 0 or depth > MAX_DEPTH:
        raise _bad("Filter is too complex")
    if not isinstance(node, dict):
        raise _bad("Filter nodes must be JSON objects")
    for key, fn in (("and", and_), ("or", or_)):
        if key in node:
            kids = node[key]
            if not isinstance(kids, list) or not kids:
                raise _bad(f"'{key}' needs a non-empty list")
            return fn(*[_tree(spec, k, depth + 1, budget) for k in kids])
    if "not" in node:
        return not_(_tree(spec, node["not"], depth + 1, budget))
    name = node.get("field")
    if not isinstance(name, str):
        raise _bad("Filter leaf needs a 'field'")
    value = node.get("value")
    if isinstance(value, list):
        vals = [str(v) for v in value]
    elif value is None:
        vals = []
    else:
        vals = [str(value).lower() if isinstance(value, bool) else str(value)]
    return _build(_col(spec, name), name, node.get("op", "eq"), vals)


def apply_filters(stmt, spec: SearchSpec, sq: SearchQuery):
    """Filters only (no sort/paging); reuse it for aggregate endpoints."""
    for term in (sq.q or "").split()[:MAX_TERMS]:
        if spec.text:
            like = f"%{_like(term)}%"
            stmt = stmt.where(or_(*[c.ilike(like, escape="\\") for c in spec.text]))
    for cond in _from_params(spec, sq.params):
        stmt = stmt.where(cond)
    if sq.filter_json:
        try:
            tree = json.loads(sq.filter_json)
        except ValueError:
            raise _bad("filter must be valid JSON") from None
        stmt = stmt.where(_tree(spec, tree, 0, [MAX_NODES]))
    return stmt


def _order(spec: SearchSpec, sort: str | None) -> list:
    cols = []
    for part in (sort or spec.default_sort).split(","):
        part = part.strip()
        if not part:
            continue
        col = _col(spec, part.lstrip("-+ "))
        cols.append(col.desc() if part.startswith("-") else col.asc())
    return cols + [spec.pk]


def run_search(db, stmt, spec: SearchSpec, sq: SearchQuery):
    """Returns (rows, total). `stmt` must already be tenant-scoped and must not call order_by."""
    stmt = apply_filters(stmt, spec, sq).order_by(None)
    total = db.scalar(
        select(func.count()).select_from(stmt.with_only_columns(spec.pk).subquery())
    ) or 0
    stmt = stmt.order_by(*_order(spec, sq.sort)).limit(sq.page_size).offset((sq.page - 1) * sq.page_size)
    return db.execute(stmt).all(), total


def make_page(items: list, total: int, sq: SearchQuery) -> dict:
    return {"items": items, "total": total, "page": sq.page, "page_size": sq.page_size,
            "pages": max(1, -(-total // sq.page_size))}