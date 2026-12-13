# Design

## Decisions

Insérer directement le catalogue dans la migration qui crée la table. Retirer la révision 020 sans réutiliser son numéro. Une base encore enregistrée en 020 doit atteindre 021 avec l’ancienne chaîne avant d’utiliser la nouvelle.
