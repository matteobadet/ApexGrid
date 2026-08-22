# Phase 1 Data Model: F1 Track

## Car (voiture)

| Champ | Type | Notes |
|---|---|---|
| carId | string | identifiant interne stable, généré serveur |
| carName | string | nom affiché, choisi librement par le script, pas unique |
| token | string | clé de session courante (peut changer après reconnexion) |
| position | {x,y} | coordonnées monde |
| velocity | {x,y} | dérivée de position, intégrée au tick |
| angle | number (radians) | orientation courante |
| throttle, brake, steer | number | dernière commande reçue (throttle/brake ∈ [0,1], steer ∈ [-1,1]) |
| lap | integer | nombre de tours complétés |
| nextCheckpointIndex | integer | index du prochain checkpoint attendu dans l'ordre |
| lastInputAt | timestamp | horodatage de la dernière commande valide (pour le timeout 500ms) |

## DriverSession (session de script pilote)

| Champ | Type | Notes |
|---|---|---|
| token | string | clé opaque émise au handshake |
| carId | string | voiture associée |
| socket | TCP socket | connexion active, ou `null` pendant une fenêtre de grâce de reconnexion |
| messageTimestamps | timestamp[] | fenêtre glissante pour le rate limit ~60 msg/s |
| violationCount | integer | compteur d'abus, seuil → déconnexion |

## Track (circuit)

| Champ | Type | Notes |
|---|---|---|
| id | string | identifiant de fichier |
| name | string | nom affiché |
| grid | {width, height, tileSize} | tileSize = 128 (aligné sprites existants) |
| tiles | Tile[] | liste creuse, uniquement les cellules "piste" |
| checkpoints | Checkpoint[] | ordonnés, id 0 = ligne départ/arrivée |
| startPosition | {x,y,angle} | point de départ unique — toutes les voitures y démarrent |

## Tile

| Champ | Type | Notes |
|---|---|---|
| x, y | integer | coordonnées de cellule dans la grille |
| type | "straight" \| "curve" | correspond aux sprites `lignedroite`/`virage` |
| rotation | 0 \| 90 \| 180 \| 270 | orientation du sprite **et** de la zone roulable pour la collision (voir research.md) |

## Checkpoint

| Champ | Type | Notes |
|---|---|---|
| id | integer | ordre de passage attendu, 0 = ligne départ/arrivée |
| x, y, x2, y2 | number | segment en coordonnées monde à franchir |

## Relations

- Une `Car` a au plus une `DriverSession` active à la fois ; une `DriverSession` référence
  exactement une `Car`.
- Un `Track` est chargé en mémoire une fois par instance serveur (un seul circuit actif à la
  fois dans ce périmètre — cf. plan.md Scale/Scope).
- `tracks/validate.ts` consomme un `Track` complet (tiles + checkpoints) et ne dépend d'aucune
  entité runtime (`Car`/`DriverSession`) — c'est une fonction pure, réutilisable par le serveur,
  l'éditeur et le générateur.
