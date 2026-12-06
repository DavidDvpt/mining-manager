"""Session loot catalogue endpoints."""

from typing import Annotated, Literal

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from api.api.deps import CurrentUser
from api.db import get_session
from api.schemas import SessionLootResponse
from api.services.session_loot_service import get_session_loot_service

router = APIRouter(tags=["loot"])


@router.get("/mining", response_model=list[SessionLootResponse])
async def list_mining_loot(
    search_type: Literal["E", "O", "OE"],
    current_user: CurrentUser,
    session: Annotated[AsyncSession, Depends(get_session)],
) -> list[SessionLootResponse]:
    """Return distinct matching mining loot and pick-ups for the chosen search type."""

    items = await get_session_loot_service(session).list_items(search_type=search_type)
    return [
        SessionLootResponse(
            id=item.id,
            name=item.name,
            img_id=item.img_id,
            type=kind,
            value=item.economy.tt if item.economy else None,
        )
        for item, kind in items
    ]
