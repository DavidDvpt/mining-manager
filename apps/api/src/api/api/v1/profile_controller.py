"""HTTP endpoints for the authenticated user's profile."""

from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from api.api.deps import CurrentUser
from api.core.exceptions import AppError
from api.db import get_session
from api.schemas.auth_schema import ProfileResponse, ProfileUpdateRequest
from api.services.profile_service import ProfileService

router = APIRouter(tags=["profile"])
DbSession = Annotated[AsyncSession, Depends(get_session)]


@router.get("", response_model=ProfileResponse)
async def profile(current_user: CurrentUser, session: DbSession) -> dict:
    """Return the authenticated user's profile or a 404 if missing."""
    result = await ProfileService(session).get(current_user["id"])
    if result is None:
        raise AppError(404, "Profile not found")
    return result


@router.patch("", response_model=ProfileResponse)
async def update_profile(
    payload: ProfileUpdateRequest, current_user: CurrentUser, session: DbSession
) -> dict:
    """Update supplied tracker preferences for the authenticated user's profile."""
    result = await ProfileService(session).update(
        current_user["id"], payload.model_dump(exclude_unset=True)
    )
    if result is None:
        raise AppError(404, "Profile not found")
    return result
