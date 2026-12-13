## Context

Les lots remontent à leur transaction par leur ligne d'origine. Le coût mining est aujourd'hui calculé avec des valeurs du catalogue.

## Decisions

- Regrouper les règles numériques dans une classe de valorisation et charger les achats par lot via le service des lots.
- Utiliser les allocations FIFO réelles après clôture et les lots disponibles pour l'estimation des enhancers.
- Conserver le TT du decay pour le débit d'inventaire. Enregistrer séparément son coût TTC lorsque le raffinage connaît le lot du raffineur.
- Partager le traitement d'une vente finalisée avec la création directe. Conserver la propagation du gain aux sources du raffinage et valoriser aussi ses lots.

## Risks / Trade-offs

- Le stock FIFO disponible peut évoluer avant clôture. Les lignes consommées font foi après clôture.
- Les données historiques ne font l'objet d'aucune réécriture.
