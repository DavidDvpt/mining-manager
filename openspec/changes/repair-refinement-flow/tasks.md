## 1. Modèle et traçabilité

- [ ] Définir l’enregistrement des consommations mining sans lien de parenté ; préciser le traitement du decay.
- [ ] Ajouter la migration et les modèles nécessaires, avec un numéro de migration unique et incrémental.
- [ ] Adapter services et repositories dans le respect de leur domaine et des transactions.

## 2. Parcours

- [ ] Harmoniser les deux points d'entrée et la modale, les recettes, le raffineur et la quantité maximale.
- [ ] Appliquer les validations de périmètre, disponibilité et conservation du TT côté serveur.
- [ ] Persister les résultats et les consommations pour les deux périmètres ; lier les consommations stock à leurs lots et créer le lot résultat stock.
- [ ] Adapter les lectures et calculs de disponibilité pour éviter les doubles comptes.

## 3. Vérification

- [ ] Couvrir les recettes multi-ingrédients, plusieurs sources, quantités partielles et raffinages successifs.
- [ ] Couvrir isolation des périmètres, ressources insuffisantes, utilisateur tiers, session fermée et annulation atomique.
- [ ] Vérifier la conservation du TT mining et le suivi du résultat jusqu'à la clôture et aux lots.
- [ ] Vérifier le payload de clôture mining et empêcher toute remise à zéro involontaire.
- [ ] Garantir également la conservation du TT des ingrédients pour le raffinage stock.
- [ ] Vérifier qu’aucun lot mining n’est créé avant la clôture de la session.

## 4. Contrat de routage et cycle de vie

- [ ] Créer un module de raffinage autonome déclenché par `/:id/refinage`, avec state discriminé validé et retour à l'URL parente.
- [ ] Relier le lot résultat stock à sa ligne PRODUCED de raffinage et conserver les liens de traçabilité vers chaque source.
- [ ] Clôturer immédiatement chaque session de raffinage et enregistrer le decay pour les deux scopes.
- [ ] Appliquer FIFO avec une ligne consommée par lot ; décompter les lignes mining sans lien de parenté et agréger les lignes de même ressource dans l’interface sans les fusionner en base.
- [ ] Vérifier la remontée depuis une transaction au travers de plusieurs transformations jusqu’aux sessions trade ou mining d’origine.
- [ ] Créer et clôturer une session de raffinage avec sa ligne de decay aussi pour chaque opération mining, sans créer de liens de parenté ni de lot mining.
- [x] Exiger le lot du raffineur en mining et supprimer le chemin de compatibilité par identifiant de catalogue.
