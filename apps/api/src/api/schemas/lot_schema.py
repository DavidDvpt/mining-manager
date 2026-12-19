"""Schemas for FIFO lot responses."""

from datetime import datetime
from decimal import Decimal
from uuid import UUID

from pydantic import BaseModel, Field

from .base import ApiResponseModel
from .item_schema import ItemSummaryResponse
from .session_line_schema import SessionLineResponse


class LotResponse(ApiResponseModel):
    """Serialized FIFO lot with its session-line origin."""

    id: UUID
    user_id: UUID
    type: str
    origin: SessionLineResponse
    qty: int
    final_valuation: Decimal
    reserved: int
    created_at: datetime
    updated_at: datetime | None
    is_active: bool


class ItemStockResponse(ApiResponseModel):
    """Total owned and reserved active quantities for one item."""

    total_quantity: int
    reserved_quantity: int


class LotCollectionResponse(ApiResponseModel):
    """Serialized item inventory with FIFO lots and aggregate quantity."""

    item: ItemSummaryResponse
    lots: list[LotResponse]
    total_quantity: int


class ToolLotResponse[TItem: ApiResponseModel](ApiResponseModel):
    """Serialized tool lot with its endpoint-specific catalogue item."""

    id: UUID
    user_id: UUID
    type: str
    item: TItem
    qty: int
    final_valuation: Decimal
    reserved: int
    tier: int | None
    tt: Decimal | None
    purchase_tt: Decimal | None = None
    purchase_ttc: Decimal | None = None
    is_default: bool
    created_at: datetime
    updated_at: datetime | None
    is_active: bool


class UnstackableLotResponse(ToolLotResponse[ItemSummaryResponse]):
    """Serialized unstackable lot with specialized item attributes."""

    purchase_markup_percent: Decimal | None = None
    purchase_markup_ped: Decimal | None = None


class UpdateUnstackableLotRequest(BaseModel):
    """Payload for changing the mutable attributes of an owned tool lot."""

    tier: int | None = Field(default=None, ge=0, le=10)
    tt: Decimal | None = Field(default=None, ge=0)
