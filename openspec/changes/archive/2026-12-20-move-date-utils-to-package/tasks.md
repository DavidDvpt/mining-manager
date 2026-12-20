# Tasks

## 1. Package utilitaire partagé

- [x] 1.1 Créer `packages/utils` avec son export public et y placer `formatDate`; vérifier que le package expose bien la fonction.
- [x] 1.2 Remplacer le formatage de `DateCell` par `formatDate` en préservant les cas vides et invalides; vérifier les branches de rendu existantes.

## 2. Migration des consommateurs

- [x] 2.1 Migrer l’appel du client vers `@em-app/utils` et supprimer `shared/utils/date.ts` ainsi que son export; vérifier qu’aucun import ancien ne subsiste.
- [x] 2.2 Vérifier l’intégration par le typecheck Nx des projets client et UI.
- [x] 2.3 Déplacer `string.ts` dans `packages/utils` et migrer tous les imports de `toSlug` et `valueOrDash`.
- [x] 2.4 Synchroniser les références TypeScript du workspace et vérifier `nx sync:check`, la résolution npm et la transformation Vite dans le conteneur front dev.
