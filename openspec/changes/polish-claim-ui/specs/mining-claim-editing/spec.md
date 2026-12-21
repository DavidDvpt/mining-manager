# Spec Delta

## Purpose

Permettre à l'utilisateur de lire les claims de sa session mining, de les corriger à la main et de les fermer sans fausser le loot.

## ADDED Requirements

### Requirement: Lister les claims du plus récent au plus ancien

La liste SHALL afficher en premier le dernier claim trouvé. Un claim ouvert SHALL avoir la couleur de texte normale et un claim épuisé une couleur atténuée, qu'il ait été créé à la main ou par le suivi.

#### Scenario: Claim trouvé avant l'ouverture de la liste

- **GIVEN** une session contenant déjà des claims
- **WHEN** un claim est trouvé alors que la liste n'est pas affichée, puis que l'utilisateur l'ouvre
- **THEN** ce claim est en haut de la liste

### Requirement: Modifier tous les champs d'un claim

Le formulaire SHALL permettre de saisir la ressource, la quantité, la profondeur, la latitude, la longitude et l'état épuisé. Vider la profondeur ou une coordonnée SHALL effacer la valeur enregistrée.

#### Scenario: Coordonnées saisies

- **WHEN** l'utilisateur saisit une latitude et une longitude puis enregistre
- **THEN** les deux valeurs sont enregistrées et réaffichées à la prochaine ouverture

#### Scenario: Valeur effacée

- **WHEN** l'utilisateur vide la latitude puis enregistre
- **THEN** le claim n'a plus de latitude

### Requirement: Fermer un claim à la main

Cocher l'état épuisé SHALL fermer le claim et ajouter sa quantité au loot une seule fois. Un claim épuisé MUST NOT pouvoir être rouvert depuis le formulaire. Le suivi automatique MUST NOT attribuer d'autres extractions à un claim fermé.

#### Scenario: Fermeture manuelle d'un claim suivi

- **GIVEN** un claim ouvert par le suivi
- **WHEN** l'utilisateur saisit 7 unités, coche « Épuisé » et enregistre
- **THEN** le loot augmente de 7 et les extractions suivantes ne modifient plus ce claim

#### Scenario: Modification après fermeture

- **WHEN** l'utilisateur modifie la profondeur d'un claim épuisé
- **THEN** le loot ne change pas
