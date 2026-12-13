## Context

Le front estime déjà le decay des finders et amplifiers à partir des clics et du type de recherche. Il valorise ensuite le TT consommé en TTC avec le prix d'achat du lot. L'API enregistre également des decays sur des lignes d'outils dans `session_line_decay` et relit ces valeurs pour les coûts des sessions, les validations de clôture et le débit des lots d'outils. Le champ `decay_ttc` contient en pratique du TT.

Le decay des excavateurs est fourni à la clôture par l'utilisateur dans le flux actuel. Il faut vérifier si cette saisie est une mesure indépendante ou peut être remplacée par un calcul déterministe. Le calcul à la demande peut aussi changer la valorisation historique si les caractéristiques catalogue ou les règles de calcul évoluent.

## Goals / Non-Goals

**Goals:**

- Avoir une source de vérité claire pour les coûts TT et TTC des outils mining.
- Éviter de stocker des valeurs dérivables quand elles peuvent être recalculées sans perte d'information.
- Conserver toute donnée de clôture réellement mesurée et nécessaire aux sessions historiques.
- Décider explicitement de la stratégie de stabilité historique face aux évolutions du catalogue.

**Non-Goals:**

- Modifier le calcul des recettes de raffinage ou des matériaux consommés.
- Recalculer rétroactivement les sessions existantes sans décision dédiée.

## Decisions

- À trancher pendant le refactor : déterminer pour chaque catégorie d'outil si le decay TT est dérivable des clics, du type de recherche et des données catalogue, ou s'il doit rester une donnée saisie/figée.
- À trancher pendant le refactor : choisir entre utiliser les valeurs catalogue courantes, figer les paramètres nécessaires au moment de la session, ou conserver un snapshot de coût.
- Si aucune valeur de `session_line_decay` n'est nécessaire après cette analyse, supprimer la table via une nouvelle migration incrémentale et retirer ses usages dans les modèles, services, repositories, schémas et tests.
- Si le decay d'excavateur doit rester saisi, le persister sous un nom explicite et dans un modèle adapté, au lieu de le confondre avec un coût TTC.

## Risks / Trade-offs

- Les valeurs catalogue modifiées peuvent changer le résultat d'un recalcul historique.
- Le decay d'excavateur confirmé à la clôture pourrait ne pas être équivalent au decay théorique calculé.
- Une suppression de table nécessite de mettre à jour les validations de clôture, le calcul des listes et détails de session, le débit d'inventaire et les données de raffinage éventuellement liées.
