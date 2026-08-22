# Phase 0 Research: F1 Track

Toutes les inconnues techniques du brief initial ont été résolues avant la spécification (voir
`spec.md` → Assumptions) ; cette phase documente les décisions de conception restantes, internes
à l'implémentation.

## Framing du protocole TCP

**Décision**: NDJSON (un objet JSON UTF-8 par ligne, `\n` en séparateur), dans les deux sens.

**Pourquoi**: Trivial à parser dans n'importe quel langage (juste un buffer + split sur `\n`),
lisible en debug avec `nc`/`telnet`, pas de dépendance à une lib de framing binaire. Cohérent
avec l'exigence "un tiers doit pouvoir écrire un script sans lire le code serveur".

**Alternatives rejetées**: framing binaire longueur-préfixée (plus performant mais opaque sans
outillage dédié, complique l'exemple pédagogique) ; WebSocket pour les scripts pilotes aussi
(rejeté par le brief qui impose explicitement une socket TCP brute).

## Modèle de collision voiture/mur

**Décision (révisée)**: collision précise à l'intérieur de la tuile, pas seulement au niveau de
la cellule. Une tuile droite a une bande roulable centrée (marge de 24px de chaque côté sur une
tuile de 128px, ce qui correspond exactement au sprite) ; une tuile en virage est un quart
d'anneau (rayon 24 à 104) centré sur le coin de la tuile que sa rotation fait pivoter — voir
`server/src/simulation/collision.ts` (`isWithinDrivableArea`/`curvePivot`).

**Pourquoi (changement par rapport au choix initial)**: la première version utilisait une
collision purement par cellule (voir "Alternatives rejetées" ci-dessous — c'était alors le choix
retenu). En testant avec les vrais sprites, une voiture pouvait rouler visuellement sur les
bordures rouge/blanc peintes comme des murs, ce qui rendait la simplification perceptible et
trompeuse plutôt qu'anodine. La collision précise reste bon marché à calculer (une comparaison de
distance ou de bande, pas un vrai polygone quelconque) car les tuiles ne connaissent que deux
formes (droite, virage) avec des géométries fermées analytiquement — ce n'est donc pas la
complexité "polygone précis par tuile" initialement écartée.

**Alternatives rejetées**: collision purement par cellule (choix initial — rejeté après test
visuel réel, cf. ci-dessus) ; polygone de piste arbitraire par tuile / bitmap de collision
(rejeté : complexité disproportionnée alors que la géométrie analytique suffit pour deux formes
de tuile seulement) ; pas de collision du tout puis correction plus tard (rejeté : FR-008/SC-008
sont des exigences dures dès la V1).

**Piège rencontré**: la rotation d'un virage détermine à la fois son orientation topologique
(quelles tuiles voisines il relie) et la géométrie de collision (quel coin est le pivot). Une
mauvaise correspondance entre les deux (voir `tracks/src/build.ts`
`OPEN_DIRS_TO_ROTATION`) faisait qu'une voiture se retrouvait bloquée exactement à la jonction
virage/ligne droite — un bug réel détecté en conduisant manuellement sur un circuit, pas par les
tests automatisés (qui ne vérifiaient que la validité topologique, pas la géométrie de rotation).

## Placement des checkpoints sur virage

**Décision (révisée)**: `tracks/src/build.ts` ne place plus jamais un checkpoint (même hors
départ/arrivée) sur une tuile de type "curve" — l'index candidat est décalé en avant jusqu'à la
prochaine tuile droite, en garantissant un ordre strictement croissant entre checkpoints.

**Pourquoi**: un checkpoint est une ligne droite tracée à travers la tuile carrée en supposant un
déplacement rectiligne. Sur une tuile droite, n'importe quel trajet traversant la bande roulable
croise forcément cette ligne (entrée et sortie sont sur des bords opposés). Sur une tuile en
virage, la zone roulable est un quart d'anneau : un trajet qui suit correctement la courbe peut
rester entièrement d'un côté de la ligne tracée sans jamais la croiser, selon la façon dont il
aborde le virage. Un script qui vise explicitement le point milieu du checkpoint (comme
`basic_driver.py`) ne le remarque jamais, car il traverse quasiment ce point par construction.
Un script réactif qui ne connaît pas la position des checkpoints (`wall_follower_bot.py`, qui
navigue uniquement via les 5 capteurs de distance aux murs) peut en revanche suivre le couloir
sans jamais croiser un tel checkpoint mal placé — le tour ne compte alors jamais, alors que la
voiture boucle bel et bien physiquement le circuit. Bug réel détecté en testant ce nouveau bot sur
`corner_cut_east` (checkpoints 1 et 6 tombaient sur des virages), pas par les tests automatisés
existants (qui ne vérifiaient que la topologie, pas la franchissabilité géométrique réelle).

**Alternative rejetée**: recalculer une géométrie de checkpoint spécifique aux virages (segment
suivant la tangente au milieu de l'arc) — rejeté, plus complexe pour un bénéfice équivalent à
simplement éviter les virages, qui sont de toute façon des tuiles courtes (le décalage en avant
reste mineur).

## Un seul point de départ pour toutes les voitures

**Décision (révisée)**: `Track.startPosition` est un objet unique `{x,y,angle}`, pas un tableau.
Toutes les voitures démarrent exactement au même endroit, avec le même angle.

**Pourquoi**: la V1 utilisait un petit tableau `startPositions` (2 emplacements : la ligne
elle-même, puis la tuile juste avant) assigné en tourniquet aux voitures qui se connectent,
pensé comme une grille de départ façon course réelle. En observant le résultat, ce
comportement a surpris (deux voitures démarrant à des endroits visiblement différents), et
l'utilisateur a explicitement demandé un point de départ unique et partagé. Au passage, ce choix
élimine aussi un défaut mineur découvert en creusant la question : la 2ᵉ position du tableau
n'était pas garantie de tomber sur une tuile droite (ex. `hook_turn_flip`), ce qui pouvait donner
un angle de départ légèrement décalé par rapport à la tangente réelle du virage.

**Alternative rejetée**: garder le tableau mais caler chaque emplacement sur la prochaine tuile
droite (même logique que pour les checkpoints) — rejeté une fois la demande de point unique
formulée, puisque plus aucun tourniquet n'est nécessaire.

## Gestion des tokens / reconnexion

**Décision**: token opaque généré aléatoirement (UUID v4 ou équivalent) à la première annonce ;
conservé en mémoire serveur tant que la voiture est en course ; une reconnexion avec le même
token dans une fenêtre de grâce restaure la voiture existante, sinon le serveur traite l'annonce
comme une nouvelle voiture.

**Pourquoi**: Pas d'authentification de compte (brief), donc le token sert uniquement de clé de
session en mémoire, pas de secret cryptographique fort — cohérent avec l'acceptation explicite
de "token en clair, pas de TLS en V1".

## Génération procédurale inspirée donjons

**Décision**: marche aléatoire sur graphe de cellules de grille avec contrainte de retour au
point de départ (boucle simple), validée a posteriori par le même `tracks/validate.ts` que les
circuits fixes ; en cas d'échec de validation, nouvelle tentative avec une graine dérivée (borné
à N tentatives).

**Pourquoi**: Réutilise l'infrastructure de validation déjà nécessaire pour les circuits fixes et
l'éditeur (Constitution §V — validateur unique), plutôt que de garantir la validité par
construction (plus complexe à prouver correcte).
