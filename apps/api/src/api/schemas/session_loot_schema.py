"""Schemas for session loot."""

from decimal import Decimal
from uuid import UUID

from .base import ApiResponseModel


class SessionLootResponse(ApiResponseModel):
    """Describe an eligible loot item and its unit value."""

    id: UUID
    name: str
    img_id: int | None
    value: Decimal | None
    type: str
