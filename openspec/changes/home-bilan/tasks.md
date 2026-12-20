# Tasks

## 1. Valorisation TT du stock

- [ ] 1.1 Ajouter au domaine Lot une lecture groupée des quantités totales détenues par item et par utilisateur ; vérifier par test les lots actifs, inactifs et entièrement réservés.
- [ ] 1.2 Ajouter au StorageService la quantité et la valorisation par catégorie à partir du catalogue matériaux et des quantités totales ; vérifier par test les sommes de quantités et de `TT unitaire × quantité`, les catégories à zéro et l'isolation utilisateur.

## 2. Bénéfices TTC

- [ ] 2.1 Ajouter au domaine Lot le bénéfice agrégé des lots `TRANSACTION` après déduction de leur marge d'achat d'origine ; vérifier par test les lots vendus, invendus et les lots non transactionnels.
- [ ] 2.2 Exposer le total Bénéfice TTC du domaine Mining en réutilisant les résumés existants ; vérifier par test l'égalité avec le total de la liste des sessions, y compris la session courante.
- [ ] 2.3 Ajouter au domaine Raffinage l'agrégation positive du coût total de decay ; vérifier par test l'inclusion des raffinages du stock et du mining, puis la contribution négative calculée par ValuationService et l'exclusion des autres sessions et utilisateurs.

## 3. API du bilan

- [ ] 3.1 Ajouter l'agrégation au ValuationService, le schéma de réponse et le contrôleur authentifié `GET /api/v1/valuations/summary` ; vérifier par test le contrat, la somme signée avant arrondi, les zéros en absence de données et l'isolation des utilisateurs.
- [ ] 3.2 Régénérer le client OpenAPI via Orval ; vérifier la présence du hook et des types de réponse générés et le typecheck du client.

## 4. Page d'accueil

- [ ] 4.1 Exposer les sections stock et bénéfices comme composants autonomes du module `valuationSummary`, puis les utiliser dans `HomePage` ; vérifier par test le masquage des catégories TT à zéro, le total TT du pied de table, les cinq lignes TTC, le total des bénéfices, l'arrondi d'affichage à deux décimales sans arrondi intermédiaire et les états de chargement et d'erreur.
- [ ] 4.2 Exécuter les vérifications Nx pertinentes de l'API et du client ; contrôler que la page affiche les données réelles et que les totaux sont cohérents avec les formules de la spécification.

## Workflow follow-up

- Valider les artefacts et archiver le changement après l'application et les vérifications.
