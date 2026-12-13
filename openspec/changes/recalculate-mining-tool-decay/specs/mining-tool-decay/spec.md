## ADDED Requirements

### Requirement: Recalculer le decay déductible des outils mining

Le système SHALL calculer le decay TT des outils mining à partir des informations de session et des caractéristiques de l'outil lorsque ce decay est déterministe, au lieu de dépendre d'une valeur de decay persistée redondante.

#### Scenario: Estimer le coût d'une session

- **WHEN** une estimation de session mining est demandée avec un nombre de clics, un type de recherche et des outils sélectionnés
- **THEN** le système calcule le decay TT déductible de chaque outil concerné
- **AND** calcule son coût TTC avec la valorisation d'achat du lot correspondant

#### Scenario: Calculer les coûts d'une session clôturée

- **WHEN** les coûts d'une session mining clôturée sont consultés
- **THEN** le système utilise les mêmes règles de calcul TT et TTC que pour l'estimation, sous réserve des valeurs réellement confirmées à la clôture

### Requirement: Persister uniquement les données non dérivables

Le système SHALL persister toute valeur de decay qui constitue une mesure ou une confirmation non reproductible à partir des données de session et des règles catalogue.

#### Scenario: Clôturer une session avec une valeur d'excavateur non dérivable

- **WHEN** la clôture requiert une valeur d'excavateur qui ne peut pas être déterminée de façon fiable à partir des clics et des caractéristiques de l'outil
- **THEN** le système conserve cette valeur confirmée pour la session
- **AND** l'identifiant et le nom du champ indiquent qu'il s'agit d'un decay TT, pas d'un coût TTC

### Requirement: Préserver la cohérence des sessions historiques

Le système SHALL définir une source de données suffisante pour produire des coûts cohérents sur les sessions historiques lorsque les valeurs catalogue ou les règles de calcul évoluent.

#### Scenario: Les données catalogue changent après une session

- **WHEN** les caractéristiques d'un outil ou les règles de calcul changent après l'enregistrement d'une session
- **THEN** le coût historique suit la stratégie de stabilité explicitement choisie pour les sessions mining
- **AND** cette stratégie est appliquée de la même façon aux sessions ouvertes et clôturées
