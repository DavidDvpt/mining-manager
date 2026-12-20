# mining-session-closing Specification

## Purpose

Permettre à l'utilisateur de vérifier et confirmer les consommations, les productions et le coût d'une session mining avant sa clôture.

## Requirements

### Requirement: Présenter les lignes de clôture en colonnes

La fenêtre de clôture SHALL présenter chaque ligne de coût et de gain avec une image, un label, une quantité et une valeur TT en PED, alignés en colonnes. Une ligne d'excavator MUST NOT présenter de quantité.

#### Scenario: Ligne de gain

- **WHEN** l'utilisateur saisit la quantité d'une ressource produite
- **THEN** la valeur de la ligne vaut quantité × TT unitaire, ou « — » si le TT est inconnu

#### Scenario: Ligne d'excavator

- **WHEN** la session contient un excavator
- **THEN** la colonne quantité est vide et le decay en PED se saisit directement dans la colonne valeur TT

#### Scenario: Ligne d'enhancer

- **WHEN** la session contient des enhancers consommés
- **THEN** chaque ligne permet de corriger le nombre consommé, dans la limite du stock disponible, et affiche sa valeur TT, ou « — » si le TT est inconnu

### Requirement: Corriger les enhancers consommés à la clôture

La clôture SHALL consommer la quantité confirmée de chaque enhancer équipé et MUST ajuster les réservations de stock dans la même transaction. Un enhancer non corrigé conserve sa quantité enregistrée.

#### Scenario: Quantité corrigée

- **WHEN** l'utilisateur confirme la clôture après avoir augmenté ou diminué un nombre d'enhancers
- **THEN** le stock est débité de la nouvelle quantité et aucune réservation ne subsiste

#### Scenario: Stock insuffisant

- **WHEN** la quantité demandée dépasse le stock disponible
- **THEN** la clôture est refusée sans aucune modification

### Requirement: Afficher le coût total avant validation

La fenêtre de clôture SHALL afficher au-dessus des boutons le total coût TT et le total coût TTC de la session, incluant les coûts déjà connus, les decays d'excavator saisis et les corrections d'enhancers.

#### Scenario: Saisie d'un decay d'excavator limité

- **WHEN** l'utilisateur saisit un decay sur un excavator limité ayant un markup d'achat
- **THEN** le total TT augmente du decay et le total TTC augmente du decay multiplié par le markup

#### Scenario: Saisie d'un decay d'excavator illimité

- **WHEN** l'utilisateur saisit un decay sur un excavator illimité
- **THEN** les totaux TT et TTC augmentent tous deux du decay

#### Scenario: Champ decay vide

- **WHEN** un champ decay est vide
- **THEN** il compte pour zéro dans les totaux
