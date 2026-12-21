# Spec Delta

## ADDED Requirements

### Requirement: Arrêter un suivi sans session

Tant que le suivi est actif, le système SHALL permettre de l'arrêter depuis le menu, même si le démarrage est désactivé.

#### Scenario: Session clôturée pendant le suivi

- **GIVEN** un suivi actif
- **WHEN** la session mining est clôturée
- **THEN** « Arrêter le suivi » reste disponible, et le démarrage est désactivé une fois le suivi arrêté
