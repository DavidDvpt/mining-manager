## Why

La modale de choix d’instance contient deux composants React dans le même fichier et garde ses types locaux. L’affichage du coût d’achat est aussi assemblé directement dans le JSX.

## What Changes

- Séparer les composants React dans des fichiers distincts.
- Déplacer les types propres à la modale dans `shared/types/modal`.
- Construire le libellé de markup d’achat dans une constante avant son rendu.

## Capabilities

Aucune capacité produit modifiée.

## Impact

Fichiers de la modale de choix d’instance et exports des types partagés du client.
