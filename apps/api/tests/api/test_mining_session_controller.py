from datetime import datetime, timezone
from decimal import Decimal
from types import SimpleNamespace
from uuid import uuid4

from fastapi.testclient import TestClient

from api.api.deps import get_current_user
from api.api.v1 import mining_session_controller
from api.core.config import get_settings
from api.db import get_session
from api.db.models import LotType, SessionMiningSearchType
from api.entities.consumed_line_category import ConsumedLineCategory
from api.entities.lot_valuation import LotValuation
from api.main import app
from api.services.session_mining_service import ConsumedMiningLine, CurrentMiningSession


def endpoint(path: str) -> str:
    """Build an API v1 endpoint path for a controller test."""

    return f"{get_settings().api_v1_prefix}{path}"


def test_close_mining_session_maps_payload_to_service(monkeypatch):
    """Forward every close payload collection to the mining-session service."""

    user_id = uuid4()
    session_id = uuid4()
    finder_line_id = uuid4()
    excavator_line_id = uuid4()
    amplifier_line_id = uuid4()
    produced_line_id = uuid4()
    calls = {}

    async def fake_close(**kwargs):
        """Capture close arguments and return a serialized session fixture."""

        calls.update(kwargs)
        return SimpleNamespace(
            id=session_id,
            user_id=user_id,
            started_at=datetime(2026, 11, 1, tzinfo=timezone.utc),
            ended_at=datetime(2026, 11, 4, tzinfo=timezone.utc),
        )

    monkeypatch.setattr(
        mining_session_controller,
        "get_session_mining_service",
        lambda _session: SimpleNamespace(close=fake_close),
    )

    async def fake_session():
        """Yield a placeholder database dependency for the controller test."""

        yield object()

    async def fake_current_user():
        """Return the authenticated user used by the request."""

        return {"id": user_id, "role": "USER", "pseudo": "test-user"}

    app.dependency_overrides[get_session] = fake_session
    app.dependency_overrides[get_current_user] = fake_current_user
    payload = {
        "finders": [{"lineId": str(finder_line_id), "decay": "1.10"}],
        "excavators": [{"lineId": str(excavator_line_id), "decay": "2.20"}],
        "amplifiers": [
            {
                "lineId": str(amplifier_line_id),
                "decay": "0.30",
                "tt": "12.50",
            }
        ],
        "produced": [{"lineId": str(produced_line_id), "quantity": 7}],
        "enhancers": [{"itemId": str(produced_line_id), "quantity": 3}],
    }
    try:
        with TestClient(app) as client:
            response = client.patch(
                endpoint(f"/mining/{session_id}/close"), json=payload
            )
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 200
    assert response.json() == {
        "id": str(session_id),
        "userId": str(user_id),
        "startedAt": "2026-11-01T00:00:00Z",
        "endedAt": "2026-11-04T00:00:00Z",
    }
    assert calls == {
        "user_id": user_id,
        "session_id": session_id,
        "tool_decays": {
            finder_line_id: Decimal("1.10"),
            excavator_line_id: Decimal("2.20"),
            amplifier_line_id: Decimal("0.30"),
        },
        "amplifier_tts": {amplifier_line_id: Decimal("12.50")},
        "produced_quantities": {produced_line_id: 7},
        "enhancer_quantities": {produced_line_id: 3},
    }


def test_current_mining_session_returns_null_without_an_open_session(monkeypatch):
    """Expose authenticated open-session absence without allowing cross-user lookup."""

    user_id = uuid4()
    calls = {}

    async def fake_get_open_session(**kwargs):
        """Capture the authenticated owner used for the session lookup."""

        calls.update(kwargs)
        return None

    async def fake_session():
        """Provide a placeholder database dependency for this request."""

        yield object()

    async def fake_user():
        """Return the signed-in owner independently of request parameters."""

        return {"id": user_id, "role": "USER", "pseudo": "test-user"}

    monkeypatch.setattr(
        mining_session_controller,
        "get_session_mining_service",
        lambda _: SimpleNamespace(get_open_session=fake_get_open_session),
    )
    app.dependency_overrides[get_session] = fake_session
    app.dependency_overrides[get_current_user] = fake_user
    try:
        with TestClient(app) as client:
            response = client.get(endpoint("/mining/current"))
    finally:
        app.dependency_overrides.clear()
    assert response.status_code == 200
    assert response.json() is None
    assert calls == {"user_id": user_id}


def _tool_lot(name: str) -> SimpleNamespace:
    """Build an owned tool lot with every serialized field."""

    summary_fields = (
        "img_id", "nexus_id", "weight", "is_untradeable", "is_rare", "is_active",
        "nexus_url", "description", "created_at", "updated_at",
    )
    item = SimpleNamespace(id=uuid4(), name=name, **dict.fromkeys(summary_fields))
    return SimpleNamespace(
        id=uuid4(), user_id=uuid4(), type=LotType.TRANSACTION, qty=1, reserved=0,
        final_valuation=Decimal(0), is_active=True, updated_at=None,
        created_at=datetime(2026, 11, 1, tzinfo=timezone.utc),
        origin=SimpleNamespace(item=item),
        tool_lot=SimpleNamespace(tier=1, tt=Decimal(5), is_default=False),
    )


def test_current_mining_session_exposes_consumed_lines_and_markup(monkeypatch):
    """Serialize recorded decay per line and the markup of limited tools only."""

    user_id = uuid4()
    finder, limited, unlimited = map(_tool_lot, ("Finder (L)", "Extractor (L)", "Extractor"))
    line = ConsumedMiningLine(
        id=uuid4(), lot_id=finder.id, item=finder.origin.item,
        category=ConsumedLineCategory.FINDER, quantity=None,
        decay_tt=Decimal(10), cost_tt=Decimal(10), cost_ttc=Decimal("11.625"),
    )
    price = LotValuation(Decimal(100), Decimal(150))
    current = CurrentMiningSession(
        session=SimpleNamespace(
            id=uuid4(), user_id=user_id, ended_at=None,
            started_at=datetime(2026, 11, 1, tzinfo=timezone.utc),
            mining=SimpleNamespace(
                probe_cost_tt=Decimal(1), search_type=SessionMiningSearchType.E
            ),
        ),
        clics=1, finders=[finder], finder_tier=1, excavators=[limited, unlimited],
        excavator_line_ids={}, finder_amplifiers=[], finder_enhancers=[],
        excavator_enhancers=[], consumed_lines=[line],
        purchase_prices={limited.id: price, unlimited.id: price},
        total_tt=Decimal(11), total_ttc=Decimal("12.625"),
    )

    async def fake_get_open_session(**_kwargs):
        """Return the open session fixture."""

        return current

    monkeypatch.setattr(
        mining_session_controller,
        "get_session_mining_service",
        lambda _: SimpleNamespace(get_open_session=fake_get_open_session),
    )
    monkeypatch.setitem(app.dependency_overrides, get_session, lambda: object())
    monkeypatch.setitem(app.dependency_overrides, get_current_user, lambda: {"id": user_id})
    with TestClient(app) as client:
        response = client.get(endpoint("/mining/current"))

    assert response.status_code == 200, response.text
    data = response.json()
    [consumed] = data["consumedLines"]
    assert consumed["id"] == str(line.id)
    assert consumed["lotId"] == str(finder.id)
    assert consumed["item"]["name"] == "Finder (L)"
    assert consumed["category"] == "FINDER"
    assert consumed["quantity"] is None
    assert [Decimal(consumed[key]) for key in ("decayTt", "costTt", "costTtc")] == [
        Decimal(10), Decimal(10), Decimal("11.625"),
    ]
    first, second = data["excavators"]
    assert Decimal(first["purchaseMarkupPercent"]) == 150
    assert second["purchaseMarkupPercent"] is None
    assert Decimal(second["purchaseMarkupPed"]) == 50
