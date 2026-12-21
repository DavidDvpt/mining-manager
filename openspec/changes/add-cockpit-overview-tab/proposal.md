# Proposal

## Why

Pendant une session, il faut passer d'un onglet à l'autre du cockpit pour connaître les coûts, les gains et les claims à extraire. De plus, une longue liste de claims fait défiler toute la page.

## What Changes

- Nouvel onglet « Résumé », tout à gauche du cockpit et ouvert par défaut. Il affiche :
  - le type de recherche ;
  - un tableau à deux colonnes, TT et TTC, avec le coût, le gain, le résultat (gain - coût) et le rapport gain / coût en % ;
  - la part de minerai et d'enmatter en % lors d'une double recherche ;
  - les claims non épuisés, avec les mêmes actions que dans l'onglet Claims.
- Une ligne de claim contient l'icône, le nom, la taille en chiffres romains, la profondeur et les deux boutons. La valeur TT disparaît.
- Les deux boutons d'une ligne sont séparés de 2 px au plus.
- La liste des claims défile dans le cockpit, et non plus avec la page.
- Panneau loot : l'icône de ressource prend la taille des boutons de la ligne, et l'écart vertical entre les lignes est réduit à 2 px.

## Capabilities

### New Capabilities

- `mining-cockpit` : résumé de la session en cours dans le cockpit.
- `mining-loot-panel` : présentation compacte des loots de la session.

### Modified Capabilities

- `mining-claim-editing` : contenu d'une ligne de claim et défilement de la liste. Cette capacité est créée par `polish-claim-ui`, pas encore archivé.

## Impact

- **Front** : `MiningCockpit`, `ValuationsTab`, `ClaimsTab`, `claimColumnDefinition`, `MiningSessionCurrent`, `LootCard`, leurs styles et les traductions.
- **API** : aucun changement, donc pas de régénération du client.
