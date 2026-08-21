<!--
Sync Impact Report
- Version change: 1.0.0 → 1.1.0
- Modified principles: III. Le serveur fait autorité — ajout d'une exception explicite pour le
  panneau de contrôle admin (sélecteur/import de circuit, lancer/pause/stop), avec mise en garde
  sur l'absence d'authentification
- Added sections: none (clarification au sein d'un principe existant)
- Removed sections: none
- Follow-up TODOs: aucun point d'authentification n'est planifié pour l'instant ; à revisiter si
  le déploiement Internet public devient réel (cf. Contraintes Techniques)
-->
# F1 Track Constitution

## Core Principles

### I. Le pilotage est toujours externe au serveur
Le joueur ne pilote JAMAIS directement une voiture depuis le clavier ou une UI du client.
Toute voiture est pilotée par un script externe, écrit dans le langage de son choix, qui se
connecte au serveur de simulation via le protocole réseau documenté. Le clavier n'est qu'un cas
d'usage futur parmi d'autres (un script qui relaierait des touches clavier vers le protocole) et
ne doit jamais influencer les choix de conception par défaut : aucune fonctionnalité ne doit
supposer un pilotage clavier direct, aucune latence ou API ne doit être conçue "pour être
jouable au clavier" en priorité sur le cas script.

### II. Le protocole réseau est un contrat public et autosuffisant
Le format exact des messages JSON (TCP scripts pilotes et WebSocket spectateur), y compris le
handshake et le token de session, est documenté dans `docs/protocol.md` indépendamment du code
serveur. Ce document DOIT être suffisant pour qu'un tiers écrive un script pilote fonctionnel
dans n'importe quel langage sans lire le code source du serveur. Tout changement de message
(champ ajouté, renommé, supprimé) est un changement de contrat : il DOIT être répercuté dans
`docs/protocol.md` dans le même changement que le code.

### III. Le serveur fait autorité (authoritative server)
Le serveur de simulation est l'unique source de vérité sur la position, la vitesse, les tours,
les checkpoints et le classement. Les scripts pilotes n'envoient que des commandes d'intention
(accélérateur, frein, direction) ; ils ne transmettent jamais une position ou un état de course.
Le client d'affichage est un spectateur en lecture seule pour tout ce qui concerne la course
elle-même : il ne calcule aucune règle de jeu, il affiche l'état reçu du serveur.

**Exception explicite — panneau de contrôle admin** : le client expose un sélecteur/importeur de
circuit et des commandes lancer/pause/stop, envoyées au serveur via le même canal WebSocket. Le
serveur reste seul à exécuter ces actions (validation, chargement, changement d'état de course) ;
le client ne fait qu'émettre une intention explicite, jamais de calcul. Ces commandes ne sont PAS
authentifiées (cohérent avec l'absence de compte utilisateur du projet) : tout visiteur de la
page spectateur peut les déclencher. Risque résiduel connu et accepté pour cette version, comme
le token en clair (§Contraintes Techniques) — à réévaluer avant un déploiement Internet public
réel où des inconnus pourraient perturber une course en cours.

### IV. Physique simple, volontairement limitée (KISS)
La simulation reste arcade et prévisible : pas de frottement, pas de dérapage, pas de dommages,
pas de collision entre voitures (elles peuvent se superposer librement). La seule collision
obligatoire est voiture ↔ limites du circuit : une voiture ne doit jamais pouvoir traverser un
mur/bord de piste. Toute proposition d'enrichissement de la physique (dérapage, dommages,
collisions inter-voitures) est hors périmètre sauf décision explicite modifiant cette
constitution.

### V. Circuits en fichiers plats, toujours validés "boucle fermée"
Aucune base de données : les circuits sont des fichiers JSON/YAML (grille de tuiles + métadonnées
: nom, checkpoints, ligne de départ/arrivée). Ce format est unique et partagé par les trois
sources de circuits (fixes, éditeur, générateur procédural). Un circuit ne peut être chargé en
course que s'il passe le même validateur de boucle fermée (connectivité simple, pas
d'embranchement, pas de chevauchement, une ligne de départ/arrivée, checkpoints ordonnés),
quelle que soit son origine.

### VI. Développement piloté par la spécification (Spec-Driven Development)
Le projet suit le flux Speckit : constitution → spec → plan → tasks → implement. Aucune
implémentation de fonctionnalité ne démarre avant qu'une spécification correspondante existe et
soit cohérente avec cette constitution. Un détail non précisé dans le brief ou la spec (choix
technique, structure de donnée, comportement) DOIT faire l'objet d'une clarification explicite
plutôt que d'une hypothèse silencieuse.

## Contraintes Techniques

- Serveur de simulation : Node.js + TypeScript, tick fixe à 30Hz, hébergement prévu sur VPS OVH
  accessible depuis Internet.
- Connexion scripts pilotes : socket TCP brute, un message JSON par ligne (NDJSON) dans les deux
  sens ; handshake nom de voiture → token de session ; token en clair en V1 (pas de TLS), risque
  résiduel connu et accepté, TLS réévaluable ultérieurement si besoin.
- Anti-flood : le serveur n'applique par tick que la dernière commande reçue par script (pas de
  file d'attente) ; rate limiting dur (~60 msg/s/connexion, excédent ignoré, déconnexion en cas
  d'abus répété) ; timeout d'input de 500ms au-delà duquel une commande neutre est appliquée.
- Client d'affichage : application web Vite + TypeScript, rendu Canvas2D, connecté en WebSocket
  en lecture seule ; fonctionnalité de ciblage d'une voiture avec opacité réduite (jamais nulle)
  pour les autres voitures.
- Multi-voitures dès le départ : le serveur accepte plusieurs scripts connectés simultanément sur
  un même circuit.

## Workflow Spec-Driven

Toute nouvelle fonctionnalité ou changement de comportement significatif suit : `/speckit-specify`
(spec) → `/speckit-plan` (plan technique) → `/speckit-tasks` (découpage en tâches) →
`/speckit-implement` (exécution). Cette constitution prévaut sur les préférences ponctuelles
exprimées en cours d'implémentation ; toute contradiction doit être résolue en amendant la
constitution, pas en la contournant silencieusement.

## Governance

Cette constitution prévaut sur toute autre pratique ou convention informelle du projet. Toute
modification (ajout, suppression ou redéfinition d'un principe) DOIT être documentée dans ce
fichier avec un Sync Impact Report, et se répercuter dans `spec.md`/`plan.md` si elle affecte des
exigences déjà spécifiées. Versionnement sémantique : MAJOR pour une suppression/redéfinition
incompatible d'un principe, MINOR pour l'ajout d'un principe ou d'une section, PATCH pour une
clarification de formulation. Toute revue de code ou de spec doit vérifier la conformité aux six
principes ci-dessus.

**Version**: 1.1.0 | **Ratified**: 2026-08-21 | **Last Amended**: 2026-08-22
