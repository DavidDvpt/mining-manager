"""HTTP endpoints for lot management."""

from decimal import Decimal
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from api.api.deps import CurrentUser
from api.core.exceptions import AppError
from api.db import get_session
from api.entities.lot_valuation import LotValuation
from api.schemas import (
    ItemStockResponse,
    ItemSummaryResponse,
    LotCollectionResponse,
    LotResponse,
    UnstackableLotResponse,
    UpdateUnstackableLotRequest,
)
from api.services import get_lot_service

router = APIRouter(tags=["lots"])


@router.get(
    "/unstackable/item/{item_id}",
    response_model=list[UnstackableLotResponse],
)
async def get_unstackable_lots_for_item(
    item_id: UUID,
    current_user: CurrentUser,
    session: Annotated[AsyncSession, Depends(get_session)],
) -> list[UnstackableLotResponse]:
    """Return detailed available lots for one unstackable catalogue item."""

    service = get_lot_service(session)
    lots = await service.get_unstackable_lots_for_item(
        user_id=current_user["id"],
        item_id=item_id,
    )
    prices = await service.get_purchase_valuations(
        user_id=current_user["id"], lot_ids=[lot.id for lot in lots]
    )
    response = []
    for lot in lots:
        if lot.origin is None or lot.origin.item is None or lot.tool_lot is None:
            continue
        price = prices.get(lot.id, LotValuation(Decimal(0), Decimal(0)))
        item = lot.origin.item
        percent, ped = price.display_markup(item)
        tt = lot.tool_lot.tt
        if tt is None and item.economy is not None:
            tt = item.economy.tt
        response.append(UnstackableLotResponse(
            id=lot.id,
            user_id=lot.user_id,
            type=lot.type.value,
            item=ItemSummaryResponse.model_validate(item),
            qty=lot.qty,
            final_valuation=lot.final_valuation,
            reserved=lot.reserved,
            tier=lot.tool_lot.tier,
            tt=tt,
            purchase_tt=price.purchase_tt if lot.id in prices else None,
            purchase_ttc=price.purchase_ttc if lot.id in prices else None,
            purchase_markup_percent=percent,
            purchase_markup_ped=ped,
            is_default=lot.tool_lot.is_default,
            created_at=lot.created_at,
            updated_at=lot.updated_at,
            is_active=lot.is_active,
        ))
    return response


@router.get("/unstackable/{lot_id}", response_model=UnstackableLotResponse)
async def get_unstackable_lot(
    lot_id: UUID,
    current_user: CurrentUser,
    session: Annotated[AsyncSession, Depends(get_session)],
) -> UnstackableLotResponse:
    """Return an owned unstackable lot with its item-specific attributes."""

    lot = await get_lot_service(session).get_unstackable_lot(
        user_id=current_user["id"],
        lot_id=lot_id,
    )
    origin = lot.origin
    if origin is None or origin.item is None:
        raise AppError(404, "Item not found")
    item = origin.item
    tool_lot = lot.tool_lot
    return UnstackableLotResponse(
        id=lot.id,
        user_id=lot.user_id,
        type=lot.type.value,
        item=ItemSummaryResponse.model_validate(item),
        qty=lot.qty,
        final_valuation=lot.final_valuation,
        reserved=lot.reserved,
        tier=tool_lot.tier if tool_lot is not None else None,
        tt=tool_lot.tt if tool_lot is not None else None,
        is_default=getattr(tool_lot, "is_default", False),
        created_at=lot.created_at,
        updated_at=lot.updated_at,
        is_active=lot.is_active,
    )


@router.put("/unstackable/{lot_id}/default", response_model=UnstackableLotResponse)
async def set_default_tool_lot(
    lot_id: UUID,
    current_user: CurrentUser,
    session: Annotated[AsyncSession, Depends(get_session)],
) -> UnstackableLotResponse:
    """Set an owned finder, excavator, or refiner lot as the user's default."""

    lot = await get_lot_service(session).set_default_tool_lot(
        user_id=current_user["id"], lot_id=lot_id
    )
    if lot.origin is None or lot.origin.item is None or lot.tool_lot is None:
        raise AppError(404, "Tool lot not found")
    return UnstackableLotResponse(
        id=lot.id,
        user_id=lot.user_id,
        type=lot.type.value,
        item=ItemSummaryResponse.model_validate(lot.origin.item),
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


@router.put("/unstackable/{lot_id}", response_model=UnstackableLotResponse)
async def update_unstackable_lot(
    lot_id: UUID,
    payload: UpdateUnstackableLotRequest,
    current_user: CurrentUser,
    session: Annotated[AsyncSession, Depends(get_session)],
) -> UnstackableLotResponse:
    """Update TT for a tool lot and tier for finder or excavator lots."""

    lot = await get_lot_service(session).update_unstackable_lot(
        user_id=current_user["id"],
        lot_id=lot_id,
        tier=payload.tier,
        tt=payload.tt,
    )
    if lot.origin is None or lot.origin.item is None or lot.tool_lot is None:
        raise AppError(404, "Tool lot not found")
    return UnstackableLotResponse(
        id=lot.id,
        user_id=lot.user_id,
        type=lot.type.value,
        item=ItemSummaryResponse.model_validate(lot.origin.item),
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


@router.get("/item/{item_id}/stock", response_model=ItemStockResponse)
async def get_item_stock(
    item_id: UUID,
    current_user: CurrentUser,
    session: Annotated[AsyncSession, Depends(get_session)],
) -> ItemStockResponse:
    """Return total and reserved stock for the authenticated owner."""

    total, reserved = await get_lot_service(session).get_stock_quantities(
        user_id=current_user["id"], item_id=item_id
    )
    return ItemStockResponse(total_quantity=total, reserved_quantity=reserved)


@router.get("", response_model=LotCollectionResponse, include_in_schema=False)
@router.get("/{item_id}", response_model=LotCollectionResponse)
async def get_inventory_lots(
    item_id: UUID,
    current_user: CurrentUser,
    session: Annotated[AsyncSession, Depends(get_session)],
) -> LotCollectionResponse:
    """Return the connected user's active FIFO lots for a stackable item."""

    item, lots, total_quantity = await get_lot_service(session).get_fifo_lots(
        user_id=current_user["id"],
        item_id=item_id,
    )
    return LotCollectionResponse(
        item=ItemSummaryResponse.model_validate(item),
        lots=[LotResponse.model_validate(lot) for lot in lots],
        total_quantity=total_quantity,
    )
