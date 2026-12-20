# data-list Specification

## Purpose

Fournir une liste de données partagée composée de lignes explicites et personnalisables par les écrans consommateurs.

## Requirements

### Requirement: Lignes explicites et typées

La DataList SHALL afficher les lignes fournies dans leur ordre. Une ligne de type `header` représente l'en-tête, une ligne de type `footer` le pied et une ligne sans type représente le corps. Le consommateur SHALL placer l'en-tête éventuel en premier et le pied éventuel en dernier.

#### Scenario: Liste avec en-tête et pied

- **WHEN** les lignes fournies contiennent un en-tête au début, des lignes de corps et un pied à la fin
- **THEN** la liste affiche ces lignes dans cet ordre avec leurs types respectifs

#### Scenario: Type omis

- **WHEN** une ligne est fournie sans type
- **THEN** elle est affichée comme une ligne de corps

#### Scenario: Aucun en-tête ni pied fourni

- **WHEN** les lignes fournies ne contiennent ni type header ni type footer
- **THEN** aucun en-tête ni pied n'est créé automatiquement

### Requirement: Structure et classes personnalisables

La DataList SHALL utiliser une structure Flex avec des styles intégrés minimaux pour la liste, les colonnes et chaque type de ligne. Elle SHALL accepter une classe pour la liste, une classe par ligne et une classe indépendante par cellule, chacune enrichissant le style par défaut correspondant.

#### Scenario: Classe d'une ligne

- **WHEN** une ligne fournit une classe et un type
- **THEN** sa classe enrichit les styles génériques de ligne et les styles par défaut de ce type

#### Scenario: Classes de cellules indépendantes

- **WHEN** deux cellules fournissent des classes différentes
- **THEN** chacune reçoit sa propre classe sans l'imposer à l'autre

### Requirement: Largeur des colonnes

La DataList SHALL utiliser la largeur Flex explicitement définie pour une colonne ; en son absence, elle SHALL utiliser le comportement Flex commun défini dans le CSS, sans injecter de largeur par défaut dans la définition.

#### Scenario: Largeur explicite

- **WHEN** une largeur Flex est définie
- **THEN** elle prend priorité sur le comportement Flex commun

#### Scenario: Largeur omise

- **WHEN** aucune largeur Flex n'est définie
- **THEN** le style Flex commun s'applique

### Requirement: Fonctions de liste conservées

La DataList SHALL conserver les rendus de cellules intégrés, les rendus personnalisés, les interactions existantes et les états de chargement, d'erreur et de liste vide.

#### Scenario: État de chargement

- **WHEN** la liste est en cours de chargement
- **THEN** elle affiche le message de chargement fourni par l'écran

#### Scenario: Cellule interactive

- **WHEN** une cellule interactive est activée
- **THEN** son action associée reste disponible sans déclencher involontairement l'action de la ligne
