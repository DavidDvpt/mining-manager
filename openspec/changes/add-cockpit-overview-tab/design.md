# Design

## Context

- `ValuationsTab` calcule les gains TT dans le composant, à partir des lignes de session.
- `ClaimsTab` contient à la fois la liste, le formulaire et l'enregistrement.
- `.page` a une hauteur minimale de 100 % : elle grandit avec les claims et c'est `SidebarLayout` qui défile.

## Goals / Non-Goals

**Goals :** partager calculs et liste de claims entre les onglets, pour que les mêmes chiffres et actions ne divergent pas.

**Non-Goals :** modifier les onglets Tools et Valuations, l'API, ou ajouter un bouton de création de claim dans le résumé.

## Decisions

- **Calcul des gains** : extraire dans une fonction pure les gains TT et TTC par type de ressource, utilisée par `ValuationsTab` et le résumé. Le dupliquer risquerait deux totaux différents.
- **Pourcentages** : chaque colonne compare des valeurs de même nature, gain TT / coût TT et gain TTC / coût TTC, comme dans Valuations.
- **Répartition** : le dénominateur est le gain TT total, trésors et autres compris, comme dans Valuations. La somme des deux parts peut donc être inférieure à 100 %. Elle s'affiche dès que le type de recherche contient `E` et `O` (`EO`, `EOT`).
- **Claims** : renommer `ClaimsTab` en `ClaimList` et lui ajouter une option « ouverts seulement », qui masque les claims épuisés et le bouton de création. Les deux onglets utilisent ce composant.
- **Défilement** : donner à la page de session en cours une hauteur fixe de 100 % avec sa propre classe, car le module de styles sert aussi à la liste des sessions. Chaque conteneur jusqu'à la liste reçoit `min-height: 0`, et le débordement est masqué sauf sur la liste. Une hauteur maximale en pixels a été écartée, car elle dépend de l'écran.
- **Autres contenus** : le panneau des loots et les onglets sans liste défilent dans leur propre section, sinon leur contenu serait coupé.
- **Boutons** : réduire les deux colonnes à la largeur du bouton, sans remplissage, avec 2 px d'écart. Le nom prend la largeur restante.
- **Loots** : redimensionner l'icône dans les styles du panneau. La taille `small` partagée de l'image reste à 40 px, car elle sert ailleurs. Seul l'écart vertical change, pas celui entre les deux colonnes.

## Risks / Trade-offs

- La page à hauteur fixe peut couper un contenu sur un petit écran. → Contrôle dans un navigateur à faible hauteur, pour chaque onglet et les loots.
- jsdom ne calcule pas la mise en page. → Le défilement et l'écart des boutons se vérifient dans un navigateur.
