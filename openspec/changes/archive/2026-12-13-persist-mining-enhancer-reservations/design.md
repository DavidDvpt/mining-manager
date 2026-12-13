# Design

## Context

Voir `proposal.md` pour la motivation. `Lot` possède déjà `qty`, `reserved` et une date de création utilisable pour ordonner les lots FIFO. `SessionLine` peut référencer un lot et stocker une quantité. Le flux actuel maintient sélection et compteurs dans `MiningEnhancerDraftRepository` (Redis), puis `SessionLineService.finalize_mining_enhancers` alloue et consomme les lots seulement à la clôture.

Les écritures d’ajustement et la clôture verrouillent déjà la session ouverte dans une transaction. Les lots réservés à une session ne sont pas disponibles à la vente, car la disponibilité du stock est calculée comme `qty - reserved`. Le métier autorise une seule session de minage ouverte par utilisateur.

## Goals / Non-Goals

**Goals:**

- Garder la sélection, la répartition par lot FIFO et les quantités d’enhancers dans PostgreSQL, dans les lignes de la session.
- Réserver le stock dès chaque incrément et le rendre indisponible à la vente pendant que la session est ouverte.
- Débiter le stock réservé une seule fois à la clôture et valider ce règlement dans la transaction de clôture.
- Retirer Redis et le parcours de récupération des brouillons d’enhancers.

**Non-Goals:**

- Autoriser plusieurs sessions de minage ouvertes par utilisateur.
- Changer les règles de consommation des outils, leurs décays ou la production minière.
- Ajouter une opération d’annulation de session.

## Decisions

### Utiliser les lignes de session comme source d’autorité

Chaque type d’enhancer sélectionné possède une ou plusieurs lignes `CONSUMED` avec son `lot_id` et sa quantité, initialement zéro sur le premier lot FIFO. Les lignes restent liées aux lots à chaque changement de quantité ; la sélection et la consommation ne sont plus reconstituées depuis Redis. Cette solution réutilise le lien et les quantités déjà représentés dans `SessionLine`, au lieu d’ajouter une table parallèle.

Alternative considérée : conserver les compteurs dans Redis et reconstruire des lignes à la clôture. Cette option maintient deux sources de vérité et ne garantit pas la persistance du suivi pendant la session.

### Réserver atomiquement au moment des ajustements

L’ajustement s’exécute sous le verrou de la session et dans la transaction SQL existante. Il charge les lots actifs de l’item en ordre FIFO, avec verrouillage des lignes, puis compare `qty - reserved` aux unités demandées. Chaque unité ajoutée augmente à la fois la quantité de la ligne associée au lot et `lot.reserved`. Si le lot courant est épuisé, une ligne zéro est créée pour le lot FIFO suivant avant d’y affecter l’unité. Une décrémentation réduit la quantité de la ligne et `lot.reserved` sur le lot correspondant.

La session est le verrou de sérialisation des modifications d’enhancers. Le verrou des lots protège aussi le stock contre la vente et toute autre réservation. Toutes les modifications et validations d’un ajustement doivent réussir ensemble ou être annulées ensemble.

Alternative considérée : calculer toute l’allocation FIFO à la clôture. Cette option ne réserve pas réellement le stock et autorise une vente des enhancers pendant leur utilisation dans la session.

### Régler les quantités réservées à la clôture

Dans la transaction de clôture, chaque ligne d’enhancer positive fournit la quantité exacte à consommer. Pour chaque lot, vérifier que la réservation couvre la quantité de cette session, puis réduire `lot.qty` et `lot.reserved` de cette même quantité. Supprimer les lignes quantité zéro sans modifier les lots. Si une vérification échoue, annuler le règlement entier et laisser la session ouverte.

La valeur `reserved` est un total de lot, pas un compteur propre à une session. Les lignes fournissent l’attribution par session ; ne remettre `reserved` à zéro que lorsque le total après libération vaut zéro. Dans le flux attendu, les réservations déjà présentes rendent la portion correspondante indisponible à cette session, et le débit doit préserver d’éventuelles réservations distinctes.

### Retirer Redis après une bascule sans session ouverte

Le dépôt Redis et les branches de récupération seront supprimés après avoir défini une bascule qui ne perd pas les compteurs des sessions en cours. La stratégie de déploiement retenue est d’attendre la clôture de toutes les sessions ouvertes avant de déployer le code qui n’utilise plus les brouillons Redis ; une migration Alembic ne peut pas convertir de façon fiable des compteurs dont la seule copie est dans Redis.

Alternative considérée : lire Redis au démarrage et migrer ses brouillons. Cela ajoute une migration applicative dépendante d’un service externe et une fenêtre de double écriture ; cette complexité n’est pas nécessaire avec une bascule planifiée sans session ouverte.

## Risks / Trade-offs

- [Des lignes ou réservations pourraient diverger après un ancien comportement ou une interruption] → La transaction rend chaque ajustement et la clôture atomiques ; la clôture vérifie que chaque quantité de ligne est couverte par `reserved` avant tout commit.
- [Une requête de vente peut arriver en même temps qu’un ajustement] → Verrouiller le lot pendant les deux opérations et valider la disponibilité dans la transaction qui écrit `reserved`.
- [Une session encore ouverte contient son compteur uniquement dans Redis lors du déploiement] → Ne basculer qu’après clôture des sessions ouvertes et vérifier ce prérequis opérationnel avant retrait de Redis.
- [Un item peut avoir plusieurs lots dont le premier est déjà partiellement réservé] → Ordonner les lots par date FIFO, ignorer leur quantité déjà réservée et répartir uniquement sur `qty - reserved`.

## Migration Plan

1. Clôturer les sessions de minage encore ouvertes avec l’ancienne version pour régler leurs brouillons Redis. Suspendre les nouvelles ouvertures pendant la bascule.
2. La révision 023 est retirée. Si une base est déjà à cette révision, revenir à `022_disable_session_immutability` avec l’ancienne version du code, qui contient encore le downgrade de 023, avant de déployer le nouveau code. Cette opération retire uniquement le marqueur devenu inutile.
3. Déployer l’API et le client ensemble. La clôture règle les quantités persistées par lot. Les corrections de quantité se font dans la session avant d’ouvrir le formulaire de clôture.
4. Vérifier la disponibilité des enhancers, l’incrémentation et le décrément ordonnés par FIFO, la protection contre la vente et le règlement de clôture.

La contrainte d’insertion de la révision 015 accepte déjà une ligne `CONSUMED` munie d’un `lot_id`, y compris quand la session est déjà ouverte. La révision 022 désactive déjà le trigger d’immutabilité des mises à jour de ligne. L’API vérifie que la session appartient à l’utilisateur et qu’elle est encore ouverte avant toute allocation ou modification.

Rollback applicatif : fermer les sessions ouvertes avec le nouveau code pour régler leurs réservations avant de revenir à l’ancien code.
