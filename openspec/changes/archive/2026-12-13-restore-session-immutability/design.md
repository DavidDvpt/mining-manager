## Context

Les triggers de 015 et 016 sont désactivés dans 022. L’ancien garde de quantité d’enhancer interprète les lignes comme des quantités à comparer au stock libre, alors que le flux actuel réserve chaque unité au moment de l’écriture.

## Decisions

Conserver le contrôle d’identité et d’ouverture de la session. Le dépôt indique explicitement les opérations sur quantités produites, quantités d’enhancer et decay de clôture. Le garde d’enhancer vérifie le propriétaire, le type d’item, la session de minage et la couverture par la quantité réservée du lot. Une réservation est mise à jour avant la quantité de ligne dans la même transaction. Le contrôle n’additionne pas les consommations historiques du lot.

Les définitions SQL des deux fonctions modifiées servent à la fois à la migration 015 et à la remise à niveau contrôlée d’une base existante. Les autres protections d’origine sont réactivées par la suppression de 022 pour les bases neuves ou par le downgrade de 022 pour les bases existantes.

## Risks / Trade-offs

L’historique Alembic réécrit exige une intervention pendant l’arrêt de l’API sur une base déjà en 022 ou 023. Le guide de bascule détaille l’ordre des opérations et la vérification des triggers.
