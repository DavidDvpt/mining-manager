"""Shared serialization helpers for catalogue controllers."""

from typing import TypeVar
from uuid import UUID

from pydantic import BaseModel

from api.db.models import Lot
from api.entities import ItemEntity

TDetails = TypeVar("TDetails")
TLotResponse = TypeVar("TLotResponse", bound=BaseModel)


def serialize_tool_lots(
    inventory: dict[UUID, list[tuple[Lot, ItemEntity[TDetails]]]],
    *,
    lot_response_model: type[TLotResponse],
    item_response_model: type[BaseModel],
) -> dict[UUID, list[TLotResponse]]:
    """Serialize tool lot inventory grouped by catalogue item ID."""

    return {
        item_id: [
            lot_response_model(
                id=lot.id,
                user_id=lot.user_id,
                type=lot.type.value,
                item=item_response_model.model_validate(item),
                qty=lot.qty,
                final_valuation=lot.final_valuation,
                reserved=lot.reserved,
                tier=lot.tool_lot.tier,
                tt=lot.tool_lot.tt,
                is_default=lot.tool_lot.is_default,
                created_at=lot.created_at,
                updated_at=lot.updated_at,
                is_active=lot.is_active,
            )
            for lot, item in lots
        ]
        for item_id, lots in inventory.items()
    }
