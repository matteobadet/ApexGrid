# Feature Specification: F1 Track — Simulateur de Course Piloté par Scripts

**Feature Branch**: `001-f1-track-race-simulator`

**Created**: 2026-08-21

**Status**: Draft

**Input**: User description: "Simulateur de course F1 en vue du dessus où le joueur ne pilote
jamais directement la voiture au clavier : il écrit un script externe, dans le langage de son
choix, qui se connecte au serveur de jeu et pilote la voiture via un protocole réseau (TCP,
handshake nom de voiture → token). Un client web spectateur affiche la course en WebSocket avec
ciblage d'une voiture. Circuits en fichiers plats (fixes, éditeur type Mario Maker, générateur
procédural inspiré des donjons), tous garantis boucle fermée."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Un script pilote une voiture sur un circuit (Priority: P1)

Un développeur écrit un script, dans le langage de son choix, qui se connecte au serveur de
simulation, s'annonce avec un nom de voiture, reçoit un token de session, puis envoie des
commandes de pilotage (accélérateur/frein/direction) en boucle en lisant la télémétrie renvoyée
par le serveur à chaque tick. Sa voiture avance sur le circuit, ne traverse jamais les murs, et
son tour est compté quand elle franchit les checkpoints dans l'ordre puis la ligne d'arrivée.

**Why this priority**: C'est le cœur du projet — sans un serveur qui simule fidèlement une
course pilotée par script, rien d'autre n'a de valeur.

**Independent Test**: Lancer le serveur avec un circuit basique, connecter un script minimal
(fourni en exemple) qui accélère et tourne vers le prochain checkpoint, vérifier qu'il boucle le
circuit plusieurs tours sans jamais sortir des limites de piste.

**Acceptance Scenarios**:

1. **Given** le serveur est démarré sur un circuit, **When** un script envoie le message de
   handshake avec un nom de voiture, **Then** le serveur répond avec un token de session unique
   et la voiture apparaît sur la grille de départ.
2. **Given** une voiture pilotée par un script envoie une commande d'accélération et de
   direction vers un mur, **When** la voiture atteint la limite du circuit, **Then** elle est
   stoppée/déviée par la collision et ne traverse jamais le mur.
3. **Given** une voiture a franchi tous les checkpoints du circuit dans l'ordre, **When** elle
   franchit la ligne de départ/arrivée, **Then** son compteur de tours est incrémenté.
4. **Given** un script ne reçoit plus de commande depuis 500ms, **When** le délai est dépassé,
   **Then** le serveur applique automatiquement une commande neutre (accélérateur à 0, direction
   centrée) à cette voiture.
5. **Given** un script envoie des messages à un rythme excessif (> ~60/s), **When** le seuil est
   dépassé, **Then** les messages excédentaires sont ignorés, et une déconnexion intervient en
   cas d'abus répété.
6. **Given** un script perd sa connexion TCP puis se reconnecte avec son token existant,
   **When** le serveur reçoit le handshake de reconnexion, **Then** la même voiture reprend sa
   position/état de course sans être réinitialisée.
7. **Given** plusieurs scripts sont connectés simultanément, **When** ils pilotent chacun leur
   voiture, **Then** toutes les voitures évoluent en même temps sur le même circuit, sans
   collision entre elles (elles peuvent se superposer).

---

### User Story 2 - Un spectateur regarde la course en direct (Priority: P2)

Un utilisateur ouvre le client web d'affichage et voit en vue du dessus le circuit, toutes les
voitures en course, un HUD (chrono, classement). Il peut cliquer/sélectionner une voiture pour la
cibler : les autres voitures restent visibles mais avec une opacité réduite.

**Why this priority**: Sans affichage, la simulation n'est observable par personne ; c'est la
valeur immédiatement visible du projet après le moteur de course lui-même.

**Independent Test**: Avec le serveur et au moins deux scripts connectés, ouvrir le client web et
vérifier que les deux voitures bougent en temps réel, que le HUD affiche un classement cohérent,
et que cibler une voiture réduit visuellement l'opacité des autres sans les faire disparaître.

**Acceptance Scenarios**:

1. **Given** le client est connecté au serveur en WebSocket, **When** une course est en cours,
   **Then** le circuit, toutes les voitures et un HUD (chrono, classement) s'affichent et se
   mettent à jour en continu.
2. **Given** l'utilisateur cible une voiture, **When** la sélection est active, **Then** les
   autres voitures restent visibles mais avec une opacité réduite (jamais totalement
   invisibles), et la voiture ciblée reste pleinement visible.
3. **Given** le client perd la connexion WebSocket, **When** la coupure survient, **Then**
   l'utilisateur voit un état clair d'absence de connexion plutôt qu'un affichage figé silencieux.

---

### User Story 3 - Un opérateur dispose de circuits fixes prêts à l'emploi (Priority: P3)

Un opérateur du serveur choisit parmi une vingtaine de circuits conçus à la main, tous garantis
fonctionnels (boucle fermée, checkpoints cohérents), pour lancer une course.

**Why this priority**: Donne du contenu varié immédiatement utilisable une fois le moteur et
l'affichage fonctionnels, sans dépendre de l'éditeur ou du générateur.

**Independent Test**: Charger chacun des circuits fixes un par un dans le serveur et vérifier
qu'il démarre sans erreur et qu'une voiture peut y boucler un tour complet.

**Acceptance Scenarios**:

1. **Given** un circuit fixe est sélectionné, **When** le serveur démarre, **Then** le circuit se
   charge sans erreur et présente une boucle fermée valide (aucun mur manquant, aucun
   embranchement).
2. **Given** les 20 circuits fixes, **When** ils sont passés au validateur de boucle fermée,
   **Then** chacun d'eux est déclaré valide.

---

### User Story 4 - Un créateur construit son propre circuit (Priority: P4)

Un utilisateur ouvre l'éditeur de circuits, place des tuiles de route à la souris façon "Mario
Maker", positionne la ligne de départ/arrivée et les checkpoints, puis sauvegarde son circuit
dans le même format que les circuits fixes pour pouvoir le charger en course.

**Why this priority**: Ajoute du contenu illimité créé par les utilisateurs, mais dépend du
moteur, de l'affichage et du format de circuit déjà stabilisés par les volets précédents.

**Independent Test**: Créer un circuit formant une boucle fermée dans l'éditeur, le sauvegarder,
le recharger dans le serveur de simulation et vérifier qu'une voiture peut y courir normalement.

**Acceptance Scenarios**:

1. **Given** l'utilisateur place des tuiles formant une boucle fermée valide, **When** il
   sauvegarde, **Then** un fichier circuit au format standard est produit et peut être chargé par
   le serveur.
2. **Given** l'utilisateur place des tuiles qui ne forment pas une boucle fermée valide,
   **When** il tente de sauvegarder, **Then** l'éditeur refuse ou avertit clairement avant
   sauvegarde plutôt que de produire un circuit non jouable.

---

### User Story 5 - Le système génère automatiquement de nouveaux circuits (Priority: P5)

Un opérateur déclenche la génération procédurale d'un nouveau circuit ; le système produit un
tracé inédit, garanti boucle fermée valide, au même format que les circuits fixes et ceux de
l'éditeur.

**Why this priority**: Apporte un contenu infini et rejouable, mais c'est la fonctionnalité la
plus avancée techniquement et la moins critique pour qu'un premier jeu complet soit jouable.

**Independent Test**: Générer plusieurs circuits avec des graines (seeds) différentes et vérifier
que chacun passe le même validateur de boucle fermée que les circuits fixes et de l'éditeur.

**Acceptance Scenarios**:

1. **Given** une demande de génération de circuit, **When** le générateur produit un tracé,
   **Then** le résultat est toujours une boucle fermée valide (jamais de circuit cassé livré à
   l'utilisateur).
2. **Given** deux générations avec des graines différentes, **When** les circuits sont comparés,
   **Then** leurs tracés diffèrent (le générateur ne produit pas systématiquement le même
   circuit).

---

### Edge Cases

- Que se passe-t-il si deux scripts s'annoncent avec le même nom de voiture ? (le serveur doit
  attribuer des identités distinctes, ex. en différenciant l'identifiant interne du nom
  affichable, sans bloquer la connexion).
- Un script envoie un handshake avec un token inconnu ou expiré (ex. après un long délai) : le
  serveur doit refuser proprement et permettre un nouveau handshake sans token.
- Une voiture reste bloquée contre un mur avec un accélérateur maintenu à fond : elle ne doit ni
  traverser le mur, ni provoquer d'erreur serveur, ni bloquer les autres voitures.
- Un circuit de l'éditeur ou du générateur produit une boucle fermée mais avec une largeur de
  piste incohérente à un embranchement ambigu : le validateur commun doit le rejeter avant qu'il
  soit jouable.
- Le générateur procédural n'arrive pas à produire une boucle valide après plusieurs tentatives
  internes : il doit réessayer avec d'autres paramètres plutôt que de livrer un circuit invalide.
- Un spectateur cible une voiture qui quitte la course (déconnexion du script) : le ciblage doit
  se réinitialiser proprement plutôt que de planter l'affichage.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Le système DOIT permettre à un script externe, dans n'importe quel langage, de se
  connecter au serveur via une socket TCP et de s'annoncer avec un nom de voiture.
- **FR-002**: Le système DOIT répondre à l'annonce d'un script par un token de session unique,
  requis dans tous les messages suivants de ce script.
- **FR-003**: Le système DOIT permettre à un script de se reconnecter avec un token existant et
  de reprendre le contrôle de la même voiture sans réinitialisation de sa progression de course.
- **FR-004**: Le système DOIT n'appliquer, à chaque tick de simulation, que la dernière commande
  de pilotage reçue par voiture (pas de file d'attente de commandes).
- **FR-005**: Le système DOIT limiter le débit de messages entrants par connexion (~60
  messages/seconde), ignorer l'excédent, et déconnecter une source qui abuse de façon répétée.
- **FR-006**: Le système DOIT appliquer une commande neutre (accélérateur à 0, direction
  centrée) à une voiture dont le script n'a envoyé aucune commande valide depuis 500ms.
- **FR-007**: Le système DOIT simuler la position, la vitesse, l'angle, le tour courant et le
  franchissement des checkpoints de chaque voiture à un tick de simulation fixe.
- **FR-008**: Le système DOIT empêcher toute voiture de traverser les limites (murs/bords) du
  circuit, quelle que soit la commande envoyée par son script.
- **FR-009**: Le système NE DOIT PAS appliquer de collision entre voitures : elles peuvent se
  superposer/traverser librement.
- **FR-010**: Le système NE DOIT PAS simuler de frottement, de dérapage ou de dommages sur les
  voitures.
- **FR-011**: Le système DOIT accepter plusieurs scripts connectés simultanément, chacun pilotant
  sa propre voiture, courant ensemble sur le même circuit.
- **FR-012**: Le système DOIT diffuser à chaque script pilote, à chaque tick, une télémétrie
  incluant a minima : position, vitesse, accélération courante, angle, tour courant, distance aux
  murs dans 5 directions relatives au cap de la voiture (devant, diagonale gauche, diagonale
  droite, gauche, droite), prochains checkpoints, et classement.
- **FR-013**: Le système DOIT exposer un flux WebSocket en lecture seule pour un client
  spectateur, sans permettre à ce client d'influencer la simulation.
- **FR-014**: Le client d'affichage DOIT permettre de cibler une voiture ; les voitures non
  ciblées DOIVENT rester visibles avec une opacité réduite, jamais totalement invisibles.
- **FR-015**: Le système DOIT persister les circuits sous forme de fichiers plats (JSON/YAML)
  décrivant une grille de tuiles et des métadonnées (nom, checkpoints, ligne de
  départ/arrivée) — sans base de données.
- **FR-016**: Le système DOIT fournir un validateur unique de circuit (boucle fermée valide,
  checkpoints cohérents, une seule ligne de départ/arrivée) utilisé pour les circuits fixes,
  ceux produits par l'éditeur et ceux produits par le générateur procédural.
- **FR-017**: Le système DOIT fournir au moins 20 circuits fixes distincts, tous conformes au
  validateur de circuit.
- **FR-018**: Le système DOIT fournir un éditeur permettant de placer/retirer des tuiles à la
  souris et de sauvegarder un circuit au même format que les circuits fixes.
- **FR-019**: L'éditeur DOIT empêcher (ou avertir explicitement avant) la sauvegarde d'un
  circuit qui ne passe pas le validateur de boucle fermée.
- **FR-020**: Le système DOIT fournir un générateur procédural de circuits qui produit
  systématiquement des tracés validés comme boucle fermée, dans le même format de fichier.
- **FR-021**: Le système DOIT fournir un script pilote d'exemple minimal, documenté, illustrant
  la connexion, le handshake, la récupération du token et le pilotage basique d'une voiture.
- **FR-022**: Le format exact des messages échangés (handshake, token, commandes, télémétrie)
  DOIT être documenté indépendamment du code serveur, de façon suffisante pour qu'un tiers
  écrive son propre script sans lire le code source.
- **FR-023**: Le client d'affichage DOIT proposer un panneau de contrôle permettant de choisir le
  circuit actif parmi ceux disponibles côté serveur, d'en importer un nouveau (validé par le même
  validateur que les autres sources de circuits), et de lancer/mettre en pause/arrêter la course.
- **FR-024**: Un changement de circuit (sélection ou import) DOIT réinitialiser les voitures déjà
  connectées sur la grille du nouveau circuit plutôt que de couper leur connexion — un script
  pilote n'a pas besoin de se reconnecter quand l'opérateur change de circuit.
- **FR-025**: Un arrêt ("Stop") DOIT remettre chaque voiture à sa position de départ (tour 0)
  sans déconnecter les scripts pilotes ; une pause DOIT geler la simulation en l'état (position,
  tour, chrono) sans réinitialiser quoi que ce soit, reprise possible via "Lancer".

### Key Entities

- **Voiture (Car)**: entité simulée par le serveur — position, vitesse, angle, tour courant,
  prochain checkpoint attendu, classement ; associée à une session de script pilote.
- **Session de script pilote**: connexion TCP active ou reconnectable d'un script, identifiée par
  un token, un nom de voiture affiché, et un état de rate-limiting/dernier input reçu.
- **Circuit (Track)**: grille de tuiles + métadonnées (nom, dimensions, checkpoints ordonnés,
  ligne de départ/arrivée, position de départ unique partagée par toutes les voitures), stockée
  en fichier plat, quelle que soit son origine (fixe, éditeur, générateur).
- **Tuile (Tile)**: cellule de la grille du circuit, typée (route droite, virage, etc.) avec une
  orientation, portant l'information "piste" ou "hors piste" utilisée pour la collision.
- **Checkpoint**: point de passage ordonné d'un circuit ; le premier constitue aussi la ligne de
  départ/arrivée utilisée pour compter les tours.
- **Message de protocole**: unité d'échange réseau (hello, welcome, input, telemetry, error côté
  scripts pilotes ; track, state côté spectateur), dont le schéma est un contrat documenté.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Un script pilote basique (fourni en exemple) peut faire boucler une voiture sur un
  circuit fixe pendant au moins 10 tours consécutifs sans jamais traverser un mur.
- **SC-002**: Avec 8 scripts connectés simultanément sur le même circuit, chaque voiture reste
  individuellement pilotable et visible sans dégradation perceptible de la fluidité de
  simulation ou d'affichage.
- **SC-003**: Un spectateur voit l'état de la course se mettre à jour au moins aussi vite que le
  tick de simulation, avec un décalage perceptible inférieur à une seconde.
- **SC-004**: Les 20 circuits fixes se chargent tous sans erreur et passent à 100% le validateur
  de boucle fermée.
- **SC-005**: Un circuit créé dans l'éditeur peut être sauvegardé puis chargé en course sans
  modification manuelle du fichier produit.
- **SC-006**: Le générateur procédural produit un circuit valide (boucle fermée) en une seule
  requête utilisateur, sans jamais exposer de circuit invalide à l'utilisateur final.
- **SC-007**: Un développeur externe peut écrire un script pilote fonctionnel dans un langage de
  son choix en suivant uniquement la documentation du protocole, sans consulter le code source
  du serveur.
- **SC-008**: Une voiture volontairement dirigée en continu vers un mur ne le traverse jamais,
  quelle que soit la durée du test.

## Assumptions

- Le tick de simulation serveur est fixé à 30Hz (contrainte explicite du projet).
- Aucune authentification de compte utilisateur n'existe : l'identité d'un script pilote est
  entièrement portée par le token de session émis au handshake, lié à un nom de voiture choisi
  librement par le script (pas d'unicité forcée du nom entre scripts).
- Le transport TCP des scripts pilotes n'est pas chiffré en V1 (le token circule en clair) ; ce
  risque est explicitement accepté par le projet pour cette version, une évolution TLS restant
  possible plus tard sans changer la structure des messages.
- Le client d'affichage n'a pas d'authentification particulière : c'est une vue publique de
  l'état de course. Son panneau de contrôle (FR-023..025) n'est pas non plus authentifié —
  n'importe quel visiteur de la page peut changer de circuit ou lancer/pauser/stopper la course ;
  risque accepté pour cette version au même titre que le token en clair, à réévaluer avant un
  déploiement Internet public réel (Constitution III, amendement).
- "Boucle fermée valide" signifie : un tracé de piste connecté sans embranchement (largeur de
  piste cohérente sur tout le parcours), qui revient à son point de départ, avec une ligne de
  départ/arrivée unique et des checkpoints ordonnés couvrant l'ensemble du tour.
- La collision voiture/mur suit le tracé roulable réellement peint dans chaque tuile (bande
  centrale pour une ligne droite, quart d'anneau pour un virage), pas seulement l'appartenance à
  la cellule — voir `specs/.../research.md` "Modèle de collision voiture/mur" pour la révision de
  ce choix après test visuel réel. Reste néanmoins volontairement simple : deux formes
  géométriques analytiques (bande, anneau), pas un polygone ou un bitmap arbitraire par tuile.
- Les 20 circuits fixes sont conçus individuellement pour leur variété de tracé ; ils ne sont pas
  produits par le générateur procédural du volet 3, qui reste un moteur de génération distinct.
- L'hébergement final sur VPS OVH accessible depuis Internet est un objectif de déploiement, pas
  une exigence testée dans cette spécification (le développement et les tests se déroulent en
  environnement local).
