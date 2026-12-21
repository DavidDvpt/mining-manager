# Spec Delta

## Purpose

Donner en un seul onglet l'état de la session mining en cours : coûts, gains, rendement et claims restant à extraire.

## ADDED Requirements

### Requirement: Ouvrir le cockpit sur le résumé

Le cockpit SHALL proposer un onglet « Résumé » en première position et l'ouvrir par défaut.

#### Scenario: Ouverture de la session en cours

- **WHEN** l'utilisateur ouvre la page de la session en cours
- **THEN** l'onglet « Résumé » est le plus à gauche et son contenu est affiché

### Requirement: Résumer les coûts et les gains

Le résumé SHALL afficher le type de recherche et un tableau à deux colonnes, TT et TTC. Ses lignes SHALL être, dans cet ordre, le coût, le gain, le résultat (gain moins coût) et le rapport gain / coût en pourcentage. Un rapport dont le coût est nul SHALL être remplacé par un tiret.

#### Scenario: Session avec des gains

- **GIVEN** une session au coût de 10 TT et 12 TTC, avec un gain de 20 TT et 24 TTC
- **WHEN** l'utilisateur consulte le résumé
- **THEN** il lit un résultat de +10 TT et +12 TTC, et un rapport de 200 % en TT et en TTC

#### Scenario: Session en perte

- **WHEN** le gain est inférieur au coût
- **THEN** le résultat est négatif

#### Scenario: Coût nul

- **WHEN** le coût de la session est nul
- **THEN** les deux rapports sont remplacés par un tiret

### Requirement: Répartir les gains d'une double recherche

Quand la recherche porte à la fois sur le minerai et l'enmatter, le résumé SHALL afficher la part de chacun dans le gain TT total, en pourcentage. Pour les autres recherches, cette répartition MUST NOT être affichée.

#### Scenario: Double recherche

- **GIVEN** une recherche minerai et enmatter avec 15 TT de minerai et 5 TT d'enmatter
- **WHEN** l'utilisateur consulte le résumé
- **THEN** il lit 75 % de minerai et 25 % d'enmatter

#### Scenario: Aucun gain

- **WHEN** une double recherche n'a encore rien produit
- **THEN** les deux parts sont remplacées par un tiret

#### Scenario: Recherche simple

- **WHEN** la recherche porte uniquement sur le minerai
- **THEN** aucune répartition n'est affichée

### Requirement: Montrer les claims à extraire

Sous le titre « Claims en cours », le résumé SHALL lister uniquement les claims non épuisés, avec les mêmes lignes et actions que l'onglet Claims. La liste MUST NOT avoir de cadre et SHALL défiler seule quand elle dépasse la place disponible.

#### Scenario: Claims ouverts et épuisés

- **GIVEN** une session avec un claim ouvert et un claim épuisé
- **WHEN** l'utilisateur consulte le résumé
- **THEN** seul le claim ouvert est listé, avec la saisie de profondeur et la modification

#### Scenario: Aucun claim ouvert

- **WHEN** la session n'a aucun claim non épuisé
- **THEN** seul le titre est affiché, sans liste ni message

#### Scenario: Claim épuisé depuis le résumé

- **WHEN** l'utilisateur modifie un claim depuis le résumé et le marque épuisé
- **THEN** le claim disparaît du résumé, reste dans l'onglet Claims, et le gain TT est mis à jour
