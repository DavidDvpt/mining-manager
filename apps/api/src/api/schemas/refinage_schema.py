"""Requests and responses for refining operations."""

from decimal import Decimal
from uuid import UUID

from pydantic import BaseModel, Field


class CreateRefinageRequest(BaseModel):
    """Validate one stock refinement request."""

    recipe_id: UUID
    refiner_lot_id: UUID
    quantity: int = Field(gt=0)


class CreateRefinageResponse(BaseModel):
    """Return the created refinement session and produced line."""

    session_id: UUID
    session_line_id: UUID
    quantity: int
    decay: Decimal
