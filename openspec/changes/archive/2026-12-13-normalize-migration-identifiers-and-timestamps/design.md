# Design

## Context

Les migrations Alembic créent le schéma à partir d’une base vide. Les colonnes de clés primaires et étrangères observées sont déjà en UUID; `lot.origin_id` est le seul identifiant textuel repéré et correspond à `session_line.id`. Le modèle ORM et ses dépôts convertissent actuellement cette relation en texte. Les colonnes `created_at`/`updated_at` des migrations `015`, `017`, `018` et `019` incluent encore des dates seules.

## Goals / Non-Goals

**Goals:**

- Aligner `lot.origin_id` sur UUID dans sa migration de création, et conserver ce type dans toutes les déclarations de table utilisées par cette migration.
- Aligner le modèle ORM et les requêtes applicatives qui lisent ou écrivent `lot.origin_id` pour comparer directement des UUID.
- Stocker date et heure pour chaque colonne temporelle des migrations, en utilisant le même type PostgreSQL horodaté avec fuseau explicite que le reste du schéma.
- Corriger chaque migration concernée à sa source, sans ajouter de migration corrective ultérieure.

**Non-Goals:**

- Convertir les identifiants externes (`img_id`, `nexus_id`) en UUID; ils restent dans leur type actuel (texte ou nombre), car ils ne représentent pas des clés internes ou des clés étrangères.
- Changer la locale ou le format d’affichage des dates.
- Modifier les tables applicatives en dehors des migrations.

## Decisions

- Utiliser `sa.Uuid()` pour `lot.origin_id`, cohérent avec les clés primaires et étrangères internes. Garder la contrainte d’unicité existante sur cette colonne.
- Remplacer `sa.Date()` par `sa.DateTime(timezone=True)` dans les migrations, y compris les définitions de tables de seed concernées. Adapter les valeurs de seed de date en valeurs datetime afin que le type de bind corresponde au schéma.
- Modifier les fichiers historiques directement car les migrations décrivent l’état initial demandé et la base doit être créée proprement avec les bons types. Cette approche suppose que les environnements concernés peuvent rejouer la chaîne depuis zéro; toute base ayant déjà appliqué ces migrations nécessiterait une migration de conversion séparée.

## Risks / Trade-offs

- [Une base existante ne prend pas automatiquement les nouveaux types lorsque les anciennes révisions ont déjà été appliquées] → Vérifier que les environnements sont recréés depuis zéro; sinon, préparer une migration de conversion dédiée avant déploiement.
- [Les valeurs d’`origin_id` existantes ne sont pas forcément des UUID] → Vérifier les données réelles avant de rejouer ou convertir une base déjà peuplée.

## Migration Plan

1. Corriger chaque migration qui déclare une colonne concernée, y compris ses déclarations de tables auxiliaires et données seed.
2. Aligner le modèle ORM et les requêtes de dépôt utilisant `lot.origin_id` avec UUID.
3. Vérifier la chaîne Alembic et le schéma construit depuis une base vide; vérifier le downgrade là où les migrations le définissent.

## Open Questions

Aucune.
