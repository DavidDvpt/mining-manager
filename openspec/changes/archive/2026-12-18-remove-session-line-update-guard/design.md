## Context

Le trigger impose un mode de transaction et bloque les corrections directes.

## Goals / Non-Goals

Permettre temporairement les mises à jour directes sans modifier les autres triggers.

## Decisions

Supprimer le trigger et conserver sa fonction pour permettre son rétablissement par downgrade.

## Risks / Trade-offs

La protection de l'identité des lignes et de leurs quantités après clôture est suspendue.
