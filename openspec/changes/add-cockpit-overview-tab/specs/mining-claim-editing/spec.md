# Spec Delta

## ADDED Requirements

### Requirement: Présenter un claim sur une ligne

Chaque ligne de claim SHALL contenir, dans cet ordre, l'icône, le nom, la taille en chiffres romains, la profondeur, puis les boutons de profondeur et de modification. Elle MUST NOT afficher la valeur TT. L'espace entre les deux boutons MUST NOT dépasser 2 px.

#### Scenario: Claim complet

- **WHEN** la liste contient un claim « Iron Stone » de taille IV à 150 m
- **THEN** la ligne affiche l'icône, « Iron Stone », « IV », « 150 » et les deux boutons, sans valeur TT

#### Scenario: Nom trop long

- **WHEN** le nom ne tient pas dans la largeur disponible
- **THEN** il est tronqué, et la taille, la profondeur et les boutons restent visibles

### Requirement: Faire défiler la liste dans le cockpit

Quand les claims dépassent la hauteur disponible, seule leur liste SHALL défiler. La page MUST NOT défiler à cause d'eux.

#### Scenario: Longue liste de claims

- **GIVEN** une session avec plus de claims que la hauteur de l'écran n'en contient
- **WHEN** l'utilisateur fait défiler la liste de l'onglet Claims
- **THEN** les onglets du cockpit restent en place et la page n'a pas de barre de défilement
