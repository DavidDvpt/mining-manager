# api-date-serialization Specification

## Purpose

TBD - created by archiving change fix-response-date-serialization. Update Purpose after archive.

## Requirements

### Requirement: Horodatages sérialisés en dates

Les réponses planète, zone et claim SHALL exposer `createdAt` et `updatedAt` comme des dates, même lorsque la valeur stockée porte une heure.

#### Scenario: Horodatage avec une heure non nulle

- **WHEN** une planète, une zone ou un claim a été horodaté à une heure différente de minuit
- **THEN** la réponse réussit et contient uniquement la date
