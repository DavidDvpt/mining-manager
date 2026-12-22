# Spec Delta

## ADDED Requirements

### Requirement: Afficher le decay prévu des outils

La fenêtre de clôture SHALL afficher chaque finder et chaque amplifier de la session avec son image, son nom et son decay TT prévu. Ces lignes MUST NOT être modifiables, et leur coût MUST NOT être ajouté une seconde fois au total.

#### Scenario: Finder et amplifier utilisés

- **WHEN** l'utilisateur ouvre la clôture d'une session avec un finder et un amplifier
- **THEN** il voit leur decay prévu sans champ de saisie

#### Scenario: Total à l'ouverture

- **WHEN** la clôture s'ouvre et qu'aucune valeur n'est encore saisie
- **THEN** le total affiché est égal au coût actuel de la session
