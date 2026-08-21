# Quickstart: run F1 Track locally

This is an npm workspaces monorepo — install once from the repository root, then run each piece
from there with `--workspace <name>` (or `cd` into it, as noted per step).

```bash
npm install
```

## 1. Server

```bash
npm run dev:server
```
(equivalent to `cd server && npm run dev`)

Starts the TCP driver socket (default port 7878) and the WebSocket spectator server (default
port 7879) on the `basic_oval` track. Pass a different fixed track id as an argument to load it
instead, e.g. `npx tsx server/src/index.ts sprint_oval` (run from the repo root) or
`cd server && npx tsx src/index.ts sprint_oval`.

## 2. Spectator client

```bash
npm run dev:client
```
Opens the Vite dev server at http://localhost:5173; the page connects to `ws://<host>:7879` by
default. The circuit editor is at http://localhost:5173/#editor.

## 3. Example driver script

```bash
cd examples/drivers/python
python basic_driver.py --host localhost --port 7878 --name "Test Bot"
```
Connects, completes the handshake, and drives full-throttle toward the next checkpoint each tick.

## 4. Validate all fixed tracks

```bash
npm run validate --workspace tracks
```
Runs `validate.ts` against every file in `tracks/fixed/`; must report 100% pass (SC-004).

## 5. Generate a procedural track

```bash
npm run generate --workspace generator -- --seed 42 --out ../tracks/generated/seed-42.json
```
(the `--out` path is relative to `generator/`, the workspace's own directory)

## 6. Run all tests

```bash
npm test
```
Runs the unit/integration suite for every workspace (server, tracks, client, generator).
