from datetime import date
from decimal import Decimal
from uuid import UUID, uuid4

import httpx
import pytest
from api.api.deps import get_current_user
from api.core.config import get_settings
from api.core.exceptions import AppError, UnprocessingError
from api.db import get_session
from api.db.models import (
    Economy,
    Enhancer,
    EnhancerLot,
    EnhancerType,
    Excavator,
    Finder,
    Item,
    Lot,
    LotType,
    MiningLoot,
    MiningLootType,
    Session,
    SessionLine,
    SessionLineType,
    SessionMining,
    SessionMiningSearchType,
    Tool,
    ToolLot,
    User,
)
from api.main import app
from api.services.session_line_service import get_session_line_service
from sqlalchemy import select


async def _mining_context(test_db_session):
    """Create an owned open mining session and one allowed loot item."""

    user = User(pseudo=f"bdd-lines-{uuid4().hex[:10]}", password_hash="hash")
    item = Item(name=f"BDD loot item {uuid4()}")
    test_db_session.add_all([user, item])
    await test_db_session.flush()
    test_db_session.add(
        MiningLoot(type=MiningLootType.E, resource_id=item.id)
    )
    mining_session = Session(user_id=user.id)
    mining_session.mining = SessionMining(
        clic=1,
        search_type=SessionMiningSearchType.E,
    )
    test_db_session.add(mining_session)
    await test_db_session.flush()
    return user, item, mining_session


async def test_bdd_current_session_returns_selected_enhancers_by_tool(
    test_db_session,
    monkeypatch,
):
    """Create one line per selected FIFO lot and reload the totals by socket and tool."""

    user = User(pseudo=f"bdd-enhancers-{uuid4().hex[:10]}", password_hash="hash")
    stock_session = Session(user=user, ended_at=date.today())
    finder = Item(
        name=f"Finder {uuid4()}",
        finder=Finder(ammo_burn=10),
        economy=Economy(decay=Decimal("0.1")),
    )
    excavator = Item(name=f"Excavator {uuid4()}", excavator=Excavator())
    finder_enhancer = Item(
        name=f"Finder enhancer {uuid4()}",
        img_id=42,
        enhancer=Enhancer(
            tool=Tool.FINDER, type=EnhancerType.DEPTH, socket=1, bonus=Decimal(1)
        ),
    )
    excavator_enhancer = Item(
        name=f"Excavator enhancer {uuid4()}",
        img_id=43,
        enhancer=Enhancer(
            tool=Tool.EXCAVATOR, type=EnhancerType.SPEED, socket=1, bonus=Decimal(1)
        ),
    )
    origins = [
        SessionLine(
            session=stock_session, item=item, type=SessionLineType.PRODUCED, quantity=1
        )
        for item in (
            finder,
            excavator,
            finder_enhancer,
            finder_enhancer,
            excavator_enhancer,
        )
    ]
    test_db_session.add_all(origins)
    await test_db_session.flush()
    lots = [
        Lot(
            user_id=user.id,
            type=LotType.TRANSACTION,
            origin_id=str(origin.id),
            qty=1,
            tool_lot=ToolLot(tier=1, tt=Decimal(10)) if index < 2 else None,
            enhancer_lot=EnhancerLot() if index >= 2 else None,
        )
        for index, origin in enumerate(origins)
    ]
    test_db_session.add_all(lots)
    await test_db_session.flush()

    user_id = user.id
    finder_enhancer_id = finder_enhancer.id
    enhancer_lot_ids = {lot.id for lot in lots[2:]}

    async def override_session():
        """Provide the integration transaction to each HTTP request."""

        yield test_db_session

    async def owner():
        """Authenticate the fixture's inventory owner."""

        return {"id": user_id, "role": "USER", "pseudo": user.pseudo}

    monkeypatch.setitem(app.dependency_overrides, get_session, override_session)
    monkeypatch.setitem(app.dependency_overrides, get_current_user, owner)
    prefix = get_settings().api_v1_prefix
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
        created = await client.post(
            f"{prefix}/mining/create",
            json={
                "clics": 10,
                "searchType": "E",
                "finder": [str(lots[0].id)],
                "excavators": [str(lots[1].id)],
                "finderEnhancers": {"s1": str(finder_enhancer_id)},
                "excavatorEnhancers": {"s1": str(excavator_enhancer.id)},
            },
        )
        assert created.status_code == 201, created.text
        session_id = UUID(created.json()["sessionId"])
        persisted = await test_db_session.execute(
            select(SessionLine.lot_id, SessionLine.quantity).where(
                SessionLine.session_id == session_id,
                SessionLine.type == SessionLineType.CONSUMED,
                SessionLine.lot_id.in_(enhancer_lot_ids),
            )
        )
        assert sorted(persisted.all()) == [
            (lot_id, 0) for lot_id in sorted(enhancer_lot_ids)
        ]

        service = get_session_line_service(test_db_session)
        for _ in range(2):
            await service.consume_enhancer(
                session_id=session_id,
                user_id=user_id,
                item_id=finder_enhancer_id,
                quantity=1,
            )
        test_db_session.expunge_all()
        current = await client.get(f"{prefix}/mining/current")

    assert current.status_code == 200, current.text
    data = current.json()
    assert [
        (entry["socket"], entry["item"]["imgId"], entry["quantity"])
        for entry in data["finderEnhancers"]
    ] == [(1, 42, 2)]
    assert [
        (entry["socket"], entry["item"]["imgId"], entry["quantity"])
        for entry in data["excavatorEnhancers"]
    ] == [(1, 43, 0)]


async def test_bdd_mining_produced_line_lifecycle(test_db_session):
    """Create, update, and delete a produced line in an open mining session."""

    user, item, mining_session = await _mining_context(test_db_session)
    service = get_session_line_service(test_db_session)

    line = await service.create_produced_line(
        session_id=mining_session.id,
        item_id=item.id,
        quantity=3,
        user_id=user.id,
    )
    assert line.type is SessionLineType.PRODUCED
    assert line.item_id == item.id
    assert line.lot_id is None
    assert line.quantity == 3

    updated = await service.update_produced_line_quantity(
        session_id=mining_session.id,
        session_line_id=line.id,
        quantity=8,
        user_id=user.id,
    )
    assert updated.quantity == 8

    await service.delete_produced_line(
        session_id=mining_session.id,
        session_line_id=line.id,
        user_id=user.id,
    )
    assert (
        await service.get_session_line_for_user(
            session_line_id=line.id, user_id=user.id
        )
        is None
    )


async def test_bdd_increment_produced_line_creates_and_updates_by_item(
    test_db_session,
):
    """Create a missing produced line, then increment it for the same item."""

    user, item, mining_session = await _mining_context(test_db_session)
    service = get_session_line_service(test_db_session)

    created = await service.increment_produced_line_for_item(
        session_id=mining_session.id,
        item_id=item.id,
        quantity=4,
        user_id=user.id,
    )
    incremented = await service.increment_produced_line_for_item(
        session_id=mining_session.id,
        item_id=item.id,
        quantity=3,
        user_id=user.id,
    )

    assert incremented.id == created.id
    assert incremented.item_id == item.id
    assert incremented.quantity == 7


async def test_bdd_increment_produced_line_rejects_originating_lot(
    test_db_session,
):
    """Reject an increment when a lot already originates from the line."""

    user, item, mining_session = await _mining_context(test_db_session)
    service = get_session_line_service(test_db_session)
    line = await service.create_produced_line(
        session_id=mining_session.id,
        item_id=item.id,
        quantity=2,
        user_id=user.id,
    )
    test_db_session.add(
        Lot(
            user_id=user.id,
            type=LotType.TRANSACTION,
            origin_id=str(line.id),
            qty=2,
        )
    )
    await test_db_session.flush()

    with pytest.raises(UnprocessingError, match="cannot be incremented"):
        await service.increment_produced_line_for_item(
            session_id=mining_session.id,
            item_id=item.id,
            quantity=1,
            user_id=user.id,
        )

async def test_bdd_mining_produced_line_requires_mining_loot(test_db_session):
    """Reject a produced line when its item is absent from mining loot."""

    user, _item, mining_session = await _mining_context(test_db_session)
    with pytest.raises(AppError) as error:
        await get_session_line_service(test_db_session).create_produced_line(
            session_id=mining_session.id,
            item_id=uuid4(),
            quantity=1,
            user_id=user.id,
        )

    assert error.value.status_code == 404


async def test_bdd_mining_produced_line_with_lot_cannot_be_deleted(
    test_db_session,
):
    """Reject deletion after a lot references the produced line as origin."""

    user, item, mining_session = await _mining_context(test_db_session)
    service = get_session_line_service(test_db_session)
    line = await service.create_produced_line(
        session_id=mining_session.id,
        item_id=item.id,
        quantity=1,
        user_id=user.id,
    )
    test_db_session.add(
        Lot(
            user_id=user.id,
            type=LotType.TRANSACTION,
            origin_id=str(line.id),
            qty=1,
        )
    )
    await test_db_session.flush()

    with pytest.raises(UnprocessingError) as error:
        await service.delete_produced_line(
            session_id=mining_session.id,
            session_line_id=line.id,
            user_id=user.id,
        )

    assert error.value.status_code == 409
