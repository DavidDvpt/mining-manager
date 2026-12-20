# Design

## Context

La migration 015 crée l'enum PostgreSQL `session_transaction_type_detail`. La migration 021 ajoute ensuite `ADJUSTMENT` et remplace la contrainte limitant `type_detail` aux achats par une contrainte autorisant ce détail sur les transactions (`BUY` et `SELL`).

## Goals / Non-Goals

**Goals:**

- Déclarer `ADJUSTMENT` dans l'enum dès sa création.
- Conserver la règle métier portée par la migration 021, en l'intégrant à la création initiale de la table.
- Retirer la migration 021 devenue redondante dans cet historique.

**Non-Goals:**

- Modifier les valeurs ou le comportement des transactions.
- Changer le modèle SQLAlchemy ou l'API.

## Decisions

- Modifier la définition d'enum dans la migration 015 et y créer directement la contrainte `ck_session_transaction_type_detail_transaction_only`. L'ancienne contrainte `buy_only` ne sera donc plus créée.
- Retirer le fichier 021; les migrations locales seront cohérentes avec un schéma vierge sans étape corrective.

## Risks / Trade-offs

- Les bases qui ont déjà appliqué 021 ne doivent pas rétrograder puis rejouer un historique modifié; elles conservent leur schéma existant. Vérifier la révision actuelle avant d'utiliser cet historique modifié sur une base partagée.

## Migration Plan

Modifier la migration 015 (création et downgrade) puis supprimer 021. Vérifier la chaîne Alembic et le contenu du schéma produit par un upgrade vierge.
