# Implementation Plan: F1 Track — Simulateur de Course Piloté par Scripts

**Branch**: `001-f1-track-race-simulator` | **Date**: 2026-08-21 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/001-f1-track-race-simulator/spec.md`

## Summary

Un serveur Node.js/TypeScript simule une course à tick fixe (30Hz) où chaque voiture est
exclusivement pilotée par un script externe connecté en TCP (protocole NDJSON avec handshake
nom-de-voiture → token, rate limiting, timeout d'input). Un client web (Vite/TS/Canvas2D) affiche
la course en lecture seule via WebSocket, avec ciblage d'une voiture. Les circuits sont des
fichiers JSON plats (grille de tuiles 128px + checkpoints), partagés par trois sources — 20
circuits fixes conçus à la main, un éditeur "Mario Maker" et un générateur procédural inspiré des
donjons — validés par un unique validateur de boucle fermée.

## Technical Context

**Language/Version**: TypeScript 5.x sur Node.js 24 (serveur, éditeur/générateur en tant que
modules TS), TypeScript côté client (Vite).

**Primary Dependencies**: `ws` (WebSocket serveur), aucune dépendance réseau tierce pour le TCP
brut (module `net` natif de Node) ; `vite` + Canvas2D natif côté client (pas de moteur de rendu
tiers imposé) ; aucun framework de test tiers requis au-delà de `node:test` / `vitest`.

**Storage**: Fichiers plats JSON (`tracks/fixed/*.json`) — explicitement pas de base de données
(Constitution §V).

**Testing**: `vitest` (unitaire : collision, validateur de boucle fermée, protocole) + un script
d'intégration qui fait tourner un script pilote factice contre un serveur réel pour valider un
tour complet.

**Target Platform**: Serveur Linux (VPS OVH à terme), développement/test local Windows ; client
navigateur moderne (evergreen, pas de support legacy requis).

**Project Type**: Web application (backend serveur temps réel + frontend spectateur), plus deux
outils annexes (éditeur intégré au frontend, générateur en module Node autonome).

**Performance Goals**: Tick de simulation stable à 30Hz avec au moins 8 voitures simultanées
(SC-002) ; télémétrie livrée à chaque script à chaque tick sans accumulation de retard.

**Constraints**: Pas de TLS en V1 (token en clair, risque accepté — Constitution §Contraintes
Techniques) ; rate limit ~60 msg/s/connexion ; timeout d'input 500ms → commande neutre ; pas de
collision voiture-voiture ; pas de frottement/dérapage/dommages.

**Scale/Scope**: Multi-voitures dès le départ (pas de limite dure imposée par la spec, testé
jusqu'à 8) ; 20 circuits fixes ; un circuit actif à la fois par instance serveur (pas de
lobby/multi-course dans ce périmètre).

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principe | Statut | Justification |
|---|---|---|
| I. Pilotage toujours externe | PASS | Aucune entrée clavier ne pilote une voiture ; seul un flux TCP scripté le fait. |
| II. Protocole = contrat public | PASS | `contracts/network-protocol.md` puis `docs/protocol.md` sont la source de vérité, écrits indépendamment du code serveur. |
| III. Serveur fait autorité | PASS | Le serveur calcule seul position/collision/classement ; scripts et client spectateur ne font qu'émettre des intentions ou lire un état. |
| IV. Physique simple (KISS) | PASS | Pas de frottement/dérapage/dommages/collision inter-voitures ; seule la collision aux murs est implémentée. |
| V. Circuits fichiers plats + validateur unique | PASS | Un seul schéma JSON et un seul validateur (`tracks/validate.ts`) pour fixes/éditeur/générateur. |
| VI. Spec-Driven | PASS | Ce plan découle de `spec.md`, approuvé avant toute implémentation. |

Aucune violation → la section Complexity Tracking reste vide.

## Project Structure

### Documentation (this feature)

```text
specs/001-f1-track-race-simulator/
├── plan.md              # ce fichier
├── research.md          # décisions techniques (Phase 0)
├── data-model.md        # entités (Phase 1)
├── quickstart.md        # comment lancer le tout en local (Phase 1)
├── contracts/
│   ├── network-protocol.md   # contrat des messages TCP/WebSocket (source du futur docs/protocol.md)
│   └── track-schema.md       # schéma JSON des circuits
└── tasks.md              # Phase 2 (/speckit-tasks)
```

### Source Code (repository root)

```text
server/                          # Node.js + TypeScript — serveur de simulation
  src/
    simulation/
      world.ts            # boucle de tick 30Hz, état de course
      car.ts               # état + intégration physique simple d'une voiture
      collision.ts          # collision voiture ↔ murs (grille de tuiles)
      track.ts              # chargement/accès à un Circuit en mémoire
    net/
      tcpServer.ts          # socket serveur scripts pilotes, framing NDJSON
      wsServer.ts            # WebSocket spectateur (lecture seule)
      session.ts             # émission/validation des tokens, reconnexion
      protocol.ts             # types + (dé)sérialisation des messages (source unique avec contracts/)
      rateLimit.ts             # ~60 msg/s par connexion + déconnexion en cas d'abus
    types.ts
  test/
  package.json / tsconfig.json

client/                          # Vite + TypeScript — spectateur + éditeur
  src/
    net/wsClient.ts
    render/  (rendu Canvas2D du circuit et des voitures, partagé spectateur/éditeur)
    spectator/  (HUD, ciblage/opacité)
    editor/     (placement de tuiles, sauvegarde au format circuit)
  public/sprites/  (lignedroite.png, virage2.png, virage3.png, voiture.png, ligne_arrivee.png)
  index.html / vite.config.ts / package.json

shared/                          # types TypeScript partagés (protocole, schéma circuit)
  protocol.ts
  track.ts

tracks/
  schema/track.schema.json       # schéma JSON Schema du format circuit
  validate.ts                    # validateur unique boucle fermée (réutilisé partout)
  fixed/                         # 20 circuits *.json + leurs sources *.source.json
  build.ts                       # compile une source de circuit "à la main" -> JSON validé

generator/                        # générateur procédural (module + CLI), Node/TS
  src/generateTrack.ts

examples/drivers/python/          # script pilote minimal d'exemple
  basic_driver.py
  README.md

docs/
  protocol.md                    # documentation autonome du protocole (dérivée de contracts/network-protocol.md)
```

**Structure Decision**: application web classique (backend `server/` + frontend `client/`),
avec deux paquets outillage annexes (`tracks/`, `generator/`) et un dossier `shared/` pour éviter
la duplication des types de protocole/circuit entre `server/` et `client/`. L'éditeur est un mode
du `client/` (pas un projet séparé) car il réutilise le même rendu Canvas2D des tuiles que le
spectateur.

## Complexity Tracking

*Aucune violation de la Constitution — section vide.*
