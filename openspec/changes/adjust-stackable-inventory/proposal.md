# Proposal

## Why

Permettre de corriger un stock physique et conserver une trace cohérente des écarts.

## What Changes

- Rendre autonome le module de modification des outils et permettre l'ajustement des empilables possédés depuis le profil.
- Créer une transaction d'ajustement d'achat ou de vente finalisée, valorisée au TT sans frais ni plus-value, et protéger les réservations.
- Autoriser le détail des ventes, avec AUCTION par défaut pour les nouvelles ventes ordinaires.
- Actualiser les stocks concernés après modification.

## Capabilities

### New Capabilities

- `inventory-adjustment`: Correction du stock empilable et historique des ajustements.

### Modified Capabilities

Aucune.

## Impact

Interface client, transactions et lots côté API, schéma PostgreSQL et tests.
