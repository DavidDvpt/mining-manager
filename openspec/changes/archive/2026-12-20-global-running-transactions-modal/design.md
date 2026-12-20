# Design

## Context

`RunningTransactionsPage` gère les totaux, les erreurs, le verrouillage pendant la mutation et l'invalidation des stocks. `RunningTransactionsModal` duplique les requêtes et les colonnes, mais ne couvre pas tous ces comportements et masque les états vides ou en erreur lorsque ses groupes sont vides. Les sections mining et item utilisent toutes deux `SidebarLayout` et `SideNavbar`. Le changement non archivé `running-transactions-sales-totals` spécifie les totaux de la page actuelle.

## Goals / Non-Goals

**Goals:** Une seule implémentation de la fonctionnalité, accessible via un contexte global et indépendante du routeur ; conservation des fonctionnalités de la page.

**Non-Goals:** Modifier les contrats API, les règles métier serveur ou ajouter une barre latérale aux pages qui n'en ont pas.

## Decisions

- Placer modale, contexte, hook et helpers propres au domaine dans `apps/client/src/modules/runningTransactions`. Monter un seul provider et une seule modale dans l'arbre applicatif, sous `QueryClientProvider`, en exposant une action d'ouverture. Une instance par page ou par sidebar dupliquerait l'état et compliquerait l'accès global.
- Ajouter une action commune en pied de `SideNavbar`, séparée des liens de navigation et traduite. Le layout commun couvre les deux sidebars actuelles ; la modale et son contexte restent accessibles dans toute l'application même sur les pages sans sidebar.
- L'accueil ne possédant pas de sidebar, ajouter directement dans `HomePage` un bouton traduit utilisant la même action du contexte. Son emplacement exact est provisoire et pourra être revu ultérieurement.
- Retenir une liste unique comme celle de la page actuelle pour conserver des totaux globaux clairs ; reprendre ses colonnes existantes, ses helpers `DataList`, `addDecimal` et `formatDecimalValue`. Supprimer les doublons de la page et de l'ancienne modale ; extraire un helper seulement lorsqu'il apporte une réutilisation ou une lisibilité réelle.
- Ne charger les transactions que lorsque la modale est ouverte. Reprendre le verrouillage, l'erreur de mutation et toutes les invalidations de la page. Fermer puis rouvrir permet de retrouver des données actualisées via React Query.
- Supprimer la route, l'ancienne page, l'entrée et le type de navigation devenus inutiles, ainsi que les exports obsolètes. L'ancienne URL suivra le comportement existant du routeur pour une route inconnue ; aucune redirection spécifique n'est ajoutée.

## Risks / Trade-offs

- [Régression des totaux ou des stocks] → Reprendre les scénarios et invalidations de la page dans les tests de la modale.
- [Ancienne URL enregistrée] → Sa suppression est un changement de compatibilité explicite ; l'accès se fait par le bouton de sidebar.
- [Changements OpenSpec non archivés concurrents] → Coordonner l'archivage de `running-transactions-sales-totals` : sa formulation visant la page devra être mise à jour lors de son intégration pour éviter une spec principale périmée.

## Migration Plan

Déployer le client avec le nouveau provider et les boutons de l'accueil et des sidebars dans le même changement que la suppression de la route. Un retour arrière du client restaure l'accès précédent ; aucune migration de données n'est nécessaire.
