"""Authentication dependencies for cookie users."""

from typing import Annotated
from uuid import UUID

from fastapi import Depends, Request
from jwt import ExpiredSignatureError, InvalidTokenError

from api.core.config import get_settings
from api.core.exceptions import AppError
from api.services.jwt_service import decode_token

ACCESS_TOKEN_COOKIE = "access_token"
REFRESH_TOKEN_COOKIE = "refresh_token"


def _decode(token: str) -> dict:
    """Decode an access token, mapping JWT failures to 401 responses."""

    try:
        return decode_token(secret=get_settings().jwt_access_secret, token=token)
    except ExpiredSignatureError:
        raise AppError(401, "Expired JWT token") from None
    except InvalidTokenError:
        raise AppError(401, "Unauthorized") from None


def get_current_user(request: Request) -> dict:
    """Return the authenticated user payload from the access-token cookie."""

    token = request.cookies.get(ACCESS_TOKEN_COOKIE)
    if not token:
        raise AppError(401, "Unauthorized")
    payload = _decode(token)
    try:
        return {**payload, "id": UUID(str(payload["sub"]))}
    except (KeyError, ValueError):
        raise AppError(401, "Unauthorized") from None


CurrentUser = Annotated[dict, Depends(get_current_user)]
