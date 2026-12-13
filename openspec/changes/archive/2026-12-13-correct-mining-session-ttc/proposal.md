# Proposal

## Why

Le coût TTC d'un outil limité doit refléter le prix d'achat de l'instance utilisée en mining ou en raffinage. La valorisation après vente doit aussi traiter uniformément les lots empilables, y compris les lots de raffinage, tandis que les statistiques par item se fondent sur les lignes de session.

## What Changes

- Calculer le coût TTC du decay par instance d'outil pour le mining et le raffinage et afficher la prime d'achat en PED pour les outils illimités ou le prix d'achat en pourcentage pour les limités.
- Aligner l'estimation à la création et le coût des sessions mining en cours ou clôturées sur le même calcul de decay par instance.
- Valoriser les enhancers consommés selon leurs achats FIFO. Appliquer le calcul commun au raffineur sans ajouter de détail de coût à son interface.
- Reproduire et corriger le cas observé à la création où le TTC d'un finder acheté avec markup reste égal au TT ; vérifier notamment l'origine du lot, les données renvoyées, le type limité et les arrondis.
- Initialiser `final_valuation` au TT à la création du lot et appliquer la plus-value nette aux lots empilables lors de chaque vente finalisée.
- Établir les statistiques de quantité et de valeur par item à partir des lignes de session, sans comptabiliser les lots de raffinage comme entrées supplémentaires.
- Appliquer les nouvelles règles aux événements futurs, sans recalcul rétroactif.

## Capabilities

### New Capabilities

- `lot-valuation`: prix d'acquisition des outils, coût de leur utilisation et valorisation des lots empilables après vente.

### Modified Capabilities

Aucune spécification existante.

## Impact

Valorisation des lots, sessions mining et raffinage, transactions de vente, statistiques par item et affichage client.
