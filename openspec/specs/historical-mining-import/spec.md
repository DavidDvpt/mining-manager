# historical-mining-import Specification

## Purpose

Reprendre l’historique des sessions de minage depuis un export CSV vers la base de développement.

## Requirements

### Requirement: Reprendre les sessions et leurs lignes

L’import SHALL créer une session de minage ouverte par UUID source, ajouter ses consommations et ses productions, puis conserver son horodatage de clôture.

#### Scenario: Consommation historique

- **WHEN** une consommation référence un lot du propriétaire qui correspond à l’article du CSV
- **THEN** la ligne référence ce lot et son decay est enregistré

#### Scenario: Productions répétées

- **WHEN** plusieurs lignes produisent le même article dans une session
- **THEN** leur quantité est additionnée sur une seule ligne qui conserve le premier UUID de ligne et l’UUID de l’article

#### Scenario: Lots produits à créer ultérieurement

- **WHEN** une ligne produite contient un UUID de lot dans le CSV
- **THEN** l’import ignore cet UUID et la production reste disponible pour la génération ultérieure du lot

#### Scenario: Échec de l’import

- **WHEN** un enregistrement est invalide ou entre en conflit avec la base cible
- **THEN** aucune session du fichier n’est enregistrée
