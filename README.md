# F1 Track

Dépôt GitHub : [matteobadet/ApexGrid](https://github.com/matteobadet/ApexGrid)

Simulateur de course F1 en vue du dessus où les voitures ne sont jamais pilotées au clavier :
chaque voiture est contrôlée par un script externe, dans le langage de son choix, connecté au
serveur de simulation via un protocole réseau documenté.

Développé en spec-driven development avec [Speckit](https://github.com/github/spec-kit) — voir
[`specs/001-f1-track-race-simulator/`](specs/001-f1-track-race-simulator/) pour la constitution,
la spécification, le plan technique et les tâches.

## Structure

- [`server/`](server/) — serveur de simulation Node.js/TypeScript (tick 30Hz, protocole TCP
  scripts pilotes, WebSocket spectateur, collision, classement).
- [`client/`](client/) — client web spectateur (Vite/TypeScript/Canvas2D) + éditeur de circuits.
- [`shared/`](shared/) — types TypeScript partagés (protocole réseau, format circuit).
- [`tracks/`](tracks/) — validateur de circuit et circuits fixes (`tracks/fixed/`).
- [`generator/`](generator/) — générateur procédural de circuits.
- [`examples/drivers/`](examples/drivers/) — scripts pilotes d'exemple.
- [`docs/protocol.md`](docs/protocol.md) — référence complète et autonome du protocole réseau.

## Démarrage rapide

Voir [`specs/001-f1-track-race-simulator/quickstart.md`](specs/001-f1-track-race-simulator/quickstart.md).

```bash
npm install
npm run dev:server
```

Puis, dans un autre terminal :

```bash
python examples/drivers/python/basic_driver.py --host localhost --port 7878 --name "Test Bot"
# ou, en Node.js (aucune dépendance) :
node examples/drivers/nodejs/basic_driver.js --host localhost --port 7878 --name "Test Bot"
```

Et, pour regarder la course en direct, dans un troisième terminal :

```bash
npm run dev:client
```

(ouvre http://localhost:5173, connecté par défaut à `ws://<host>:7879`)

Le panneau en haut à droite permet de choisir le circuit actif, d'en importer un nouveau (`.json`
exporté par l'éditeur), et de lancer/mettre en pause/arrêter la course — voir le bouton **? Aide**
pour un rappel du protocole avec exemples Python/Node.js. **Ces commandes ne sont pas
authentifiées** : tout visiteur de la page peut les utiliser (cf. Constitution III, amendement).

L'éditeur de circuits est accessible sur http://localhost:5173/#editor : placer/effacer des
tuiles, poser les checkpoints (le premier devient la ligne de départ/arrivée), puis "Exporter le
circuit" télécharge un `.json` prêt à être déposé dans `tracks/fixed/` et chargé par le serveur
(`tsx src/index.ts <id>`).

Pour générer un circuit procédural (voir [generator/README.md](generator/README.md)) :

```bash
npm run generate --workspace generator -- --seed 42 --out ../tracks/generated/seed-42.json
```

## État d'avancement

- [x] Constitution, spécification, plan, tâches (Speckit)
- [x] Serveur de simulation : protocole TCP (handshake/token/rate-limit/timeout), boucle 30Hz,
      collision voiture/murs, multi-voitures, WebSocket spectateur
- [x] Script pilote d'exemple + documentation du protocole
- [x] Client web spectateur (rendu circuit/voitures/HUD/ciblage)
- [x] 20 circuits fixes (+ 1 circuit de développement), tous validés boucle fermée
- [x] Éditeur de circuits (mode `#editor` du client)
- [x] Générateur procédural de circuits (marche aléatoire + validateur partagé)
- [x] Panneau de contrôle admin : sélecteur/importeur de circuit, lancer/pause/stop, aide
      (Python + Node.js) — non authentifié, voir Constitution III
