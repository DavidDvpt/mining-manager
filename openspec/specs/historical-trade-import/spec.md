# historical-trade-import Specification

## Purpose

Importer l’historique des transactions de marché depuis un export CSV en conservant une vente par identifiant source, même lorsque l’export répète cette transaction sur plusieurs lignes.

## Requirements

### Requirement: Dédupliquer les lignes de vente et calculer la quantité

L’import SHALL créer une seule vente par `transaction_id`. Pour un article empilable, la quantité SHALL être calculée en divisant le TT de la transaction par le TT unitaire catalogue de l’article. Les valeurs TT, frais et TTC répétées SHALL être conservées une seule fois.

#### Scenario: Vente répartie sur plusieurs lignes

- **GIVEN** plusieurs lignes de vente ont le même `transaction_id`, le même `item_id` et les mêmes champs de transaction
- **WHEN** le CSV est importé
- **THEN** une seule vente est créée, sa quantité correspond au TT de la transaction divisé par le TT unitaire catalogue, et TT, frais et TTC ne sont enregistrés qu’une fois

#### Scenario: Identifiant partagé entre des articles différents

- **GIVEN** plusieurs lignes de vente ont le même `transaction_id` mais des `item_id` différents
- **WHEN** le CSV est validé avant import
- **THEN** l’import est annulé avec une erreur identifiant le conflit

#### Scenario: Valeurs de transaction ou valeur unitaire incohérentes

- **GIVEN** plusieurs lignes de vente ont le même `transaction_id` mais des valeurs différentes de propriétaire, article, dates, TT, frais, TTC ou statut, ou que le TT unitaire catalogue est absent, non positif ou ne divise pas le TT de la transaction en quantité entière
- **WHEN** le CSV est validé avant import
- **THEN** l’import est annulé avec une erreur identifiant le conflit ou le calcul de quantité invalide
