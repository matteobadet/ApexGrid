---
description: "Task list for F1 Track — Simulateur de Course Piloté par Scripts"
---

# Tasks: F1 Track — Simulateur de Course Piloté par Scripts

**Input**: Design documents from `/specs/001-f1-track-race-simulator/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/

**Tests**: Included (protocole, collision, validateur de circuit — comportements critiques
explicitement testables de la spec) mais pas de couverture exhaustive imposée au-delà de ça.

**Organization**: Groupées par user story (US1..US5, priorités P1..P5 de spec.md) pour permettre
une livraison incrémentale — chaque story est un jalon démontrable.

## Format: `[ID] [P?] [Story] Description`

## Phase 1: Setup (Shared Infrastructure)

- [x] T001 Créer `server/package.json` + `server/tsconfig.json` (TypeScript, `ws`, `vitest`)
- [x] T002 [P] Créer `client/package.json` + `client/vite.config.ts` + `client/tsconfig.json`
- [x] T003 [P] Créer `shared/` en tant que package TS référencé par `server/` et `client/`
      (types de protocole et de circuit, une seule source pour les deux)
- [x] T004 [P] Créer `tracks/package.json` (validateur + build des circuits fixes)
- [x] T005 [P] Créer `generator/package.json`
- [x] T006 Copier les sprites existants (`lignedroite.png`, `virage2.png`, `virage3.png`,
      `voiture.png` depuis `C:\Users\matte\Desktop\Projets`) dans `client/public/sprites/`
- [x] T007 Créer la tuile sprite manquante `client/public/sprites/ligne_arrivee.png` (128×128,
      même style kerb rouge/blanc que les tuiles existantes)
- [x] T008 [P] `.gitignore` racine (node_modules, dist, .specify cache) et confirmer que
      `.claude/` reste suivi (pas de secret stocké dedans dans ce projet)

**Checkpoint**: `npm install` fonctionne dans chaque sous-projet sans erreur.

---

## Phase 2: Foundational (Blocking Prerequisites)

**⚠️ CRITICAL**: bloque toutes les user stories.

- [x] T009 [P] Définir les types de message protocole dans `shared/protocol.ts` (hello, welcome,
      input, telemetry, error, track, state) conformes à `contracts/network-protocol.md`
- [x] T010 [P] Définir les types Track/Tile/Checkpoint dans `shared/track.ts` conformes à
      `contracts/track-schema.md`
- [x] T011 Implémenter `tracks/validate.ts` (règles 1-6 de `contracts/track-schema.md`) — pur,
      sans dépendance runtime
- [x] T012 [P] Tests unitaires du validateur dans `tracks/validate.test.ts` (boucle valide,
      embranchement rejeté, chevauchement rejeté, checkpoint manquant rejeté)
- [x] T013 Implémenter `server/src/simulation/track.ts` (chargement d'un fichier Track JSON,
      validé via `tracks/validate.ts` au chargement, refus de démarrer sur un circuit invalide)
- [x] T014 Créer un circuit basique de test `tracks/fixed/basic_oval.json` (petit ovale simple)
      pour servir de circuit par défaut au serveur pendant le développement

**Checkpoint**: le serveur peut charger et valider un circuit basique au démarrage.

---

## Phase 3: User Story 1 — Un script pilote une voiture sur un circuit (P1) 🎯 MVP

**Goal**: handshake + token + boucle de tick 30Hz + collision murs + télémétrie + multi-voitures.

**Independent Test**: cf. spec.md US1 — script d'exemple boucle plusieurs tours sans traverser
un mur.

### Implementation for User Story 1

- [x] T015 [US1] Implémenter `server/src/net/protocol.ts` : (dé)sérialisation NDJSON ligne par
      ligne à partir de `shared/protocol.ts`, gestion des lignes malformées → `error BAD_MESSAGE`
- [x] T016 [US1] Implémenter `server/src/net/session.ts` : génération de token, table
      token→carId, fenêtre de grâce de reconnexion, résolution `hello` → nouvelle voiture ou
      voiture existante
- [x] T017 [US1] Implémenter `server/src/net/rateLimit.ts` : fenêtre glissante ~60 msg/s par
      connexion, `error RATE_LIMIT` puis déconnexion en cas d'abus répété
- [x] T018 [US1] Implémenter `server/src/net/tcpServer.ts` : accepte les connexions, applique
      `protocol.ts`/`session.ts`/`rateLimit.ts`, ne conserve que le dernier `input` par voiture
- [x] T019 [P] [US1] Implémenter `server/src/simulation/car.ts` : intégration position/vitesse à
      partir de throttle/brake/steer, sans frottement/dérapage
- [x] T020 [US1] Implémenter `server/src/simulation/collision.ts` : appartenance voiture ↔
      cellule de piste, correction de position/vitesse au contact d'un mur. **Révisé** après
      test visuel réel avec les vrais sprites (2026-08-22) : la collision par cellule laissait
      visuellement une voiture rouler sur les bordures peintes comme des murs ; remplacée par une
      collision précise par tuile (bande roulable pour une ligne droite, quart d'anneau pour un
      virage — voir research.md, révision). A aussi révélé que `tracks/src/build.ts` associait
      la mauvaise rotation à chaque orientation de virage, ce qui bloquait une voiture pile à la
      jonction virage/ligne droite ; corrigé, les 20 circuits fixes + `basic_oval` reconstruits
- [x] T021 [US1] Implémenter `server/src/simulation/world.ts` : boucle de tick fixe 30Hz,
      applique inputs → physique → collision → progression checkpoint/tour → classement ; timeout
      500ms → commande neutre par voiture
- [x] T022 [US1] Câbler `world.ts` pour diffuser `telemetry` personnalisée à chaque script à
      chaque tick via `tcpServer.ts`
- [x] T023 [US1] Point d'entrée `server/src/index.ts` : charge `tracks/fixed/basic_oval.json`,
      démarre `tcpServer` (port 7878) et la boucle de simulation
- [x] T024 [P] [US1] Tests unitaires collision dans `server/src/simulation/collision.test.ts`
      (voiture dirigée plein gaz vers un mur ne le traverse jamais — SC-008)
- [x] T025 [P] [US1] Test d'intégration `server/test/integration/full-lap.test.ts` : script
      factice qui boucle 10 tours sur `basic_oval.json` sans sortir de piste (SC-001)
- [x] T026 [US1] Test manuel/scripté de reconnexion : couper puis rouvrir une connexion TCP avec
      le même token, vérifier que lap/position sont conservés

**Checkpoint**: US1 est fonctionnelle et testable indépendamment (serveur + protocole complets).

---

## Phase 4: User Story 2 — Un spectateur regarde la course en direct (P2)

**Goal**: client Vite/Canvas2D branché en WebSocket, HUD, ciblage avec opacité réduite.

**Independent Test**: cf. spec.md US2.

### Implementation for User Story 2

- [x] T027 [US2] Implémenter `server/src/net/wsServer.ts` : diffuse `track` à la connexion puis
      `state` à chaque tick (ou sous-échantillonné), lecture seule (aucun message client traité)
- [x] T028 [P] [US2] Implémenter `client/src/net/wsClient.ts` : connexion, reconnexion basique,
      état "déconnecté" exposé à l'UI
- [x] T029 [P] [US2] Implémenter `client/src/render/tiles.ts` : rendu Canvas2D des tuiles à partir
      des sprites `public/sprites/*` selon `type`/`rotation`
- [x] T030 [US2] Implémenter `client/src/render/cars.ts` : rendu des voitures (sprite
      `voiture.png`), gestion de l'opacité réduite (jamais nulle) des voitures non ciblées
- [x] T031 [US2] Implémenter `client/src/spectator/hud.ts` : chrono, classement à partir de
      `state`
- [x] T032 [US2] Implémenter le ciblage (clic sur une voiture → `targetedCarId` en état local du
      client, appliqué au rendu par T030)
- [x] T033 [US2] Point d'entrée `client/src/main.ts` : assemble wsClient + render + hud dans
      `index.html`
- [x] T034 [P] [US2] Test manuel : lancer serveur + 2 scripts pilotes + client, vérifier
      affichage temps réel et ciblage (SC-003) — vérifié en conditions réelles (rendu tuiles,
      position voiture, ciblage/opacité HUD tous confirmés par inspection pixel + événements DOM)
      + `client/src/render/camera.test.ts` et `cars.test.ts` (4 tests unitaires)

**Checkpoint**: US1 + US2 fonctionnent ensemble (course visible en direct).

---

## Phase 5: User Story 3 — 20 circuits fixes prêts à l'emploi (P3)

**Goal**: contenu varié, tous validés.

### Implementation for User Story 3

- [x] T035 [US3] Implémenter `tracks/src/build.ts` : compile une séquence de déplacements
      (N/E/S/W) `tracks/fixed/*.source.json` → circuit final validé `tracks/fixed/*.json`
      (rotation/type de tuile dérivés géométriquement, checkpoints + lignes de départ générés)
- [x] T036 [US3] Concevoir et écrire les 20 séquences sources via `tracks/src/pathShapes.ts`
      (`rectangleRing`/`lShape` + réflexions) et `tracks/src/generateFixedSources.ts` — 10
      ovales de tailles/ratios variés + 10 circuits en L (4 orientations, 4 tailles) ; forme en
      huit évitée (boucle simple obligatoire, cf. contracts/track-schema.md règle 2)
- [x] T037 [US3] `npm run gen:sources` puis `npm run build:fixed` (workspace tracks) — 20/20
      sources compilées et validées au premier essai
- [x] T038 [US3] `tracks/src/validateAll.ts` (`npm run validate --workspace tracks`) valide les
      21 fichiers (20 + `basic_oval` de dev) en une commande — 21/21 valides (SC-004)
- [x] T039 [P] [US3] Le serveur sélectionne déjà un circuit fixe par nom au démarrage
      (`server/src/index.ts`, argument CLI `trackId`, ex. `tsx src/index.ts corner_cut_east`) —
      vérifié en conditions réelles sur `corner_cut_east` (circuit en L), tour complet bouclé

**Checkpoint**: les 20 circuits sont jouables individuellement.

---

## Phase 6: User Story 4 — Éditeur de circuits façon Mario Maker (P4)

**Goal**: mode éditeur dans le client, placement de tuiles, sauvegarde au format standard.

### Implementation for User Story 4

- [x] T040 [US4] Implémenter `client/src/editor/palette.ts` (choix du type de tuile + rotation)
- [x] T041 [US4] Implémenter `client/src/editor/placement.ts` (placer/retirer une tuile au clic,
      réutilise `render/tiles.ts` de US2)
- [x] T042 [US4] Implémenter `client/src/editor/checkpoints.ts` (placer la ligne
      départ/arrivée et les checkpoints suivants dans l'ordre ; restreint aux lignes droites)
- [x] T043 [US4] Implémenter `client/src/editor/save.ts` : sérialise l'état de l'éditeur au
      format `shared/track.ts`, valide via `validateTrack` de `@f1track/tracks` (importé
      directement côté client, même fonction que le serveur) avant d'autoriser l'export ;
      message d'erreur explicite si boucle non fermée (FR-019)
- [x] T044 [US4] Mode éditeur dans `client/src/main.ts` via `#editor` (bascule spectateur/éditeur)
- [x] T045 [P] [US4] Vérifié en conditions réelles : construction d'une boucle depuis zéro par
      clics simulés (placement/rotation/checkpoint/effacement), export validé, ET circuit
      exporté chargé tel quel dans le vrai serveur (`tsx src/index.ts <id>`) avec le script
      pilote Python — tour bouclé avec succès (SC-005). Cette vérification a révélé et corrigé
      un bug réel : `nextCheckpointIndex` initialisé à `1` sans tenir compte du nombre de
      checkpoints, provoquant un crash serveur sur tout circuit à un seul checkpoint (voir
      `server/src/simulation/car.ts` et `server/src/simulation/world.test.ts`)

**Checkpoint**: un circuit créé dans l'éditeur est jouable sans édition manuelle du JSON.

---

## Phase 7: User Story 5 — Générateur procédural de circuits (P5)

**Goal**: génération façon donjon, toujours validée.

### Implementation for User Story 5

- [x] T046 [US5] Implémenté `generator/src/generateTrack.ts` : marche aléatoire de segments
      droits (5-9 legs, longueur 2-5, façon donjon/Isaac) + fermeture de boucle vers (0,0),
      réutilise `buildTrack`/`rotateToStraightStart` de `@f1track/tracks` (cf. research.md)
- [x] T047 [US5] Boucle de retry bornée (200 tentatives par défaut, graine dérivée
      `seed + attempt*constante`) tant que l'auto-intersection ou `validateTrack` échoue ;
      abandon avec erreur explicite au-delà (edge case spec.md). Taux de réussite mesuré ~41%
      par tentative seule, donc échec total après 200 essais est négligeable en pratique
- [x] T048 [US5] CLI `generator/src/cli.ts` (`--seed`, `--out`, `--id`, `--name`)
- [x] T049 [P] [US5] `generator/src/generateTrack.test.ts` (4 tests) : 30 graines toutes valides,
      déterminisme (même graine -> même circuit), graines différentes -> tracés différents
      (SC-006), échec propre si `maxAttempts:0`. Vérifié aussi en conditions réelles : circuit
      généré (seed 42, 46 tuiles) chargé dans le vrai serveur et bouclé par le script pilote
      Python jusqu'au tour 1 sans erreur

**Checkpoint**: tous les circuits, quelle que soit leur origine, passent le même validateur.

---

## Phase 8: Polish & Cross-Cutting

- [x] T050 [P] `docs/protocol.md` rédigé (version publique, autonome de
      `contracts/network-protocol.md`, FR-022/SC-007) — fait dès la Phase 3
- [x] T051 [P] `examples/drivers/python/basic_driver.py` + `README.md` — fait dès la Phase 3,
      revérifié en conditions réelles sur 3 circuits différents depuis (FR-021)
- [x] T052 [P] `tracks/schema/track.schema.json` — JSON Schema formel dérivé de
      `contracts/track-schema.md`, exprime la structure (le validateur `validate.ts` reste seul
      responsable des règles sémantiques — boucle fermée, ordre des checkpoints — non exprimables
      en JSON Schema pur)
- [x] T053 README racine liant serveur/client/tracks/generator/examples/docs
- [x] T054 Rejoué `quickstart.md` de bout en bout — le document était encore rédigé comme si
      chaque paquet s'installait isolément (écrit avant la mise en place du monorepo npm
      workspaces) ; corrigé pour `npm install` unique à la racine + `--workspace <nom>`,
      `tracks/generated/` créé (référencé par l'étape 5), toutes les commandes revérifiées
      littéralement en console

---

## Phase 9: Post-launch — Panneau de contrôle admin (FR-023..025)

**Contexte**: demande explicite de l'utilisateur après la Phase 8, une fois les 5 volets du
brief livrés. Amende Constitution III (v1.1.0) — voir le Sync Impact Report du fichier.

- [x] T055 Protocole : `RaceState` étendu avec `"paused"` ; nouveaux messages spectateur→serveur
      (`listTracks`, `selectTrack`, `importTrack`, `launch`, `pause`, `stop`) et serveur→spectateur
      (`trackList`, `controlAck`) dans `shared/src/protocol.ts`, documentés dans
      `docs/protocol.md` §6
- [x] T056 `server/src/simulation/world.ts` : `launch()`/`pauseRace()`/`stopRace()`/
      `selectTrack()` ; `tickOnce()` devient un no-op hors `raceState:"running"` ; `stopRace`/
      `selectTrack` remettent chaque voiture connectée sur la grille (`car.ts` `resetCarToStart`,
      factorisé depuis `createCar`)
- [x] T057 `server/src/simulation/trackLibrary.ts` : liste les circuits de `tracks/fixed/` +
      `tracks/imported/` ; valide et persiste un import (id `^[a-z0-9_]+$` anti path-traversal,
      cap ~256KB, refus d'écraser un id existant, même `validateTrack` que partout ailleurs)
- [x] T058 `server/src/net/adminController.ts` + `wsServer.ts` : dispatche les commandes admin,
      rediffuse `track` à tous les spectateurs après un changement, cap de taille de message WS
- [x] T059 Client : `control-panel` (sélecteur + import + lancer/pause/stop) et modale d'aide
      (`client/src/spectator/controls.ts`) avec exemples Python et Node.js — le second est un
      nouvel exemple réel testé (`examples/drivers/nodejs/basic_driver.js`), pas seulement un
      extrait de la modale
- [x] T060 Tests : `world.test.ts` (pause gèle position/tick, launch reprend, stop réinitialise,
      selectTrack change de circuit et réinitialise les voitures connectées), `trackLibrary.test.ts`
      (7 tests : liste, import valide, taille excessive, id dangereux, collision d'id, circuit
      invalide, id inconnu), `adminController.test.ts` (6 tests de dispatch). Vérifié aussi en
      conditions réelles avec un script pilote connecté en continu : pause a gelé le tick côté
      serveur (confirmé par une lecture directe de l'état WS), lancer a repris, stop a remis la
      voiture exactement sur la ligne de départ, la sélection et l'import de circuit ont
      repositionné la voiture sans qu'elle ait besoin de se reconnecter

**Note de confiance**: ces commandes ne sont pas authentifiées (aucun système de compte dans ce
projet) — n'importe quel visiteur de la page spectateur peut les déclencher. Accepté pour cette
version au même titre que le token en clair ; à revoir avant un déploiement Internet public réel.

---

## Phase 10: Post-launch — Capteurs de distance directionnels + accélération (FR-012 étendu)

**Contexte**: demande explicite de l'utilisateur pour permettre des scripts pilotes plus avancés
(anticiper un virage/mur avant d'être dessus, réagir à l'accélération/freinage réel). Deux
décisions prises avec l'utilisateur avant implémentation : renommage complet des capteurs de mur
en 5 champs symétriques (plutôt que garder les 2 existants + en ajouter 3), et exposition à la
fois de l'accélération par tick ET des capacités du véhicule au handshake.

- [x] T061 `shared/src/protocol.ts` : `YouTelemetry.distanceToLeftWall`/`distanceToRightWall`
      renommés/remplacés par `distanceAhead`, `distanceAheadLeft`, `distanceAheadRight`,
      `distanceLeft`, `distanceRight` (0°, ±45°, ±90° relatifs au cap) ; ajout de
      `YouTelemetry.acceleration` (px/s², delta de vitesse depuis le tick précédent) ; ajout de
      `WelcomeMessage.maxSpeed`/`accelRate`/`brakeRate` (miroir de `server/src/config.ts`)
- [x] T062 `server/src/simulation/car.ts` : `CarState.acceleration` calculé dans `stepCar` après
      résolution de collision (un impact contre un mur produit donc une accélération fortement
      négative sur ce tick précis, pas seulement un freinage volontaire)
- [x] T063 `server/src/simulation/world.ts` `buildTelemetryFor` : les 5 sondes de distance via
      `probeWallDistance` à des angles dérivés de `car.angle`, plus `acceleration`
- [x] T064 `server/src/net/tcpServer.ts` : `welcome` inclut `maxSpeed`/`accelRate`/`brakeRate`
- [x] T065 Tests : `car.test.ts` (4 tests — accélère, freine, coaste à 0 sans frottement, impact
      mur détecté au tick précis), `world.test.ts` (5 sondes distinctes + `acceleration`
      cohérente avec `car.acceleration`) ; `docs/protocol.md` et
      `contracts/network-protocol.md` resynchronisés (ce dernier avait aussi pris du retard sur
      les commandes admin de la Phase 9, corrigé au passage)

---

## Phase 11: Post-launch — Bot d'exemple navigation par capteurs de murs

**Contexte**: demande explicite de l'utilisateur — un bot d'exemple qui se repère uniquement avec
les 5 distances aux murs de la Phase 10, sans jamais utiliser la position du prochain checkpoint.

- [x] T066 `examples/drivers/python/wall_follower_bot.py` : pleins gaz par défaut, virage
      proportionnel à l'écart gauche/droite (+ un peu de diagonale pour anticiper le virage),
      ralentit/freine quand `distanceAhead` diminue. Vérifié en conditions réelles : boucle
      `basic_oval` et `corner_cut_east` (circuit en L, virage concave) sans jamais se bloquer
- [x] T067 **Bug réel trouvé en testant ce bot** (pas par les tests existants) : sur
      `corner_cut_east`, le tour ne comptait jamais bien que la voiture boucle physiquement le
      circuit sans problème — un checkpoint tombait sur une tuile en virage, que ce bot pouvait
      suivre sans jamais croiser (voir research.md "Placement des checkpoints sur virage"). Corrigé
      dans `tracks/src/build.ts` (checkpoints toujours décalés vers la prochaine tuile droite) ;
      les 20 circuits fixes reconstruits (`npm run build:fixed`), 21/21 toujours valides ; le
      générateur procédural en bénéficie automatiquement (même `buildTrack`). Test de non-régression
      ajouté dans `tracks/src/build.test.ts`. Rejoué le bot sur `corner_cut_east` après correction :
      tour compté normalement (0→1→2)

---

## Phase 12: Post-launch — Point de départ unique pour toutes les voitures

**Contexte**: en observant une capture d'écran de deux voitures démarrant à des endroits
visiblement différents sur `hook_turn_flip`, l'utilisateur a confirmé que c'était le
comportement voulu (petite grille de départ à 2 emplacements en tourniquet) mais a ensuite
explicitement demandé un point de départ unique et partagé par toutes les voitures. Voir
research.md "Un seul point de départ pour toutes les voitures".

- [x] T068 `shared/src/track.ts` : `Track.startPositions: StartPosition[]` →
      `Track.startPosition: StartPosition` (objet unique, plus de tourniquet)
- [x] T069 `tracks/src/validate.ts`/`build.ts` : validateur et générateur de circuits adaptés au
      champ unique (plus de "2ᵉ emplacement", donc plus de risque qu'il tombe sur un virage)
- [x] T070 `server/src/simulation/world.ts` : `nextStartSlot`/tourniquet supprimés, chaque voiture
      (nouvelle connexion, `stop`, changement de circuit) utilise directement `track.startPosition`
- [x] T071 `client/src/editor/save.ts` : exporte un seul `startPosition` (dérivé de la tuile du
      checkpoint 0 et d'une tuile voisine pour l'angle)
- [x] T072 Migration : les 20 circuits fixes reconstruits, `basic_oval.json` édité à la main
      (seul circuit non généré par `build.ts`), `tracks/schema/track.schema.json` et tous les
      fixtures de tests mis à jour. 55/55 tests toujours au vert
- [x] T073 Vérifié en conditions réelles : deux scripts connectés simultanément sur
      `hook_turn_flip` reçoivent bien la position et l'angle strictement identiques ; un pilote
      boucle toujours normalement `basic_oval` après la migration

**Note**: en vérifiant, une voiture pilotée par `basic_driver.py` (pilotage naïf vers le
checkpoint suivant) reste bloquée un long moment dans un angle de `hook_turn_flip` — comportement
préexistant, indépendant de ce changement (confirmé : `basic_oval` n'est pas affecté), pas
creusé plus loin faute de demande explicite.

---

## Dependencies & Execution Order

- Setup (Phase 1) → Foundational (Phase 2) → bloque toutes les user stories.
- US1 (P1) ne dépend que du Foundational — c'est le MVP.
- US2 (P2) dépend du Foundational + de `world.ts`/`wsServer.ts` produisant un état exploitable
  (peut démarrer en parallèle du gros de US1 une fois T021 posé, mais n'est testable qu'avec un
  serveur qui tourne).
- US3 (P3) dépend du Foundational (validateur) et bénéficie d'un serveur fonctionnel (US1) pour
  être testée en conditions réelles, mais la génération des fichiers elle-même ne dépend que de
  T011/T035.
- US4 (P4) dépend de US2 (réutilise le rendu de tuiles) et du validateur (Foundational).
- US5 (P5) dépend uniquement du Foundational (validateur) — peut être développée en parallèle de
  US2/US3/US4 par une autre piste de travail.
- Polish (Phase 8) dépend de toutes les stories livrées qu'il documente.

## Implementation Strategy

MVP = Setup + Foundational + US1 (serveur jouable en ligne de commande avec le script
d'exemple). Livraison incrémentale ensuite dans l'ordre P2 → P3 → P4 → P5, chaque story
laissant le système dans un état démontrable, conformément à la séquence de livraison du plan
d'implémentation initial (constitution → spec → plan → tasks → implement, un volet à la fois).
