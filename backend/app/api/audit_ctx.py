from fastapi import Request

from app.api.deps import DB, CurrentUser


def bind_audit_context(request: Request, db: DB, user: CurrentUser) -> None:
    """Tell the audit listener who is acting. Stored on the Session, so it is
    visible to the flush hook no matter which thread runs the endpoint.

    Add to every authenticated router:  APIRouter(..., dependencies=[Depends(bind_audit_context)])
    (behind a proxy run uvicorn with --proxy-headers so client.host is the real IP).
    """
    db.info["audit"] = {
        "user_id": user.id,
        "tenant_id": user.tenant_id,
        "ip": request.client.host if request.client else None,
        "user_agent": (request.headers.get("user-agent") or "")[:500] or None,
    }