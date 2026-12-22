import asyncio
from datetime import date, datetime, timedelta, timezone
from decimal import Decimal
from uuid import UUID, uuid4

import httpx
import pytest
from sqlalchemy import delete, select, update
from sqlalchemy.ext.asyncio import async_sessionmaker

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
    FinderAmplifier,
    Item,
    Lot,
    LotType,
    Session,
    SessionLine,
    SessionLineDecay,
    SessionLineType,
    SessionLoot,
    SessionLootType,
    SessionMining,
    SessionMiningSearchType,
    Tool,
    ToolLot,
    User,
)
from api.main import app
from api.services import get_claim_service
from api.services.session_line_service import get_session_line_service
from api.services.session_transaction_service import get_session_transaction_service


async def _assert_update_accepted(test_db_session, statement):
    """Run an UPDATE in a savepoint, check the database accepts it, then roll it back."""
    savepoint = await test_db_session.begin_nested()
    result = await test_db_session.execute(statement)
    assert result.rowcount == 1
    await savepoint.rollback()


async def _mining_context(test_db_session):
    """Create an owned open mining session and one allowed loot item."""

    user = User(pseudo=f"bdd-lines-{uuid4().hex[:10]}", password_hash="hash")
    item = Item(name=f"BDD loot item {uuid4()}")
    test_db_session.add_all([user, item])
    await test_db_session.flush()
    test_db_session.add(
        SessionLoot(type=SessionLootType.E, resource_id=item.id)
    )
    mining_session = Session(user_id=user.id)
    mining_session.mining = SessionMining(
        probe_cost_tt=0,
        clic=1,
        search_type=SessionMiningSearchType.E,
    )
    test_db_session.add(mining_session)
    await test_db_session.flush()
    return user, item, mining_session


async def test_bdd_mining_reserves_enhancers_fifo_and_consumes_them_at_close(
    test_db_session,
    monkeypatch,
):
    """Persist enhancer selections, reserve by FIFO, and debit the exact lots at close."""

    user = User(pseudo=f"bdd-enhancers-{uuid4().hex[:10]}", password_hash="hash")
    stock_session = Session(user=user, ended_at=date.today())
    finder = Item(
        name=f"Finder {uuid4()} (L)",
        finder=Finder(ammo_burn=10),
        economy=Economy(decay=Decimal("0.1")),
    )
    excavator = Item(name=f"Excavator {uuid4()} (L)", excavator=Excavator())
    amplifier = Item(
        name=f"Amplifier {uuid4()} (L)",
        finder_amplifier=FinderAmplifier(),
        economy=Economy(decay=Decimal(4)),
    )
    finder_enhancer = Item(
        name=f"Finder enhancer {uuid4()}",
        img_id=42,
        economy=Economy(tt=Decimal("0.5")),
        enhancer=Enhancer(
            tool=Tool.FINDER, type=EnhancerType.DEPTH, socket=1, bonus=Decimal(1)
        ),
    )
    excavator_enhancer = Item(
        name=f"Excavator enhancer {uuid4()}",
        img_id=43,
        economy=Economy(tt=Decimal("0.5")),
        enhancer=Enhancer(
            tool=Tool.EXCAVATOR, type=EnhancerType.SPEED, socket=1, bonus=Decimal(1)
        ),
    )
    tool_tts = [Decimal(10), Decimal("0.4"), Decimal(10), Decimal(63), Decimal(63), Decimal(63)]
    origins = [
        SessionLine(
            session=stock_session, item=item, type=SessionLineType.PRODUCED, quantity=1
        )
        for item in (
            finder,
            finder,
            excavator,
            amplifier,
            amplifier,
            amplifier,
            finder_enhancer,
            finder_enhancer,
            excavator_enhancer,
        )
    ]
    test_db_session.add_all(origins)
    await test_db_session.flush()
    created_at = datetime.now(timezone.utc)
    lots = [
        Lot(
            user_id=user.id,
            type=LotType.TRANSACTION,
            origin_id=str(origin.id),
            qty=1,
            created_at=created_at + timedelta(seconds=index),
            tool_lot=ToolLot(tier=1, tt=tool_tts[index]) if index < len(tool_tts) else None,
            enhancer_lot=EnhancerLot() if index >= len(tool_tts) else None,
        )
        for index, origin in enumerate(origins)
    ]
    test_db_session.add_all(lots)
    await test_db_session.flush()

    user_id, pseudo = user.id, user.pseudo
    finder_enhancer_id = finder_enhancer.id
    excavator_enhancer_id = excavator_enhancer.id
    tool_ids = [lot.id for lot in lots[:len(tool_tts)]]
    enhancer_lot_ids = [lot.id for lot in lots[len(tool_tts):]]

    async def override_session():
        """Provide the integration transaction to each HTTP request."""

        yield test_db_session

    async def owner():
        """Authenticate the fixture's inventory owner."""

        return {"id": user_id, "role": "USER", "pseudo": pseudo}

    monkeypatch.setitem(app.dependency_overrides, get_session, override_session)
    monkeypatch.setitem(app.dependency_overrides, get_current_user, owner)
    prefix = get_settings().api_v1_prefix
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
        created = await client.post(
            f"{prefix}/mining/create",
            json={
                "clics": 16,
                "searchType": "E",
                "finder": [str(lot_id) for lot_id in tool_ids[:2]],
                "excavators": [str(tool_ids[2])],
                "finderAmplifiers": [str(lot_id) for lot_id in tool_ids[3:]],
                "finderEnhancers": {"s1": str(finder_enhancer_id)},
                "excavatorEnhancers": {"s1": str(excavator_enhancer_id)},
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
        assert dict(persisted.all()) == {enhancer_lot_ids[0]: 0, enhancer_lot_ids[2]: 0}
        assert [entry["id"] for entry in created.json()["finderAmplifiers"]] == [
            str(lot_id) for lot_id in tool_ids[3:5]
        ]

        tool_lines = (await test_db_session.execute(
            select(SessionLine.lot_id, SessionLine.id, SessionLineDecay.decay_tt)
            .join(SessionLine.decay)
            .where(SessionLine.session_id == session_id)
        )).all()
        assert {lot_id: decay for lot_id, _, decay in tool_lines} == dict(
            zip(tool_ids, map(Decimal, ["1.2", "0.4", "0", "60", "4"]), strict=False)
        )

        consume_url = f"{prefix}/mining/{session_id}/enhancers/{finder_enhancer_id}/consume"
        for expected in (1, 2):
            increment = await client.post(consume_url, json={"quantity": 1})
            assert increment.status_code == 201, increment.text
            assert increment.json()["quantity"] == expected
            assert increment.json()["stock"] == 2
        assert (await client.post(consume_url, json={"quantity": 1})).status_code == 409
        assert [lot.tool_lot.tt for lot in lots[:len(tool_tts)]] == tool_tts
        assert [lot.qty for lot in lots[len(tool_tts):]] == [1, 1, 1]

        reserved = await test_db_session.execute(
            select(Lot.id, Lot.reserved).where(Lot.id.in_(enhancer_lot_ids))
        )
        assert dict(reserved.all()) == dict(zip(enhancer_lot_ids, [1, 1, 0], strict=True))
        enhancer_update = update(SessionLine).where(
            SessionLine.session_id == session_id, SessionLine.lot_id == enhancer_lot_ids[0],
        )
        await _assert_update_accepted(test_db_session, enhancer_update.values(quantity=0))
        await _assert_update_accepted(test_db_session, enhancer_update.values(quantity=2))

        transaction_service = get_session_transaction_service(test_db_session)
        with pytest.raises(
            UnprocessingError, match="Insufficient active quantity available to sell",
        ):
            await transaction_service.create_sell_stackable(
                user_id=user_id, item_id=finder_enhancer_id, quantity=1,
                tt=Decimal("0.5"), ttc=Decimal("0.5"),
            )

        decrement = await client.post(consume_url, json={"quantity": -1})
        assert decrement.status_code == 201, decrement.text
        assert decrement.json()["quantity"] == 1
        assert await test_db_session.scalar(
            select(Lot.reserved).where(Lot.id == enhancer_lot_ids[1])
        ) == 0
        increment = await client.post(consume_url, json={"quantity": 1})
        assert increment.status_code == 201, increment.text

        lots[len(tool_tts) + 1].qty = 2
        await test_db_session.flush()
        test_db_session.expunge_all()
        current = await client.get(f"{prefix}/mining/current")
        assert current.status_code == 200, current.text
        assert current.json()["finderEnhancers"][0]["stock"] == 3
        assert current.json()["finderEnhancers"][0]["quantity"] == 2
        assert Decimal(current.json()["finderEnhancers"][0]["unitTt"]) > 0
        assert Decimal(current.json()["finderEnhancers"][0]["unitTtc"]) > 0

        consumed = current.json()["consumedLines"]
        by_lot = {UUID(line["lotId"]): line for line in consumed}
        assert [line["category"] for line in consumed] == [
            "FINDER", "FINDER", "AMPLIFIER", "AMPLIFIER", "EXCAVATOR",
            "ENHANCER", "ENHANCER", "ENHANCER",
        ]
        assert Decimal(by_lot[tool_ids[0]]["decayTt"]) == Decimal("1.2")
        assert Decimal(by_lot[tool_ids[2]]["decayTt"]) == 0
        assert [by_lot[lot_id]["quantity"] for lot_id in enhancer_lot_ids] == [1, 1, 0]
        cost = current.json()["cost"]
        probes = Decimal(current.json()["probeCostTt"])
        for total, field in (("tt", "costTt"), ("ttc", "costTtc")):
            assert Decimal(cost[total]) == probes + sum(Decimal(e[field]) for e in consumed)
        assert current.json()["excavators"][0]["purchaseMarkupPercent"] is not None

        excavator_line_id = current.json()["excavatorLineIds"][str(tool_ids[2])]
        close_url = f"{prefix}/mining/{session_id}/close"
        rejected = await client.patch(
            close_url, json={"excavators": [{"lineId": excavator_line_id, "decay": "11"}]},
        )
        assert rejected.status_code == 409, rejected.text
        excessive = await client.patch(close_url, json={
            "excavators": [{"lineId": excavator_line_id, "decay": "2"}],
            "enhancers": [{"itemId": str(finder_enhancer_id), "quantity": 9}],
        })
        assert excessive.status_code == 409, excessive.text
        enhancer_stock = await test_db_session.scalars(
            select(Lot.qty).where(Lot.id.in_(enhancer_lot_ids))
        )
        assert sorted(enhancer_stock.all()) == [1, 1, 2]
        reserved = await test_db_session.execute(
            select(Lot.id, Lot.reserved).where(Lot.id.in_(enhancer_lot_ids))
        )
        assert dict(reserved.all()) == dict(zip(enhancer_lot_ids, [1, 1, 0], strict=True))
        await test_db_session.commit()
        closed = await client.patch(close_url, json={
            "excavators": [{"lineId": excavator_line_id, "decay": "2"}],
            "enhancers": [
                {"itemId": str(finder_enhancer_id), "quantity": 1},
                {"itemId": str(excavator_enhancer_id), "quantity": 1},
            ],
        })
        assert closed.status_code == 200, closed.text

        # Closed sessions are no longer locked in the database: the API will own
        # this control. Updates are rolled back to keep the assertions below.
        await _assert_update_accepted(test_db_session, enhancer_update.values(quantity=0))
        await _assert_update_accepted(
            test_db_session,
            update(SessionLineDecay)
            .where(SessionLineDecay.session_line_id == UUID(excavator_line_id))
            .values(decay_tt=Decimal(3)),
        )

        balances = await test_db_session.execute(
            select(ToolLot.lot_id, ToolLot.tt).where(ToolLot.lot_id.in_(tool_ids))
        )
        assert dict(balances.all()) == dict(
            zip(tool_ids, map(Decimal, ["8.8", "0", "8", "3", "59", "63"]), strict=True)
        )
        settled = await test_db_session.execute(
            select(SessionLine.lot_id, SessionLine.id, SessionLine.quantity, Lot.qty)
            .join(SessionLine.lot)
            .where(
                SessionLine.session_id == session_id,
                SessionLine.lot_id.in_(enhancer_lot_ids),
            )
        )
        by_lot = {lot_id: (quantity, stock) for lot_id, _, quantity, stock in settled}
        assert by_lot == {
            enhancer_lot_ids[0]: (1, 0),
            enhancer_lot_ids[2]: (1, 0),
        }
        reserved = await test_db_session.scalars(
            select(Lot.reserved).where(Lot.id.in_(enhancer_lot_ids))
        )
        assert reserved.all() == [0, 0, 0]
        assert (await client.post(consume_url, json={"quantity": 1})).status_code == 409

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


async def test_bdd_depleted_claims_feed_the_loot_once(test_db_session):
    """Create or increment loot on depletion, never on a repeat or a depth change."""

    user, item, mining_session = await _mining_context(test_db_session)
    service = get_claim_service(test_db_session)
    scope = {"session_id": mining_session.id, "user_id": user.id}

    async def create():
        """Open a claim the way a discovery does."""
        return await service.create(
            **scope,
            values={
                "item_id": item.id, "qty": 0, "is_hof": False, "depth": None,
                "latitude": None, "longitude": None, "is_depleted": False,
            },
        )

    async def loot() -> int | None:
        """Read the produced quantity of the item."""
        return await test_db_session.scalar(
            select(SessionLine.quantity).where(
                SessionLine.session_id == mining_session.id,
                SessionLine.item_id == item.id,
                SessionLine.type == SessionLineType.PRODUCED,
            )
        )

    first, second = await create(), await create()
    assert await loot() is None

    for values in (
        {"qty": 5, "is_depleted": True},
        {"qty": 5, "is_depleted": True},
        {"depth": Decimal("120.5")},
    ):
        await service.update(claim_id=first.id, **scope, values=values)
        assert await loot() == 5

    await service.update(
        claim_id=second.id, **scope, values={"qty": 4, "is_depleted": True}
    )
    assert await loot() == 9


async def test_bdd_claim_creation_requires_an_owned_open_session(test_db_session):
    """Refuse a claim in a closed session or in another user's session."""

    user, item, mining_session = await _mining_context(test_db_session)
    service = get_claim_service(test_db_session)
    values = {
        "item_id": item.id, "qty": 0, "is_hof": False, "depth": None,
        "latitude": None, "longitude": None, "is_depleted": False,
    }

    with pytest.raises(AppError) as unknown:
        await service.create(
            session_id=mining_session.id, user_id=uuid4(), values=values
        )
    assert unknown.value.status_code == 404

    mining_session.ended_at = datetime.now(timezone.utc)
    await test_db_session.flush()
    with pytest.raises(UnprocessingError, match="closed"):
        await service.create(
            session_id=mining_session.id, user_id=user.id, values=values
        )

    claims, _ = await service.get_all(session_id=mining_session.id, user_id=user.id)
    assert claims == []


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

async def test_bdd_mining_produced_line_requires_session_loot(test_db_session):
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


async def test_bdd_reading_lines_ignores_locks_and_writes_stay_serialized(test_engine):
    """List loot during an open write, and keep both quantities of two parallel claims."""

    factory = async_sessionmaker(test_engine, expire_on_commit=False)
    async with factory() as setup:
        user, item, mining_session = await _mining_context(setup)
        await setup.commit()
    scope = {"session_id": mining_session.id, "user_id": user.id}

    async def increment(quantity: int) -> None:
        """Add loot in its own transaction."""
        async with factory() as session:
            await get_session_line_service(session).increment_produced_line_for_item(
                **scope, item_id=item.id, quantity=quantity
            )
            await session.commit()

    async def read() -> list[int | None]:
        """Read the committed loot quantities in a separate transaction."""
        async with factory() as session:
            lines = await get_session_line_service(session).list_produced_lines(**scope)
            return [line.quantity for line, _ in lines]

    try:
        await increment(1)
        async with factory() as writer:
            # An outer transaction keeps the service write uncommitted.
            await writer.begin()
            await get_session_line_service(writer).increment_produced_line_for_item(
                **scope, item_id=item.id, quantity=10
            )
            assert await asyncio.wait_for(read(), timeout=5) == [1]
            await writer.rollback()

        await asyncio.gather(increment(2), increment(4))
        assert await read() == [7]
    finally:
        async with factory() as cleanup:
            await cleanup.execute(delete(Session).where(Session.id == mining_session.id))
            await cleanup.execute(delete(SessionLoot).where(SessionLoot.resource_id == item.id))
            await cleanup.execute(delete(Item).where(Item.id == item.id))
            await cleanup.execute(delete(User).where(User.id == user.id))
            await cleanup.commit()
