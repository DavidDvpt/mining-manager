"""HTTP endpoint for mining session creation."""

from decimal import Decimal
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from api.api.deps import CurrentUser
from api.db import get_session
from api.db.models import Lot, Tool
from api.entities.lot_valuation import LotValuation
from api.schemas import (
    CloseMiningSessionRequest,
    ConsumeEnhancerRequest,
    CreateMiningSessionRequest,
    CreateMiningSessionResponse,
    CurrentMiningSessionResponse,
    EnhancerDetailsResponse,
    ItemSummaryResponse,
    MiningEnhancerResponse,
    MiningEnhancerUsageResponse,
    MiningSessionCostResponse,
    SessionResponse,
    UnstackableLotResponse,
)
from api.schemas.mining_session_schema import (
    ConsumedMiningLineResponse,
    MiningSessionListResponse,
)
from api.services import MiningSessionCreation, get_session_mining_service
from api.services.mining_enhancer_service import MiningEnhancerUsage

router = APIRouter(tags=["mining sessions"])


def _serialize_tool_lot(
    lot: Lot, price: LotValuation | None = None
) -> UnstackableLotResponse:
    """Serialize an owned tool lot, with its purchase markup when a price is given."""

    if lot.origin is None or lot.origin.item is None or lot.tool_lot is None:
        raise RuntimeError("Mining tool lot is missing its item details")
    percent, ped = price.display_markup(lot.origin.item) if price is not None else (None, None)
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
        purchase_tt=price.purchase_tt if price is not None else None,
        purchase_ttc=price.purchase_ttc if price is not None else None,
        purchase_markup_percent=percent,
        purchase_markup_ped=ped,
        is_default=lot.tool_lot.is_default,
        created_at=lot.created_at,
        updated_at=lot.updated_at,
        is_active=lot.is_active,
    )


def _serialize_enhancer(entry: MiningEnhancerUsage) -> MiningEnhancerResponse:
    """Serialize one selected enhancer with its catalogue details and stock."""
    return MiningEnhancerResponse(
        socket=entry.item.enhancer.socket,
        item=ItemSummaryResponse.model_validate(entry.item),
        enhancer=EnhancerDetailsResponse.model_validate(entry.item.enhancer),
        stock=entry.stock,
        used=entry.used,
    )


def _serialize_enhancer_usage(entry: MiningEnhancerUsage) -> MiningEnhancerUsageResponse:
    """Serialize a selected socket with its item, live stock and usage counter."""
    return MiningEnhancerUsageResponse(
        socket=entry.item.enhancer.socket,
        item=ItemSummaryResponse.model_validate(entry.item),
        quantity=entry.used,
        stock=entry.stock,
        unit_tt=entry.unit_tt,
        unit_ttc=entry.unit_ttc,
    )


@router.get("/sessions", response_model=list[MiningSessionListResponse])
async def list_mining_sessions(
    current_user: CurrentUser,
    session: Annotated[AsyncSession, Depends(get_session)],
) -> list[MiningSessionListResponse]:
    """Return the authenticated user's mining sessions and their financial summaries."""
    summaries = await get_session_mining_service(session).list_sessions(
        user_id=current_user["id"]
    )
    return [
        MiningSessionListResponse(
            **SessionResponse.model_validate(entry.pop("session")).model_dump(),
            **entry,
        )
        for entry in summaries
    ]


@router.get("/current", response_model=CurrentMiningSessionResponse | None)
async def get_current_mining_session(
    current_user: CurrentUser,
    session: Annotated[AsyncSession, Depends(get_session)],
) -> CurrentMiningSessionResponse | None:
    """Return open equipment, consumed lines and costs for the authenticated user."""

    current = await get_session_mining_service(session).get_open_session(
        user_id=current_user["id"]
    )
    if current is None:
        return None

    def serialize_tools(lots: list[Lot]) -> list[UnstackableLotResponse]:
        """Serialize tools with the purchase price already loaded with the session."""
        no_price = LotValuation(Decimal(0), Decimal(0))
        return [
            _serialize_tool_lot(lot, current.purchase_prices.get(lot.id, no_price))
            for lot in lots
        ]

    return CurrentMiningSessionResponse(
        **SessionResponse.model_validate(current.session).model_dump(),
        clics=current.clics,
        probe_cost_tt=current.session.mining.probe_cost_tt,
        search_type=current.session.mining.search_type,
        finder=serialize_tools(current.finders),
        finder_tier=current.finder_tier,
        excavators=serialize_tools(current.excavators),
        excavator_line_ids=current.excavator_line_ids,
        finder_amplifiers=serialize_tools(current.finder_amplifiers),
        finder_enhancers=[
            _serialize_enhancer_usage(entry) for entry in current.finder_enhancers
        ],
        excavator_enhancers=[
            _serialize_enhancer_usage(entry) for entry in current.excavator_enhancers
        ],
        consumed_lines=[
            ConsumedMiningLineResponse.model_validate(line) for line in current.consumed_lines
        ],
        cost=MiningSessionCostResponse(tt=current.total_tt, ttc=current.total_ttc),
    )


@router.post("/create", response_model=CreateMiningSessionResponse, status_code=201)
async def create_mining_session(
    payload: CreateMiningSessionRequest,
    current_user: CurrentUser,
    session: Annotated[AsyncSession, Depends(get_session)],
) -> CreateMiningSessionResponse:
    """Create an owned mining session with validated cost lines."""

    creation: MiningSessionCreation = await get_session_mining_service(session).create(
        user_id=current_user["id"],
        clic=payload.clics,
        zone_id=payload.session_zone,
        search_type=payload.search_type,
        finders=payload.finder,
        excavators=payload.excavators,
        finder_amplifiers=payload.finder_amplifiers,
        finder_enhancers=payload.finder_enhancers,
        excavator_enhancers=payload.excavator_enhancers,
    )
    return CreateMiningSessionResponse(
        session_id=creation.session.id,
        probe_cost_tt=creation.session.mining.probe_cost_tt,
        finder=[_serialize_tool_lot(lot) for lot in creation.finders],
        excavators=[_serialize_tool_lot(lot) for lot in creation.excavators],
        finderAmplifiers=[
            _serialize_tool_lot(lot) for lot in creation.finder_amplifiers
        ],
        finderEnhancers=[
            _serialize_enhancer(entry) for entry in creation.enhancers
            if entry.item.enhancer.tool is Tool.FINDER
        ],
        excavatorEnhancers=[
            _serialize_enhancer(entry) for entry in creation.enhancers
            if entry.item.enhancer.tool is Tool.EXCAVATOR
        ],
        cost=MiningSessionCostResponse(
            tt=creation.total_tt,
            ttc=creation.total_ttc,
        ),
    )


@router.patch("/{session_id}/close", response_model=SessionResponse)
async def close_mining_session(
    session_id: UUID,
    payload: CloseMiningSessionRequest,
    current_user: CurrentUser,
    session: Annotated[AsyncSession, Depends(get_session)],
) -> SessionResponse:
    """Settle recorded mining usage, final excavator decay and produced quantities."""

    tool_lines = payload.finders + payload.excavators + payload.amplifiers
    mining_session = await get_session_mining_service(session).close(
        user_id=current_user["id"],
        session_id=session_id,
        tool_decays={line.line_id: line.decay for line in tool_lines},
        amplifier_tts={
            line.line_id: line.tt
            for line in payload.amplifiers
            if line.tt is not None
        },
        produced_quantities={
            line.line_id: line.quantity for line in payload.produced
        },
        enhancer_quantities={
            entry.item_id: entry.quantity for entry in payload.enhancers
        },
    )
    return SessionResponse.model_validate(mining_session)



@router.post(
    "/{session_id}/enhancers/{item_id}/consume",
    response_model=MiningEnhancerUsageResponse,
    status_code=201,
)
async def consume_enhancer(
    session_id: UUID,
    item_id: UUID,
    payload: ConsumeEnhancerRequest,
    current_user: CurrentUser,
    session: Annotated[AsyncSession, Depends(get_session)],
) -> MiningEnhancerUsageResponse:
    """Adjust the owned session draft by the requested single unit."""
    entry = await get_session_mining_service(session).increment_enhancer(
        session_id=session_id, user_id=current_user["id"], item_id=item_id, delta=payload.quantity
    )
    return _serialize_enhancer_usage(entry)
