import asyncio
from datetime import timedelta
from decimal import Decimal
from uuid import uuid4

import pytest
from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import async_sessionmaker

from api.core.exceptions import UnprocessingError

from api.db.models import (
    Economy,
    Item,
    Lot,
    Material,
    MaterialType,
    Session,
    SessionLine,
    SessionTransaction,
    SessionTransactionStatus,
    SessionTransactionType,
    SessionTransactionTypeDetail,
    ToolLot,
    User,
)
from api.services.lot_service import get_lot_service
from api.services.session_transaction_service import get_session_transaction_service


async def given_user_and_stackable_item(test_db_session):
    """Create an isolated user and material item with a catalogue TT value."""

    user = User(pseudo=f"transaction-{uuid4().hex[:12]}", password_hash="hash")
    item = Item(name=f"Transaction material {uuid4()}")
    material_type = MaterialType(name=f"Transaction type {uuid4()}")
    test_db_session.add_all([user, item, material_type])
    await test_db_session.flush()
    test_db_session.add_all([
        Material(item_id=item.id, type=material_type.id),
        Economy(item_id=item.id, tt=Decimal("1.25")),
    ])
    await test_db_session.commit()
    await test_db_session.close()
    return user, item


async def given_user_and_unstackable_item(test_db_session):
    """Create an isolated user and a non-material item for tool transactions."""

    user = User(pseudo=f"transaction-tool-{uuid4().hex[:12]}", password_hash="hash")
    item = Item(name=f"Transaction tool {uuid4()}")
    test_db_session.add_all([user, item])
    await test_db_session.flush()
    test_db_session.add(Economy(item_id=item.id, tt=Decimal(20)))
    await test_db_session.commit()
    await test_db_session.close()
    return user, item


async def test_bdd_stackable_buy_persists_transaction_line_and_lot(test_db_session):
    """Persist a stackable BUY, its calculated TT, and its produced material lot."""

    user, item = await given_user_and_stackable_item(test_db_session)
    created = await get_session_transaction_service(test_db_session).create_buy_stackable(
        user_id=user.id,
        quantity=4,
        item_id=item.id,
        kind="material",
        fee=Decimal("0.50"),
        ttc=Decimal("5.50"),
        type_detail=SessionTransactionTypeDetail.TT,
    )

    transaction = await test_db_session.scalar(
        select(SessionTransaction).where(SessionTransaction.session_id == created.id)
    )
    line = await test_db_session.scalar(
        select(SessionLine).where(SessionLine.session_id == created.id)
    )
    lot = await test_db_session.scalar(select(Lot).where(Lot.origin_id == str(line.id)))

    assert transaction is not None
    assert transaction.type is SessionTransactionType.BUY
    assert transaction.status is None
    assert line.item_id == item.id
    assert line.quantity == 4
    assert transaction.tt == Decimal("5.00000")
    assert transaction.fee == Decimal("0.50")
    assert transaction.ttc == Decimal("5.50")
    assert lot is not None
    assert lot.user_id == user.id
    assert lot.qty == 4
    assert lot.reserved == 0


async def test_bdd_stackable_sell_reserves_then_returns_fifo_stock(test_db_session):
    """Reserve stackable stock for a SELL and release it when returned."""

    user, item = await given_user_and_stackable_item(test_db_session)
    service = get_session_transaction_service(test_db_session)
    buy = await service.create_buy_stackable(
        user_id=user.id,
        quantity=10,
        item_id=item.id,
        kind="material",
        fee=None,
        ttc=Decimal(13),
        type_detail=SessionTransactionTypeDetail.EXISTING_STOCK,
    )

    sell = await service.create_sell_stackable(
        user_id=user.id,
        item_id=item.id,
        quantity=4,
        tt=Decimal(4),
        ttc=Decimal("4.40"),
    )
    lot = await test_db_session.scalar(
        select(Lot)
        .join(Lot.origin)
        .where(SessionLine.session_id == buy.id)
    )
    assert lot is not None
    assert lot.qty == 10
    assert lot.reserved == 4

    await service.patch_status(
        user_id=user.id,
        session_id=sell.id,
        status=SessionTransactionStatus.RETURNED,
    )
    returned = await test_db_session.scalar(
        select(SessionTransaction).where(SessionTransaction.session_id == sell.id)
    )
    lot = await test_db_session.scalar(select(Lot).where(Lot.user_id == user.id))
    assert lot.qty == 10
    assert lot.reserved == 0
    assert returned is not None
    assert returned.status is SessionTransactionStatus.RETURNED


async def test_bdd_stackable_sell_sold_consumes_reserved_stock(test_db_session):
    """Consume reserved stackable stock and deactivate an exhausted lot on SOLD."""

    user, item = await given_user_and_stackable_item(test_db_session)
    service = get_session_transaction_service(test_db_session)
    await service.create_buy_stackable(
        user_id=user.id,
        quantity=3,
        item_id=item.id,
        kind="material",
        fee=None,
        ttc=Decimal(3),
        type_detail=SessionTransactionTypeDetail.GIFT,
    )
    sell = await service.create_sell_stackable(
        user_id=user.id,
        item_id=item.id,
        quantity=2,
        tt=Decimal(2),
        ttc=Decimal(2),
    )
    await service.patch_status(
        user_id=user.id,
        session_id=sell.id,
        status=SessionTransactionStatus.SOLDED,
    )

    lot = await test_db_session.scalar(select(Lot).where(Lot.user_id == user.id))
    assert lot is not None
    assert lot.qty == 1
    assert lot.reserved == 0
    assert lot.is_active is True


async def test_bdd_unstackable_tool_buy_sell_and_cancel_restores_lot(test_db_session):
    """Create, reserve, and cancel a tool transaction without consuming its lot."""

    user, item = await given_user_and_unstackable_item(test_db_session)
    service = get_session_transaction_service(test_db_session)
    buy = await service.create_buy_unstackable(
        user_id=user.id,
        item_id=item.id,
        kind="tool",
        tt=Decimal("12.345"),
        fee=None,
        ttc=Decimal(15),
        type_detail=SessionTransactionTypeDetail.AUCTION,
    )
    buy_line = await test_db_session.scalar(
        select(SessionLine).where(SessionLine.session_id == buy.id)
    )
    assert buy_line is not None
    lot = await test_db_session.scalar(select(Lot).where(Lot.origin_id == str(buy_line.id)))
    assert lot is not None
    tool_lot = await test_db_session.scalar(select(ToolLot).where(ToolLot.lot_id == lot.id))
    assert tool_lot is not None
    assert tool_lot.tt == Decimal("12.34500")

    sell = await service.create_sell_unstackable(
        user_id=user.id, lot_id=lot.id, tt=Decimal(13), ttc=Decimal(14)
    )
    await test_db_session.refresh(lot)
    assert lot.reserved == 1
    assert await get_lot_service(test_db_session).get_stock_quantities(user_id=user.id, item_id=item.id) == (1, 1)

    await service.patch_status(
        user_id=user.id,
        session_id=sell.id,
        status=SessionTransactionStatus.CANCELLED,
    )
    lot = await test_db_session.scalar(select(Lot).where(Lot.user_id == user.id))
    assert lot.qty == 1
    assert lot.reserved == 0
    assert lot.is_active is True


async def test_bdd_consumed_material_consumes_stock_and_records_zero_fee(
    test_db_session,
):
    """Consume material stock and persist matching TT/TTC with a zero fee."""

    user, item = await given_user_and_stackable_item(test_db_session)
    service = get_session_transaction_service(test_db_session)
    await service.create_buy_stackable(
        user_id=user.id,
        quantity=5,
        item_id=item.id,
        kind="material",
        fee=None,
        ttc=Decimal("6.25"),
        type_detail=SessionTransactionTypeDetail.EXISTING_STOCK,
    )

    consumed = await service.create_consumed_material(
        user_id=user.id, item_id=item.id, quantity=4
    )

    transaction = await test_db_session.scalar(
        select(SessionTransaction).where(SessionTransaction.session_id == consumed.id)
    )
    line = await test_db_session.scalar(
        select(SessionLine).where(SessionLine.session_id == consumed.id)
    )
    assert line is not None
    lot = await test_db_session.scalar(select(Lot).where(Lot.user_id == user.id))

    assert transaction is not None
    assert transaction.type is SessionTransactionType.CONSUMED
    assert transaction.status is SessionTransactionStatus.SOLDED
    assert line.quantity == 4
    assert transaction.tt == Decimal("5.00000")
    assert transaction.ttc == Decimal("5.00000")
    assert transaction.fee == Decimal("0.00")
    assert lot is not None
    assert lot.qty == 1
    assert lot.reserved == 0


async def test_stock_quantities_include_all_active_reservations(test_db_session):
    user, item = await given_user_and_stackable_item(test_db_session)
    transactions = get_session_transaction_service(test_db_session)
    lots = get_lot_service(test_db_session)
    other_user = User(pseudo=f"other-{uuid4().hex[:12]}", password_hash="hash")
    test_db_session.add(other_user)
    await test_db_session.commit()
    assert await lots.get_stock_quantities(user_id=user.id, item_id=item.id) == (0, 0)

    for owner, quantity in [(user, 3), (user, 7), (other_user, 20)]:
        await transactions.create_buy_stackable(
            user_id=owner.id, item_id=item.id, quantity=quantity, kind="material",
            fee=None, ttc=Decimal(30), type_detail=SessionTransactionTypeDetail.GIVEN,
        )
    for quantity, reserved in [(4, 4), (6, 10)]:
        await transactions.create_sell_stackable(
            user_id=user.id, item_id=item.id, quantity=quantity,
            tt=Decimal(quantity), ttc=Decimal(quantity),
        )
        assert await lots.get_stock_quantities(user_id=user.id, item_id=item.id) == (10, reserved)
        assert await lots.get_stock_quantities(user_id=other_user.id, item_id=item.id) == (20, 0)


@pytest.mark.parametrize("stackable", [True, False])
async def test_concurrent_sales_cannot_reserve_the_same_stock(test_engine, stackable):
    factory = async_sessionmaker(test_engine, expire_on_commit=False)
    async with factory() as setup:
        if stackable:
            user, item = await given_user_and_stackable_item(setup)
        else:
            user, item = await given_user_and_unstackable_item(setup)
        service = get_session_transaction_service(setup)
        common = dict(
            user_id=user.id, item_id=item.id, fee=None, ttc=Decimal(20),
            type_detail=SessionTransactionTypeDetail.GIVEN,
        )
        if stackable:
            await service.create_buy_stackable(**common, kind="material", quantity=3)
        else:
            await service.create_buy_unstackable(**common, kind="tool", tt=Decimal(10))
        await setup.commit()
        lot = await setup.scalar(select(Lot).where(Lot.user_id == user.id))
        lot_id = lot.id
        material_type_id = await setup.scalar(select(Material.type).where(Material.item_id == item.id))

    async def sell():
        async with factory() as session:
            service = get_session_transaction_service(session)
            try:
                if stackable:
                    await service.create_sell_stackable(
                        user_id=user.id, item_id=item.id, quantity=2,
                        tt=Decimal(2), ttc=Decimal(3),
                    )
                else:
                    await service.create_sell_unstackable(
                        user_id=user.id, lot_id=lot_id, tt=Decimal(10), ttc=Decimal(12),
                    )
                await session.commit()
                return True
            except UnprocessingError:
                await session.rollback()
                return False

    try:
        results = await asyncio.wait_for(asyncio.gather(sell(), sell()), timeout=10)
        assert sorted(results) == [False, True]
        async with factory() as session:
            quantities = await get_lot_service(session).get_stock_quantities(
                user_id=user.id, item_id=item.id,
            )
            assert quantities == ((3, 2) if stackable else (1, 1))
    finally:
        async with factory.begin() as session:
            await session.execute(delete(SessionLine).where(SessionLine.lot_id == lot_id))
            await session.execute(delete(Lot).where(Lot.id == lot_id))
            await session.execute(delete(Session).where(Session.user_id == user.id))
            await session.execute(delete(User).where(User.id == user.id))
            await session.execute(delete(Material).where(Material.item_id == item.id))
            await session.execute(delete(Economy).where(Economy.item_id == item.id))
            await session.execute(delete(Item).where(Item.id == item.id))
            if material_type_id is not None:
                await session.execute(delete(MaterialType).where(MaterialType.id == material_type_id))


async def test_bdd_stock_adjustment_consumes_fifo_without_gain(test_db_session):
    """Record both adjustment directions and preserve source lot valuations."""
    user, item = await given_user_and_stackable_item(test_db_session)
    service = get_session_transaction_service(test_db_session)
    first = await service.create_buy_stackable(
        user_id=user.id, item_id=item.id, quantity=3, kind="material",
        fee=Decimal(0), ttc=Decimal("3.75"), type_detail=SessionTransactionTypeDetail.TT,
    )
    second = await service.create_buy_stackable(
        user_id=user.id, item_id=item.id, quantity=5, kind="material",
        fee=Decimal(0), ttc=Decimal("6.25"), type_detail=SessionTransactionTypeDetail.TT,
    )
    first_line = await test_db_session.scalar(select(SessionLine).where(SessionLine.session_id == first.id))
    second_line = await test_db_session.scalar(select(SessionLine).where(SessionLine.session_id == second.id))
    first_lot = await test_db_session.scalar(select(Lot).where(Lot.origin_id == first_line.id))
    second_lot = await test_db_session.scalar(select(Lot).where(Lot.origin_id == second_line.id))
    # Both lots share the transaction timestamp: age the first so FIFO order is defined.
    first_lot.created_at -= timedelta(seconds=1)
    await test_db_session.flush()
    valuations = (first_lot.final_valuation, second_lot.final_valuation)

    sale = await service.adjust_stackable_stock(
        user_id=user.id, item_id=item.id, quantity=4, expected_quantity=8
    )
    await test_db_session.refresh(first_lot)
    await test_db_session.refresh(second_lot)
    assert (first_lot.qty, second_lot.qty) == (0, 4)
    assert (first_lot.final_valuation, second_lot.final_valuation) == valuations
    assert sale.transaction.type_detail is SessionTransactionTypeDetail.ADJUSTMENT
    assert sale.transaction.status is SessionTransactionStatus.SOLDED
    assert sale.transaction.tt == sale.transaction.ttc == Decimal("5")
    assert sale.transaction.fee == 0

    purchase = await service.adjust_stackable_stock(
        user_id=user.id, item_id=item.id, quantity=6, expected_quantity=4
    )
    assert purchase.transaction.type_detail is SessionTransactionTypeDetail.ADJUSTMENT
    assert purchase.transaction.tt == purchase.transaction.ttc == Decimal("2.5")
    assert await get_lot_service(test_db_session).get_stock_quantities(
        user_id=user.id, item_id=item.id
    ) == (6, 0)
