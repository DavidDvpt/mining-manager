from decimal import Decimal
from uuid import uuid4

from api.db.models import (
    Item,
    Lot,
    LotType,
    Session,
    SessionLine,
    SessionLineType,
    SessionMining,
    SessionMiningSearchType,
    SessionTransaction,
    SessionTransactionStatus,
    SessionTransactionType,
    User,
)
from api.schemas.valuation_schema import (
    ItemLotsValuationResponse,
    SessionLotsValuationResponse,
    ValuationSessionType,
)
from api.services.valuation_service import get_valuation_service


async def test_bdd_valuation_weights_buy_and_mining_lots_by_scope(test_db_session):
    """Calculate historical and remaining percentages from real owned lots."""

    user = User(pseudo=f"valuation-{uuid4().hex[:12]}", password_hash="hash")
    item = Item(name=f"Valuation item {uuid4()}")
    test_db_session.add_all([user, item])
    await test_db_session.flush()

    buy_session = Session(user=user)
    buy_transaction = SessionTransaction(
        type=SessionTransactionType.BUY,
        status=SessionTransactionStatus.SOLDED,
    )
    buy_session.transaction = buy_transaction
    buy_line = SessionLine(
        session=buy_session,
        item=item,
        type=SessionLineType.PRODUCED,
        quantity=10,
    )
    buy_transaction.tt = Decimal(100)
    buy_transaction.ttc = Decimal(120)

    inactive_buy_session = Session(user=user)
    inactive_buy_transaction = SessionTransaction(
        type=SessionTransactionType.BUY,
        status=SessionTransactionStatus.SOLDED,
    )
    inactive_buy_session.transaction = inactive_buy_transaction
    inactive_buy_line = SessionLine(
        session=inactive_buy_session,
        item=item,
        type=SessionLineType.PRODUCED,
        quantity=10,
    )
    inactive_buy_transaction.tt = Decimal(100)
    inactive_buy_transaction.ttc = Decimal(110)

    mining_session = Session(user=user)
    mining_session.mining = SessionMining(
        probe_cost_tt=0,
        clic=1,
        search_type=SessionMiningSearchType.E,
    )
    mining_line = SessionLine(
        session=mining_session,
        item=item,
        type=SessionLineType.PRODUCED,
        quantity=5,
    )
    test_db_session.add_all(
        [
            buy_session,
            inactive_buy_session,
            mining_session,
            buy_line,
            inactive_buy_line,
            mining_line,
        ]
    )
    await test_db_session.flush()

    test_db_session.add_all(
        [
            Lot(
                user_id=user.id,
                type=LotType.TRANSACTION,
                origin_id=str(buy_line.id),
                qty=10,
                reserved=4,
                is_active=True,
            ),
            Lot(
                user_id=user.id,
                type=LotType.TRANSACTION,
                origin_id=str(inactive_buy_line.id),
                qty=10,
                is_active=False,
            ),
            Lot(
                user_id=user.id,
                type=LotType.MINING,
                origin_id=str(mining_line.id),
                qty=5,
                reserved=1,
                is_active=True,
            ),
        ]
    )
    await test_db_session.flush()

    service = get_valuation_service(test_db_session)
    all_valuation = await service.get_item_valuation(
        user_id=user.id,
        item_id=item.id,
    )
    transaction_valuation = await service.get_item_valuation(
        user_id=user.id,
        item_id=item.id,
        session_type=ValuationSessionType.TRANSACTION,
    )
    mining_valuation = await service.get_item_valuation(
        user_id=user.id,
        item_id=item.id,
        session_type=ValuationSessionType.MINING,
    )

    assert all_valuation is not None
    assert all_valuation["average_purchase_percent"] == Decimal("112.000000")
    assert all_valuation["remaining_purchase_percent"] == Decimal("112.000000")
    assert transaction_valuation is not None
    assert transaction_valuation["average_purchase_percent"] == Decimal("115.000000")
    assert transaction_valuation["remaining_purchase_percent"] == Decimal("120.000000")
    assert mining_valuation is not None
    assert mining_valuation["average_purchase_percent"] == Decimal("100.000000")
    assert mining_valuation["remaining_purchase_percent"] == Decimal("100.000000")

    mining_lots = await service.get_item_lot_valuation(
        user_id=user.id,
        item_id=None,
        session_type=ValuationSessionType.MINING,
        origin_session_id=mining_session.id,
    )
    trade_lots = await service.get_item_lot_valuation(
        user_id=user.id,
        item_id=item.id,
        session_type=ValuationSessionType.TRANSACTION,
    )

    assert mining_lots is not None
    mining_response = SessionLotsValuationResponse.model_validate(
        {
            "session_id": mining_session.id,
            "session_type": ValuationSessionType.MINING,
            "lots": mining_lots["lots"],
            "calculated_at": mining_lots["calculated_at"],
        }
    )
    assert len(mining_response.lots) == 1
    assert mining_response.lots[0].origin_session_id == mining_session.id
    assert trade_lots is not None
    trade_response = ItemLotsValuationResponse.model_validate(trade_lots)
    assert len(trade_response.lots) == 2
    assert all(
        lot.origin_session_type == "TRANSACTION" for lot in trade_response.lots
    )


async def test_bdd_lot_valuation_attributes_only_sold_profit(test_db_session):
    """Trace a BUY lot to a SOLDED sale and ignore returned transactions."""

    user = User(pseudo=f"lot-valuation-{uuid4().hex[:12]}", password_hash="hash")
    item = Item(name=f"Lot valuation item {uuid4()}")
    test_db_session.add_all([user, item])
    await test_db_session.flush()

    buy_session = Session(user=user)
    buy_transaction = SessionTransaction(
        type=SessionTransactionType.BUY,
        status=SessionTransactionStatus.SOLDED,
    )
    buy_session.transaction = buy_transaction
    buy_line = SessionLine(
        session=buy_session,
        item=item,
        type=SessionLineType.PRODUCED,
        quantity=10,
    )
    buy_transaction.tt = Decimal(100)
    buy_transaction.ttc = Decimal(120)
    test_db_session.add_all([buy_session, buy_line])
    await test_db_session.flush()

    lot = Lot(
        user_id=user.id,
        type=LotType.TRANSACTION,
        origin_id=str(buy_line.id),
        qty=10,
    )
    test_db_session.add(lot)
    await test_db_session.flush()

    sold_session = Session(user=user)
    sold_transaction = SessionTransaction(
        type=SessionTransactionType.SELL,
        status=SessionTransactionStatus.SOLDED,
    )
    sold_session.transaction = sold_transaction
    sold_line = SessionLine(
        session=sold_session,
        lot=lot,
        type=SessionLineType.CONSUMED,
        quantity=10,
    )
    sold_transaction.tt = Decimal(100)
    sold_transaction.ttc = Decimal(130)
    sold_transaction.fee = Decimal(5)

    returned_session = Session(user=user)
    returned_transaction = SessionTransaction(
        type=SessionTransactionType.SELL,
        status=SessionTransactionStatus.RETURNED,
    )
    returned_session.transaction = returned_transaction
    returned_line = SessionLine(
        session=returned_session,
        lot=lot,
        type=SessionLineType.CONSUMED,
        quantity=1,
    )
    returned_transaction.tt = Decimal(10)
    returned_transaction.ttc = Decimal(100)
    returned_transaction.fee = Decimal(0)
    test_db_session.add_all(
        [sold_session, sold_line, returned_session, returned_line]
    )
    await test_db_session.flush()

    valuation = await get_valuation_service(test_db_session).get_item_lot_valuation(
        user_id=user.id,
        item_id=item.id,
    )

    assert valuation is not None
    response = ItemLotsValuationResponse.model_validate(valuation)
    assert response.lots[0].origin_session_type == "TRANSACTION"
    assert response.lots[0].origin_session_id == buy_session.id
    assert response.lots[0].generated_sell_profit == Decimal(25)
