## ADDED Requirements

### Requirement: Accès au raffinage

Le système SHALL ouvrir RefinageModal depuis une ressource en stock ou une ligne PRODUCED de la session mining ouverte.

#### Scenario: Choix d'une recette

- **WHEN** l'utilisateur ouvre la modale pour une ressource
- **THEN** les recettes consommant cette ressource sont proposées et celles impossibles dans le périmètre sont indisponibles

#### Scenario: Choix du raffineur et de la quantité

- **WHEN** l'utilisateur choisit une recette puis un raffineur
- **THEN** la quantité est initialisée au maximum réalisable pour tous les ingrédients du périmètre et reste modifiable

### Requirement: Traçabilité de chaque raffinage

Le système SHALL enregistrer une session de raffinage, la recette, le nombre de clics, l'identifiant de la ressource produite et les quantités consommées et produites.

#### Scenario: Recette à plusieurs ingrédients

- **WHEN** un raffinage valide utilise plusieurs ressources ou plusieurs sources
- **THEN** chaque allocation consommée est enregistrée avec sa quantité, reliée à son lot source en stock, et le résultat est identifiable

### Requirement: Raffinage du stock

Le système SHALL consommer uniquement des lots de stock appartenant à l'utilisateur et créer un lot pour le résultat.

#### Scenario: Création du résultat

- **WHEN** un raffinage stock est validé
- **THEN** la ligne PRODUCED conserve la quantité produite et le lot résultat possède cette quantité et référence cette ligne

### Requirement: Raffinage mining

Le système SHALL consommer uniquement des lignes PRODUCED disponibles de la session mining ouverte et y enregistrer le résultat produit, sans créer de lot tant que la session mining reste ouverte.

Le raffineur SHALL être désigné par l'identifiant de son lot. Son decay TT SHALL être débité et enregistré sur une ligne reliée à cette instance. Le coût TTC SHALL être calculé à la lecture quand il est demandé, à partir du decay TT et du prix d'achat du lot.

#### Scenario: Raffineur sélectionné par instance

- **WHEN** la demande de raffinage mining désigne un lot de raffineur appartenant à l'utilisateur
- **THEN** le système déduit le decay TT du lot sélectionné et enregistre ce montant sur sa ligne de consommation

#### Scenario: Identifiant de catalogue seul

- **WHEN** une demande de raffinage mining fournit seulement un identifiant d'item pour désigner le raffineur
- **THEN** la demande est rejetée sans modification du loot ni de l'inventaire

#### Scenario: Conservation du TT

- **WHEN** le raffinage mining est validé
- **THEN** le TT total du loot disponible est identique avant et après transformation et les consommations sont enregistrées sans lien de parenté vers les lignes mining

### Requirement: Isolation et atomicité

Le système SHALL vérifier les disponibilités et l'appartenance des sources côté serveur et appliquer toutes les écritures atomiquement.

#### Scenario: Ingrédient disponible dans l'autre périmètre seulement

- **WHEN** une recette manque d'un ingrédient dans le périmètre choisi
- **THEN** le raffinage est refusé sans consommer de ressource ni créer de résultat

### Requirement: Décompte et conservation du TT

Le système SHALL déduire exactement les quantités requises de chaque source et conserver le TT entre les ingrédients effectivement consommés et le résultat, dans les deux périmètres.

#### Scenario: Quantité non divisible

- **GIVEN** 601 unités de Crude Oil et une recette consommant 2 unités par Oil produit
- **WHEN** 300 clics sont validés
- **THEN** 600 unités sont consommées, 1 reste disponible et 300 Oil sont produites avec le même TT que les 600 unités consommées

#### Scenario: Recette ne conservant pas le TT

- **WHEN** le TT total du résultat diffère du TT total des ingrédients consommés
- **THEN** l'opération est refusée sans modification persistée

#### Scenario: Absence de lot avant clôture

- **WHEN** un raffinage est validé dans une session mining ouverte
- **THEN** aucun lot n'est créé pour ses ressources consommées ou produites ; les lots des quantités finales sont créés à la clôture de la session mining

### Requirement: Ouverture autonome par URL

Le module SHALL ouvrir la modale pour une URL terminée par `/:id/refinage` et utiliser l'identifiant pour charger les recettes.

#### Scenario: State incohérent

- **WHEN** le state ne contient pas la source correspondant au scope, ou contient également une source de l'autre scope
- **THEN** le module affiche une erreur et n'effectue aucune opération

#### Scenario: Fermeture de la modale

- **WHEN** l'utilisateur ferme la modale ou termine le raffinage
- **THEN** le module retourne à l'URL courante sans les segments `/:id/refinage`

### Requirement: Raffinage instantané

Le système SHALL clôturer immédiatement chaque session de raffinage et enregistrer le decay du raffineur.

#### Scenario: Validation réussie

- **WHEN** une opération est validée
- **THEN** sa session de raffinage est fermée, ses consommations et le decay sont enregistrés, et les stocks ou lignes concernés sont rafraîchis

### Requirement: Allocation par source

Le système SHALL allouer les lots du stock en FIFO et enregistrer les quantités consommées en mining sans référence de parent.

#### Scenario: Consommation de plusieurs lots de la même ressource

- **WHEN** la quantité nécessaire dépasse celle du premier lot disponible
- **THEN** les lots suivants sont utilisés en FIFO et une ligne CONSUMED est enregistrée par lot utilisé avec sa quantité prélevée

#### Scenario: Ingrédient mining

- **WHEN** une ressource de la session mining est consommée
- **THEN** la quantité utilisée est déduite des lignes de la session sans créer de lien de parenté

### Requirement: Résultat distinct et affichage regroupé

Chaque raffinage SHALL créer exactement un nouveau résultat, sans fusion avec un résultat existant.

#### Scenario: Résultat mining déjà présent

- **WHEN** la ressource produite possède déjà une ou plusieurs lignes dans la session mining
- **THEN** une nouvelle ligne PRODUCED est créée et l’interface affiche la somme des quantités de cette ressource

#### Scenario: Résultat stock déjà présent

- **WHEN** la ressource produite possède déjà des lots en stock
- **THEN** un nouveau lot distinct est créé pour ce raffinage

### Requirement: Traçabilité jusqu’à la production initiale

Le système SHALL relier le lot résultat stock à une ligne PRODUCED de la session de raffinage et préserver les liens des consommations stock vers leurs lots sources.

#### Scenario: Remonter plusieurs transformations

- **WHEN** une transaction utilise un lot produit après un ou plusieurs raffinages ou traitements
- **THEN** les liens permettent de parcourir les sessions et leurs lignes consommées jusqu’aux lots ou lignes de production d’origine, notamment trade ou mining

#### Scenario: Origine du lot raffiné

- **WHEN** un raffinage stock crée son lot résultat
- **THEN** ce lot référence la ligne PRODUCED créée dans la session de raffinage et les consommations de cette session restent accessibles

### Requirement: Isolation du mining ouvert

Le système SHALL maintenir les ressources de la session mining ouverte hors du stock et ne SHALL pas créer de référence de parent vers une ligne ou un lot pour le raffinage mining.

#### Scenario: Raffinage mining

- **WHEN** une ressource est raffinée dans la session mining ouverte
- **THEN** les quantités utilisées sont déduites dans la session, une nouvelle ligne résultat y est créée et aucune référence de parent ni aucun lot ne sont créés

La création explicite d’un lot à vendre avant clôture est une évolution future hors du présent périmètre.

#### Scenario: Session de raffinage depuis mining

- **WHEN** un raffinage mining est validé
- **THEN** une session de raffinage distincte est créée et fermée immédiatement avec la recette, les clics, les consommations et la ligne de decay du raffineur, sans lien de parenté vers les lignes mining ni création de lot
