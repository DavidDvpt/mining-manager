# Tasks

## 1. Audit et correction des migrations, dans l’ordre

- [x] 1.1 Examiner `001_create_item.py`; confirmer que les identifiants internes sont UUID et les éventuelles dates stockent l’heure.
- [x] 1.2 Examiner `002_create_economy.py`; confirmer que les identifiants internes sont UUID et les éventuelles dates stockent l’heure.
- [x] 1.3 Examiner `003_create_finder.py`; confirmer que les identifiants internes sont UUID et les éventuelles dates stockent l’heure.
- [x] 1.4 Examiner `004_create_excavator.py`; confirmer que les identifiants internes sont UUID et les éventuelles dates stockent l’heure.
- [x] 1.5 Examiner `005_create_finder_amplifier.py`; confirmer que les identifiants internes sont UUID et les éventuelles dates stockent l’heure.
- [x] 1.6 Examiner `006_create_enhancer.py`; confirmer que les identifiants internes sont UUID et les éventuelles dates stockent l’heure.
- [x] 1.7 Examiner `007_remove_type_system.py`; confirmer qu’aucun identifiant textuel ou type de date à corriger n’y subsiste.
- [x] 1.8 Examiner `008_create_material_type.py`; confirmer que les identifiants internes sont UUID et les éventuelles dates stockent l’heure.
- [x] 1.9 Examiner `009_create_material.py`; confirmer que les identifiants internes sont UUID et les éventuelles dates stockent l’heure.
- [x] 1.10 Examiner `010_create_refiner.py`; confirmer que les identifiants internes sont UUID et les éventuelles dates stockent l’heure.
- [x] 1.11 Examiner `011_create_user.py`; confirmer que les identifiants internes sont UUID et les éventuelles dates stockent l’heure.
- [x] 1.12 Examiner `012_create_profile.py`; confirmer que les identifiants internes sont UUID et les éventuelles dates stockent l’heure.
- [x] 1.13 Examiner `013_create_deposit_size.py`; confirmer que les identifiants internes sont UUID et les éventuelles dates stockent l’heure.
- [x] 1.14 Examiner et corriger `014_create_lot.py`; typer `origin_id` en UUID, aligner son modèle ORM et ses requêtes de dépôt, puis vérifier toute autre colonne d’identifiant.
- [x] 1.15 Examiner et corriger `015_create_session.py`; stocker l’heure dans les colonnes temporelles.
- [x] 1.16 Examiner `016_create_session_mining.py`; confirmer que les identifiants internes sont UUID et les éventuelles dates stockent l’heure.
- [x] 1.17 Examiner et corriger `017_create_claims.py`; stocker l’heure dans `created_at` et `updated_at`.
- [x] 1.18 Examiner et corriger `018_create_planet.py`; stocker l’heure dans les dates de `planet` et `session_zone`.
- [x] 1.19 Examiner et corriger `019_create_session_loot.py`; stocker l’heure dans les dates et aligner la déclaration de seed.
- [x] 1.20 Examiner `020_create_session_zone.py`; confirmer que les identifiants internes sont UUID et les éventuelles dates stockent l’heure.
- [x] 1.21 Examiner `021_create_refinage_recipe.py`; confirmer que les identifiants internes sont UUID et les éventuelles dates stockent l’heure.

## 2. Vérification intégrée

- [x] 2.1 Auditer les types des 21 migrations, confirmer le head Alembic et compiler les fichiers Python touchés; noter que la génération SQL hors ligne est bloquée par l’inspection de base réelle dans `007_remove_type_system.py`.
