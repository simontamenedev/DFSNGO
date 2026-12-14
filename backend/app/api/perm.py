from fastapi import HTTPException, status

from app.api.deps import CurrentUser
from app.core.permissions import has_permission
from app.models import User


def require_permission(module: str, action: str):
    """Dependency factory: `Depends(require_permission("regions", "create"))`."""

    def dep(user: CurrentUser) -> User:
        if not has_permission(user, module, action):
            raise HTTPException(status.HTTP_403_FORBIDDEN, f"Missing permission: {module}.{action}")
        return user

    return dep