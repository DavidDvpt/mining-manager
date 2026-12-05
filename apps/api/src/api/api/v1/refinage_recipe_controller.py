"""HTTP endpoints for refinage recipe catalogue data."""

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from api.api.deps import CurrentUser
from api.db import get_session
from api.db.repositories import RefinageRecipeRepository
from api.schemas import (
    CreateRefinageRequest,
    CreateRefinageResponse,
    RefinageRecipeResponse,
)
from api.schemas.refinage_schema import CreateMiningRefinageRequest
from api.services.refinage_recipe_service import RefinageRecipeService
from api.services.refinage_service import get_refinage_service

router = APIRouter(tags=["refinage"])


def get_refinage_recipe_service(
    session: Annotated[AsyncSession, Depends(get_session)],
) -> RefinageRecipeService:
    """Build the refinage recipe service for the current database session."""

    return RefinageRecipeService(RefinageRecipeRepository(session))


@router.get("/recipe/{origin_id}", response_model=list[RefinageRecipeResponse])
async def get_recipes_by_origin(
    origin_id: UUID,
    service: Annotated[RefinageRecipeService, Depends(get_refinage_recipe_service)],
):
    """Return all refinage recipes consuming the requested origin material."""

    return await service.get_by_origin(origin_id)


@router.post("/refine", response_model=CreateRefinageResponse, status_code=201)
async def create_refinement(
    payload: CreateRefinageRequest,
    current_user: CurrentUser,
    session: Annotated[AsyncSession, Depends(get_session)],
) -> CreateRefinageResponse:
    """Dispatch an authenticated refinement to the scope in its validated payload."""

    service = get_refinage_service(session)
    if isinstance(payload, CreateMiningRefinageRequest):
        refinement_session, line, decay = await service.create_mining_refinement(
            user_id=current_user["id"], recipe_id=payload.recipe_id,
            refiner_item_id=payload.refiner_item_id, quantity=payload.quantity,
            mining_session_id=payload.mining_session_id, source_line_id=payload.source_line_id,
        )
    else:
        refinement_session, line, decay = await service.create_stock_refinement(
            user_id=current_user["id"], recipe_id=payload.recipe_id,
            refiner_lot_id=payload.refiner_lot_id, quantity=payload.quantity,
        )
    return CreateRefinageResponse(
        session_id=refinement_session.id, session_line_id=line.id,
        quantity=payload.quantity, decay=decay,
    )
