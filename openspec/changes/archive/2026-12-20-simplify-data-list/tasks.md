# Tasks

## 1. API et structure partagées

- [x] 1.1 Adapter les types et les composants DataList aux lignes explicites contenant leurs cellules, leur type et leur classe ; vérifier les types et les tests de personnalisation.
- [x] 1.2 Afficher les lignes fournies dans l'ordre avec les types header, body par défaut et footer ; supprimer `showHeader` et `showFooter` et tester les listes avec et sans ces lignes.
- [x] 1.3 Appliquer le Flex explicite défini dans les colonnes et utiliser le CSS commun sinon ; tester les deux cas et l'alignement entre les lignes.
- [x] 1.4 Prévoir les styles Flex minimaux de la liste, des colonnes et des lignes d'en-tête, de corps et de pied ; conserver les rendus, les états, l'accessibilité et les interactions et vérifier les tests correspondants.

## 2. Migration des écrans

- [x] 2.1 Migrer les listes d'articles, de sessions et de claims vers l'API simplifiée et leurs styles locaux ; vérifier leurs rendus et l'absence d'en-tête pour les claims.
- [x] 2.2 Migrer les listes de transactions et de valorisation, y compris la construction conditionnelle des lignes de pied pendant le chargement et les erreurs ; vérifier les totaux et états correspondants.
- [x] 2.3 Vérifier les autres usages et exports de DataList, retirer les anciennes propriétés et adapter la documentation ou les exemples existants ; confirmer que les consommateurs compilent.
- [x] 2.4 Définir les classes propres aux pages et composants consommateurs dans leurs fichiers CSS Modules et conserver les styles génériques dans le module de DataList ; vérifier les imports et l'application des classes.

## 3. Vérification d'intégration

- [x] 3.1 Exécuter les tests et vérifications Nx pertinents pour la bibliothèque UI et le client, puis contrôler les vues affectées et l'alignement des colonnes.

## Workflow follow-up

- Valider puis archiver le changement OpenSpec une fois l'implémentation terminée.
