## MODIFIED Requirements

### Requirement: Présenter les lignes de clôture en colonnes

La fenêtre de clôture SHALL présenter chaque ligne de coût et de gain avec une image, un label, une quantité et une valeur TT en PED, alignés en colonnes. Une ligne d'excavator MUST NOT présenter de quantité.

#### Scenario: Ligne de gain

- **WHEN** l'utilisateur saisit la quantité d'une ressource produite
- **THEN** la valeur de la ligne vaut quantité × TT unitaire, ou « — » si le TT est inconnu

#### Scenario: Ligne d'excavator

- **WHEN** la session contient un excavator
- **THEN** la colonne quantité est vide et le decay en PED se saisit directement dans la colonne valeur TT

#### Scenario: Ligne d'enhancer

- **WHEN** la session contient des enhancers consommés
- **THEN** chaque ligne permet de corriger le nombre consommé, dans la limite du stock disponible, et affiche sa valeur TT, ou « — » si le TT est inconnu
