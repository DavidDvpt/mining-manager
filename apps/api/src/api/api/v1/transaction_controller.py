"""HTTP endpoints for named transaction sessions."""

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from api.api.deps import CurrentUser
from api.db import get_session
from api.db.models import SessionTransactionStatus, SessionTransactionTypeDetail
from api.schemas import (
    CreateConsumedMaterialRequest,
    CreateStackableBuyRequest,
    CreateStackableSellRequest,
    CreateUnstackableBuyRequest,
    CreateUnstackableSellRequest,
    RunningTransactionResponse,
    SessionTransactionResponse,
    UpdateTransactionStatusRequest,
)
from api.schemas.session_transaction_schema import AdjustStackableStockRequest, OwnedStackableResponse
from api.services import get_lot_service, get_session_transaction_service

router = APIRouter(tags=["transactions"])


@router.get("/adjustment/items", response_model=list[OwnedStackableResponse])
async def get_adjustment_items(
    current_user: CurrentUser,
    session: Annotated[AsyncSession, Depends(get_session)],
) -> list[OwnedStackableResponse]:
    """List owned stackable items, including fully reserved stock."""
    items = await get_lot_service(session).get_owned_stackables(user_id=current_user["id"])
    return [
        OwnedStackableResponse(id=item_id, name=name, img_id=img_id)
        for item_id, name, img_id in items
    ]


@router.post("/adjustment", status_code=204)
async def adjust_stackable_stock(
    payload: AdjustStackableStockRequest,
    current_user: CurrentUser,
    session: Annotated[AsyncSession, Depends(get_session)],
) -> None:
    """Adjust an owned stackable stock total and record the difference."""
    await get_session_transaction_service(session).adjust_stackable_stock(
        user_id=current_user["id"], item_id=payload.item_id,
        quantity=payload.quantity, expected_quantity=payload.expected_quantity,
    )


@router.get("/running", response_model=list[RunningTransactionResponse])
async def get_running_transactions(
    current_user: CurrentUser,
    session: Annotated[AsyncSession, Depends(get_session)],
) -> list[RunningTransactionResponse]:
    """Return all running transaction rows owned by the authenticated user."""

    return await get_session_transaction_service(session).get_running_transactions(
        user_id=current_user["id"]
    )


@router.post("/consumed/material", response_model=SessionTransactionResponse, status_code=201)
async def create_consumed_material(
    payload: CreateConsumedMaterialRequest,
    current_user: CurrentUser,
    session: Annotated[AsyncSession, Depends(get_session)],
) -> SessionTransactionResponse:
    """Consume owned material stock for vehicle fuel or another resource use."""

    transaction_session = await get_session_transaction_service(session).create_consumed_material(
        user_id=current_user["id"],
        item_id=payload.item_id,
        quantity=payload.quantity,
    )
    transaction = transaction_session.transaction
    if transaction is None:
        raise RuntimeError("Created transaction session has no transaction")
    return SessionTransactionResponse(
        session_id=transaction_session.id,
        type=transaction.type.value,
        status=transaction.status.value if transaction.status is not None else None,
    )


@router.post("/buy/stackable", response_model=SessionTransactionResponse, status_code=201)
async def create_buy_stackable(
    payload: CreateStackableBuyRequest,
    current_user: CurrentUser,
    session: Annotated[AsyncSession, Depends(get_session)],
) -> SessionTransactionResponse:
    """Create a BUY session for a stackable item."""

    transaction_session = await get_session_transaction_service(session).create_buy_stackable(
        user_id=current_user["id"],
        quantity=payload.quantity,
        kind=payload.kind,
        type_detail=SessionTransactionTypeDetail(payload.type_detail),
        item_id=payload.item_id,
        fee=payload.fee,
        ttc=payload.ttc,
    )
    transaction = transaction_session.transaction
    if transaction is None:
        raise RuntimeError("Created transaction session has no transaction")
    return SessionTransactionResponse(
        session_id=transaction_session.id,
        type=transaction.type.value,
        status=transaction.status.value if transaction.status is not None else None,
    )


@router.post("/buy/unstackable", response_model=SessionTransactionResponse, status_code=201)
async def create_buy_unstackable(
    payload: CreateUnstackableBuyRequest,
    current_user: CurrentUser,
    session: Annotated[AsyncSession, Depends(get_session)],
) -> SessionTransactionResponse:
    """Create one or more identical BUY sessions for non-stackable lots."""

    transaction_session = await get_session_transaction_service(session).create_buy_unstackable(
        user_id=current_user["id"],
        item_id=payload.item_id,
        purchase_quantity=payload.purchase_quantity,
        tt=payload.tt,
        kind=payload.kind,
        type_detail=SessionTransactionTypeDetail(payload.type_detail),
        fee=payload.fee,
        ttc=payload.ttc,
    )
    transaction = transaction_session.transaction
    if transaction is None:
        raise RuntimeError("Created transaction session has no transaction")
    return SessionTransactionResponse(
        session_id=transaction_session.id,
        type=transaction.type.value,
        status=transaction.status.value if transaction.status is not None else None,
    )


@router.post("/sell/stackable", response_model=SessionTransactionResponse, status_code=201)
async def create_sell_stackable(
    payload: CreateStackableSellRequest,
    current_user: CurrentUser,
    session: Annotated[AsyncSession, Depends(get_session)],
) -> SessionTransactionResponse:
    """Create a SELL session for a stackable item."""

    transaction_session = await get_session_transaction_service(session).create_sell_stackable(
        user_id=current_user["id"],
        item_id=payload.item_id,
        quantity=payload.quantity,
        tt=payload.tt,
        fee=payload.fee,
        ttc=payload.ttc,
        **({"type_detail": SessionTransactionTypeDetail(payload.type_detail)}
           if payload.type_detail is not None else {}),
        **({"sold": True} if payload.status == "SOLDED" else {}),
    )
    transaction = transaction_session.transaction
    if transaction is None:
        raise RuntimeError("Created transaction session has no transaction")
    return SessionTransactionResponse(
        session_id=transaction_session.id,
        type=transaction.type.value,
        status=transaction.status.value if transaction.status is not None else None,
    )


@router.post("/sell/unstackable", response_model=SessionTransactionResponse, status_code=201)
async def create_sell_unstackable(
    payload: CreateUnstackableSellRequest,
    current_user: CurrentUser,
    session: Annotated[AsyncSession, Depends(get_session)],
) -> SessionTransactionResponse:
    """Create a SELL session for one owned unstackable lot."""

    transaction_session = await get_session_transaction_service(session).create_sell_unstackable(
        user_id=current_user["id"],
        lot_id=payload.lot_id,
        tt=payload.tt,
        fee=payload.fee,
        ttc=payload.ttc,
        **({"type_detail": SessionTransactionTypeDetail(payload.type_detail)}
           if payload.type_detail is not None else {}),
    )
    transaction = transaction_session.transaction
    if transaction is None:
        raise RuntimeError("Created transaction session has no transaction")
    return SessionTransactionResponse(
        session_id=transaction_session.id,
        type=transaction.type.value,
        status=transaction.status.value if transaction.status is not None else None,
    )


@router.patch("/{session_id}/status", response_model=SessionTransactionResponse)
async def update_transaction_status(
    session_id: UUID,
    payload: UpdateTransactionStatusRequest,
    current_user: CurrentUser,
    session: Annotated[AsyncSession, Depends(get_session)],
) -> SessionTransactionResponse:
    """Set the status of an owned running SELL transaction session."""

    transaction = await get_session_transaction_service(session).patch_status(
        user_id=current_user["id"],
        session_id=session_id,
        status=SessionTransactionStatus(payload.status),
    )
    return SessionTransactionResponse(
        session_id=transaction.session_id,
        type=transaction.type.value,
        status=transaction.status.value if transaction.status is not None else None,
    )
