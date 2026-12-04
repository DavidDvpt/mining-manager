"""Profile use cases."""

from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from api.db.models import Profile
from api.db.repositories import ProfileRepository


class ProfileService:
    """Read and update the authenticated user's profile."""

    def __init__(self, session: AsyncSession) -> None:
        """Use the request session for profile persistence."""
        self._session = session
        self._repository = ProfileRepository(session)

    @staticmethod
    def serialize(profile: Profile) -> dict:
        """Return the profile fields in their internal API representation."""
        return {
            "user_id": str(profile.user_id),
            "email": profile.email,
            "firstname": profile.firstname,
            "lastname": profile.lastname,
            "avatar_name": profile.avatar_name,
            "chat_tracker_consent": profile.chat_tracker_consent,
        }

    async def get(self, user_id: UUID) -> dict | None:
        """Return the user's profile, or None when it does not exist."""
        profile = await self._repository.get_by_user_id(user_id)
        return self.serialize(profile) if profile else None

    async def update(self, user_id: UUID, values: dict) -> dict | None:
        """Persist supplied validated tracker fields, or return None for a missing profile."""
        profile = await self._repository.get_by_user_id(user_id)
        if profile is None:
            return None
        await self._repository.update(profile, values)
        await self._session.commit()
        return self.serialize(profile)
