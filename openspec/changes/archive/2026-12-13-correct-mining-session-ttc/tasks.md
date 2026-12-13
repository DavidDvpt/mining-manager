## 1. Valorisation des consommations

- [x] 1.1 Centraliser le calcul et récupérer le prix d'achat par lot.
- [x] 1.2 Appliquer le calcul aux coûts mining, aux enhancers et aux raffineurs.
- [x] 1.3 Aligner l'estimation du client et retirer le calcul catalogue remplacé.

## 2. Valorisation après vente

- [x] 2.1 Initialiser la valeur des lots au TT et traiter les ventes finalisées.
- [x] 2.2 Vérifier la propagation et les statistiques.

## 3. Validation

- [x] 3.1 Ajouter des tests ciblés et exécuter les suites concernées.

Les suites unitaires API et client passent. La migration produit le SQL attendu en mode hors ligne. La suite d'intégration PostgreSQL ne démarre pas dans cette session, car le socket Docker est inaccessible.
