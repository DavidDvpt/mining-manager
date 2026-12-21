# Design

## Context

Sonner injecte ses styles après ceux de l'application, avec la même priorité : ses fonds et bordures par défaut l'emportaient. La liste gardait un ordre local, faux quand le cache ne contenait que le claim venant d'être trouvé.

## Goals / Non-Goals

**Goals :** corriger l'affichage à la source, et rendre la fermeture manuelle sûre pour le loot.

**Non-Goals :** rouvrir un claim épuisé, ou répercuter sur le loot une quantité modifiée après la fermeture.

## Decisions

- **Toasts** : augmenter la priorité des règles dans `global.css`, sans `!important` ni styles en ligne.
- **Ordre** : se fier à l'API, qui trie par date de création, et supprimer `preserveClaimOrder`. Un claim n'est ajouté au cache que si la liste est déjà chargée.
- **État épuisé** : le front n'envoie que le passage à épuisé, et l'API ignore une répétition. La case est désactivée ensuite, car une réouverture obligerait à retirer du loot une quantité peut-être déjà raffinée.
- **Suivi** : le hook observe le cache des claims et retire ceux qui sont fermés. `ClaimsTab` reste ainsi indépendant du suivi.

## Risks / Trade-offs

- Un total compté mais pas encore affiché est abandonné si l'utilisateur ferme le claim à la main. → La quantité saisie fait foi.
