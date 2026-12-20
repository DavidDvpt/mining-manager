from datetime import UTC, date, datetime
from uuid import uuid4

from api.schemas import PlanetResponse, ZoneResponse


def test_response_dates_accept_timestamps_with_a_time():
    stamp = datetime(2026, 1, 2, 13, 45, tzinfo=UTC)

    planet = PlanetResponse(id=uuid4(), name="Calypso", created_at=stamp, updated_at=stamp)
    zone = ZoneResponse(
        id=uuid4(), name="Zone", planet_id=planet.id, user_id=uuid4(),
        created_at=stamp, updated_at=None,
    )

    assert planet.created_at == planet.updated_at == zone.created_at == date(2026, 1, 2)
    assert zone.updated_at is None
