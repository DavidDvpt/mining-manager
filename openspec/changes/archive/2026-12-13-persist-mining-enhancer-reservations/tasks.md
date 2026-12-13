# Tasks

## 1. Persister les enhancers sélectionnés

- [x] 1.1 Réutiliser la lecture des lots d’enhancers qui retourne les quantités disponibles par item et les lots actifs dans l’ordre FIFO ; vérifier les cas avec lots absents, épuisés ou partiellement réservés.
- [x] 1.2 À la création de session, créer une ligne de quantité zéro par enhancer sélectionné, liée à son premier lot disponible ; vérifier que la session courante retourne les sélections et totaux attendus.
- [x] 1.3 Documenter les responsabilités et règles de validation de chaque méthode ajoutée ou modifiée, puis lancer les vérifications de format Python et les tests du périmètre API.

## 2. Réserver les quantités pendant la session

- [x] 2.1 Implémenter l’ajustement sous verrou de session et de lot : incrémenter ou décrémenter simultanément la quantité de ligne et `lot.reserved`, en répartissant FIFO ; vérifier que chaque opération est atomique.
- [x] 2.2 Vérifier le passage au lot suivant, le refus au-delà du stock disponible, le décrément sur le lot d’origine et l’impossibilité de vendre une quantité réservée.
- [x] 2.3 Documenter les méthodes modifiées et les règles FIFO ; exécuter les vérifications de format et les validations ciblées de l’API.

## 3. Régler à la clôture et retirer Redis

- [x] 3.1 Modifier le règlement de clôture pour valider la couverture par `reserved`, débiter `lot.qty` et libérer la réservation dans la transaction ; supprimer les lignes d’enhancer à quantité zéro.
- [x] 3.2 Vérifier qu’une incohérence annule tout le règlement, que les lots sont débités une seule fois et que la session reste ouverte après échec.
- [x] 3.3 Supprimer le dépôt Redis des brouillons, son injection, les compteurs de récupération et le mécanisme de récupération ; vérifier qu’aucun import ni appel ne subsiste.
- [x] 3.4 Documenter la procédure de bascule sans session ouverte et son rollback, puis vérifier l’API et le client généré si le contrat OpenAPI change.

## 4. Vérification intégrée

- [x] 4.1 Vérifier le parcours complet création → sélection → allocation sur plusieurs lots FIFO → protection contre la vente → clôture, ainsi que l’absence de dépendance Redis pour les enhancers.
