## Décisions

- `ItemChoiceModal` et `ChoiceButtons` seront chacun définis dans leur propre fichier.
- Les types des propriétés et du formulaire seront regroupés dans un module de types de modale partagé.
- Le texte de markup sera calculé dans une constante locale au rendu de chaque ligne. `useMemo` n’est pas utile pour une interpolation de chaînes peu coûteuse.
