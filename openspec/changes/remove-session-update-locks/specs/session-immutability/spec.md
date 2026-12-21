# Spec Delta

## REMOVED Requirements

### Requirement: Protéger les données de session par défaut

**Reason**: La base ne bloque plus les mises à jour de session. Ce requirement décrivait aussi d'anciennes migrations de maintenance qui ne sont plus dans le repo. Le contrôle des modifications sera porté par l'API dans un change ultérieur.
**Migration**: Appliquer la migration `023_remove_session_update_locks`. Les requirements ajoutés ci-dessous décrivent le nouveau comportement de la base. Son downgrade rétablit les anciens blocages.

## ADDED Requirements

### Requirement: Accepter les mises à jour de session en base

La base SHALL accepter les mises à jour des sessions, des paramètres de minage, des lignes de session et du decay des lignes, quel que soit l'état de la session et sans mode métier.

#### Scenario: Modifier une session après création

- **WHEN** une écriture modifie `started_at`, `ended_at` ou `user_id` d'une session, ouverte ou clôturée
- **THEN** la base accepte la modification

#### Scenario: Modifier les paramètres de minage

- **WHEN** une écriture modifie les paramètres de minage d'une session
- **THEN** la base accepte la modification

#### Scenario: Modifier une ligne de session clôturée

- **WHEN** une écriture modifie la quantité d'une ligne d'une session clôturée, sans mode métier
- **THEN** la base accepte la modification

#### Scenario: Modifier le decay après clôture

- **WHEN** une écriture modifie le decay d'une ligne après clôture de la session, sans mode métier
- **THEN** la base accepte la modification

### Requirement: Conserver les contrôles de cohérence des lignes de session

La base SHALL continuer à vérifier la cohérence item/lot des lignes et les références de refinage, et SHALL refuser la suppression d'une ligne de session qui a donné naissance à un lot.

#### Scenario: Refuser une ligne produite sans item

- **WHEN** une écriture crée ou modifie une ligne produite sans `item_id`
- **THEN** la base refuse l'écriture

#### Scenario: Refuser la suppression d'une ligne liée à un lot

- **WHEN** une écriture supprime une ligne de session qui a donné naissance à un lot
- **THEN** la base refuse la suppression

### Requirement: Rétablir les blocages par downgrade

Le downgrade de la migration qui retire les blocages SHALL recréer les blocages de mise à jour des sessions, des paramètres de minage, des lignes et du decay.

#### Scenario: Downgrade de la migration

- **WHEN** le downgrade de la migration est appliqué puis qu'une écriture modifie les paramètres de minage d'une session
- **THEN** la base refuse la modification
