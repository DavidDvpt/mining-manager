# Proposal

## Why

L’export de l’ancienne base contient les sessions de minage, leurs consommations et leurs productions. L’import doit reprendre cet historique dans la nouvelle base et fusionner les productions répétées par session.

## What Changes

- Ajouter un import local qui regroupe le CSV par session et conserve les UUID et horodatages.
- Créer chaque session ouverte, insérer ses lignes, puis enregistrer sa clôture historique.
- Référencer les lots d’origine des consommations et préparer les productions pour la création ultérieure de leurs lots.

## Capabilities

### New Capabilities

- `historical-mining-import` décrit l’import des sessions de minage historiques.

### Modified Capabilities

Aucune.

## Impact

L’import local réutilise le lecteur CSV et passe par les services de session de minage et de lignes de session. Les consommations référencent les lots déjà importés.
