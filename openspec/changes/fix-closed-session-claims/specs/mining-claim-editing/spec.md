# Spec Delta

## ADDED Requirements

### Requirement: Refuser un claim dans une session clôturée

Le système MUST NOT créer de claim dans une session mining clôturée. L'application SHALL afficher une erreur qui nomme la ressource.

#### Scenario: Session clôturée depuis un autre onglet

- **GIVEN** une page mining dont la session vient d'être clôturée ailleurs
- **WHEN** une découverte est lue dans le chat
- **THEN** aucun claim n'est créé et une erreur nomme la ressource

### Requirement: Afficher une profondeur entière

La liste des claims SHALL afficher la profondeur sous forme d'entier, sans modifier la valeur enregistrée.

#### Scenario: Profondeur renvoyée avec une décimale

- **WHEN** l'API renvoie une profondeur de « 150.0 »
- **THEN** la liste affiche « 150 »
