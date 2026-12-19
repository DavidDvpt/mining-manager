# Proposal

## Why

Permettre temporairement les corrections directes des lignes de session en base.

## What Changes

- Supprimer le trigger de contrôle des mises à jour de session_line, avec possibilité de retour arrière.

## Capabilities

### New Capabilities

Aucune.

### Modified Capabilities

- `session-immutability`: suspendre la protection des mises à jour des lignes.

## Impact

Migration PostgreSQL uniquement ; les autres triggers sont conservés.
