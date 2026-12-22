"""Regression coverage for mining estimates, pooled L TT and repairable unlimited tools."""

from dataclasses import replace
from decimal import Decimal
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock
from uuid import uuid4

import pytest

from api.core.exceptions import UnprocessingError
from api.db.models import LotType, SessionLineType, SessionMiningSearchType, Tool
from api.entities.lot_valuation import LotValuation
from api.services.mining_enhancer_service import MiningEnhancerUsage
from api.services.session_line_service import SessionLineService
from api.services.session_mining_service import SessionMiningService


def equipment_lot(*, role="finder", limited=True, tt="183", decay="2", tier=0, item=None):
    """Build a tool lot with the catalogue fields used by mining calculations."""

    if item is None:
        detail = SimpleNamespace(is_limited=limited, ammo_burn=10)
        item = SimpleNamespace(
            id=uuid4(),
            name="Tool (L)" if limited else "Tool",
            finder=None,
            excavator=None,
            finder_amplifier=None,
            refiner=None,
            enhancer=None,
            economy=SimpleNamespace(
                decay=Decimal(decay), avg_mu_percent=None, avg_mu_plus=None
            ),
        )
        setattr(item, role, detail)
    return SimpleNamespace(
        id=uuid4(), origin=SimpleNamespace(item=item),
        tool_lot=SimpleNamespace(tt=Decimal(tt) if tt is not None else None, tier=tier),
    )


@pytest.mark.parametrize(
    "search_type,ammo",
    [
        (SessionMiningSearchType.E, "5"),
        (SessionMiningSearchType.O, "10"),
        (SessionMiningSearchType.T, "5"),
        (SessionMiningSearchType.EO, "15"),
        (SessionMiningSearchType.ET, "10"),
        (SessionMiningSearchType.OT, "15"),
        (SessionMiningSearchType.EOT, "20"),
    ],
)
def test_mining_ammo_and_finder_decay(search_type, ammo):
    """Charge twice the base probe burn for ore while retaining resource-based decay."""

    finder = equipment_lot(decay="0.1")
    count = Decimal(len(search_type.value))
    tt, ttc = SessionMiningService._calculate_costs(
        finder_lots=[finder], amplifier_lots=[],
        probe_tt=SessionMiningService._session_probe_cost(finder.origin.item, 10, search_type),
        tool_lines={finder.id: count},
    )
    assert tt == Decimal(ammo) + count
    assert ttc == tt


def test_ore_100_clicks_costs_100_ped_in_probes():
    """Charge 100 PED for 100 ore clicks with a ten-probe finder."""

    finder = equipment_lot()
    assert SessionMiningService._session_probe_cost(
        finder.origin.item, 100, SessionMiningSearchType.O
    ) == Decimal(100)


def test_finders_pool_tt_across_different_tiers():
    """Allow one finder model with different tiers and enough combined limited TT."""

    first = equipment_lot(tt="6", decay="1", tier=4)
    second = equipment_lot(tt="6", tier=0, item=first.origin.item)
    SessionMiningService._validate_identical_finders([first, second])
    SessionMiningService._validate_limited_tool_capacity(
        [first, second], role="finder", clic=10, multiplier=Decimal(1)
    )
    with pytest.raises(UnprocessingError):
        SessionMiningService._validate_limited_tool_capacity(
            [first, second], role="finder", clic=13, multiplier=Decimal(1)
        )


@pytest.mark.parametrize("multiplier,capacity", [(1, 182), (2, 90)])
def test_amplifier_residue_is_not_pooled(multiplier, capacity):
    """Two 183-TT amplifiers with decay 2 cover 182 or 90 whole clicks."""

    first = equipment_lot(role="finder_amplifier")
    second = equipment_lot(role="finder_amplifier", item=first.origin.item)
    planned = SessionMiningService._allocate_amplifier_decay(
        [first, second], clic=capacity, multiplier=Decimal(multiplier)
    )
    assert planned == dict.fromkeys(
        [first.id, second.id],
        Decimal(182 if multiplier == 1 else 180),
    )
    with pytest.raises(UnprocessingError):
        SessionMiningService._allocate_amplifier_decay(
            [first, second],
            clic=capacity + 1,
            multiplier=Decimal(multiplier),
        )


def test_unlimited_tools_can_be_repaired():
    """Do not impose current TT limits on unlimited finders or amplifiers."""

    finder = equipment_lot(limited=False, tt="0")
    amplifier = equipment_lot(role="finder_amplifier", limited=False, tt="0")
    SessionMiningService._validate_limited_tool_capacity(
        [finder], role="finder", clic=100, multiplier=Decimal(2)
    )
    SessionMiningService._allocate_amplifier_decay(
        [amplifier], clic=100, multiplier=Decimal(2)
    )
    planned = SessionMiningService._build_tool_lines(
        finder_lots=[finder], excavator_lots=[], amplifier_lots=[amplifier],
        clic=100, multiplier=Decimal(2),
    )
    tt, _ = SessionMiningService._calculate_costs(
        finder_lots=[finder], amplifier_lots=[amplifier],
        probe_tt=SessionMiningService._session_probe_cost(
            finder.origin.item, 100, SessionMiningSearchType.EO
        ),
        tool_lines=planned,
    )
    assert tt == Decimal(950)


def test_tool_lines_do_not_multiply_session_decay_by_number_of_tools():
    """Allocate finder decay once and defer excavator costs to confirmation."""

    finder = equipment_lot(tt="6", decay="1")
    second = equipment_lot(tt="6", item=finder.origin.item)
    excavator = equipment_lot(role="excavator")
    lines = SessionMiningService._build_tool_lines(
        finder_lots=[finder, second],
        excavator_lots=[excavator],
        amplifier_lots=[],
        clic=10,
        multiplier=Decimal(1),
    )
    assert lines == {finder.id: Decimal(6), second.id: Decimal(4), excavator.id: Decimal(0)}


async def test_current_session_totals_include_each_socket_and_stored_decay():
    """Sum FIFO usage, keep tool roles separate and count planned decay once."""

    finder = equipment_lot(tier=4)
    second_finder = equipment_lot(tier=2, item=finder.origin.item)
    amplifier = equipment_lot(role="finder_amplifier")
    excavator = equipment_lot(role="excavator")
    lines = [
        SimpleNamespace(
            id=uuid4(),
            lot=lot,
            type=SessionLineType.CONSUMED,
            decay=SimpleNamespace(decay_tt=Decimal(decay)) if decay is not None else None,
        )
        for lot, decay in [
            (finder, 7), (second_finder, 3), (amplifier, 4), (excavator, None)
        ]
    ]
    enhancers = [
        SimpleNamespace(
            id=uuid4(),
            name=f"{tool.value} enhancer {socket}",
            enhancer=SimpleNamespace(tool=tool, socket=socket),
            economy=SimpleNamespace(
                tt=Decimal("0.5"), avg_mu_percent=Decimal(200), avg_mu_plus=None
            ),
        )
        for tool, socket in [(Tool.FINDER, 1), (Tool.FINDER, 2), (Tool.EXCAVATOR, 1)]
    ]
    enhancer_service = AsyncMock()
    enhancer_usage = [
        MiningEnhancerUsage(item=enhancers[0], stock=9, used=5),
        MiningEnhancerUsage(item=enhancers[1], stock=4, used=0),
        MiningEnhancerUsage(item=enhancers[2], stock=3, used=1),
    ]
    enhancer_service.describe.return_value = enhancer_usage
    for entry in enhancer_usage:
        lot = SimpleNamespace(
            id=uuid4(), tool_lot=None,
            origin=SimpleNamespace(item=entry.item, item_id=entry.item.id),
        )
        lines.append(SimpleNamespace(
            id=uuid4(), type=SessionLineType.CONSUMED, lot=lot, lot_id=lot.id, quantity=entry.used,
        ))
    repository = AsyncMock()
    repository.get_open_session.return_value = SimpleNamespace(
        id=uuid4(),
        mining=SimpleNamespace(
            clic=10,
            search_type=SessionMiningSearchType.EO,
            probe_cost_tt=Decimal(14),
        ),
        lines=lines,
    )
    service = SessionMiningService(
        MagicMock(), repository, SimpleNamespace(
            get_purchase_valuations=AsyncMock(return_value={
                finder.id: LotValuation(Decimal(320), Decimal(372)),
                second_finder.id: LotValuation(Decimal(100), Decimal(150)),
            }),
        ), SessionLineService(MagicMock(), MagicMock(), MagicMock()),
        MagicMock(), MagicMock(), MagicMock(), enhancer_service,
    )

    current = await service.get_open_session(user_id=uuid4())

    assert current is not None
    assert current.clics == 10
    assert current.finders == [finder, second_finder]
    assert current.finder_tier == 2
    assert current.finder_amplifiers == [amplifier]
    assert current.excavators == [excavator]
    assert current.excavator_line_ids == {excavator.id: lines[3].id}
    priced = [
        replace(entry, unit_tt=Decimal("0.5"), unit_ttc=Decimal("0.5"))
        for entry in enhancer_usage
    ]
    assert current.finder_enhancers == priced[:2]
    assert current.excavator_enhancers == priced[2:]
    assert current.total_tt == Decimal(31)
    assert current.total_ttc == Decimal("33.6375")
    consumed = {line.lot_id: line for line in current.consumed_lines}
    assert [line.category.value for line in current.consumed_lines] == [
        "FINDER", "FINDER", "AMPLIFIER", "EXCAVATOR", "ENHANCER", "ENHANCER", "ENHANCER",
    ]
    assert consumed[finder.id].id == lines[0].id
    assert consumed[finder.id].decay_tt == consumed[finder.id].cost_tt == Decimal(7)
    assert consumed[finder.id].cost_ttc == Decimal("8.1375")
    assert consumed[finder.id].quantity is None
    assert consumed[amplifier.id].cost_ttc == Decimal(4)
    assert consumed[excavator.id].decay_tt == consumed[excavator.id].cost_tt == Decimal(0)
    used, unused = (consumed[line.lot_id] for line in lines[4:6])
    assert (used.quantity, used.decay_tt, used.cost_tt) == (5, None, Decimal("2.5"))
    assert (unused.quantity, unused.cost_tt) == (0, Decimal(0))
    assert current.total_ttc == Decimal(14) + sum(line.cost_ttc for line in consumed.values())


async def test_enhancer_used_from_two_lots_keeps_one_priced_line_per_lot():
    """Price each lot of the same enhancer at its own purchase ratio."""

    item = SimpleNamespace(
        id=uuid4(), name="Depth", enhancer=SimpleNamespace(tool=Tool.FINDER, socket=1),
        economy=SimpleNamespace(tt=Decimal("0.5")),
    )
    lots = [
        SimpleNamespace(
            id=uuid4(), tool_lot=None, origin=SimpleNamespace(item=item, item_id=item.id)
        )
        for _ in range(2)
    ]
    lines = [
        SimpleNamespace(
            id=uuid4(), type=SessionLineType.CONSUMED, lot=lot, lot_id=lot.id, quantity=quantity,
        )
        for lot, quantity in zip(lots, (2, 4), strict=True)
    ]
    repository, enhancer_service = AsyncMock(), AsyncMock()
    repository.get_open_session.return_value = SimpleNamespace(
        id=uuid4(), lines=lines, mining=SimpleNamespace(clic=1, probe_cost_tt=Decimal(1)),
    )
    enhancer_service.describe.return_value = [MiningEnhancerUsage(item=item, stock=9, used=6)]
    service = SessionMiningService(
        MagicMock(), repository, SimpleNamespace(get_purchase_valuations=AsyncMock(
            return_value={lots[1].id: LotValuation(Decimal(1), Decimal(2))},
        )), SessionLineService(MagicMock(), MagicMock(), MagicMock()),
        MagicMock(), MagicMock(), MagicMock(), enhancer_service,
    )

    current = await service.get_open_session(user_id=uuid4())

    assert current is not None
    assert {
        line.lot_id: (line.quantity, line.cost_tt, line.cost_ttc)
        for line in current.consumed_lines
    } == {
        lots[0].id: (2, Decimal(1), Decimal(1)),
        lots[1].id: (4, Decimal(2), Decimal(4)),
    }
    assert (current.total_tt, current.total_ttc) == (Decimal(4), Decimal(6))


def test_multiple_amplifier_models_are_rejected():
    """Reject a crafted request mixing amplifier models despite sufficient stock."""

    with pytest.raises(UnprocessingError):
        SessionMiningService._allocate_amplifier_decay(
            [
                equipment_lot(role="finder_amplifier"),
                equipment_lot(role="finder_amplifier"),
            ],
            clic=1,
            multiplier=Decimal(1),
        )



def test_limited_finders_can_have_unused_lots_but_unlimited_finders_must_stand_alone():
    """Allow a zero-use L finder line and retain the single UL finder rule."""

    first = equipment_lot(tt="10", decay="1")
    second = equipment_lot(tt="2", item=first.origin.item)
    SessionMiningService._validate_limited_tool_capacity(
        [first, second], role="finder", clic=10, multiplier=Decimal(1)
    )
    assert SessionMiningService._allocate_finder_decay(
        [first, second], Decimal(2)
    ) == {second.id: Decimal(2), first.id: Decimal(0)}
    unlimited = equipment_lot(limited=False, tt="0")
    with pytest.raises(UnprocessingError):
        SessionMiningService._validate_limited_tool_capacity(
            [unlimited, equipment_lot(item=unlimited.origin.item)],
            role="finder", clic=10, multiplier=Decimal(1),
        )


def test_finder_decay_starts_with_the_lowest_tt():
    """Drain the lower-TT finder before allocating the balance to the other lot."""

    first = equipment_lot(tt="8", decay="1")
    second = equipment_lot(tt="3", item=first.origin.item)
    planned = SessionMiningService._allocate_finder_decay([first, second], Decimal(10))
    assert list(planned.items()) == [(second.id, Decimal(3)), (first.id, Decimal(7))]


def test_amplifier_lines_skip_residue_only_and_unused_amp_lots():
    """Allocate 16 clicks across two amps and leave each 63-TT lot's residue separate."""

    first = equipment_lot(role="finder_amplifier", tt="63", decay="4")
    second = equipment_lot(tt="63", item=first.origin.item)
    residue = equipment_lot(tt="3", item=first.origin.item)
    spare = equipment_lot(tt="63", item=first.origin.item)
    assert SessionMiningService._allocate_amplifier_decay(
        [residue, first, second, spare], clic=16, multiplier=Decimal(1)
    ) == {first.id: Decimal(60), second.id: Decimal(4)}


async def test_close_consumes_each_finders_allocated_share_once():
    """Use each stored allocation at closing even when it differs from TT order."""

    first = equipment_lot(tt="8", decay="1")
    second = equipment_lot(tt="3", item=first.origin.item)
    lines = [
        SimpleNamespace(
            id=uuid4(),
            lot=lot,
            lot_id=lot.id,
            type=SessionLineType.CONSUMED,
            decay=SimpleNamespace(decay_tt=Decimal(decay)),
        )
        for lot, decay in [(first, 8), (second, 2)]
    ]
    session = MagicMock()
    session.in_transaction.return_value = False
    session.begin.return_value = AsyncMock()
    repository = AsyncMock()
    repository.get_session_for_close.return_value = SimpleNamespace(lines=lines, ended_at=None)
    lots = AsyncMock()
    enhancer_service = AsyncMock()
    service = SessionMiningService(
        session, repository, lots, AsyncMock(), AsyncMock(), AsyncMock(), AsyncMock(),
        enhancer_service,
    )
    await service.close(
        user_id=uuid4(),
        session_id=uuid4(),
        tool_decays={lines[0].id: Decimal(8), lines[1].id: Decimal(2)},
        amplifier_tts={},
        produced_quantities={},
    )
    assert {
        call.kwargs["lot_id"]: call.kwargs["decay"]
        for call in lots.consume_tool_decay.await_args_list
    } == {first.id: Decimal(8), second.id: Decimal(2)}
    lots.consume_tool_decay.reset_mock()
    with pytest.raises(UnprocessingError):
        await service.close(
            user_id=uuid4(),
            session_id=uuid4(),
            tool_decays={line.id: Decimal(10) for line in lines},
            amplifier_tts={},
            produced_quantities={},
        )
    lots.consume_tool_decay.assert_not_awaited()


async def test_close_creates_mining_lots_for_positive_produced_lines():
    user_id, session_id = uuid4(), uuid4()
    produced = [
        SimpleNamespace(id=uuid4(), type=SessionLineType.PRODUCED, lot=None,
                        item=SimpleNamespace(economy=SimpleNamespace(tt=Decimal('0.1'))))
        for _ in range(3)
    ]
    session = MagicMock()
    session.in_transaction.return_value = False
    session.begin.return_value = AsyncMock()
    repository = AsyncMock()
    repository.get_session_for_close.return_value = SimpleNamespace(lines=produced, ended_at=None)
    lots = AsyncMock()
    enhancer_service = AsyncMock()
    service = SessionMiningService(
        session, repository, lots, AsyncMock(), AsyncMock(), AsyncMock(), AsyncMock(),
        enhancer_service,
    )

    await service.close(
        user_id=user_id, session_id=session_id, tool_decays={}, amplifier_tts={},
        produced_quantities={produced[0].id: 7, produced[1].id: 2, produced[2].id: 0},
    )

    assert lots.create_lot.await_count == 2
    assert {call.kwargs['session_line_id'] for call in lots.create_lot.await_args_list} == {
        produced[0].id, produced[1].id,
    }
    assert all(
        call.kwargs['lot_type'] == LotType.MINING for call in lots.create_lot.await_args_list
    )


@pytest.mark.parametrize(
    "limited,price,expected",
    [
        (False, LotValuation(Decimal(320), Decimal(372)), "10"),
        (True, LotValuation(Decimal(320), Decimal(372)), "11.625"),
        (True, LotValuation(Decimal(0), Decimal(372)), "10"),
        (True, None, "10"),
    ],
)
def test_tool_decay_uses_purchase_ratio(limited, price, expected):
    lot = equipment_lot(limited=limited)
    assert LotValuation.tool_decay_ttc(Decimal(10), lot.origin.item, price) == Decimal(expected)


async def test_creation_uses_highest_excavator_tier_for_the_shared_enhancer_list():
    """Allow socket four with T2 and T4 excavators and keep the finders' shared tier."""

    first = equipment_lot(tt="0.08", decay="0.1", tier=4)
    second = equipment_lot(tt="0.08", tier=2, item=first.origin.item)
    excavators = [equipment_lot(role="excavator", tier=tier) for tier in (2, 4)]
    for lot in [first, second, *excavators]:
        lot.is_active, lot.qty, lot.reserved = True, 1, 0

    session = MagicMock()
    session.in_transaction.return_value = False
    session.begin.return_value = AsyncMock()
    repository = AsyncMock()
    repository.get_open_session.return_value = None
    repository.create.return_value = SimpleNamespace(id=uuid4())
    line_service = AsyncMock()
    enhancer_service = AsyncMock()
    enhancer_service.validate_selection.return_value = []
    finder_service = AsyncMock()
    finder_service.get_owned_lot.side_effect = [first, second]
    excavator_service = AsyncMock()
    excavator_service.get_owned_lot.side_effect = excavators
    service = SessionMiningService(
        session, repository, SimpleNamespace(get_purchase_valuations=AsyncMock(return_value={})),
        line_service,
        finder_service, excavator_service, AsyncMock(), enhancer_service,
    )
    finder_enhancer, excavator_enhancer = uuid4(), uuid4()
    await service.create(
        user_id=uuid4(), clic=1, zone_id=None, search_type=SessionMiningSearchType.E,
        finders=[first.id, second.id], excavators=[lot.id for lot in excavators],
        finder_amplifiers=[], finder_enhancers={"s2": finder_enhancer},
        excavator_enhancers={"s4": excavator_enhancer},
    )

    assert repository.create.await_args.kwargs["probe_cost_tt"] == Decimal("0.5")
    selection = enhancer_service.validate_selection.await_args.kwargs
    assert selection["tiers"] == {Tool.FINDER: 2, Tool.EXCAVATOR: 4}
    assert selection["selections"] == {
        Tool.FINDER: {"s2": finder_enhancer},
        Tool.EXCAVATOR: {"s4": excavator_enhancer},
    }
