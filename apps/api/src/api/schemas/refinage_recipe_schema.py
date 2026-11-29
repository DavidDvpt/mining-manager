"""Response schemas for refinage recipe endpoints."""

from uuid import UUID

from .base import ApiResponseModel
from .item_schema import ItemSummaryResponse


class RefinageRecipeResponse(ApiResponseModel):
    """Serialize one material transformation recipe."""

    id: UUID
    result: UUID
    origin: UUID
    quantity: int
    result_item: ItemSummaryResponse
