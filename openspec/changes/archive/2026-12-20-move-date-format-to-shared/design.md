# Design

## Context

Le formatage de date utilisé par les colonnes des transactions dépend uniquement d'une valeur et d'une locale.

## Decisions

- Exposer `formatDate` dans `shared/utils/date.ts` et dans l'index public des utilitaires pour permettre son utilisation par les autres modules du client.
- Conserver la conversion `new Date(value).toLocaleDateString(locale)`.
