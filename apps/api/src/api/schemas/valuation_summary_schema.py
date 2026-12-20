"""Valuation summary response schemas."""

from decimal import Decimal
from uuid import UUID

from .base import ApiResponseModel


class MaterialCategoryValuationResponse(ApiResponseModel):
    id: UUID
    name: str
    quantity: int
    tt: Decimal


class ValuationProfitSummaryResponse(ApiResponseModel):
    trade: Decimal
    mining: Decimal
    running: Decimal
    returned: Decimal
    refinage: Decimal
    total: Decimal


class ValuationSummaryResponse(ApiResponseModel):
    stock: list[MaterialCategoryValuationResponse]
    profits: ValuationProfitSummaryResponse
