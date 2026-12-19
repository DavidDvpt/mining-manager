## ADDED Requirements

### Requirement: Autoriser la correction de la date de clôture

La base SHALL autoriser la modification de ended_at, y compris après clôture, pendant la période de correction.

#### Scenario: Corriger une clôture

- **WHEN** une écriture modifie uniquement ended_at sur une session clôturée
- **THEN** la base autorise la modification

#### Scenario: Protéger les autres champs

- **WHEN** une écriture modifie id, user_id ou started_at
- **THEN** la base refuse la modification
