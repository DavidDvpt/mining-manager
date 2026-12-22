# Spec Delta

## Purpose

Permettre de suivre la session mining en cours, avec le détail de ce qu'elle consomme et produit, en ne chargeant que les données utiles à l'écran.

## ADDED Requirements

### Requirement: Fournir les lignes consommées

La session en cours SHALL être fournie avec toutes ses lignes consommées. Chaque ligne SHALL indiquer son identifiant, son lot, son item, sa catégorie (finder, amplifier, excavator ou enhancer), son coût TT et son coût TTC. Un outil SHALL indiquer son decay TT enregistré, et un enhancer sa quantité consommée.

#### Scenario: Session avec finder et excavator

- **GIVEN** une session ouverte avec un finder au decay prévu de 18,208 PED et un excavator sans decay saisi
- **WHEN** la session en cours est demandée
- **THEN** elle contient une ligne finder au decay de 18,208 et une ligne excavator au decay de 0

#### Scenario: Outil limited acheté avec markup

- **GIVEN** un finder limited acheté à 116,25 % avec un decay de 10 PED
- **WHEN** la session en cours est demandée
- **THEN** sa ligne indique un coût de 10 TT et 11,625 TTC

#### Scenario: Enhancer réparti sur deux lots

- **WHEN** un enhancer a été consommé depuis deux lots
- **THEN** chaque lot a sa propre ligne avec sa quantité et son coût

#### Scenario: Aucune session ouverte

- **WHEN** l'utilisateur n'a aucune session ouverte
- **THEN** la réponse est vide, sans erreur

### Requirement: Garder des coûts cohérents

Le coût total TT et TTC de la session en cours SHALL être égal au coût des sondes plus la somme des coûts de ses lignes consommées. Ces coûts MUST provenir du decay enregistré, sans recalcul par le client.

#### Scenario: Total de la session

- **GIVEN** une session avec 300 PED de sondes et un finder au coût de 18,208 TT et 21,1668 TTC
- **WHEN** la session en cours est demandée
- **THEN** son coût total est de 318,208 TT et 321,1668 TTC

#### Scenario: Catalogue modifié pendant la session

- **WHEN** le decay catalogue du finder change après la création de la session
- **THEN** le decay et le coût de la ligne restent inchangés

### Requirement: Afficher le détail consommé

L'onglet Outils du cockpit SHALL afficher le coût des sondes puis chaque ligne consommée, avec son nom, son coût TT et son coût TTC, arrondis à deux décimales, et se terminer par le coût total de la session. Un excavator sans decay SHALL être signalé comme à renseigner à la clôture. Un enhancer dont la quantité est nulle MUST NOT figurer dans ce détail.

#### Scenario: Consultation des outils

- **WHEN** l'utilisateur ouvre l'onglet Outils
- **THEN** il voit le coût des sondes, le finder avec son decay, et l'excavator marqué comme à renseigner à la clôture

#### Scenario: Lecture des montants

- **GIVEN** 300 PED de sondes et un finder au coût de 18,208 TT et 21,1668 TTC
- **WHEN** l'utilisateur ouvre l'onglet Outils
- **THEN** le finder affiche 18,21 et 21,17, et le total 318,21 et 321,17

#### Scenario: Consommation d'un enhancer

- **WHEN** l'utilisateur augmente le compteur d'un enhancer qui était à zéro
- **THEN** l'enhancer apparaît dans le détail avec son coût et le total est mis à jour

### Requirement: Valoriser les gains d'une session ouverte

Pour une session ouverte, le gain TTC SHALL être égal au gain TT des lignes produites, car aucune ressource n'est encore vendue. La page MUST NOT demander de valorisation de lots.

#### Scenario: Gains avant clôture

- **GIVEN** une session ouverte dont les ressources produites valent 20 PED TT
- **WHEN** l'utilisateur consulte le résumé ou les valorisations
- **THEN** le gain affiché est de 20 TT et 20 TTC

### Requirement: Proposer le raffinage sans charger les recettes

Chaque ligne produite SHALL indiquer si sa ressource est raffinable. Le bouton « raffiner » SHALL être actif si la ressource est raffinable, la session ouverte et la quantité positive. Les recettes SHALL être demandées uniquement à l'ouverture du raffinage, pour la ressource choisie.

#### Scenario: Affichage du loot

- **WHEN** la page affiche plusieurs ressources raffinables
- **THEN** leurs boutons « raffiner » sont actifs et aucune recette n'a été demandée

#### Scenario: Ressource non raffinable

- **WHEN** aucune recette n'utilise la ressource
- **THEN** son bouton « raffiner » est inactif

#### Scenario: Ingrédients insuffisants

- **WHEN** l'utilisateur ouvre le raffinage d'une ressource dont la session n'a pas tous les ingrédients
- **THEN** la recette est affichée avec un maximum de 0 et ne peut pas être choisie

### Requirement: Charger chaque donnée une seule fois

L'ouverture directe de la page SHALL demander une seule fois la session en cours, ses lignes produites, ses claims et le catalogue de loot. Le nombre de requêtes MUST NOT dépendre du nombre de ressources lootées.

#### Scenario: Recherche simple

- **WHEN** l'utilisateur ouvre une session de recherche minerai seul
- **THEN** le catalogue est demandé une seule fois et la recherche de loot ne propose que le minerai et les objets ramassables

#### Scenario: Session déjà chargée

- **WHEN** l'utilisateur clique sur « Session en cours » alors qu'elle vient d'être chargée
- **THEN** la page s'ouvre sans nouvelle demande de la session

#### Scenario: Chargement précédent en erreur

- **WHEN** l'utilisateur clique sur « Session en cours » après un échec de chargement
- **THEN** la session est demandée à nouveau et une erreur est affichée en cas de nouvel échec

### Requirement: Lire les lignes sans bloquer

La consultation des lignes produites MUST NOT attendre la fin d'une écriture en cours sur la session. Les écritures SHALL rester exécutées l'une après l'autre.

#### Scenario: Lecture pendant une écriture

- **GIVEN** une écriture non terminée sur la session
- **WHEN** les lignes produites sont demandées
- **THEN** la réponse est renvoyée sans attendre, avec le dernier état validé

#### Scenario: Deux ajouts simultanés

- **WHEN** deux claims ajoutent en même temps une quantité à la même ressource
- **THEN** les deux quantités sont conservées
