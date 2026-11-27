"""Regression coverage for mining estimates, pooled L TT and repairable unlimited tools."""

from decimal import Decimal
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock
from uuid import uuid4

import pytest
from api.core.exceptions import UnprocessingError
from api.db.models import SessionLineType, SessionMiningSearchType, Tool
from api.services.session_line_service import SessionLineService
from api.services.session_mining_service import SessionMiningService


def equipment_lot(*, role="finder", limited=True, tt="183", decay="2", tier=0, item=None):
    """Build a tool lot with the catalogue fields used by mining calculations."""

    if item is None:
        detail = SimpleNamespace(is_limited=limited, ammo_burn=10)
        item = SimpleNamespace(
            id=uuid4(), name="Tool (L)" if limited else "Tool", finder=None, excavator=None, finder_amplifier=None,
            refiner=None, enhancer=None, economy=SimpleNamespace(
                decay=Decimal(decay), avg_mu_percent=None, avg_mu_plus=None
            ),
        )
        setattr(item, role, detail)
    return SimpleNamespace(
        id=uuid4(), origin=SimpleNamespace(item=item),
        tool_lot=SimpleNamespace(tt=Decimal(tt) if tt is not None else None, tier=tier),
    )


@pytest.mark.parametrize("search_type,ammo", [(SessionMiningSearchType.E, "5"), (SessionMiningSearchType.O, "10"), (SessionMiningSearchType.EO, "15")])
def test_mining_ammo_and_finder_decay(search_type, ammo):
    """Apply E/O/EO ammo multipliers independently from the tool decay multiplier."""

    finder = equipment_lot(decay="0.1")
    count = Decimal(len(search_type.value))
    tt, ttc = SessionMiningService._calculate_costs(
        finder_lots=[finder], amplifier_lots=[], clic=10,
        multiplier=count, search_type=search_type,
    )
    assert tt == Decimal(ammo) + count
    assert ttc == tt


def test_finders_pool_tt_across_different_tiers():
    """Allow one finder model with different tiers and enough combined limited TT."""

    first = equipment_lot(tt="6", decay="1", tier=4)
    second = equipment_lot(tt="6", tier=0, item=first.origin.item)
    SessionMiningService._validate_identical_finders([first, second])
    SessionMiningService._validate_limited_tool_capacity([first, second], role="finder", clic=10, multiplier=Decimal(1))
    with pytest.raises(UnprocessingError):
        SessionMiningService._validate_limited_tool_capacity([first, second], role="finder", clic=13, multiplier=Decimal(1))


@pytest.mark.parametrize("multiplier,capacity", [(1, 182), (2, 90)])
def test_amplifier_residue_is_not_pooled(multiplier, capacity):
    """Two 183-TT amplifiers with decay 2 cover 182 or 90 whole clicks."""

    first = equipment_lot(role="finder_amplifier")
    second = equipment_lot(role="finder_amplifier", item=first.origin.item)
    SessionMiningService._validate_amplifier_capacity([first, second], clic=capacity, multiplier=Decimal(multiplier))
    with pytest.raises(UnprocessingError):
        SessionMiningService._validate_amplifier_capacity([first, second], clic=capacity + 1, multiplier=Decimal(multiplier))


def test_unlimited_tools_can_be_repaired():
    """Do not impose current TT limits on unlimited finders or amplifiers."""

    finder = equipment_lot(limited=False, tt="0")
    amplifier = equipment_lot(role="finder_amplifier", limited=False, tt="0")
    SessionMiningService._validate_limited_tool_capacity([finder], role="finder", clic=100, multiplier=Decimal(2))
    SessionMiningService._validate_amplifier_capacity([amplifier], clic=100, multiplier=Decimal(2))
    tt, _ = SessionMiningService._calculate_costs(finder_lots=[finder], amplifier_lots=[amplifier], clic=100, multiplier=Decimal(2), search_type=SessionMiningSearchType.EO)
    assert tt == Decimal("950")


def test_tool_lines_do_not_multiply_session_decay_by_number_of_tools():
    """Allocate finder decay once and defer excavator costs to confirmation."""

    finder = equipment_lot(tt="6", decay="1")
    second = equipment_lot(tt="6", item=finder.origin.item)
    excavator = equipment_lot(role="excavator")
    lines = SessionMiningService._build_tool_lines(finder_lots=[finder, second], excavator_lots=[excavator], amplifier_lots=[], clic=10, multiplier=Decimal(1))
    assert [line.get("decay") for line in lines] == [Decimal(6), Decimal(4), None]


async def test_current_session_totals_include_each_socket_and_stored_decay():
    """Sum FIFO usage, keep tool roles separate and count planned decay once."""

    finder = equipment_lot(tier=4)
    finder.origin.item.economy.avg_mu_percent = Decimal(120)
    second_finder = equipment_lot(tier=2, item=finder.origin.item)
    amplifier = equipment_lot(role="finder_amplifier")
    excavator = equipment_lot(role="excavator")
    lines = [
        SimpleNamespace(
            lot=lot,
            type=SessionLineType.CONSUMED,
            decay=SimpleNamespace(decay_ttc=Decimal(decay)) if decay is not None else None,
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
    for item, quantity in [
        (enhancers[0], 2), (enhancers[0], 3), (enhancers[1], 0), (enhancers[2], 1)
    ]:
        lines.append(
            SimpleNamespace(
                lot=SimpleNamespace(origin=SimpleNamespace(item=item), tool_lot=None),
                type=SessionLineType.CONSUMED,
                quantity=quantity,
            )
        )
    repository = AsyncMock()
    repository.get_open_session.return_value = SimpleNamespace(
        mining=SimpleNamespace(clic=10, search_type=SessionMiningSearchType.EO),
        lines=lines,
    )
    line_service = SessionLineService(
        MagicMock(), MagicMock(), MagicMock(), MagicMock()
    )
    service = SessionMiningService(
        MagicMock(), repository, MagicMock(), line_service,
        MagicMock(), MagicMock(), MagicMock(),
    )

    current = await service.get_open_session(user_id=uuid4())

    assert current is not None
    assert current.clics == 10
    assert current.finders == [finder, second_finder]
    assert current.finder_tier == 2
    assert current.finder_amplifiers == [amplifier]
    assert current.excavators == [excavator]
    assert current.finder_enhancers == [(enhancers[0], 5), (enhancers[1], 0)]
    assert current.excavator_enhancers == [(enhancers[2], 1)]
    assert current.total_tt == Decimal(32)
    assert current.total_ttc == Decimal(37)


def test_multiple_amplifier_models_are_rejected():
    """Reject a crafted request mixing amplifier models despite sufficient stock."""

    with pytest.raises(UnprocessingError):
        SessionMiningService._validate_amplifier_capacity([equipment_lot(role="finder_amplifier"), equipment_lot(role="finder_amplifier")], clic=1, multiplier=Decimal(1))



def test_finders_reject_unnecessary_limited_and_unlimited_tools():
    """One sufficient L finder or repairable UL finder must stand alone."""

    first = equipment_lot(tt="10", decay="1")
    second = equipment_lot(tt="2", item=first.origin.item)
    with pytest.raises(UnprocessingError):
        SessionMiningService._validate_limited_tool_capacity([first, second], role="finder", clic=10, multiplier=Decimal(1))
    SessionMiningService._validate_limited_tool_capacity([first], role="finder", clic=10, multiplier=Decimal(1))
    unlimited = equipment_lot(limited=False, tt="0")
    with pytest.raises(UnprocessingError):
        SessionMiningService._validate_limited_tool_capacity([unlimited, equipment_lot(item=unlimited.origin.item)], role="finder", clic=10, multiplier=Decimal(1))


@pytest.mark.parametrize("second_tt", ["3", "10"])
def test_finder_decay_follows_selection_order(second_tt):
    """Keep the first finder before a lower-TT lot or one that could cover the session alone."""

    first = equipment_lot(tt="8", decay="1")
    second = equipment_lot(tt=second_tt, item=first.origin.item)
    SessionMiningService._validate_limited_tool_capacity(
        [first, second], role="finder", clic=10, multiplier=Decimal(1)
    )
    assert SessionMiningService._allocate_finder_decay([first, second], Decimal(10)) == [
        {"lot_id": first.id, "decay": Decimal(8)},
        {"lot_id": second.id, "decay": Decimal(2)},
    ]


async def test_close_consumes_each_finders_allocated_share_once():
    """Use each stored allocation at closing even when it differs from TT order."""

    first = equipment_lot(tt="8", decay="1")
    second = equipment_lot(tt="3", item=first.origin.item)
    lines = [SimpleNamespace(id=uuid4(), lot=lot, lot_id=lot.id, type=SessionLineType.CONSUMED, decay=SimpleNamespace(decay_ttc=Decimal(decay))) for lot, decay in [(first, 8), (second, 2)]]
    session = MagicMock()
    session.in_transaction.return_value = False
    session.begin.return_value = AsyncMock()
    repository = AsyncMock()
    repository.get_session_for_close.return_value = SimpleNamespace(lines=lines, ended_at=None)
    lots = AsyncMock()
    service = SessionMiningService(session, repository, lots, AsyncMock(), AsyncMock(), AsyncMock(), AsyncMock())
    await service.close(user_id=uuid4(), session_id=uuid4(), tool_decays={lines[0].id: Decimal(8), lines[1].id: Decimal(2)}, amplifier_tts={}, enhancer_quantities={}, produced_quantities={})
    assert [call.kwargs["lot_id"] for call in lots.consume_tool_decay.await_args_list] == [second.id, first.id]
    assert [call.kwargs["decay"] for call in lots.consume_tool_decay.await_args_list] == [Decimal(2), Decimal(8)]
    lots.consume_tool_decay.reset_mock()
    with pytest.raises(UnprocessingError):
        await service.close(user_id=uuid4(), session_id=uuid4(), tool_decays={line.id: Decimal(10) for line in lines}, amplifier_tts={}, enhancer_quantities={}, produced_quantities={})
    lots.consume_tool_decay.assert_not_awaited()


@pytest.mark.parametrize("limited,percent,plus,expected", [(False, "150", "10", "2"), (False, None, "10", "2"), (True, "150", None, "3"), (True, None, None, "2")])
def test_estimated_ttc_marks_up_only_limited_items(limited, percent, plus, expected):
    """Use catalogue markup for L costs and keep unlimited costs at exactly TT."""

    lot = equipment_lot(limited=limited)
    item = lot.origin.item
    item.economy.avg_mu_percent = Decimal(percent) if percent is not None else None
    item.economy.avg_mu_plus = Decimal(plus) if plus is not None else None
    assert SessionMiningService._with_markup(Decimal(2), item) == Decimal(expected)
    assert SessionMiningService._with_markup(Decimal(0), item) == Decimal(0)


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
    line_service.prepare_mining_enhancers.return_value = []
    finder_service = AsyncMock()
    finder_service.get_owned_lot.side_effect = [first, second]
    excavator_service = AsyncMock()
    excavator_service.get_owned_lot.side_effect = excavators
    service = SessionMiningService(
        session, repository, AsyncMock(), line_service,
        finder_service, excavator_service, AsyncMock(),
    )
    finder_enhancer, excavator_enhancer = uuid4(), uuid4()
    await service.create(
        user_id=uuid4(), clic=1, zone_id=None, search_type=SessionMiningSearchType.E,
        finders=[first.id, second.id], excavators=[lot.id for lot in excavators],
        finder_amplifiers=[], finder_enhancers=[finder_enhancer],
        excavator_enhancers=[excavator_enhancer],
    )

    assert [
        (call.kwargs["tool"], call.kwargs["max_socket"], call.kwargs["item_ids"])
        for call in line_service.prepare_mining_enhancers.await_args_list
    ] == [
        ("FINDER", 2, [finder_enhancer]),
        ("EXCAVATOR", 4, [excavator_enhancer]),
    ]
