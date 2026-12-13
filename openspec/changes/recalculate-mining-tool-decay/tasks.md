## 1. Analyse des règles métier

- [ ] 1.1 Cartographier les calculs TT et TTC côté client et côté API pour finder, amplifier et excavateur.
- [ ] 1.2 Déterminer si le decay d'excavateur saisi à la clôture est une mesure réelle ou une valeur calculable.
- [ ] 1.3 Décider comment préserver la cohérence des sessions historiques lors d'une évolution du catalogue.

## 2. Refactor du calcul

- [ ] 2.1 Centraliser le calcul déterministe du decay TT selon les clics, le type de recherche et les caractéristiques d'outil.
- [ ] 2.2 Calculer le TTC depuis le TT et la valorisation d'achat du lot, avec des règles alignées entre l'estimation client et les totaux API.
- [ ] 2.3 Retirer les calculs ou validations devenus redondants et couvrir les cas de sessions ouvertes, clôturées et historiques.

## 3. Persistance et migration

- [ ] 3.1 Supprimer `session_line_decay` si aucune donnée qu'elle porte n'est nécessaire après refactor ; sinon, réduire et renommer le stockage restant.
- [ ] 3.2 Ajouter une migration incrémentale et retirer les usages obsolètes des modèles, services, repositories, schémas et tests.
- [ ] 3.3 Vérifier le calcul des coûts et la consommation des lots d'outils à la clôture.
