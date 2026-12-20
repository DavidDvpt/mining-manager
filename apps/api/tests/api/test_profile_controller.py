"""Exercise the authenticated profile API."""

from types import SimpleNamespace
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient

from api.api.deps import get_current_user
from api.core.config import get_settings
from api.db import get_session
from api.db.repositories import ProfileRepository
from api.main import app


@pytest.fixture
def profile_client(monkeypatch):
    """Provide an authenticated client backed by an in-memory profile."""
    user_id = uuid4()
    profile = SimpleNamespace(user_id=user_id, email="user@example.com", firstname="Ada",
                              lastname="Lovelace")

    class Session:
        async def flush(self):
            """Stand in for the database flush."""

        async def commit(self):
            """Stand in for the database commit."""

    async def session():
        """Provide the request session."""
        yield Session()

    async def current_user():
        """Authenticate the profile owner."""
        return {"id": user_id}

    async def get_by_user_id(_repository, requested_id):
        """Return only the authenticated user's profile."""
        return profile if requested_id == user_id else None

    monkeypatch.setattr(ProfileRepository, "get_by_user_id", get_by_user_id)
    app.dependency_overrides[get_session] = session
    app.dependency_overrides[get_current_user] = current_user
    with TestClient(app) as client:
        yield client, profile
    app.dependency_overrides.clear()


def test_profile_exposes_identity_without_tracker_preferences(profile_client):
    """Return only identity fields: tracker preferences are kept in the browser."""
    client, profile = profile_client
    path = f"{get_settings().api_v1_prefix}/profile"
    response = client.get(path)
    assert response.status_code == 200
    assert response.json() == {"userId": str(profile.user_id), "email": "user@example.com",
                               "firstName": "Ada", "lastName": "Lovelace"}


def test_profile_cannot_be_patched_and_requires_authentication(profile_client):
    """Reject the removed update endpoint and anonymous reads."""
    client, _ = profile_client
    path = f"{get_settings().api_v1_prefix}/profile"
    assert client.patch(path, json={"chatTrackerConsent": True}).status_code == 405
    app.dependency_overrides.pop(get_current_user)
    assert client.get(path).status_code == 401
