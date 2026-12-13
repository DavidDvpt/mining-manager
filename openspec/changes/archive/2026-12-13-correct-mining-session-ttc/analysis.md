# Analyse initiale : valorisation des lots

## Objectif

Étendre le périmètre initial du coût TTC mining à la valorisation des lots : prix d'acquisition et coût d'utilisation des outils, ainsi que valorisation des lots empilables après vente, y compris les lots issus de raffinage. Cette analyse précède les décisions de conception et la spécification détaillée.

## Comportement existant

- Un item est considéré limité si son nom se termine par `(L)` (`is_limited_item`).
- La consommation d'un outil limité diminue son TT et désactive le lot lorsque son TT atteint zéro. Pour un outil illimité, le TT diminue également mais le lot reste actif ; le decay est valorisé au TT dans les calculs mining.
- Le coût TTC mining des outils limités est calculé avec le markup du catalogue, et non avec le prix d'acquisition du lot. À la création, le front prévoit un calcul séparé à partir du prix d'achat du finder, mais un cas observé ne fonctionne pas encore et reste à diagnostiquer.
- La transaction d'achat conserve le TT et le TTC d'origine ; un lot est relié à sa ligne d'origine. Le prix d'achat effectif peut donc être retrouvé pour les lots d'origine BUY, sous réserve de données exploitables.
- Une vente passant de RUNNING à SOLDED calcule la plus-value nette `TTC vente - frais - TT vente`, répartie sur les lots vendus par quantité. Seuls les lots empilables reçoivent cette valorisation ; les outils en sont exclus.
- Les lots produits en mining et en raffinage sont initialisés à leur TT dans `final_valuation`. Lorsqu'un lot de raffinage est vendu, la plus-value est propagée aux lots source selon leur TT consommé, y compris à travers plusieurs raffinages ; les lots raffinés intermédiaires et vendus ne sont pas mis à jour. Ce comportement est explicitement testé.
- Le service de valorisation possède également un calcul distinct à partir du graphe des lots et des ventes. Ses résultats et `final_valuation` doivent être examinés ensemble ; les lots d'origine raffinage sont actuellement exclus des résultats de cette API.

## Règles demandées

- Outil illimité : coût de decay TTC égal au decay TT ; afficher la valeur sous la forme TT + plus-value en PED.
- Outil limité : chaque coût de decay TTC correspond au decay TT multiplié par le rapport TTC d'achat / TT d'achat propre au lot. À TT zéro, l'outil ne peut plus être utilisé.
- Lors d'une vente SOLDED, évaluer tous les lots empilables concernés, y compris les lots de raffinage, sans appliquer cette règle aux outils.
- Examiner une classe de domaine dédiée à la valorisation des lots, intégrée aux services propriétaires et sans accès direct au repository d'un autre domaine.

## Décisions de cadrage

- Les statistiques par item viennent des lignes de session. Les lots de raffinage suivent la règle générale de valorisation des lots empilables et restent exclus comme entrées des statistiques. Le raffinage au sein d'une session mining produit des lignes, tandis que le raffinage depuis le stock peut créer un lot.
- `final_valuation` commence au TT total initial, y compris pour un achat avec markup. Chaque vente finalisée ajoute `(TTC vente - frais - TT vente) × quantité vendue du lot / quantité totale vendue`, y compris si la vente est créée directement en `SOLDED`.
- Pour un outil illimité, la prime affichée correspond à l'écart entre le TTC et le TT à l'achat. Elle s'ajoute au TT courant à l'affichage. Le decay en session reste au TT.
- En l'absence de prix d'achat exploitable, appliquer le TT. Le TT catalogue sert de référence si le TT du lot est absent.
- Appliquer les règles aux futurs événements, sans recalcul rétroactif.
- Le raffineur suit les règles communes des outils non empilables. Le coût est enregistré sans ajout de détail de coût à l'interface de raffinage.
- Les enhancers suivent les règles des lots empilables. Leur consommation est valorisée au prix d'achat de chaque lot FIFO. En session ouverte, la valorisation est une estimation à partir du stock disponible.

## Validation envisagée

Vérifier les outils limités et illimités, des lots d'un même outil achetés à des prix différents, le TT nul, les ventes partielles et répétées, les statuts autres que SOLDED, les raffinages sur plusieurs niveaux, la répartition des frais et la cohérence des affichages sans double comptage.
