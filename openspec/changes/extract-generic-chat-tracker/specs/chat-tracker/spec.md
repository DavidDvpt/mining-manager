# Spec Delta

## Purpose

Suivre localement le fichier `chat.log` du jeu et transmettre les événements analysés à la partie de l'application qui en a besoin (mining, craft, hunt ou autre), sans envoyer le fichier ni son contenu au serveur.

## ADDED Requirements

### Requirement: Choix du fichier de chat

Le système SHALL permettre de choisir le fichier de chat avec le sélecteur de fichiers natif du navigateur. Il MUST refuser tout fichier dont le nom n'est pas `chat.log`, sans tenir compte de la casse. Le choix d'un fichier valide SHALL valoir consentement au suivi. Aucune case de consentement, aucun nom d'avatar et aucune préférence serveur ne SHALL être demandés.

#### Scenario: Fichier valide

- **WHEN** l'utilisateur choisit un fichier nommé `chat.log` puis active le suivi
- **THEN** le suivi démarre à la fin du fichier et le fichier est mémorisé

#### Scenario: Mauvais fichier

- **WHEN** l'utilisateur choisit un fichier nommé autrement que `chat.log`
- **THEN** un message d'erreur est affiché, le fichier n'est pas mémorisé et le suivi ne démarre pas

#### Scenario: Sélection annulée

- **WHEN** l'utilisateur ferme le sélecteur sans choisir de fichier
- **THEN** aucun message d'erreur n'est affiché et l'état du suivi ne change pas

### Requirement: Mémorisation locale des préférences

Le système SHALL conserver le fichier choisi et l'état actif ou arrêté du suivi dans le stockage local du navigateur, séparément pour chaque utilisateur. Ces préférences MUST NOT être envoyées au serveur. Si le stockage local est indisponible, les préférences SHALL rester valables jusqu'au rechargement de l'application.

#### Scenario: Utilisateurs distincts sur le même navigateur

- **GIVEN** deux comptes connectés tour à tour sur le même navigateur
- **WHEN** le second compte se connecte
- **THEN** il ne retrouve pas le fichier ni l'état du suivi du premier compte

#### Scenario: Stockage local indisponible

- **WHEN** le stockage local du navigateur refuse l'écriture
- **THEN** le suivi fonctionne pendant la session en cours et aucune erreur bloquante n'est affichée

### Requirement: Reprise automatique à la connexion

Lorsqu'un fichier est mémorisé avec le suivi actif et que le navigateur accorde encore l'accès en lecture, le système SHALL reprendre le suivi automatiquement à l'ouverture de l'application, sans afficher les réglages ni demander de ressaisie.

#### Scenario: Nouvelle connexion avec accès conservé

- **GIVEN** un fichier mémorisé avec le suivi actif
- **WHEN** l'utilisateur se reconnecte et le navigateur accorde toujours l'accès
- **THEN** le suivi reprend à la fin du fichier sans aucune action de l'utilisateur

#### Scenario: Suivi arrêté volontairement

- **GIVEN** un fichier mémorisé avec le suivi arrêté par l'utilisateur
- **WHEN** l'utilisateur se reconnecte
- **THEN** le suivi reste arrêté et le fichier reste mémorisé

### Requirement: Reprise après une demande de permission

Lorsque le navigateur ne donne plus l'accès au fichier mémorisé, le système SHALL proposer une action « Reprendre ». Cette action redemande la permission sur ce même fichier lors d'un geste de l'utilisateur. Le système MUST NOT demander de choisir le fichier de nouveau tant que celui-ci reste disponible.

#### Scenario: Permission accordée

- **GIVEN** un fichier mémorisé dont le navigateur demande à nouveau la permission
- **WHEN** l'utilisateur utilise « Reprendre » et accorde l'accès
- **THEN** le suivi démarre à la fin du fichier

#### Scenario: Permission refusée

- **WHEN** l'utilisateur utilise « Reprendre » et refuse l'accès
- **THEN** le suivi reste arrêté, un message l'indique et l'action « Reprendre » reste proposée

#### Scenario: Fichier introuvable

- **WHEN** le fichier mémorisé n'existe plus ou ne peut plus être ouvert
- **THEN** le système demande de choisir de nouveau le fichier

### Requirement: Démarrage et arrêt à la demande

Le système SHALL permettre de démarrer et d'arrêter le suivi depuis n'importe quelle page qui utilise le tracker, sans dépendre de la route affichée. L'arrêt SHALL conserver le fichier mémorisé et enregistrer l'état arrêté. Le démarrage sans fichier mémorisé SHALL ouvrir les réglages.

#### Scenario: Arrêt puis redémarrage

- **WHEN** l'utilisateur arrête le suivi puis le redémarre
- **THEN** le suivi reprend sur le fichier mémorisé, à la fin du fichier, sans le choisir de nouveau

#### Scenario: Démarrage sans fichier

- **WHEN** l'utilisateur démarre le suivi alors qu'aucun fichier n'est mémorisé
- **THEN** les réglages s'ouvrent pour choisir le fichier

#### Scenario: Commande depuis une autre route

- **GIVEN** une page qui utilise le tracker, affichée sur une sous-route quelconque
- **WHEN** l'utilisateur démarre ou arrête le suivi depuis le menu latéral
- **THEN** la commande prend effet immédiatement, sans navigation

### Requirement: Oubli du fichier

Le système SHALL permettre d'oublier le fichier mémorisé. L'oubli arrête le suivi et supprime les préférences locales de l'utilisateur.

#### Scenario: Oubli du fichier

- **WHEN** l'utilisateur choisit d'oublier le fichier
- **THEN** le suivi s'arrête et, à la connexion suivante, aucun suivi ne reprend

### Requirement: État du suivi

Le système SHALL exposer un état du suivi parmi : inactif, démarrage, actif, permission requise et erreur de lecture. Il SHALL afficher un message correspondant. Les erreurs MUST NOT afficher le contenu du chat ni le chemin du fichier.

#### Scenario: Erreur de lecture

- **WHEN** la lecture du fichier échoue pendant le suivi
- **THEN** le suivi s'arrête, l'état passe à erreur de lecture et un message propose de redémarrer

#### Scenario: Suivi actif

- **WHEN** le suivi est actif
- **THEN** l'état indiqué au consommateur et au menu latéral est actif

### Requirement: Navigateur non compatible

Lorsque le navigateur ne fournit pas le sélecteur de fichiers natif, ou que la page n'est pas servie dans un contexte sécurisé, le système SHALL afficher un message explicatif. Il MUST NOT proposer d'activer le suivi.

#### Scenario: Contexte non sécurisé

- **WHEN** l'application est servie hors contexte sécurisé
- **THEN** le message de contexte sécurisé requis est affiché et l'activation est désactivée

#### Scenario: Sélecteur indisponible

- **WHEN** le navigateur ne propose pas le sélecteur de fichiers natif
- **THEN** le message de navigateur non compatible est affiché et l'activation est désactivée

### Requirement: Diffusion générique des événements

Le tracker SHALL être utilisable par n'importe quelle partie de l'application. Le consommateur déclare les catégories d'événements à analyser et reçoit chaque événement analysé, dans l'ordre des lignes du fichier. Seules les lignes ajoutées après le démarrage SHALL être transmises. Le tracker MUST NOT contenir de logique propre à un domaine.

#### Scenario: Catégories limitées

- **GIVEN** un consommateur qui ne déclare que les catégories `claims` et `receivedItems`
- **WHEN** une ligne d'une autre catégorie est ajoutée au fichier
- **THEN** aucun événement n'est transmis pour cette ligne

#### Scenario: Ordre conservé

- **WHEN** plusieurs lignes reconnues sont ajoutées au fichier en une seule fois
- **THEN** le consommateur reçoit leurs événements dans l'ordre des lignes

#### Scenario: Historique ignoré

- **WHEN** le suivi démarre sur un fichier qui contient déjà des lignes
- **THEN** aucune des lignes existantes n'est transmise

### Requirement: Arrêt à la sortie

Le système SHALL arrêter la lecture du fichier lorsque la partie de l'application qui utilise le tracker n'est plus affichée. Il SHALL conserver l'état actif mémorisé pour une reprise ultérieure.

#### Scenario: Sortie de la page

- **GIVEN** un suivi actif depuis la page mining
- **WHEN** l'utilisateur quitte la page mining
- **THEN** la lecture du fichier s'arrête et le suivi reprend à son retour sur la page
