"""Requests and responses for refining operations."""

from decimal import Decimal
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class RefinageRequest(BaseModel):
    """Validate the recipe and positive click count shared by both scopes."""

    model_config = ConfigDict(extra="forbid")
    recipe_id: UUID
    quantity: int = Field(gt=0)


class CreateStockRefinageRequest(RefinageRequest):
    """Accept an inventory refiner, including legacy requests without a scope."""

    scope: Literal["stock"] = "stock"
    refiner_lot_id: UUID


class CreateMiningRefinageRequest(RefinageRequest):
    """Require the mining session, its source line and the selected refiner lot."""

    scope: Literal["mining"]
    mining_session_id: UUID
    source_line_id: UUID
    refiner_lot_id: UUID


type CreateRefinageRequest = CreateStockRefinageRequest | CreateMiningRefinageRequest


class CreateRefinageResponse(BaseModel):
    """Return the owning session, produced line, click count and refiner decay."""

    session_id: UUID
    session_line_id: UUID
    quantity: int
    decay: Decimal
