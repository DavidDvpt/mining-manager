# Tasks

## 1. Contrats et sécurité serveur

- [x] 1.1 Ajouter au domaine lot l'agrégation par propriétaire et item des quantités actives totales et réservées ; vérifier les cas vides, partiellement et totalement réservés et l'isolation des utilisateurs.
- [x] 1.2 Exposer ces deux quantités sans casser les contrats de stock disponibles existants ; vérifier les réponses pour les items empilables et les outils.
- [x] 1.3 Transmettre et valider le mode de vente côté serveur, refuser `EXISTING_STOCK` sans mutation et préserver les clients et données historiques ; vérifier les ventes empilables et d'outils par tests API.
- [x] 1.4 Régénérer le client API et vérifier que les nouveaux contrats sont utilisables par le client.

## 2. Module de mouvement de stock

- [x] 2.1 Déplacer la modale, les calculs, le chargement, les mutations et les invalidations dans un module autonome ; vérifier que les routes ne portent plus cette orchestration.
- [x] 2.2 Implémenter les trois entrées discriminées et charger un item enrichi du total et du réservé ; vérifier achat, vente empilable, vente d'outil et entrées contradictoires.
- [x] 2.3 Conserver le choix partagé de lot pour la vente et l'édition d'outil ; vérifier les deux parcours et la navigation directe.
- [x] 2.4 Réunir Donné et Cadeau dans une option, transmettre le mode, retirer le sous-titre et la mention de vente ; vérifier la présentation et la compatibilité des valeurs historiques.
- [x] 2.5 Préserver le calcul des frais, les validations et la gestion des erreurs ; vérifier les calculs existants et le refus d'une vente devenue indisponible.
- [x] 2.6 Invalider après chaque achat ou vente réussi les stocks individuels et les listes globales existantes ainsi que les lots et transactions concernés ; vérifier les clés invalidées pour les deux types d'items et l'absence d'invalidation de succès en cas d'échec.
- [x] 2.7 Afficher le stock disponible dans la zone de l'item et limiter le récapitulatif aux pourcentages brut et net ; tester le calcul, les deux actions, les valeurs dynamiques et l'absence des lignes supprimées.
- [x] 2.8 Tester les erreurs de chargement et de mutation, la préservation des saisies et la protection contre les soumissions multiples.
- [x] 2.9 Réutiliser la logique existante, extraire si nécessaire les helpers réutilisables dans `shared/utils` et placer les types propres au module dans un fichier TypeScript dédié ; vérifier les imports et l'absence de duplication entre achat, vente et édition d'outil.

## 3. Vérification intégrée

- [x] 3.1 Exécuter les tests ciblés via Nx et vérifier les parcours d'achat et vente empilables et non empilables, la réservation FIFO, les ventes concurrentes, les mises à jour du stock et le choix d'un outil sans régression de son édition.
