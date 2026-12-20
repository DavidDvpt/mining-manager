# Design

## Decisions

- Un type partagé `TimestampDate` (`Annotated[date, BeforeValidator]`) dans `schemas/base.py` convertit un `datetime` en `date`, sans changer le schéma OpenAPI.
- La date retenue est celle du fuseau de la valeur lue (UTC avec la configuration actuelle).
- Alternative écartée : exposer des `datetime`, ce qui modifierait le contrat et le client. Migrer les colonnes en `DATE` détruirait l'heure enregistrée.
