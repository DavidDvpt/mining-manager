"""Aggregator for version 1 public routes."""

from fastapi import APIRouter

from .auth_controller import router as auth_router
from .enhancer_controller import router as enhancer_router
from .excavator_controller import router as excavator_router
from .finder_amplifier_controller import router as finder_amplifier_router
from .finder_controller import router as finder_router
from .lot_controller import router as lot_router
from .loot_controller import router as loot_router
from .material_controller import router as material_router
from .material_type_controller import router as material_type_router
from .mining_router import mining_router
from .profile_controller import router as profile_router
from .planet_controller import router as planet_router
from .refiner_controller import router as refiner_router
from .refinage_recipe_controller import router as refinage_router
from .storage_controller import router as storage_router
from .transaction_controller import router as transaction_router
from .valuation_controller import router as valuation_router

api_v1_router = APIRouter()
api_v1_router.include_router(auth_router)
api_v1_router.include_router(profile_router, prefix="/profile")
api_v1_router.include_router(planet_router, prefix="/planet")
api_v1_router.include_router(excavator_router, prefix="/excavators")
api_v1_router.include_router(finder_router, prefix="/finders")
api_v1_router.include_router(finder_amplifier_router, prefix="/finder-amplifiers")
api_v1_router.include_router(enhancer_router, prefix="/enhancers")
api_v1_router.include_router(material_router, prefix="/materials")
api_v1_router.include_router(material_type_router, prefix="/material-types")
api_v1_router.include_router(lot_router, prefix="/lots")
api_v1_router.include_router(loot_router, prefix="/loot")
api_v1_router.include_router(mining_router, prefix="/mining")
api_v1_router.include_router(refiner_router, prefix="/refiners")
api_v1_router.include_router(refinage_router, prefix="/refinage")
api_v1_router.include_router(transaction_router, prefix="/transaction")
api_v1_router.include_router(storage_router, prefix="/storage")
api_v1_router.include_router(valuation_router, prefix="/valuations")
