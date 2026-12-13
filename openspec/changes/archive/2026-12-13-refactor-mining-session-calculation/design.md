## Décisions

- Conserver `calculateMiningSession` comme orchestrateur public.
- Extraire des fonctions privées pour sélectionner les lots, calculer les capacités et coûts, répartir le decay, valider la configuration et calculer la profondeur effective.
- Préserver les formules, l’ordre des lots et les messages de validation.
