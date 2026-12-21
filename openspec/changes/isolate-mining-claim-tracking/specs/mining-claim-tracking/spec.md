# Spec Delta

## Purpose

Transformer les événements du chat en claims de la session mining ouverte : ouvrir un claim à la découverte, compter ce qui est extrait sans l'afficher, puis fermer le claim et alimenter le loot quand la ressource est épuisée.

## ADDED Requirements

### Requirement: Ouvrir un claim à la découverte

Dès qu'une découverte de ressource est lue dans le chat, le système SHALL enregistrer immédiatement en base un claim ouvert pour cette ressource dans la session en cours, l'afficher dans la liste et notifier l'utilisateur. L'enregistrement MUST NOT attendre une extraction ni l'épuisement. La création MUST NOT dépendre de la présence ni de la position d'une ligne de deed.

#### Scenario: Découverte avec deed

- **GIVEN** une session ouverte et un suivi actif
- **WHEN** le chat contient un deed puis la découverte de « Iron Stone »
- **THEN** un seul claim ouvert « Iron Stone » apparaît avec une quantité de 0, et une notification l'annonce

#### Scenario: Claim en base avant toute extraction

- **WHEN** une découverte est lue, puis que la page est rechargée avant toute extraction
- **THEN** le claim est toujours présent, ouvert, avec une quantité de 0

#### Scenario: Deed entre crochets

- **WHEN** le chat contient « [Mineral Resource Deed] » puis la découverte de « Lysterium Stone »
- **THEN** le claim « Lysterium Stone » est créé et annoncé

#### Scenario: Découverte sans deed ou deed placé après

- **WHEN** la découverte de « Iron Stone » est lue sans deed, ou avant son deed
- **THEN** le claim « Iron Stone » est créé de la même façon

#### Scenario: Deux deeds groupés

- **WHEN** le chat contient « [Mineral Resource Deed] » et « [Energy Matter Resource Deed] » à la suite, puis les découvertes de « Iron Stone » et « Crude Oil »
- **THEN** les deux claims sont créés et annoncés, « Iron Stone » en Ore et « Crude Oil » en Enmatter

#### Scenario: Découvertes dans l'ordre inverse des deeds

- **WHEN** le chat contient un deed Ore puis un deed Enmatter, puis les découvertes de « Crude Oil » et « Iron Stone »
- **THEN** les deux claims sont créés et annoncés avec leur propre type

#### Scenario: Autre objet entre le deed et la découverte

- **WHEN** un objet sans rapport est reçu entre le deed et la découverte
- **THEN** le claim est créé de la même façon

#### Scenario: Ressource absente du catalogue

- **WHEN** la ressource découverte n'existe pas dans le catalogue mining
- **THEN** aucun claim n'est créé et une erreur nomme la ressource concernée

### Requirement: Compter l'extraction sans l'afficher

Le système SHALL additionner la quantité et la valeur TT de chaque extraction reçue pour un claim ouvert. Tant que la ressource n'est pas épuisée, ce total MUST NOT modifier la liste des claims, le loot ni le serveur.

#### Scenario: Plusieurs extractions

- **GIVEN** un claim ouvert « Iron Stone »
- **WHEN** le chat annonce 2 unités (0.26 PED) puis 3 unités (0.39 PED)
- **THEN** le claim reste affiché à 0, le loot ne change pas et aucune requête n'est envoyée

#### Scenario: Objet sans claim ouvert

- **WHEN** un objet reçu ne correspond à aucun claim ouvert
- **THEN** il n'est ajouté à aucun total

### Requirement: Reconnaître les noms entre crochets

Le système SHALL reconnaître une ressource reçue de la même façon, que le chat écrive son nom entre crochets ou non.

#### Scenario: Format réel du jeu

- **GIVEN** un claim ouvert « Lysterium Stone »
- **WHEN** le chat annonce « [Lysterium Stone] » 12 unités, puis un épuisement
- **THEN** le claim « Lysterium Stone » est fermé avec 12 unités

### Requirement: Attribuer les extractions en FIFO

Quand plusieurs claims ouverts portent sur la même ressource, le système SHALL attribuer les extractions au plus ancien jusqu'à son épuisement, puis au suivant.

#### Scenario: Deux claims de la même ressource

- **GIVEN** deux claims ouverts « Iron Stone »
- **WHEN** le chat annonce 5 unités, un épuisement, 4 unités puis un épuisement
- **THEN** le plus ancien est fermé avec 5 et le second avec 4

### Requirement: Fermer le claim de la dernière extraction

À la réception d'un épuisement, le système SHALL fermer le claim de la dernière extraction. Il SHALL enregistrer le total compté, mettre à jour la liste et notifier l'utilisateur. Un épuisement sans extraction depuis le précédent MUST NOT fermer de claim.

#### Scenario: Deux ressources ouvertes

- **GIVEN** deux claims ouverts « Iron Stone » et « Crude Oil »
- **WHEN** la dernière extraction porte sur « Iron Stone » et qu'un épuisement est lu
- **THEN** seul « Iron Stone » est fermé avec son total, et « Crude Oil » reste ouvert

#### Scenario: Épuisement répété

- **WHEN** deux épuisements se suivent sans extraction entre eux
- **THEN** le second ne ferme aucun claim

### Requirement: Alimenter le loot une seule fois

Lors du passage d'un claim à l'état épuisé, le système SHALL créer la ligne de loot de la ressource, ou augmenter sa quantité si elle existe. Un claim MUST NOT alimenter le loot plus d'une fois.

#### Scenario: Première production de la ressource

- **WHEN** un claim « Iron Stone » est fermé avec 5 unités et que le loot ne contient pas cette ressource
- **THEN** le panneau loot affiche « Iron Stone » avec 5

#### Scenario: Ressource déjà présente

- **GIVEN** un loot contenant 5 « Iron Stone »
- **WHEN** un autre claim « Iron Stone » est fermé avec 4 unités
- **THEN** le panneau loot affiche 9

#### Scenario: Fermeture envoyée deux fois

- **WHEN** la fermeture d'un claim déjà épuisé est envoyée de nouveau
- **THEN** la quantité du loot ne change pas

### Requirement: Isoler la profondeur du comptage

La saisie manuelle de la profondeur SHALL modifier uniquement la profondeur. Elle MUST NOT changer le total en cours, la quantité du claim ni le loot, que le claim soit ouvert ou épuisé.

#### Scenario: Profondeur saisie pendant l'extraction

- **GIVEN** un claim ouvert pour lequel 5 unités ont été comptées
- **WHEN** l'utilisateur saisit une profondeur de 120,5 puis qu'un épuisement est lu
- **THEN** le claim est fermé avec 5 unités et une profondeur de 120,5, et le loot augmente de 5

#### Scenario: Profondeur saisie après l'épuisement

- **WHEN** l'utilisateur modifie la profondeur d'un claim épuisé
- **THEN** le loot ne change pas

### Requirement: Conserver le comptage en cours

Le système SHALL conserver localement le total de chaque claim ouvert et le claim de la dernière extraction. Il SHALL les reprendre après un rechargement ou un retour sur la page mining. Les données d'une autre session MUST NOT être reprises.

#### Scenario: Rechargement pendant l'extraction

- **GIVEN** un claim ouvert pour lequel 2 unités ont été comptées
- **WHEN** la page est rechargée, puis que 3 unités et un épuisement sont lus
- **THEN** le claim est fermé avec 5 unités

#### Scenario: Épuisement juste après un rechargement

- **GIVEN** un claim ouvert pour lequel 2 unités ont été comptées
- **WHEN** la page est rechargée, puis qu'un épuisement est lu sans nouvelle extraction
- **THEN** le claim est fermé avec 2 unités

### Requirement: Signaler l'absence de session

Quand une découverte est lue sans session mining ouverte, le système SHALL vérifier la session en cours auprès du serveur. S'il n'y en a pas, il SHALL indiquer que les claims ne sont pas enregistrés, sans répéter le message à chaque ligne.

#### Scenario: Aucune session ouverte

- **GIVEN** un suivi actif sans session ouverte
- **WHEN** plusieurs découvertes sont lues
- **THEN** un seul message visible demande d'ouvrir une session, et aucun claim n'est créé

#### Scenario: Session encore en chargement

- **WHEN** une découverte est lue avant la fin du chargement de la session ouverte
- **THEN** le claim est créé une fois la session connue

### Requirement: Récupérer un échec d'enregistrement

Si l'ouverture ou la fermeture d'un claim échoue, le système SHALL conserver le total compté, afficher une erreur et proposer une reprise lorsqu'elle est sans risque de doublon. L'échec d'un claim MUST NOT bloquer les autres.

#### Scenario: Fermeture refusée puis réessayée

- **WHEN** le serveur refuse la fermeture d'un claim puis que l'utilisateur choisit de réessayer
- **THEN** le claim est fermé avec le total conservé et le loot augmente une seule fois
