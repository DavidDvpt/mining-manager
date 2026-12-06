"""Response schemas for refinage recipe endpoints."""

from uuid import UUID

from pydantic import Field

from .base import ApiResponseModel
from .item_schema import ItemSummaryResponse


class RefinageRecipeRequirementResponse(ApiResponseModel):
    """Serialize one input row for the produced material."""

    item_id: UUID = Field(validation_alias="origin")
    quantity: int


class RefinageRecipeResponse(ApiResponseModel):
    """Serialize one material transformation recipe."""

    id: UUID
    result: UUID
    origin: UUID
    quantity: int
    result_item: ItemSummaryResponse
    requirements: list[RefinageRecipeRequirementResponse] = Field(
        default_factory=list,
        validation_alias="result_requirements",
    )
