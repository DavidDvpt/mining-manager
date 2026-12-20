# Design

## Context

Le package `packages/utils` est créé pour exposer les modules utilitaires depuis une entrée publique commune. `DateCell` accepte une locale facultative et traite les dates absentes ou invalides avant leur affichage.

## Goals / Non-Goals

**Goals:**

- Fournir le formatage localisé de dates depuis le package utilitaire commun.
- Garder la validation des valeurs propres à `DateCell` dans ce composant.

**Non-Goals:**

- Modifier le rendu attendu ou les conventions de fuseau horaire.

## Decisions

- Exporter `formatDate`, `toSlug` et `valueOrDash` depuis `packages/utils/src/index.ts` via `@em-app/utils`.
- Utiliser les dépendances npm du workspace et synchroniser toutes les références TypeScript avec `nx sync`, notamment celle du `tsconfig.json` racine.
- Faire recevoir à `formatDate` une valeur date et une locale, avec le même résultat de `toLocaleDateString`.
- Dans `DateCell`, convertir et valider la valeur avant d’appeler le helper. Les valeurs vides et invalides gardent leur rendu actuel.
- Remplacer les usages du helper dans le client et supprimer son ancien module et son export.

## Risks / Trade-offs

- [Le package UI n’aurait pas accès à l’utilitaire] → Vérifier l’export public et la dépendance de package déjà configurée avant d’ajouter un import.

## Migration Plan

Mettre à jour le package utilitaire, ses consommateurs puis retirer l’implémentation client devenue redondante. Le retour arrière consiste à restaurer l’ancien module et ses imports.
