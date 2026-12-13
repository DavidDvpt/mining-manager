"""Schemas for session responses."""

from datetime import datetime
from uuid import UUID

from .base import ApiResponseModel


class SessionResponse(ApiResponseModel):
    """Serialized session data."""

    id: UUID
    user_id: UUID
    started_at: datetime
    ended_at: datetime | None
