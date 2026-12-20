# Tasks

## 1. Package utilitaire partagé

- [ ] 1.1 Créer `packages/utils` avec son export public et y placer `formatDate`; vérifier que le package expose bien la fonction.
- [ ] 1.2 Remplacer le formatage de `DateCell` par `formatDate` en préservant les cas vides et invalides; vérifier les rendus existants.

## 2. Migration des consommateurs

- [ ] 2.1 Migrer l’appel du client vers `@em-app/utils` et supprimer `shared/utils/date.ts` ainsi que son export; vérifier qu’aucun import ancien ne subsiste.
- [ ] 2.2 Vérifier l’intégration par le typecheck Nx des projets client et UI.
