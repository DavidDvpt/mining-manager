# Proposal

## Why

À l'ouverture du sélecteur de langue (Radix Select), la page se rétrécit et se décale. Le verrouillage du scroll de Radix (`react-remove-scroll-bar`) applique `body[data-scroll-locked] { margin-left: 0; margin-right: <gap>px !important }`, ce qui annule le centrage `margin: 0 auto` du `body` limité à `max-width: 1280px`.

## What Changes

- Déplacer la largeur maximale et le centrage de `body` vers `#root` dans `apps/client/src/styles/global.css`.
- `body` garde le fond et la typographie ; ses marges peuvent être modifiées par le verrouillage du scroll sans casser la mise en page.

## Capabilities

### New Capabilities

Aucune.

### Modified Capabilities

Aucune. Correctif CSS sans changement de comportement spécifié.

## Impact

- `apps/client/src/styles/global.css`.
- Concerne tous les composants Radix qui verrouillent le scroll (Select, Dialog, etc.).
