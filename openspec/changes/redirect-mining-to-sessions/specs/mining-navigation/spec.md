# Spec Delta

## Purpose

Faire de la liste des sessions la page d'accueil de Mining, à l'arrivée comme à la sortie d'une session.

## ADDED Requirements

### Requirement: Arriver sur la liste des sessions

L'entrée « Mining » SHALL ouvrir la liste des sessions, même si une session est en cours.

#### Scenario: Entrée dans Mining

- **WHEN** l'utilisateur clique sur « Mining » dans la barre du haut
- **THEN** la liste des sessions est affichée

### Requirement: Revenir à la liste après une clôture

Une clôture réussie SHALL ouvrir la liste des sessions avec les valeurs à jour. Un échec MUST NOT quitter la fenêtre de clôture.

#### Scenario: Clôture réussie

- **WHEN** l'utilisateur confirme la clôture et que le serveur l'accepte
- **THEN** la liste des sessions est affichée avec les valeurs finales de la session

#### Scenario: Clôture refusée

- **WHEN** le serveur refuse la clôture
- **THEN** la fenêtre de clôture reste ouverte et affiche l'erreur

### Requirement: Revenir à la liste après une annulation

Annuler la création d'une session SHALL ouvrir la liste des sessions.

#### Scenario: Création annulée

- **WHEN** l'utilisateur annule la création d'une session
- **THEN** la liste des sessions est affichée
