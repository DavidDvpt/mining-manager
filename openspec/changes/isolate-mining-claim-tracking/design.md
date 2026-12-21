# Design

## Context

Voir proposal.md pour la motivation. La simulation a utilisé Chromium, une copie jetable de la base dev et un vrai handle de fichier, alimenté ligne par ligne. Les cas de découverte ont été rejoués avec les images front et API publiées en production ; les cas de rechargement et de double fermeture l'ont été avec le code source actuel.

| Cas simulé                                                                   | Résultat actuel                                                        |
| ---------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| Session ouverte, deux claims de même ressource, profondeur saisie entre deux | Correct : toasts, FIFO, 5 puis 4, loot à 9                             |
| Suivi repris sans session ouverte                                            | Événements dans la console, **aucune réaction**                        |
| Deed entre crochets (format réel de production)                              | Événements dans la console, **aucune réaction** (relevé en production) |
| Découverte sans deed                                                         | Événements dans la console, **aucune réaction**                        |
| Deux deeds groupés, puis deux découvertes (drop Ore et Enmatter)             | Événements dans la console, **aucune réaction**                        |
| Autre objet reçu entre le deed et la découverte                              | Événements dans la console, **aucune réaction**                        |
| Deed après la découverte                                                     | Premier claim perdu, le suivant reçoit le mauvais type et échoue       |
| Rechargement après 2 unités, puis 3 unités et épuisement                     | Fermé avec **3** au lieu de 5                                          |
| Rechargement après 2 unités, puis épuisement                                 | Claim jamais fermé                                                     |
| Fermeture envoyée deux fois à l'API                                          | Loot à **10** au lieu de 5                                             |

Origine des silences :

- `useMiningClaimEvents` renvoie une fonction vide quand `sessionId` est absent. Or `ChatTrackerProvider` reprend tout seul un suivi mémorisé, avec ou sans session.
- `ClaimTracker` exige un seul deed juste avant chaque découverte. Sinon il renvoie un diagnostic (`unmatched-claim` ou `ambiguous-deeds`), et `useClaimNotifications` ignore tous les diagnostics.

La panne signalée en production vient du deuxième point. Événements relevés dans la console le 2026-12-21 :

```
item-received  item: "[Mineral Resource Deed]"  quantity: "1"  ttValue: "0"
claim-found    resource: "Lysterium Stone"
```

`ClaimTracker` compare `item` à `Mineral Resource Deed`, sans crochets. Les tests et le script de simulation utilisaient aussi des noms sans crochets, ce qui a masqué l'écart. La suite du même claim confirme les crochets sur les extractions :

```
item-received  [Lysterium Stone]  36 / 0.36   12:50:57
item-received  [Lysterium Stone]  30 / 0.3    12:51:00
item-received  [Lysterium Stone]  45 / 0.45   12:51:03
item-received  [Lysterium Stone]  39 / 0.39   12:51:06
item-received  [Lysterium Stone]  36 / 0.36   12:51:09
item-received  [Lysterium Stone]  20 / 0.2    12:51:12
claim-depleted                                12:51:12
```

Le claim compte neuf extractions, pour un total de 313 unités confirmé en jeu et dans les logs. Les six ci-dessus font 206 unités ; les trois premières, repliées dans le relevé, font donc 107 unités à elles trois. Le tracker n'a manqué aucune ligne. Au TT de 0.01 PED par unité, le total attendu est de 3.13 PED. L'épuisement arrive après la dernière extraction, dans la même seconde : l'ordre des lignes fait foi, pas l'horodatage.

Dans le catalogue, chaque nom de ressource désigne un seul article. Trois articles sont à la fois Ore et Enmatter (Angel Scales, Hansidian Rock, Mining Strongbox).

## Goals / Non-Goals

**Goals :**

- Séparer trois responsabilités testables seules : règles de comptage, écritures API, branchement React.
- N'avoir aucune dépendance de `modules/miningClaims` vers `pages/`, ni de `modules/chatTracker` vers le mining.
- Ne plus jamais ignorer une découverte sans trace visible.

**Non-Goals :**

- Modifier `ChatLogReader` ou le cycle de vie du provider. Le suivi s'arrête toujours hors des pages mining, et les lignes écrites pendant ce temps ne sont pas relues.
- Changer le traitement des claims ajoutés à la main : ils restent indépendants du suivi tant que la page n'est pas rechargée.
- Coordonner plusieurs onglets.
- Enregistrer les bonus rares, comme Angel Scales, qui peuvent tomber en plus d'un claim. Le format exact des lignes n'est pas connu : à traiter dans un changement séparé, à partir d'un extrait réel de `chat.log`. D'ici là, un bonus reçu comme simple objet, sans claim ouvert à son nom, est ignoré et ne modifie pas le claim en cours.

## Decisions

### 1. Un module `modules/miningClaims` entre les deux

```
chatTracker --ChatEvent--> miningClaims --API--> claims, loot
                               ^
              MiningClaimTracking (sessionId)

modules/miningClaims/
  index.ts                  # MiningClaimTracking, useClaimMutations
  MiningClaimTracking.tsx   # monte ChatTrackerProvider et branche les claims
  miningClaims.types.ts     # remplace shared/types/claim.ts
  claim-tracker.ts          # règles pures : FIFO, accumulation, dernière extraction
  claim-persistence.ts      # écritures ordonnées, reprise après échec
  claimDraftStorage.ts      # sauvegarde locale du comptage
  useMiningClaimEvents.ts   # branchement React : session, file d'événements
  useClaimNotifications.tsx # toasts
  useClaimMutations.ts      # écritures partagées avec l'onglet Claims
  ClaimToastImage.tsx
```

`MiningPage` entoure seulement son contenu avec `<MiningClaimTracking sessionId={...}>`. Ce composant choisit les catégories du chat, monte `ChatTrackerProvider` et lui transmet les événements : la gestion de session ne connaît plus que l'identifiant à fournir. Les règles déjà testées (FIFO, reprises sans doublon) sont conservées.

**Déplacement d'abord.** Le code est déplacé tel quel, puis complété sur place. Une réécriture en `claimLedger` et `claimSync` était prévue ; elle est abandonnée, car depuis le correctif 0.2 elle ne ferait que renommer des fichiers. Le type reste dans `ClaimTracker`, qui le reçoit du catalogue pour le toast. Le test d'intégration qui monte `ClaimsTab` et `MiningLootPanel` reste dans `pages/miningPage`, pour que le module n'importe rien de `pages/`.

**Fermeture manuelle.** `retireDepleted` est conservé : un claim fermé depuis l'onglet Claims n'est plus suivi. Son comptage sauvegardé (décision 4) est supprimé en même temps.

Alternatives écartées : laisser le code dans `pages/miningPage`, car l'onglet Claims et le suivi partagent les mêmes écritures et la frontière reste floue ; le mettre dans `chatTracker`, qui doit rester générique ; ou dans `packages/workers`, qui ne doit connaître ni l'API ni React.

### 2. Identifier la ressource par son nom, sans deed

La découverte contient déjà le nom exact, et ce nom désigne un seul article du catalogue. Le type affiché dans le toast vient aussi du catalogue. Les règles sur les deeds et leurs ambiguïtés sont supprimées. Un deed reçu est un objet sans claim correspondant, donc ignoré.

Alternative écartée : accepter le deed avant ou après. Cela demande une fenêtre d'attente et n'apporte aucune information utile.

**Correctif prioritaire.** Cette décision est appliquée d'abord dans les fichiers actuels, avant la création du module, pour livrer seule la correction des deeds groupés :

- `ClaimPersistence.initialize` charge déjà le catalogue avant de laisser passer le premier événement. Il transmet au `ClaimTracker` le type de chaque ressource Ore ou Enmatter, y compris lorsqu'aucun claim n'est ouvert.
- `ClaimTracker` ouvre un claim à chaque découverte et prend le type dans ces données. `pendingDeed` et les diagnostics `ambiguous-deeds`, `unmatched-claim` et `ambiguous-extraction` disparaissent.
- `ClaimPersistence.create` cherche l'article par son nom parmi les types `O` et `E`, sans filtrer sur un seul type.
- Une ressource absente du catalogue n'a pas de type : aucun toast de découverte ne s'affiche, et l'erreur de catalogue existante nomme la ressource.
- Un article à la fois Ore et Enmatter dans le catalogue est affiché en Enmatter, y compris à la reprise des claims ouverts. C'est confirmé pour Angel Scales ; pour Hansidian Rock et Mining Strongbox, c'est une hypothèse, sans effet au-delà du type affiché dans le toast.

Alternative écartée : garder les deeds dans une file et les associer aux découvertes dans l'ordre. Rien ne garantit que les deux ordres soient identiques ; s'ils sont inversés, le type serait faux et la création échouerait.

### 3. Traiter les événements dans une file, session comprise

Tous les événements passent par une file ordonnée. Le premier attend la session en cours et le chargement des claims ouverts. Sans session connue, une découverte relance une lecture de `/mining/current` :

- session trouvée : l'événement est traité ;
- pas de session : un toast à identifiant fixe s'affiche, ce qui évite les répétitions ;
- erreur réseau : un message d'erreur s'affiche et la découverte suivante refait la vérification.

Le message d'absence de session reste affiché jusqu'à l'ouverture d'une session ou sa fermeture par l'utilisateur, qui regarde le jeu et non l'application. Sans session, une extraction ou un épuisement ne déclenche aucune requête.

Les diagnostics restants (épuisement sans extraction, par exemple) sont écrits avec `console.debug` en développement uniquement. Les `console.log` temporaires de `ChatTrackerProvider` sont retirés.

### 4. Sauvegarder le comptage dans `localStorage`

Clé `mining-claims:<sessionId>`, contenu `{ totals: { [claimId]: { quantity, tt } }, lastClaimId }`. L'écriture a lieu à chaque extraction, dès que le claim a son identifiant serveur. Les extractions reçues avant la réponse du POST sont gardées en mémoire, puis écrites. L'entrée d'un claim est supprimée après confirmation de sa fermeture, et celles des autres sessions au démarrage. Si le stockage est indisponible, le comptage reste en mémoire.

À la reprise, un claim ouvert repart de son total sauvegardé, ou à défaut de sa quantité serveur. Un claim fermé côté serveur est ignoré même s'il reste une entrée locale.

Alternatives écartées : envoyer chaque tic à l'API, car la quantité s'afficherait avant l'épuisement et le trafic augmenterait ; IndexedDB, asynchrone et inutile pour quelques nombres.

### 5. Rendre la fermeture idempotente côté API

`ClaimService.update` n'appelle `increment_produced_line_for_item` que si le claim n'était pas épuisé avant la requête. La ligne du claim est verrouillée (`SELECT ... FOR UPDATE`, limité à la table `claims`) pour que deux requêtes simultanées ne comptent pas double. Une correction de profondeur n'envoie que `depth` et ne passe donc jamais par cet incrément.

### 6. Retirer les crochets dans le parser

`parseReceivedItem` retire une paire de crochets qui entoure le nom complet : `[Lysterium Stone]` devient `Lysterium Stone`. Les noms sans crochets restent acceptés. Le parser connaît le format du chat ; tous les consommateurs reçoivent ainsi un nom identique à celui du catalogue.

Alternative écartée : nettoyer dans `ClaimTracker`. Chaque futur consommateur (craft, hunt) devrait refaire la même correction.

Les fixtures et le script reprennent le format réel, avec un test pour chaque variante.

### 7. Quatre niveaux de tests

- **Règles** : `claim-tracker.spec.ts`, sans React ni API.
- **Chaîne front** : `miningClaimsFromChatLog.spec.tsx`, avec `fakeChatLog`, le vrai lecteur et une API simulée.
- **API** : tests unitaires du service et test d'intégration PostgreSQL.
- **Navigateur** : `scripts/fake-chat-log.mjs` écrit dans `apps/client/chat-log/chat.log`, déjà ignoré par git, pendant que l'application est ouverte. Le script reçoit les scénarios du tableau ci-dessus.

## Risks / Trade-offs

- **Lignes écrites pendant un rechargement ou hors du mining** : elles ne sont pas relues, le total peut donc être trop bas. → Limite conservée ; la quantité reste modifiable à la main.
- **Deux onglets mining ouverts** : chacun crée ses claims. → Limite existante, hors périmètre.
- **Rechargement après l'échec d'une fermeture** : le total est conservé, mais l'épuisement est oublié et le claim redevient ouvert. → L'utilisateur peut le fermer à la main.
- **Quantité modifiée à la main sur un claim ouvert** : la fermeture la remplace par le total compté. → Comportement actuel conservé.
- **Nom du chat différent de celui du catalogue** : le claim ne peut pas être créé. → Une erreur nomme la ressource.
- **Tests existants fondés sur les deeds** : ceux qui vérifient les ambiguïtés deviennent sans objet. → Ils sont remplacés par les cas sans deed et deed après la découverte.

## Migration Plan

L'API et le front peuvent être déployés dans n'importe quel ordre, sans migration de base. Le retour arrière se fait par revert ; les clés `localStorage` restantes sont sans effet.
