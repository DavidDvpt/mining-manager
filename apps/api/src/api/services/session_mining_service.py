"""Business operations for mining sessions."""

from collections.abc import Mapping
from dataclasses import dataclass, replace
from datetime import datetime
from decimal import Decimal
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from api.core.exceptions import AppError, UnprocessingError
from api.db import transaction_scope
from api.db.models import (
    Item,
    Lot,
    LotKind,
    LotType,
    Session,
    SessionLine,
    SessionLineType,
    SessionMiningSearchType,
    Tool,
)
from api.db.repositories import SessionMiningRepository
from api.entities import is_limited_item
from api.entities.consumed_line_category import ConsumedLineCategory
from api.entities.lot_valuation import LotValuation

from .excavator_service import ExcavatorService, get_excavator_service
from .finder_amplifier_service import (
    FinderAmplifierService,
    get_finder_amplifier_service,
)
from .finder_service import FinderService, get_finder_service
from .lot_service import LotService, get_lot_service
from .mining_enhancer_service import (
    MiningEnhancerService,
    MiningEnhancerUsage,
    get_mining_enhancer_service,
)
from .session_line_service import (
    HistoricalMiningLine,
    SessionLineService,
    get_session_line_service,
)


@dataclass(frozen=True)
class MiningSessionCreation:
    """Data required to serialize a newly created mining session."""

    session: Session
    finders: list[Lot]
    excavators: list[Lot]
    finder_amplifiers: list[Lot]
    enhancers: list[MiningEnhancerUsage]
    total_tt: Decimal
    total_ttc: Decimal


@dataclass(frozen=True)
class ConsumedMiningLine:
    """Recorded usage and cost of one inventory lot in an open session."""

    id: UUID
    lot_id: UUID
    item: Item
    category: ConsumedLineCategory
    quantity: int | None
    decay_tt: Decimal | None
    cost_tt: Decimal
    cost_ttc: Decimal


@dataclass(frozen=True)
class CurrentMiningSession:
    """Equipment, consumed lines and current costs for an open session."""

    session: Session
    clics: int
    finders: list[Lot]
    finder_tier: int | None
    excavators: list[Lot]
    excavator_line_ids: dict[UUID, UUID]
    finder_amplifiers: list[Lot]
    finder_enhancers: list[MiningEnhancerUsage]
    excavator_enhancers: list[MiningEnhancerUsage]
    consumed_lines: list[ConsumedMiningLine]
    purchase_prices: Mapping[UUID, LotValuation]
    total_tt: Decimal
    total_ttc: Decimal


class SessionMiningService:
    """Validate owned mining equipment and create mining sessions."""

    def __init__(
        self,
        session: AsyncSession,
        repository: SessionMiningRepository,
        lot_service: LotService,
        session_line_service: SessionLineService,
        finder_service: FinderService,
        excavator_service: ExcavatorService,
        finder_amplifier_service: FinderAmplifierService,
        enhancer_service: MiningEnhancerService,
    ) -> None:
        """Bind mining persistence and domain services for owned equipment and session lines."""

        self._session = session
        self._repository = repository
        self._lot_service = lot_service
        self._session_line_service = session_line_service
        self._finder_service = finder_service
        self._excavator_service = excavator_service
        self._finder_amplifier_service = finder_amplifier_service
        self._enhancer_service = enhancer_service

    async def get_open_session(self, *, user_id: UUID) -> CurrentMiningSession | None:
        """Load open equipment, consumed lines, enhancer usage and costs for the owner."""

        session = await self._repository.get_open_session(
            user_id=user_id, include_equipment=True
        )
        if session is None or session.mining is None:
            return None

        finders: list[Lot] = []
        excavators: list[Lot] = []
        excavator_line_ids: dict[UUID, UUID] = {}
        amplifiers: list[Lot] = []
        prices = await self._lot_service.get_purchase_valuations(
            user_id=user_id, lot_ids=[line.lot.id for line in session.lines if line.lot is not None]
        )
        consumed_lines: list[ConsumedMiningLine] = []
        for line in session.lines:
            if line.type is not SessionLineType.CONSUMED:
                continue
            item = self._line_item(line)
            lot = line.lot
            if item is None or lot is None or lot.tool_lot is None:
                continue

            decay = line.decay.decay_tt if line.decay is not None else Decimal(0)
            if item.finder is not None:
                category = ConsumedLineCategory.FINDER
                finders.append(lot)
            elif item.excavator is not None:
                category = ConsumedLineCategory.EXCAVATOR
                excavators.append(lot)
                excavator_line_ids[lot.id] = line.id
            elif item.finder_amplifier is not None:
                category = ConsumedLineCategory.AMPLIFIER
                amplifiers.append(lot)
            else:
                continue

            consumed_lines.append(
                ConsumedMiningLine(
                    id=line.id,
                    lot_id=lot.id,
                    item=item,
                    category=category,
                    quantity=None,
                    decay_tt=decay,
                    cost_tt=decay,
                    cost_ttc=LotValuation.tool_decay_ttc(decay, item, prices.get(lot.id)),
                )
            )

        clics = session.mining.clic
        finder_tier = None
        if finders:
            finder_tier = min(lot.tool_lot.tier or 0 for lot in finders)

        enhancer_lines = self._session_line_service.get_mining_enhancer_lines(session.lines)
        quantities = self._session_line_service.get_mining_enhancer_quantities(enhancer_lines)
        usage = await self._enhancer_service.describe(user_id=user_id, quantities=quantities)

        recorded: dict[UUID, tuple[int, Decimal]] = {}
        unit_prices: dict[UUID, tuple[Decimal, Decimal]] = {}
        for line in enhancer_lines:
            item = line.lot.origin.item
            cost_tt = cost_ttc = Decimal(0)
            if item.economy is not None and item.economy.tt is not None:
                unit_tt = item.economy.tt
                price = prices.get(line.lot_id)
                unit_ttc = price.consumption_ttc(unit_tt) if price is not None else unit_tt
                unit_prices.setdefault(item.id, (unit_tt, unit_ttc))
                if line.quantity:
                    cost_tt = unit_tt * line.quantity
                    cost_ttc = unit_ttc * line.quantity
                    quantity, ttc = recorded.get(item.id, (0, Decimal(0)))
                    recorded[item.id] = (quantity + line.quantity, ttc + cost_ttc)
            consumed_lines.append(
                ConsumedMiningLine(
                    id=line.id,
                    lot_id=line.lot_id,
                    item=item,
                    category=ConsumedLineCategory.ENHANCER,
                    quantity=line.quantity or 0,
                    decay_tt=None,
                    cost_tt=cost_tt,
                    cost_ttc=cost_ttc,
                )
            )

        enhancers: dict[Tool, list[MiningEnhancerUsage]] = {
            Tool.FINDER: [], Tool.EXCAVATOR: []
        }
        for entry in usage:
            unit_tt, unit_ttc = unit_prices.get(entry.item.id, (None, None))
            if entry.item.id in recorded:
                quantity, ttc = recorded[entry.item.id]
                unit_ttc = ttc / quantity
            enhancers[entry.item.enhancer.tool].append(
                replace(entry, unit_tt=unit_tt, unit_ttc=unit_ttc)
            )

        categories = list(ConsumedLineCategory)
        consumed_lines.sort(
            key=lambda line: (categories.index(line.category), line.item.name, line.lot_id)
        )
        probe_cost = session.mining.probe_cost_tt

        return CurrentMiningSession(
            session=session,
            finders=finders,
            excavators=excavators,
            excavator_line_ids=excavator_line_ids,
            finder_amplifiers=amplifiers,
            finder_enhancers=enhancers[Tool.FINDER],
            excavator_enhancers=enhancers[Tool.EXCAVATOR],
            consumed_lines=consumed_lines,
            purchase_prices=prices,
            total_tt=probe_cost + sum((line.cost_tt for line in consumed_lines), Decimal(0)),
            total_ttc=probe_cost + sum((line.cost_ttc for line in consumed_lines), Decimal(0)),
            clics=clics,
            finder_tier=finder_tier,
        )

    async def get_profit_ttc(self, *, user_id: UUID) -> Decimal:
        """Return the same total TTC profit as the mining sessions list."""
        summaries = await self.list_sessions(user_id=user_id)
        return sum((row["gain_ttc"] - row["cost_ttc"] for row in summaries), Decimal(0))

    async def list_sessions(self, *, user_id: UUID) -> list[dict]:
        """Summarize costs and produced lot valuations for owned mining sessions."""

        sessions = await self._repository.list_for_user(user_id=user_id)
        current = await self.get_open_session(user_id=user_id)
        prices = await self._lot_service.get_purchase_valuations(
            user_id=user_id,
            lot_ids={
                line.lot.id
                for session in sessions
                for line in session.lines
                if line.type is SessionLineType.CONSUMED and line.lot is not None
            },
        )
        valuations = await self._lot_service.get_produced_valuations_by_session(
            user_id=user_id,
            session_ids=[session.id for session in sessions if session.ended_at is not None],
        )
        summaries = []
        for session in sessions:
            mining = session.mining
            if mining is None:
                continue
            cost_tt = cost_ttc = mining.probe_cost_tt
            finder_name = None
            amplifier = finder_enhancer = False
            gain_tt = Decimal(0)
            for line in session.lines:
                if line.type is SessionLineType.PRODUCED:
                    if line.item and line.item.economy and line.item.economy.tt is not None:
                        gain_tt += line.item.economy.tt * (line.quantity or 0)
                    continue
                item = self._line_item(line)
                if item is None:
                    continue
                if item.finder is not None:
                    finder_name = item.name
                if item.finder_amplifier is not None:
                    amplifier = True
                if item.enhancer is not None and item.enhancer.tool is Tool.FINDER:
                    finder_enhancer = True
                if line.decay is not None:
                    decay = line.decay.decay_tt
                    cost_tt += decay
                    price = prices.get(line.lot.id) if line.lot is not None else None
                    cost_ttc += LotValuation.tool_decay_ttc(decay, item, price)
                elif item.enhancer is not None and item.economy and item.economy.tt is not None:
                    quantity = line.quantity or 0
                    tt = quantity * item.economy.tt
                    price = prices.get(line.lot.id) if line.lot is not None else None
                    cost_tt += tt
                    cost_ttc += price.consumption_ttc(tt) if price is not None else tt
            if current and current.session.id == session.id:
                cost_tt, cost_ttc = current.total_tt, current.total_ttc
                finder_name = current.finders[0].origin.item.name if current.finders else None
                amplifier = bool(current.finder_amplifiers)
                finder_enhancer = bool(current.finder_enhancers)
            gain_ttc = (
                gain_tt
                if session.ended_at is None
                else valuations.get(session.id, Decimal(0))
            )
            summaries.append(
                {
                    "session": session,
                    "finder_name": finder_name,
                    "amplifier": amplifier,
                    "finder_enhancer": finder_enhancer,
                    "clics": mining.clic,
                    "cost_tt": cost_tt,
                    "cost_ttc": cost_ttc,
                    "gain_tt": gain_tt,
                    "gain_ttc": gain_ttc,
                }
            )
        return summaries

    async def import_closed_session(
        self,
        *,
        session_id: UUID,
        user_id: UUID,
        started_at: datetime,
        ended_at: datetime,
        clic: int,
        session_zone_id: UUID | None,
        search_type: SessionMiningSearchType,
        probe_cost_tt: Decimal,
        lines: list[HistoricalMiningLine],
    ) -> Session:
        """Record the historical session and close it with its source timestamp."""
        if session_zone_id is not None:
            zone = await self._repository.get_zone(zone_id=session_zone_id, user_id=user_id)
            if zone is None:
                raise UnprocessingError("Mining session zone does not belong to the user")

        session = await self._repository.create(
            session_id=session_id,
            user_id=user_id,
            started_at=started_at,
            clic=clic,
            zone_id=session_zone_id,
            search_type=search_type,
            probe_cost_tt=probe_cost_tt,
        )
        await self._session_line_service.import_mining_lines(
            session=session, source_lines=lines
        )
        return await self._repository.close_session(session=session, ended_at=ended_at)

    async def create(
        self,
        *,
        user_id: UUID,
        clic: int,
        zone_id: UUID | None,
        search_type: SessionMiningSearchType,
        finders: list[UUID],
        excavators: list[UUID],
        finder_amplifiers: list[UUID],
        finder_enhancers: dict[str, UUID],
        excavator_enhancers: dict[str, UUID],
    ) -> MiningSessionCreation:
        """Create one owned setup after validating model, pooled L capacity and enhancer tiers.

        Plan finder decay starting with the lowest TT and estimate ammo and other tool costs.
        Finder sockets use the lowest selected tier; shared excavator sockets
        use the highest. Enhancer quantities start at zero.
        """

        if clic < 1:
            raise UnprocessingError("clic must be greater than zero")
        if not finders or not excavators:
            raise UnprocessingError("Select at least one finder and excavator")
        all_tools = finders + excavators + finder_amplifiers
        if len(set(all_tools)) != len(all_tools):
            raise UnprocessingError("An equipment lot cannot be selected twice")
        multiplier = Decimal(len(search_type.value))

        async with transaction_scope(self._session):
            await self._repository.lock_user(user_id=user_id)
            if await self._repository.get_open_session(user_id=user_id) is not None:
                raise UnprocessingError("A mining session is already open")
            if zone_id is not None and await self._repository.get_zone(
                zone_id=zone_id, user_id=user_id
            ) is None:
                raise AppError(404, "Session zone not found")

            finder_lots = [
                await self._required_tool(user_id=user_id, lot_id=lot_id, role="finder")
                for lot_id in finders
            ]
            self._validate_identical_finders(finder_lots)
            self._validate_limited_tool_capacity(
                finder_lots, role="finder", clic=clic, multiplier=multiplier
            )

            excavator_lots = [
                await self._required_tool(
                    user_id=user_id, lot_id=lot_id, role="excavator"
                )
                for lot_id in excavators
            ]
            amplifier_lots = [
                await self._required_tool(
                    user_id=user_id, lot_id=lot_id, role="finder amplifier"
                )
                for lot_id in finder_amplifiers
            ]
            tool_lines = self._build_tool_lines(
                finder_lots=finder_lots, excavator_lots=excavator_lots,
                amplifier_lots=amplifier_lots, clic=clic, multiplier=multiplier,
            )
            probe_cost_tt = self._session_probe_cost(
                finder_lots[0].origin.item, clic, search_type
            )
            session = await self._repository.create(
                user_id=user_id, clic=clic, zone_id=zone_id,
                search_type=search_type,
                probe_cost_tt=probe_cost_tt,
            )
            await self._session_line_service.create_mining_tool_lines(
                session=session, tool_lines=tool_lines
            )
            amplifier_lots = [lot for lot in amplifier_lots if lot.id in tool_lines]
            prices = await self._lot_service.get_purchase_valuations(
                user_id=user_id, lot_ids=tool_lines.keys()
            )
            total_tt, total_ttc = self._calculate_costs(
                finder_lots=finder_lots,
                amplifier_lots=amplifier_lots,
                probe_tt=probe_cost_tt,
                tool_lines=tool_lines,
                prices=prices,
            )
            enhancer_data = await self._enhancer_service.validate_selection(
                user_id=user_id,
                tiers=self._enhancer_tiers(finder_lots, excavator_lots),
                selections={Tool.FINDER: finder_enhancers, Tool.EXCAVATOR: excavator_enhancers},
            )
            await self._session_line_service.create_mining_enhancer_lines(
                session=session,
                user_id=user_id,
                item_ids=[entry.item.id for entry in enhancer_data],
            )
            return MiningSessionCreation(
                session=session,
                finders=finder_lots,
                excavators=excavator_lots,
                finder_amplifiers=amplifier_lots,
                enhancers=enhancer_data,
                total_tt=total_tt,
                total_ttc=total_ttc,
            )

    @staticmethod
    def _enhancer_tiers(finders: list[Lot], excavators: list[Lot]) -> dict[Tool, int]:
        """Derive the common finder tier and highest excavator tier for shared sockets."""
        return {
            Tool.FINDER: min((lot.tool_lot.tier or 0 for lot in finders), default=0),
            Tool.EXCAVATOR: max((lot.tool_lot.tier or 0 for lot in excavators), default=0),
        }

    async def _lock_open_session(self, *, session_id: UUID, user_id: UUID) -> Session:
        """Lock and load an owned mining session, rejecting missing and closed sessions."""
        session = await self._repository.get_session_for_close(
            session_id=session_id, user_id=user_id
        )
        if session is None:
            raise AppError(404, "Mining session not found")
        if session.ended_at is not None:
            raise UnprocessingError("The mining session is already closed")
        return session

    async def increment_enhancer(
        self, *, session_id: UUID, user_id: UUID, item_id: UUID, delta: int = 1
    ) -> MiningEnhancerUsage:
        """Adjust the selected enhancer in the same transaction as its inventory reservation."""
        async with transaction_scope(self._session):
            session = await self._lock_open_session(session_id=session_id, user_id=user_id)
            used = await self._session_line_service.adjust_mining_enhancer(
                session=session, user_id=user_id, item_id=item_id, delta=delta,
            )
            [entry] = await self._enhancer_service.describe(
                user_id=user_id, quantities={item_id: used}
            )
            return entry

    async def close(
        self,
        *,
        user_id: UUID,
        session_id: UUID,
        tool_decays: dict[UUID, Decimal],
        amplifier_tts: dict[UUID, Decimal],
        produced_quantities: dict[UUID, int],
        enhancer_quantities: dict[UUID, int] | None = None,
    ) -> Session:
        """Settle mining results and create inventory lots only for positive quantities."""

        async with transaction_scope(self._session):
            mining_session = await self._lock_open_session(session_id=session_id, user_id=user_id)
            if enhancer_quantities:
                await self._session_line_service.set_mining_enhancer_quantities(
                    session=mining_session, user_id=user_id, quantities=enhancer_quantities,
                )
                # Stock locking refreshes catalogue items; reload every relation read below.
                mining_session = await self._lock_open_session(
                    session_id=session_id, user_id=user_id
                )
            lines = list(mining_session.lines)
            tools = {}
            for line in lines:
                item = self._line_item(line)
                if line.type is SessionLineType.CONSUMED and item is not None and (
                    item.finder is not None
                    or item.excavator is not None
                    or item.finder_amplifier is not None
                ):
                    tools[line.id] = (line, item)

            excavator_ids = {
                line_id for line_id, (_, item) in tools.items() if item.excavator is not None
            }
            amplifier_ids = {
                line_id for line_id, (_, item) in tools.items() if item.finder_amplifier is not None
            }
            if not excavator_ids <= tool_decays.keys() <= tools.keys():
                raise UnprocessingError("The payload must contain all excavator decays")
            if not amplifier_tts.keys() <= amplifier_ids:
                raise UnprocessingError("Unexpected amplifier TT values")

            planned_decays = {}
            for line, item in tools.values():
                if line.id in excavator_ids:
                    planned_decays[line.id] = tool_decays[line.id]
                    continue
                if line.decay is None:
                    raise UnprocessingError("Tool line is missing its planned decay")
                decay = line.decay.decay_tt
                if tool_decays.get(line.id, decay) != decay:
                    role = "Finder" if item.finder is not None else "Amplifier"
                    raise UnprocessingError(f"{role} decay must match the planned allocation")
                planned_decays[line.id] = decay

            await self._session_line_service.finalize_mining_enhancers(
                user_id=user_id, lines=lines,
            )

            for line, _ in sorted(tools.values(), key=lambda entry: entry[0].lot_id):
                decay = planned_decays[line.id]
                if line.id in excavator_ids:
                    await self._session_line_service.set_mining_tool_decay(
                        line=line, decay=decay
                    )
                await self._lot_service.consume_tool_decay(
                    user_id=user_id, lot_id=line.lot_id, decay=decay,
                    confirmed_tt=amplifier_tts.get(line.id),
                )

            produced_lines = [
                line for line in lines if line.type is SessionLineType.PRODUCED
            ]
            self._require_exact_keys(
                produced_quantities,
                {line.id for line in produced_lines},
                "produced quantities",
            )
            for line in produced_lines:
                quantity = produced_quantities[line.id]
                await self._session_line_service.set_final_produced_quantity(
                    line=line, quantity=quantity
                )
                if quantity == 0:
                    continue

                await self._lot_service.create_lot(
                    user_id=user_id,
                    kind=LotKind.MATERIAL,
                    session_line_id=line.id,
                    quantity=quantity,
                    lot_type=LotType.MINING,
                    tt=None,
                    final_valuation=(line.item.economy.tt or Decimal(0)) * quantity
                    if line.item and line.item.economy else Decimal(0),
                )

            closed = await self._repository.close_session(session=mining_session)

        return closed

    @staticmethod
    def _require_exact_keys(
        values: Mapping[UUID, object], expected: set[UUID], label: str
    ) -> None:
        """Require a finalization mapping to mention each and only each line."""

        if set(values) != expected:
            raise UnprocessingError(f"The payload must contain all {label}")

    @staticmethod
    def _line_item(line: SessionLine) -> Item | None:
        """Return a session line's item when its lot and origin are present."""

        if line.lot is None or line.lot.origin is None:
            return None
        return line.lot.origin.item

    async def _required_tool(self, *, user_id: UUID, lot_id: UUID, role: str):
        """Load an owned role-compatible tool and reject inactive, empty or reserved stock."""

        if role == "finder":
            lot = await self._finder_service.get_owned_lot(user_id=user_id, lot_id=lot_id)
        elif role == "excavator":
            lot = await self._excavator_service.get_owned_lot(user_id=user_id, lot_id=lot_id)
        elif role == "finder amplifier":
            lot = await self._finder_amplifier_service.get_owned_lot(user_id=user_id, lot_id=lot_id)
        else:
            raise UnprocessingError("Unknown tool role")
        if not lot.is_active or lot.qty - lot.reserved < 1:
            raise UnprocessingError("The selected tool is no longer available")
        return lot

    @staticmethod
    def _validate_identical_finders(finder_lots: list) -> None:
        """Require one finder model while allowing different tiers and distinct owned lots."""

        first_item = finder_lots[0].origin.item.id
        if len({lot.id for lot in finder_lots}) != len(finder_lots):
            raise UnprocessingError("A finder lot cannot be selected twice")
        if any(lot.origin.item.id != first_item for lot in finder_lots):
            raise UnprocessingError("All finders must have the same item")

    @classmethod
    def _validate_limited_tool_capacity(
        cls, lots: list, *, role: str, clic: int, multiplier: Decimal
    ) -> None:
        """Require sufficient pooled L TT or a single repairable UL finder."""

        if any(not is_limited_item(lot.origin.item) for lot in lots):
            if len(lots) > 1:
                raise UnprocessingError("Only one unlimited finder is needed")
            return
        if any(lot.tool_lot.tt is None for lot in lots):
            raise UnprocessingError(f"A limited {role} has no TT value")
        total_tt = sum((lot.tool_lot.tt for lot in lots), Decimal(0))
        required = Decimal(clic) * cls._item_decay(lots[0].origin.item) * multiplier
        if total_tt < required:
            raise UnprocessingError(f"Limited {role} TT must cover the requested decay")

    @classmethod
    def _allocate_amplifier_decay(
        cls, lots: list[Lot], *, clic: int, multiplier: Decimal
    ) -> dict[UUID, Decimal]:
        """Allocate whole clicks per amp in selection order, skipping unused lots and residues."""

        if not lots:
            return {}
        item = lots[0].origin.item
        if any(lot.origin.item.id != item.id for lot in lots):
            raise UnprocessingError("All finder amplifiers must have the same item")
        decay = cls._item_decay(item) * multiplier
        if decay <= 0:
            raise UnprocessingError("A selected finder amplifier has no decay value")

        limited = is_limited_item(item)
        remaining = clic
        lines = {}
        for lot in lots:
            tt = lot.tool_lot.tt
            if limited and tt is None:
                raise UnprocessingError("A selected limited finder amplifier has no TT value")
            capacity = int(tt // decay) if limited else remaining
            used = min(remaining, capacity)
            if used > 0:
                lines[lot.id] = used * decay
                remaining -= used
            if remaining == 0:
                break
        if remaining:
            raise UnprocessingError(
                "The selected finder amplifiers cannot cover the requested session"
            )
        return lines

    @classmethod
    def _build_tool_lines(
        cls, *, finder_lots: list[Lot], excavator_lots: list[Lot],
        amplifier_lots: list[Lot], clic: int, multiplier: Decimal,
    ) -> dict[UUID, Decimal]:
        """Plan decay on each finder, each excavator, and each amplifier used."""

        required_decay = (
            Decimal(clic) * cls._item_decay(finder_lots[0].origin.item) * multiplier
        )
        lines = cls._allocate_finder_decay(finder_lots, required_decay)
        lines.update((lot.id, Decimal(0)) for lot in excavator_lots)
        lines.update(
            cls._allocate_amplifier_decay(
                amplifier_lots,
                clic=clic,
                multiplier=multiplier,
            )
        )
        return lines

    @staticmethod
    def _allocate_finder_decay(lots: list[Lot], total_decay: Decimal) -> dict[UUID, Decimal]:
        """Distribute decay across finder lots in ascending TT order, keeping every selected lot."""

        remaining = total_decay
        lines = {}
        for lot in sorted(lots, key=lambda lot: lot.tool_lot.tt or Decimal(0)):
            available = lot.tool_lot.tt if is_limited_item(lot.origin.item) else remaining
            used = min(remaining, available or Decimal(0))
            lines[lot.id] = used
            remaining -= used
        if remaining > 0:
            raise UnprocessingError("The selected finders cannot cover the session decay")
        return lines

    @staticmethod
    def _item_decay(item: Item) -> Decimal:
        """Return an item's decay or reject incomplete catalogue data."""

        if item.economy is None or item.economy.decay is None:
            raise UnprocessingError("The selected tool has no decay value")
        return item.economy.decay

    @staticmethod
    def _finder_probe_cost(item: Item) -> Decimal:
        """Return the fixed PED cost of one finder probe burn."""

        if item.finder is None or item.finder.ammo_burn is None:
            raise UnprocessingError("The selected finder has no ammo burn value")
        return Decimal(item.finder.ammo_burn) * Decimal("0.05")

    @classmethod
    def _session_probe_cost(
        cls, item: Item, clic: int, search_type: SessionMiningSearchType
    ) -> Decimal:
        """Price probe burn by clicks, charging ore twice the enmatter or treasure cost."""

        ammo_multiplier = len(search_type.value) + int("O" in search_type.value)
        return Decimal(clic) * cls._finder_probe_cost(item) * ammo_multiplier

    @staticmethod
    def _calculate_costs(
        *,
        finder_lots: list,
        amplifier_lots: list,
        probe_tt: Decimal,
        tool_lines: dict[UUID, Decimal],
        prices: Mapping[UUID, LotValuation] | None = None,
    ) -> tuple[Decimal, Decimal]:
        """Price probe burn and the same finder and amplifier allocations persisted at creation."""

        total_tt = total_ttc = probe_tt
        for lot in [*finder_lots, *amplifier_lots]:
            decay = tool_lines[lot.id]
            total_tt += decay
            price = prices.get(lot.id) if prices is not None else None
            total_ttc += LotValuation.tool_decay_ttc(decay, lot.origin.item, price)
        return total_tt, total_ttc


def get_session_mining_service(session: AsyncSession) -> SessionMiningService:
    """Build the mining-session service for a database session."""

    lot_service = get_lot_service(session)
    return SessionMiningService(
        session,
        SessionMiningRepository(session),
        lot_service,
        get_session_line_service(session),
        get_finder_service(session, lot_service),
        get_excavator_service(session, lot_service),
        get_finder_amplifier_service(session, lot_service),
        get_mining_enhancer_service(session, lot_service),
    )
