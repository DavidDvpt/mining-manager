# Design

## Context

Le CSV comporte 3 448 lignes, dont 180 `BUY` et 3 268 `SELL`. Chaque ligne a un `lot_id`; les ventes ont toutes un `status` valide. Les deux colonnes de date ont un timestamp horodaté et parsable pour toutes les lignes, avec `Z` ou un décalage explicite. Le lecteur actuel transforme ces valeurs en `date`, tandis que le modèle SQLAlchemy `Session` déclare encore `Date` malgré la migration qui crée des colonnes horodatées.

## Goals / Non-Goals

**Goals:**

- Sélectionner explicitement le sens d’import par des options mutuellement exclusives et obligatoires `--buy` et `--sell`, puis ne valider et traiter que les lignes dont `type` correspond.
- Fournir l’UUID du lot provenant d’une ligne BUY à travers le service d’achat, le service de lots et le dépôt, sans modifier la création normale des lots qui ne fournit pas cet UUID.
- Conserver les timestamps avec fuseau depuis la lecture CSV jusqu’au modèle Session et à la réponse API.
- Utiliser le `status` fourni pour chaque ligne SELL.

**Non-Goals:**

- Importer la colonne `transaction_id` comme identifiant de session.
- Changer la stratégie FIFO actuelle des ventes; le `lot_id` source d’une vente ne sera pas utilisé pour choisir ses lots consommés.
- Accepter plusieurs lots par ligne pour un achat non empilable; une ligne de ce type doit avoir une quantité de un pour que son unique `lot_id` identifie le lot créé.

## Decisions

- Garder le chemin d’exécution existant et rendre `--buy` ou `--sell` obligatoire via un groupe mutuellement exclusif argparse. Le filtre sur `type` intervient avant la validation des champs propres au côté choisi, afin que les colonnes d’un autre type ne bloquent pas l’import.
- Ajouter `lot_id: UUID` au modèle des achats; le lecteur ne le confondra pas avec `transaction_id`. Le paramètre reste optionnel dans les services de création afin de préserver les autres appels, puis est fourni à `LotRepository.create` lors de l’import.
- Refuser en préparation toute ligne d’achat non empilable dont `quantity` dépasse un, car la logique existante crée un lot par unité et le CSV ne fournit qu’un ID par ligne.
- Parser `started_at` et `ended_at` comme `datetime` avec fuseau obligatoire. Ne pas appeler `.date()` et utiliser `DateTime(timezone=True)` dans le modèle; exposer des `datetime` dans le schéma API.
- Pour les créations de session hors import qui utilisent actuellement `date.today()`, fournir un timestamp UTC explicite afin de conserver l’heure et respecter le type du modèle.
- Laisser le flux SELL existant appliquer le statut `SOLDED` ou `RETURNED` du CSV et conserver son allocation FIFO.

## Risks / Trade-offs

- [Un import BUY non empilable avec quantité supérieure à un est rejeté] → Le CSV fournit un seul identifiant de lot par ligne; séparer cette ligne en unités avec des IDs dédiés serait une extension distincte.
- [Le schéma de réponse Session expose désormais des timestamps] → Les consommateurs verront l’heure dans les chaînes ISO retournées, au lieu de recevoir seulement la date.
- [Un ID de lot déjà utilisé provoquera une erreur d’unicité] → L’import garde sa transaction globale; une ligne invalide annule l’ensemble du fichier.

## Migration Plan

1. Ajouter le filtrage par type, les champs CSV, et l’injection de l’ID du lot dans le chemin BUY.
2. Aligner le modèle Session, les annotations service/dépôt, les écritures de dates des autres créations de session et le schéma de réponse sur le type horodaté déjà défini par la migration.
3. Vérifier la syntaxe des modules modifiés, l’aide CLI et la cohérence des colonnes CSV avec les modèles.
