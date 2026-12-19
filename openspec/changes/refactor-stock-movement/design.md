# Design

## Context

Les routes achat et vente chargent les données, exécutent les mutations et invalident les requêtes. Le stock du catalogue est actuellement la somme active non réservée ; le filtre de cette requête exclut les lots entièrement réservés. La vente empilable réserve des lots FIFO ; la vente d'outil exige un lot. Le mode de vente affiché n'est actuellement ni transmis ni enregistré, et une contrainte SQL réserve `type_detail` aux achats.

## Goals / Non-Goals

**Goals:** isoler le parcours client dans `modules/stockMovement`, conserver les responsabilités de chaque domaine serveur et fournir un agrégat de stock fiable.

**Non-Goals:** remplacer l'enum par une table, définir une matrice complète de modes ou modifier les règles de valorisation et le cycle de vie des ventes.

## Decisions

- Les routes deviennent des points d'entrée minces ; le module possède chargement, adaptation de l'item, formulaire, calculs, mutations, erreurs et invalidation des requêtes. Il consomme les briques partagées et ne demande pas à ses appelants d'effectuer des mutations ou de rafraîchir le stock. La modale de choix reste partagée car l'édition d'outil l'utilise aussi ; extraire les utilitaires communs pour éviter une dépendance de l'édition au module de vente.
- Éviter la duplication : réutiliser les fonctions existantes et placer les helpers réutilisables nécessaires dans `shared/utils`. Conserver les types propres au mouvement de stock dans le module, dans un fichier TypeScript séparé des composants et de la logique.
- L'entrée est une union discriminée achat + item ID, vente empilable + item ID, ou vente outil + lot. Le lot sélectionné fournit l'identité de l'item et son TT ; les lots ne sont pas injectés dans le formulaire empilable. Les routes et rechargements directs doivent reconstruire cette entrée sans transmettre simultanément item ID et lot.
- Exposer par item et utilisateur deux agrégats d'inventaire actif : somme de `qty` et somme de `reserved`, incluant les lots intégralement réservés. Calculer le disponible par différence. Ajouter un contrat dédié ou compatible, sans casser les consommateurs des endpoints de stock disponible existants. La logique de persistance reste dans le repository de lot, exposée par son service dédié.
- Le mode choisi est transmis au serveur pour qu'il puisse refuser `EXISTING_STOCK` à la vente, y compris via appel direct. Conserver l'enum et la compatibilité des valeurs historiques `GIFT` et `GIVEN` ; proposer une seule option avec une valeur canonique. Ne pas imposer une liste exhaustive de modes de vente dans cette étape. La conservation du mode de vente n'est pas nécessaire au contrôle : ne pas modifier la contrainte SQL ni réécrire l'historique pour cette seule validation ; tenir compte des clients existants lors de l'évolution du contrat.
- Garder les calculs existants et l'autorité du serveur sur la disponibilité. Après chaque achat ou vente réussi, le module invalide les requêtes de stock de l'item et des listes globales concernées lorsqu'elles existent, ainsi que les lots et transactions en cours concernés ; il n'invalide pas sur un échec. La zone d'information affiche le disponible (`total - réservé`).
- Réduire le récapitulatif aux pourcentages brut et net, sans y répéter action, nom, quantité, TT, frais, TTC ou markup ; les champs de saisie et les règles de calcul demeurent inchangés.
- Couvrir les agrégats, les contrôles serveur, les branches de transaction, les états d'échec, les calculs, la présentation et les invalidations par des tests ciblés côté API et client, complétés par des tests d'intégration des parcours.

## Risks / Trade-offs

- [Réservations intégrales absentes des agrégats actuels] → utiliser une requête sans filtre `qty - reserved > 0`, limitée aux lots actifs du propriétaire.
- [Données périmées pendant la saisie] → contrôler la disponibilité dans la transaction serveur et afficher les erreurs sans perdre le formulaire.
- [Choix du mode reporté] → le serveur applique l'interdiction explicite ; les autres restrictions et le filtrage des options restent hors périmètre.
- [Valeurs historiques de don] → conserver leur lecture et ne pas supprimer de valeur de l'enum PostgreSQL.

## Migration Plan

Étendre les contrats de façon compatible, régénérer le client API, déplacer le parcours puis vérifier les points d'entrée et les consommateurs partagés. Déployer l'API avant le client si le mode devient requis ; prévoir un traitement compatible des clients existants. Restaurer les versions précédentes si nécessaire sans supprimer de données historiques.
