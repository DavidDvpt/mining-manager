"""Schemas for session-line responses."""

from decimal import Decimal
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, Field

from api.db.models import SessionLineType

from .base import ApiResponseModel
from .item_schema import ItemSummaryResponse
from .session_schema import SessionResponse


class CreateProducedSessionLineRequest(BaseModel):
    """Validate a produced mining line creation payload."""

    item_id: UUID
    quantity: int = Field(ge=0)


class UpdateProducedSessionLineRequest(BaseModel):
    """Validate a produced mining line quantity update payload."""

    quantity: int = Field(ge=0)


class ConsumeEnhancerRequest(BaseModel):
    """Validate a single-unit enhancer counter adjustment for an open mining session."""

    quantity: Literal[-1, 1] = Field(default=1)


class SessionLineResponse(ApiResponseModel):
    """Serialize a session line and relations, exposing ORM quantity as API qty."""

    id: UUID
    session_id: UUID
    item_id: UUID | None
    type: SessionLineType
    lot_id: UUID | None
    qty: int | None = Field(validation_alias="quantity")
    session: SessionResponse
    item: ItemSummaryResponse | None


class MiningProducedLineResponse(SessionLineResponse):
    """Include resource classification, unit TT and recipe availability on a produced line."""

    material_type: str | None = None
    unit_tt: Decimal | None = None
    refinable: bool = Field(description="Whether at least one recipe uses this resource.")
