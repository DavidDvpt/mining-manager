# Design

## Context

`CloseSessionModal` est un `ModalForm` ; `CostSection` et `GainSection` rendent des `CloseSessionRow`. `DataList` (`@em-app/ui`) se construit avec `DataListColumnDefinition<T>` et `createDataListHeader` / `createDataListRows` (`shared/utils/dataList.ts`).

## Goals / Non-Goals

**Goals:** une seule définition de colonnes pour toutes les lignes ; totaux en direct.

**Non-Goals:** ajouter des lignes pour finders, amplificateurs ou sondes (déjà compris dans les totaux) ; corriger le decay des finders ou amplificateurs.

## Decisions

- « AppList » désigne le composant `DataList`.
- Une factory de colonnes (`closeSessionColumns.tsx`) sur un type de ligne commun. La colonne quantité rend un `InputRHF` via `render`, avec un label accessible portant le nom de l'item. `CloseSessionRow` est supprimé.
- Les définitions de colonnes restent stables pendant la saisie (`useMemo`), pour ne pas remonter les champs ni perdre le focus. La valeur de ligne est un petit composant qui observe son champ avec `useWatch`.
- Totaux dans un composant `CostTotals` placé en dernier enfant du formulaire : TT = `session.cost.tt` + Σ decays ; TTC = `session.cost.ttc` + Σ (decay × `purchaseMarkupPercent` / 100, ou decay si absent). `session.cost` contient déjà sondes, finders, amplificateurs et enhancers, et le decay excavator y vaut zéro tant que la session est ouverte. Le serveur ne renseigne `purchaseMarkupPercent` que pour les outils limités, ce qui reproduit `tool_decay_ttc` sans appel supplémentaire.
- La session courante renvoie `unitTt` et `unitTtc` par enhancer (TTC moyen des unités enregistrées).
- La clôture reçoit `enhancers: [{itemId, quantity}]`, réservé aux compteurs corrigés, et réutilise l'ajustement FIFO unitaire existant, puis recharge la session. Alternative écartée : appeler l'endpoint ±1 depuis le client, non atomique.
- Le rechargement d'un lot charge aussi `enhancer` et `economy`, sinon un second ajustement échoue.

## Risks / Trade-offs

- [Formule TTC dupliquée côté client] → tests des cas limité et illimité.
- [Total TTC approché quand une correction change de lot d'achat] → le serveur calcule le coût définitif à partir des lots réels.
- [Colonne valeur égale à la quantité pour un excavator] → voulu : la quantité d'un excavator est un decay en PED.
