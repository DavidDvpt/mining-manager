# Design

## Context

Les ventes réservent les lots FIFO puis les consomment à leur finalisation. Le détail de transaction est actuellement réservé aux achats et la valorisation des lots ajoute uniquement la plus-value nette.

## Goals / Non-Goals

**Goals:** Préserver les réservations, enregistrer l'écart et maintenir la modification des outils dans un module autonome.

**Non-Goals:** Recalculer les valorisations historiques ou modifier les transactions historiques.

## Decisions

Une opération serveur calcule l'écart depuis le stock courant et orchestre les transactions existantes pour éviter les écarts liés à une donnée client périmée. La valeur de l'écart est le TT catalogue et les frais sont nuls. La vente est finalisée immédiatement. Les nouvelles ventes sans détail explicite utilisent AUCTION ; les anciennes valeurs nulles restent inchangées. Une migration autorise ADJUSTMENT et les détails de vente.

## Risks / Trade-offs

- Concurrence sur le stock → validation et verrouillage des lots existants dans la transaction serveur ; une création simultanée de nouveau lot par une autre opération ne partage pas ce verrou.
- Stock réservé → refuser toute cible inférieure aux réservations.

## Migration Plan

Ajouter une migration incrémentale ; la suppression de la nouvelle valeur nécessite d'abord de supprimer ou convertir les ajustements concernés.
