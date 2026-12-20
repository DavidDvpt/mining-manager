# Tasks

## 1. Corriger l’import

- [x] 1.1 Identifier la cause de l’erreur d’import de `valueOrDash`, appliquer la correction minimale dans les fichiers concernés et vérifier que les projets UI et client résolvent correctement l’import avec `pnpm nx run ui:typecheck` et `pnpm nx run client:typecheck`.
- [x] 1.2 Regrouper `toSlug` avec `valueOrDash` dans le package UI, mettre à jour le réexport client, supprimer `data-list.utils.ts` s’il est vide et vérifier les types UI et client.
- [x] 1.3 Supprimer `apps/client/src/shared/utils/string.ts`, retirer son export du barrel, rediriger les imports restants vers `@em-app/ui` et vérifier les types UI et client.
- [x] 1.4 Déplacer les types DataList dans `shared/types`, mettre à jour les imports des consommateurs et vérifier le typecheck client avec `pnpm nx run client:typecheck --skip-nx-cache`.
- [x] 1.5 Mémoriser les lignes affichées par `RunningTransactionsPage`, mémoriser les totaux qui les alimentent et vérifier le typecheck client avec `pnpm nx run client:typecheck --skip-nx-cache`.
- [x] 1.6 Mémoriser les tableaux `rows` fournis à chaque `DataList` du client et vérifier le typecheck client avec `pnpm nx run client:typecheck --skip-nx-cache`.
