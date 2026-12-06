"""Exercise profile tracker preferences through the authenticated API."""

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
                              lastname="Lovelace", avatar_name=None, chat_tracker_consent=None)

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


def test_tracker_preferences_are_nullable_and_partial(profile_client):
    """Preserve existing data through acceptance, refusal, and explicit clearing."""
    client, profile = profile_client
    path = f"{get_settings().api_v1_prefix}/profile"
    original = client.get(path)
    assert original.status_code == 200
    assert original.json() == {"userId": str(profile.user_id), "email": "user@example.com",
                               "firstName": "Ada", "lastName": "Lovelace",
                               "avatarName": None, "chatTrackerConsent": None}

    accepted = client.patch(path, json={"chatTrackerConsent": True, "avatarName": "Ada Avatar"})
    assert accepted.status_code == 200
    assert accepted.json() == {
        **original.json(),
        "chatTrackerConsent": True,
        "avatarName": "Ada Avatar",
    }
    assert client.get(path).json() == accepted.json()

    refused = client.patch(path, json={"chatTrackerConsent": False, "avatarName": None})
    assert refused.status_code == 200
    assert refused.json() == {**original.json(), "chatTrackerConsent": False}
    assert client.get(path).json() == refused.json()

    cleared = client.patch(path, json={"chatTrackerConsent": None})
    assert cleared.status_code == 200
    assert cleared.json() == original.json()


def test_profile_update_validates_fields_and_requires_authentication(profile_client):
    """Reject invalid preferences and disallow anonymous changes."""
    client, _ = profile_client
    path = f"{get_settings().api_v1_prefix}/profile"
    assert client.patch(path, json={"chatTrackerConsent": "false"}).status_code == 422
    assert client.patch(path, json={"avatarName": "a" * 101}).status_code == 422
    assert client.patch(path, json={"email": "other@example.com"}).status_code == 422
    app.dependency_overrides.pop(get_current_user)
    assert client.patch(path, json={"chatTrackerConsent": False}).status_code == 401
