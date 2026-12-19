# Design

## Context

Le trigger de session appelle une fonction qui interdit de modifier ended_at après sa première valeur non nulle.

## Goals / Non-Goals

**Goals**

Autoriser les corrections de clôture et permettre le retour à la règle initiale.

**Non-Goals**

Modifier les protections des lignes de session.

## Decisions

Remplacer la fonction du trigger dans une nouvelle révision Alembic. Le downgrade restaure sa définition initiale.

## Risks / Trade-offs

Les dates de clôture restent modifiables pendant cette période. Rétablir la règle après les corrections.
