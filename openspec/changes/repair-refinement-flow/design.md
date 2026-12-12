## État actuel

- `RefinageModal` charge les recettes par ressource, calcule le maximum à partir du périmètre, affiche le raffineur puis initialise la quantité au maximum. Le résultat est envoyé à `POST /refinage/refine`.
- Stock : `create_stock_refinement` alloue les ingrédients FIFO, débite les lots, crée une session `SessionRefinage`, ses lignes consommées et une ligne produite, puis crée un lot lié à cette ligne. `RefinageRepository.create_stock_session` initialise explicitement la quantité produite avec le nombre de clics ; `LotRepository.create` ne modifie pas cette ligne. L'existence des lignes produites en base a été confirmée.
- Mining : `refine_mining_lines` réduit directement les quantités des lignes produites sources, potentiellement jusqu'à zéro, puis crée une ligne produite dans la session mining. Il ne crée ni session de raffinage ni lignes consommées ni liens `SessionLineRefinage`. Le decay est calculé et renvoyé, sans débit du raffineur dans ce parcours. Les tests existants attendent explicitement l'absence de session de raffinage.
- `SessionRefinage` contient actuellement la recette et les clics, pas d'identifiant direct de la ressource produite. `SessionLineRefinage` permet de référencer une ligne mining utilisée mais n'est pas utilisé dans ce parcours.

## Approche

Créer une session de raffinage pour chaque opération et enregistrer les consommations : liées aux lots sources en stock et sans lien de parenté vers les lignes sources en mining. En mining, enregistrer également le résultat dans la session mining ; définir un lien explicite entre ce résultat et la session de raffinage, ainsi que l'identifiant de la ressource produite dans `session_refinage` selon le modèle retenu. En stock, relier le lot résultat à la ligne produite de la session de raffinage.

La représentation des quantités disponibles doit éviter tout double comptage entre les lignes d'origine, les consommations et le résultat. Préserver le TT du loot mining avant et après transformation. Toutes les écritures et validations doivent partager une transaction ; les services restent propriétaires de leurs domaines conformément à AGENTS.md.

## Points à préciser avant implémentation

- La politique de decay du raffineur en mining : estimation seule, ou comptabilisation et débit du lot sélectionné.
- La relation exacte entre la ligne produite de la session de raffinage et celle de la session mining, et la manière de calculer la quantité disponible sans perdre l'historique.
- La finalisation de la session de raffinage et la valorisation des lots, notamment pour le suivi des coûts et des ventes.

## Diagnostic des quantités et de l'affichage

- Une ligne mining d'origine peut effectivement atteindre zéro : le code soustrait la quantité raffinée directement de `session_line.quantity`. Une ligne épuisée est conservée ; sa présence à zéro ne signifie pas à elle seule une perte de données.
- À la clôture mining, les quantités envoyées par le client sont enregistrées sur les lignes produites, puis un lot est créé seulement si la quantité est non nulle. Il faut donc vérifier aussi ce payload et les données de l'opération copiée ; la création du lot elle-même n'écrit pas dans la ligne.
- `lot.qty` représente la quantité restante du lot ; elle peut être nulle après consommation même si la ligne de production historique est positive. Il ne faut pas confondre ces deux champs ni supposer que l'écran lit le même champ que la requête SQL examinée.
- L'écran mining utilise les lignes PRODUCED renvoyées par l'API ; les vues de stock utilisent des quantités de lots. Sans identifiant d'une ligne, contexte d'écran et résultat de la requête, la cause de la divergence constatée après copie ne peut pas être établie.
- Le stock vérifie l'existence du TT du résultat mais ne vérifie pas actuellement l'égalité entre TT des ingrédients consommés et TT produit ; mining vérifie cette égalité. La règle doit s'appliquer aux deux périmètres, indépendamment du decay.

## Exemple de référence

Pour une recette de deux Crude Oil vers une unité Oil, 601 unités disponibles donnent au maximum 300 clics : 600 unités consommées, une unité restante et 300 produites. Le TT des 600 unités consommées doit égaler celui des 300 produites ; le TT du reliquat s'ajoute à celui du résultat pour retrouver le TT initial. Le decay est un coût distinct.

## Confirmation : lots mining

Une session mining ouverte n'existe pas au niveau des lots : le raffinage dans ce périmètre ne crée aucun lot, ni pour les ressources consommées ni pour la ressource produite. Les résultats restent des lignes de la session mining jusqu'à sa clôture ; la création des lots intervient à la clôture pour les quantités finales. L'existence des lignes produites en base est confirmée ; il n'y a pas d'investigation à poursuivre sur ce point.

## Contrat révisé du module

- La modale est autonome et s'ouvre pour une URL terminée par `/:id/refinage`, où `id` est l'identifiant de la ressource d'origine. Elle retourne à l'URL précédente débarrassée de ces deux segments.
- Le state du routeur est typé par une union discriminée : scope mining avec `sessionLine` et sans `lot`, ou scope stock avec `lot` et sans `sessionLine`. Un state absent, incohérent ou incompatible avec l'identifiant de l'URL produit une erreur. La validation serveur reste obligatoire.
- La sélection de recette, du raffineur et du nombre de clics est commune. Les ingrédients restent intégralement dans le périmètre choisi.
- Chaque validation crée une session de raffinage fermée immédiatement, avec consommations et ligne de decay, et vérifie l'égalité du TT consommé et produit dans une transaction. La disponibilité des lots ou lignes est décrémentée exactement une fois et les données concernées sont invalidées côté client.
- En mining, les résultats restent des lignes mining ; aucun lot n'est créé avant la clôture mining. En stock, le résultat est disponible sous forme d'un lot.
- La liste d'items expose un stock agrégé : les lots sont alloués en FIFO et une ligne CONSUMED est créée par lot utilisé, pour la quantité prélevée sur ce lot. Le modèle existant impose une ligne PRODUCED comme origine de chaque lot : la conservation ou l'évolution de cette relation doit être décidée avant l'implémentation.

## Allocation des ressources confirmée

En stock, utiliser autant de lots FIFO que nécessaire pour chaque ingrédient, avec une ligne CONSUMED par lot et sa quantité effectivement prélevée. En mining, chaque opération crée une nouvelle ligne PRODUCED même si une ligne de la même ressource existe déjà. L’interface somme les lignes de même ressource pour l’affichage. Les consommations sont enregistrées sans lien de parenté vers les lignes mining ; la méthode de décompte entre plusieurs lignes de la même ressource reste à préciser.

## Résultat unique par opération

Chaque session de raffinage crée exactement un nouveau résultat : une nouvelle ligne PRODUCED dans la session mining, ou un nouveau lot en stock. En mining, ne pas fusionner cette ligne en base avec une ligne existante ; agréger les quantités par ressource uniquement pour l’affichage. En stock, ce lot référence obligatoirement la nouvelle ligne PRODUCED de la session de raffinage ; elle assure sa traçabilité et ne constitue pas un second résultat.

## Traçabilité de bout en bout

La ligne PRODUCED de la session de raffinage constitue l’origine du lot résultat stock. Dans le scope stock, chaque ligne CONSUMED référence son lot source avec la quantité utilisée. Dans le scope mining, aucune référence de parent vers une ligne ou un lot n’est créée. Ces liens doivent permettre de remonter depuis une transaction et ses lots à travers chaque opération de transformation ou traitement, jusqu’aux sessions initiales de production, notamment trade ou mining. Préserver la traçabilité lors de raffinages successifs et de consommations réparties entre plusieurs lots.

## Isolation des sessions mining

Une session mining ouverte reste invisible au stock. Le raffinage dans cette session ne crée aucune référence de parent vers une ligne ou un lot ; les quantités des lignes disponibles sont diminuées et une nouvelle ligne produite est ajoutée dans la session. À la clôture, les lots sont créés pour les quantités finales. La création explicite future d’un lot pour vendre pendant une session ouverte constitue une exception prévue, non encore implémentée et hors périmètre de cette refonte.

## Session de raffinage commune aux deux scopes

Chaque opération, y compris depuis une session mining ouverte, crée une session de raffinage distincte et immédiatement fermée. Elle mémorise l’action, la recette, les clics, les consommations et une ligne de decay du raffineur. Le processus est commun aux deux scopes ; en mining cette session ne crée aucun lien de parenté vers les lignes mining ni aucun lot. La ligne résultat est créée dans la session mining.
