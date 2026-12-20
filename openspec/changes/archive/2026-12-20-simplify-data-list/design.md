# Design

## Context

La DataList actuelle construit séparément en-tête, corps et pied à partir de définitions de colonnes, avec des styles et options implicites. Les écrans lui passent des données métier et certains contrôlent la visibilité du pied. La nouvelle API représentera directement toutes les lignes dans leur ordre d'affichage.

## Goals / Non-Goals

**Goals:**

- Rendre explicites les lignes, leur type, leurs cellules et leurs classes, et séparer les styles structurels de ceux des écrans.
- Conserver les rendus intégrés, les interactions, les états et l'accessibilité pendant la migration de tous les consommateurs.

**Non-Goals:**

- Modifier les données métier, les calculs des totaux ou ajouter une dépendance.
- Utiliser CSS Grid.

## Decisions

1. Les écrans convertissent les données de l'API en lignes DataList contenant leurs cellules. Ils ajoutent si nécessaire une ligne `type: 'header'` au début et une ligne `type: 'footer'` à la fin ; une ligne sans type est de type body. Le contrat exposera le type demandé dans la définition DataListColumn. Les sections et leurs contenus ne sont plus créés implicitement à partir des colonnes et il n'y a pas de `showHeader` ou `showFooter`.
2. Chaque définition de ligne porte une seule `rowClassName`, ajoutée au style générique de ligne et au style minimal du type header, body ou footer. `listClassName` enrichit le style Flex minimal de la liste. Chaque cellule garde sa propre classe indépendante, sans trois propriétés distinctes par type : la ligne détermine le contexte de la cellule.
3. La largeur Flex reste optionnelle dans la définition des colonnes et, lorsqu'elle est présente, prend priorité sur le CSS Flex commun. Sans largeur explicite, aucun style en ligne de repli n'est injecté. Les écrans maintiennent la cohérence des largeurs entre lignes correspondantes.
4. Les consommateurs construisent les lignes header et footer uniquement lorsqu'elles doivent être affichées, notamment selon le chargement ou les erreurs. La liste conserve les rendus de cellules texte, nombre, date, sélection, icône et personnalisé, ainsi que les interactions existantes et les états de chargement, erreur et vide.
5. Migrer ensemble les composants, leurs types, les tests et tous les écrans consommateurs. Définir les classes propres à chaque page ou composant consommateur dans ses fichiers CSS Modules (`*.module.scss`), et y transférer les apparences qui dépassent les styles minimaux de la liste. Les styles génériques de DataList restent dans son propre CSS Module.

## Risks / Trade-offs

- [Rupture d'API et de présentation dans plusieurs écrans] → Migrer tous les consommateurs et vérifier leurs vues.
- [Colonnes désalignées entre lignes indépendantes] → Réutiliser les définitions de largeur et vérifier les trois types de ligne.
- [Pieds affichés pendant les états transitoires] → Construire conditionnellement la ligne footer et tester les états concernés.

## Migration Plan

Adapter les types, les composants et les styles partagés, puis convertir toutes les listes consommatrices et leurs styles dans le même changement. Vérifier les tests et tâches Nx pertinents. En cas de retour arrière, rétablir ensemble l'API partagée et ses consommateurs.
