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

**Décision**: collision au niveau de la cellule de grille — une voiture (cercle englobant) doit
rester dans l'union des tuiles marquées "piste" ; on ignore la forme visuelle précise du virage
dessinée dans chaque tuile.

**Pourquoi**: Le mandat "physique volontairement simplifiée" (Constitution §IV) autorise cette
approximation ; une collision polygonale suivant l'arc exact des virages ajouterait de la
complexité géométrique disproportionnée pour un bénéfice de jeu marginal (personne ne remarque
qu'on peut couper le coin intérieur d'un virage dans une simulation arcade top-down).

**Alternatives rejetées**: polygone de piste précis par tuile (rejeté : complexité) ; pas de
collision du tout puis correction plus tard (rejeté : FR-008/SC-008 sont des exigences dures dès
la V1).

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
