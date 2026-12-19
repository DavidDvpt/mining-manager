# React components

- Define at most one React component per file. When a file needs multiple React components, move each component into its own file and import it where needed.

## Formulaires et modales

- Tout formulaire doit utiliser `GenericForm` ou `ModalForm` du package `@em-app/form-rhf`. Ne pas créer de formulaire HTML natif ni gérer sa validation et sa soumission manuellement.
- Les champs doivent utiliser les composants partagés basés sur Radix UI (`InputRHF`, `SelectRHF`, `AutocompleteRHF`, `FormField`, `Input`, etc.) plutôt que des éléments HTML natifs.
- Les formulaires de modal doivent utiliser le bloc d’actions partagé `FormButtonsSection` pour les boutons de validation et d’annulation, avec un alignement cohérent avec les autres modales.
