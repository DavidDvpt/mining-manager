"""Async SQLAlchemy session management."""

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from sqlalchemy.ext.asyncio import (
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)

from api.core.config import get_settings

engine = create_async_engine(get_settings().database_url, pool_pre_ping=True)
session_factory = async_sessionmaker(engine, expire_on_commit=False)


@asynccontextmanager
async def transaction_scope(session: AsyncSession):
    """Run a unit of work in a transaction or a nested savepoint."""

    transaction = session.begin_nested() if session.in_transaction() else session.begin()
    async with transaction:
        yield


async def get_session() -> AsyncIterator[AsyncSession]:
    """Yield one request session and commit successful writes atomically."""

    async with session_factory() as session:
        try:
            yield session
        except Exception:
            await session.rollback()
            raise
        else:
            await session.commit()
