# session-immutability Specification

## Purpose

Protéger l’identité et les données clôturées des sessions dans PostgreSQL, et encadrer les modifications nécessaires pendant une session de minage ouverte.

## Requirements

### Requirement: Protéger les données de session par défaut

La base SHALL protéger l'identité des sessions, les paramètres de minage et les lignes qui ont donné naissance à un lot. La protection des mises à jour des lignes de session SHALL être temporairement suspendue. La base SHALL continuer à limiter les changements de decay aux opérations autorisées d'une session ouverte. Le blocage de suppression des lignes ayant donné naissance à un lot SHALL pouvoir être suspendu par une migration de maintenance réversible, puis rétabli par son downgrade.

#### Scenario: Refuser une modification directe

- **WHEN** une écriture modifie le decay sans le mode métier attendu
- **THEN** la base refuse la modification

#### Scenario: Ajuster une quantité d’enhancer réservée

- **WHEN** le dépôt ajuste la quantité d’un enhancer pour une session de minage ouverte et que la réservation du lot couvre la quantité
- **THEN** la base autorise l’incrément ou le décrément

#### Scenario: Refuser la modification après clôture

- **WHEN** une écriture tente de changer le decay d'une ligne après clôture
- **THEN** la base refuse la modification même si le mode métier est indiqué

#### Scenario: Modifier directement une ligne de session

- **WHEN** une écriture modifie la quantité d’une ligne de session
- **THEN** le trigger de protection des mises à jour ne refuse pas cette modification

#### Scenario: Supprimer une ligne liée à un lot pendant la maintenance

- **WHEN** la migration de maintenance est appliquée et qu'une ligne de session ayant donné naissance à un lot est supprimée
- **THEN** le trigger dédié ne bloque pas la suppression, sous réserve des autres contraintes de la base

#### Scenario: Rétablir le blocage de suppression

- **WHEN** le downgrade de la migration de maintenance est appliqué
- **THEN** le trigger dédié est recréé et bloque la suppression d'une ligne ayant donné naissance à un lot
