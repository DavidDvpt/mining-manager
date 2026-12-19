"""Integration coverage for mining and inventory refinement scopes."""

from datetime import date
from decimal import Decimal
from uuid import UUID, uuid4

import httpx
import pytest
from sqlalchemy import func, select

from api.api.deps import get_current_user
from api.core.config import get_settings
from api.db import get_session
from api.db.models import (
    Economy,
    Item,
    Lot,
    LotType,
    Material,
    MaterialLot,
    MaterialType,
    RefinageRecipe,
    Refiner,
    Session,
    SessionLine,
    SessionLineType,
    SessionLineDecay,
    SessionLineRefinage,
    SessionMining,
    SessionMiningSearchType,
    SessionRefinage,
    ToolLot,
    User,
)
from api.main import app
from api.db.repositories.refinage_repository import RefinageRepository


@pytest.fixture
async def refinement(test_db_session):
    """Provide an open mining session with one input, a two-ingredient recipe and a refiner."""

    db = test_db_session
    user = User(pseudo=f"refine-{uuid4().hex[:12]}", password_hash="hash")
    material_type = MaterialType(name=f"Refinement materials {uuid4()}")
    db.add_all([user, material_type])
    await db.flush()
    ore, catalyst, ingot = [
        Item(
            name=f"{name} {uuid4()}",
            material=Material(type=material_type.id),
            economy=Economy(tt=Decimal(tt)),
        )
        for name, tt in [("Ore", "0.10"), ("Catalyst", "0.02"), ("Ingot", "0.32")]
    ]
    refiner = Item(
        name=f"Refiner {uuid4()} (L)",
        refiner=Refiner(use_per_minute=30),
        economy=Economy(tt=Decimal(5), decay=Decimal("0.01")),
    )
    mining = Session(
        user_id=user.id,
        mining=SessionMining(
            probe_cost_tt=0, clic=1, search_type=SessionMiningSearchType.E
        ),
    )
    stock = Session(user_id=user.id, ended_at=date.today())
    db.add_all([ore, catalyst, ingot, refiner, mining, stock])
    await db.flush()
    recipe = RefinageRecipe(origin=ore.id, result=ingot.id, quantity=3)
    ore_line = SessionLine(
        session=mining,
        item=ore,
        quantity=7,
        type=SessionLineType.PRODUCED,
    )
    tool_line = SessionLine(
        session=stock,
        item=refiner,
        quantity=1,
        type=SessionLineType.PRODUCED,
    )
    db.add_all(
        [
            recipe,
            RefinageRecipe(origin=catalyst.id, result=ingot.id, quantity=1),
            ore_line,
            tool_line,
        ]
    )
    await db.flush()
    tool_lot = Lot(
        user_id=user.id,
        type=LotType.TRANSACTION,
        origin_id=str(tool_line.id),
        qty=1,
        tool_lot=ToolLot(tt=Decimal(5)),
    )
    db.add(tool_lot)
    await db.flush()
    return user, mining, stock, recipe, ore_line, catalyst, ingot, refiner, tool_lot


@pytest.fixture
async def refinement_client(test_db_session, refinement, monkeypatch):
    """Authenticate HTTP requests as the fixture owner on the integration transaction."""

    user = refinement[0]
    identity = {"id": user.id, "pseudo": user.pseudo, "role": "USER"}

    async def owner():
        """Return the identity for the authenticated requests."""

        return identity

    async def session():
        """Use the integration transaction for each request."""

        yield test_db_session

    monkeypatch.setitem(app.dependency_overrides, get_current_user, owner)
    monkeypatch.setitem(app.dependency_overrides, get_session, session)
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(
        transport=transport, base_url=f"http://test{get_settings().api_v1_prefix}/"
    ) as client:
        yield client


@pytest.mark.parametrize("click_counts", [(2,), (1, 1)])
async def test_mining_refinement_keeps_loot_tt_and_ingredient_remainders(
    test_db_session,
    refinement,
    refinement_client,
    click_counts,
):
    """Keep local ingredient remainders and TT across one or multiple outputs."""

    db = test_db_session
    user, mining, _, recipe, ore, catalyst, ingot, _, tool_lot = refinement
    catalyst_line = SessionLine(
        session=mining,
        item=catalyst,
        quantity=3,
        type=SessionLineType.PRODUCED,
    )
    db.add(catalyst_line)
    await db.flush()
    lines_url = f"mining/{mining.id}/lines"

    def loot_tt(lines):
        """Total the quantities and unit TT returned to the mining cockpit."""

        return sum(Decimal(line["unitTt"]) * line["qty"] for line in lines)

    before = await refinement_client.get(lines_url)
    assert before.status_code == 200, before.text
    body = {
        "scope": "mining",
        "mining_session_id": str(mining.id),
        "source_line_id": str(ore.id),
        "refiner_lot_id": str(tool_lot.id),
        "recipe_id": str(recipe.id),
        "quantity": 2,
    }
    outputs = {}
    for clicks in click_counts:
        refined = await refinement_client.post(
            "refinage/refine", json={**body, "quantity": clicks}
        )
        assert refined.status_code == 201, refined.text
        result = refined.json()
        assert result["session_id"] == str(mining.id)
        assert Decimal(result["decay"]) == Decimal("0.01") * clicks
        outputs[result["session_line_id"]] = clicks

    after = await refinement_client.get(lines_url)
    assert after.status_code == 200, after.text
    assert loot_tt(before.json()) == loot_tt(after.json()) == Decimal("0.76")
    assert {line["id"]: line["qty"] for line in after.json()} == {
        str(ore.id): 1,
        str(catalyst_line.id): 1,
        **outputs,
    }
    assert any(line["itemId"] == str(ingot.id) for line in after.json())
    assert all(line["sessionId"] == str(mining.id) for line in after.json())
    assert (
        await db.scalar(
            select(func.count()).select_from(Session).where(Session.user_id == user.id)
        )
        == 2 + len(click_counts)
    )
    assert (
        await db.scalar(
            select(func.count())
            .select_from(SessionRefinage)
            .join(Session)
            .where(Session.user_id == user.id)
        )
        == len(click_counts)
    )
    assert (
        await db.scalar(
            select(func.count()).select_from(Lot).where(Lot.user_id == user.id)
        )
        == 1
    )
    assert tool_lot.tool_lot.tt == Decimal(5) - Decimal("0.01") * sum(click_counts)
    assert (
        await refinement_client.post("refinage/refine", json=body)
    ).status_code == 409


async def test_mining_refines_melchi_water_and_keeps_one_unit(
    test_db_session,
    refinement,
    refinement_client,
):
    """Verify that the source TT equals the output TT plus the remaining water TT."""

    _, mining, _, _, _, _, _, _, tool_lot = refinement
    water_id = UUID("108b9d9d-d43e-4b2a-9c1e-b9bc25b87b14")
    crystal_id = UUID("068c9188-821c-4e74-9a54-f6c03c07333f")
    recipe_id = await test_db_session.scalar(
        select(RefinageRecipe.id).where(
            RefinageRecipe.origin == water_id, RefinageRecipe.result == crystal_id
        )
    )
    assert recipe_id is not None
    water = SessionLine(
        session=mining,
        item_id=water_id,
        quantity=301,
        type=SessionLineType.PRODUCED,
    )
    test_db_session.add(water)
    await test_db_session.flush()

    lines_url = f"mining/{mining.id}/lines"
    before = await refinement_client.get(lines_url)
    assert before.status_code == 200, before.text
    source = next(line for line in before.json() if line["id"] == str(water.id))
    assert source["qty"] == 301
    source_tt = Decimal(source["unitTt"]) * source["qty"]

    response = await refinement_client.post(
        "refinage/refine",
        json={
            "scope": "mining",
            "mining_session_id": str(mining.id),
            "source_line_id": str(water.id),
            "refiner_lot_id": str(tool_lot.id),
            "recipe_id": str(recipe_id),
            "quantity": 150,
        },
    )
    assert response.status_code == 201, response.text
    after = await refinement_client.get(lines_url)
    assert after.status_code == 200, after.text
    lines = {line["id"]: line for line in after.json()}
    crystals = lines[response.json()["session_line_id"]]
    remainder = lines[str(water.id)]

    assert (crystals["sessionId"], crystals["itemId"], crystals["qty"]) == (
        str(mining.id),
        str(crystal_id),
        150,
    )
    assert (remainder["itemId"], remainder["qty"]) == (str(water_id), 1)

    produced_tt = Decimal(crystals["unitTt"]) * crystals["qty"]
    remainder_tt = Decimal(remainder["unitTt"]) * remainder["qty"]
    assert (source_tt, produced_tt, remainder_tt) == (
        Decimal("6.02"),
        Decimal("6.00"),
        Decimal("0.02"),
    )
    assert source_tt == produced_tt + remainder_tt


async def test_refinement_rejects_mixed_and_external_inputs(
    test_db_session,
    refinement,
    refinement_client,
):
    """Reject mixed IDs, inventory ingredients, foreign lines and closed mining sessions."""

    db = test_db_session
    user, mining, stock, recipe, ore, catalyst, _, refiner, tool_lot = refinement
    external = Session(
        user_id=user.id,
        ended_at=date.today(),
        mining=SessionMining(
            probe_cost_tt=0, clic=1, search_type=SessionMiningSearchType.E
        ),
    )
    db.add(external)
    external_ore = SessionLine(
        session=external,
        item_id=ore.item_id,
        quantity=8,
        type=SessionLineType.PRODUCED,
    )
    external_catalyst = SessionLine(
        session=stock,
        item=catalyst,
        quantity=5,
        type=SessionLineType.PRODUCED,
    )
    db.add_all([external_ore, external_catalyst])
    await db.flush()
    db.add(
        Lot(
            user_id=user.id,
            type=LotType.TRANSACTION,
            origin_id=str(external_catalyst.id),
            qty=5,
            material_lot=MaterialLot(),
        )
    )
    await db.flush()

    common = {"recipe_id": str(recipe.id), "quantity": 1}
    mining_body = {
        **common,
        "scope": "mining",
        "mining_session_id": str(mining.id),
        "source_line_id": str(ore.id),
        "refiner_lot_id": str(tool_lot.id),
    }
    stock_body = {**common, "refiner_lot_id": str(tool_lot.id)}
    url = "refinage/refine"
    legacy_body = {key: value for key, value in mining_body.items() if key != "refiner_lot_id"}
    assert (
        await refinement_client.post(
            url,
            json={
                **legacy_body,
                "refiner_item_id": str(refiner.id),
            },
        )
    ).status_code == 422
    assert (
        await refinement_client.post(
            url,
            json={
                **stock_body,
                "source_line_id": str(ore.id),
            },
        )
    ).status_code == 422
    assert (
        await refinement_client.post(
            url,
            json={
                **mining_body,
                "source_line_id": str(external_ore.id),
            },
        )
    ).status_code == 404
    assert (
        await refinement_client.post(
            url,
            json={
                **mining_body,
                "mining_session_id": str(external.id),
                "source_line_id": str(external_ore.id),
            },
        )
    ).status_code == 409
    assert (await refinement_client.post(url, json=mining_body)).status_code == 409
    assert (await refinement_client.post(url, json=stock_body)).status_code == 409


async def test_mining_rejects_nonconserving_recipe(
    test_db_session,
    refinement,
    refinement_client,
):
    """Reject unequal input and output TT before changing any produced quantities."""

    db = test_db_session
    _, mining, _, recipe, ore, catalyst, ingot, _, tool_lot = refinement
    ingot.economy.tt = Decimal("0.31")
    catalyst_line = SessionLine(
        session=mining,
        item=catalyst,
        quantity=3,
        type=SessionLineType.PRODUCED,
    )
    db.add(catalyst_line)
    await db.flush()

    response = await refinement_client.post(
        "refinage/refine",
        json={
            "scope": "mining",
            "mining_session_id": str(mining.id),
            "source_line_id": str(ore.id),
            "refiner_lot_id": str(tool_lot.id),
            "recipe_id": str(recipe.id),
            "quantity": 1,
        },
    )
    assert response.status_code == 409, response.text
    assert "preserve" in response.text
    assert (ore.quantity, catalyst_line.quantity) == (7, 3)


async def test_stock_refinement_still_withdraws_lots_and_creates_result_lot(
    test_db_session,
    refinement,
    refinement_client,
):
    """Continue accepting legacy stock bodies and create the result in a new session."""

    db = test_db_session
    user, mining, stock, recipe, ore, catalyst, ingot, _, tool_lot = refinement
    material_lines = [
        SessionLine(
            session=stock,
            item_id=item_id,
            quantity=5,
            type=SessionLineType.PRODUCED,
        )
        for item_id in (ore.item_id, catalyst.id)
    ]
    db.add_all(material_lines)
    await db.flush()
    source_lots = [
        Lot(
            user_id=user.id,
            type=LotType.TRANSACTION,
            origin_id=str(line.id),
            qty=5,
            material_lot=MaterialLot(),
        )
        for line in material_lines
    ]
    db.add_all(source_lots)
    await db.flush()

    response = await refinement_client.post(
        "refinage/refine",
        json={
            "recipe_id": str(recipe.id),
            "refiner_lot_id": str(tool_lot.id),
            "quantity": 1,
        },
    )
    assert response.status_code == 201, response.text
    result = response.json()
    assert result["session_id"] not in (str(mining.id), str(stock.id))
    assert (
        await db.scalar(
            select(SessionRefinage).where(
                SessionRefinage.session_id == UUID(result["session_id"])
            )
        )
        is not None
    )
    produced_lot = await db.scalar(
        select(Lot).where(Lot.origin_id == result["session_line_id"])
    )
    produced_line = await db.get(SessionLine, UUID(produced_lot.origin_id))
    assert produced_line.item_id == ingot.id
    assert produced_lot.type == LotType.REFINING
    assert produced_lot.qty == 1
    assert [lot.qty for lot in source_lots] == [2, 4]
    assert ore.quantity == 7
    assert tool_lot.tool_lot.tt == Decimal("4.99")


async def test_stock_refinement_consumes_fifo_lots_and_records_each_allocation(
    test_db_session, refinement, refinement_client
):
    """Record each used lot and keep the result's produced line as its origin."""
    from datetime import datetime, timezone

    db = test_db_session
    user, _, stock, recipe, ore, catalyst, ingot, _, tool_lot = refinement
    source_lines = [
        SessionLine(session=stock, item_id=item_id, quantity=qty, type=SessionLineType.PRODUCED)
        for item_id, qty in [(ore.item_id, 2), (ore.item_id, 5), (catalyst.id, 3)]
    ]
    db.add_all(source_lines)
    await db.flush()
    lots = [
        Lot(
            user_id=user.id, type=LotType.TRANSACTION, origin_id=str(line.id), qty=qty,
            material_lot=MaterialLot(),
            created_at=datetime(2026, 1, index + 1, tzinfo=timezone.utc),
        )
        for index, (line, qty) in enumerate(zip(source_lines, (2, 5, 3), strict=True))
    ]
    db.add_all(lots)
    await db.flush()

    response = await refinement_client.post('refinage/refine', json={
        'scope': 'stock', 'recipe_id': str(recipe.id),
        'refiner_lot_id': str(tool_lot.id), 'quantity': 1,
    })
    assert response.status_code == 201, response.text
    result = response.json()
    refinement_session = await db.get(Session, UUID(result['session_id']))
    assert refinement_session.ended_at is not None
    lines = list((await db.scalars(select(SessionLine).where(
        SessionLine.session_id == refinement_session.id
    ))).all())
    consumed = {line.lot_id: line.quantity for line in lines if line.lot_id in {lot.id for lot in lots}}
    assert consumed == {lots[0].id: 2, lots[1].id: 1, lots[2].id: 1}
    assert [lot.qty for lot in lots] == [0, 4, 2]
    produced = next(line for line in lines if line.type is SessionLineType.PRODUCED)
    assert (produced.id, produced.item_id, produced.quantity) == (UUID(result['session_line_id']), ingot.id, 1)
    result_lot = await db.scalar(select(Lot).where(Lot.origin_id == str(produced.id)))
    assert result_lot is not None and result_lot.qty == 1
    assert tool_lot.tool_lot.tt == Decimal('4.99')


@pytest.mark.parametrize('quantity', [0, -1])
async def test_refinement_rejects_nonpositive_quantity_without_mutating_sources(
    test_db_session, refinement, refinement_client, quantity
):
    _, mining, _, recipe, ore, _, _, _, tool_lot = refinement
    response = await refinement_client.post('refinage/refine', json={
        'scope': 'mining', 'mining_session_id': str(mining.id),
        'source_line_id': str(ore.id), 'recipe_id': str(recipe.id),
        'refiner_lot_id': str(tool_lot.id), 'quantity': quantity,
    })
    assert response.status_code == 422
    assert ore.quantity == 7
    assert tool_lot.tool_lot.tt == Decimal(5)


async def test_mining_refinement_creates_closed_refinement_session(
    test_db_session, refinement, refinement_client
):
    db = test_db_session
    user, mining, _, recipe, ore, catalyst, ingot, _, tool_lot = refinement
    catalyst_line = SessionLine(session=mining, item=catalyst, quantity=3, type=SessionLineType.PRODUCED)
    db.add(catalyst_line)
    await db.flush()
    response = await refinement_client.post('refinage/refine', json={
        'scope': 'mining', 'mining_session_id': str(mining.id),
        'source_line_id': str(ore.id), 'recipe_id': str(recipe.id),
        'refiner_lot_id': str(tool_lot.id), 'quantity': 1,
    })
    assert response.status_code == 201, response.text
    refining = await db.scalar(select(Session).join(SessionRefinage).where(
        Session.user_id == user.id, SessionRefinage.refinage_recipe_id == recipe.id
    ))
    assert refining is not None
    assert refining.ended_at is not None
    details = await db.scalar(select(SessionRefinage).where(SessionRefinage.session_id == refining.id))
    assert details.clic == 1
    assert recipe.result == ingot.id
    lines = (await db.scalars(select(SessionLine).where(SessionLine.session_id == refining.id))).all()
    assert sorted(line.quantity for line in lines) == [1, 1, 1, 3]
    produced = [line for line in lines if line.type == SessionLineType.PRODUCED]
    assert len(produced) == 1
    assert produced[0].item_id == ingot.id
    assert all(line.item_id is None for line in lines if line.type == SessionLineType.CONSUMED)
    assert {line.lot_id for line in lines} == {None, tool_lot.id}
    assert tool_lot.tool_lot.tt == Decimal("4.99")
    decay = await db.scalar(select(SessionLineDecay).join(SessionLine).where(
        SessionLine.session_id == refining.id
    ))
    assert decay.decay_tt == Decimal('0.01')
    links = (await db.execute(select(SessionLineRefinage.session_line_used_id).join(
        SessionLine, SessionLineRefinage.session_line_id == SessionLine.id
    ).where(SessionLine.session_id == refining.id))).scalars().all()
    output = await db.get(SessionLine, UUID(response.json()['session_line_id']))
    assert set(links) == {ore.id, catalyst_line.id, output.id}
    assert output.session_id == mining.id
    assert output.item_id == ingot.id


async def test_mining_refinement_rolls_back_if_recording_fails(
    test_db_session, refinement, refinement_client, monkeypatch
):
    db = test_db_session
    user, mining, _, recipe, ore, catalyst, ingot, _, tool_lot = refinement
    mining_id, ore_id, user_id, ingot_id = mining.id, ore.id, user.id, ingot.id
    tool_lot_id = tool_lot.id
    db.add(SessionLine(session=mining, item=catalyst, quantity=3, type=SessionLineType.PRODUCED))
    await db.flush()
    original = RefinageRepository.create_mining_session

    async def fail_after_recording(self, **kwargs):
        await original(self, **kwargs)
        raise RuntimeError('simulated recording failure')

    monkeypatch.setattr(RefinageRepository, 'create_mining_session', fail_after_recording)
    with pytest.raises(RuntimeError, match='simulated recording failure'):
        await refinement_client.post('refinage/refine', json={
            'scope': 'mining', 'mining_session_id': str(mining_id),
            'source_line_id': str(ore_id), 'recipe_id': str(recipe.id),
            'refiner_lot_id': str(tool_lot_id), 'quantity': 1,
        })

    assert await db.scalar(select(SessionLine.quantity).where(SessionLine.id == ore_id)) == 7
    assert await db.scalar(select(ToolLot.tt).where(ToolLot.lot_id == tool_lot_id)) == Decimal(5)
    assert await db.scalar(select(func.count()).select_from(SessionRefinage).join(Session).where(
        Session.user_id == user_id
    )) == 0
    assert await db.scalar(select(func.count()).select_from(SessionLine).where(
        SessionLine.session_id == mining_id, SessionLine.item_id == ingot_id
    )) == 0
