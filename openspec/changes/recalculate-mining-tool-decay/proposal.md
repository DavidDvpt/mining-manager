## Why

Le client calcule déjà les coûts estimés des outils pendant la création d'une session. Il faut déterminer si `session_line_decay` répète des valeurs qui peuvent être déduites des clics, du type de recherche, des caractéristiques catalogue et du prix d'achat du lot. Cette table ajoute de la persistance et son champ `decay_ttc` est trompeur : il contient actuellement un montant TT.

## What Changes

- Étudier et refactorer le calcul des coûts TT et TTC des outils pour les sessions mining ouvertes et clôturées.
- Calculer à la demande le decay TT déductible des clics, du type de recherche et des caractéristiques de l'outil, puis sa valorisation TTC avec les données d'achat du lot.
- Déterminer le traitement du decay d'excavateur saisi à la clôture, qui peut représenter une mesure réelle et ne pas être déductible des clics.
- Supprimer `session_line_decay` et sa migration d'ajout si toutes ses données sont reproductibles, ou ne conserver que les données réellement nécessaires.
- Définir comment les sessions historiques restent cohérentes si les valeurs du catalogue ou les règles de calcul changent.

## Capabilities

### New Capabilities

- `mining-tool-decay`: calcul et persistance minimale des coûts de decay des outils mining.

### Modified Capabilities

Aucune spécification existante.

## Impact

Calculs de session mining côté client et API, lignes de session, valorisation par lot, schémas de réponse et migrations de base de données.
