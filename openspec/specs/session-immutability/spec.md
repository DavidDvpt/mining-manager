# session-immutability Specification

## Purpose

Protéger l’identité et les données clôturées des sessions dans PostgreSQL, et encadrer les modifications nécessaires pendant une session de minage ouverte.

## Requirements

### Requirement: Protéger les données de session par défaut

La base SHALL protéger l’identité des sessions et de leurs lignes, les paramètres de minage et les lignes qui ont donné naissance à un lot. Elle SHALL limiter les changements de quantité et de decay aux opérations autorisées d’une session ouverte.

#### Scenario: Refuser une modification directe

- **WHEN** une écriture modifie la quantité ou le decay sans le mode métier attendu
- **THEN** la base refuse la modification

#### Scenario: Ajuster une quantité d’enhancer réservée

- **WHEN** le dépôt ajuste la quantité d’un enhancer pour une session de minage ouverte et que la réservation du lot couvre la quantité
- **THEN** la base autorise l’incrément ou le décrément

#### Scenario: Refuser la modification après clôture

- **WHEN** une écriture tente de changer la quantité ou le decay d’une ligne après clôture
- **THEN** la base refuse la modification même si le mode métier est indiqué
