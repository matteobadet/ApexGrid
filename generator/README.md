# generator/

Procedural track generator (volet 3) — produces a *new* track at runtime from a seed, distinct
from `tracks/` (the fixed, one-time-authored 20 circuits).

## How it works

Inspired by dungeon-crawler room/segment generation (e.g. *The Binding of Isaac*), adapted to a
single-width closed loop instead of a filled floor plan:

1. Random walk of 5–9 straight "corridor" legs (random direction, never reversing, random length
   2–5 tiles), tracking every visited cell.
2. If the walk revisits a cell, the attempt is abandoned (self-intersection).
3. Otherwise, try to route straight back to the start from wherever the walk ended (x-then-y or
   y-then-x), without crossing any visited cell.
4. Feed the resulting move sequence through the exact same `buildTrack` + `validateTrack`
   pipeline used for the fixed tracks (`@f1track/tracks`) — the single shared validator
   (Constitution V) is what actually guarantees the result is playable, not the walk itself.
5. On any failure (self-intersection, can't close the loop, or the shared validator rejects the
   result — e.g. an accidental branch), retry with a seed derived from the original one, up to
   `maxAttempts` (default 200). Empirically, a single attempt already succeeds ~40% of the time,
   so 200 attempts make total failure astronomically unlikely.

Deterministic: the same seed always produces the same track.

## Usage

```bash
npm run generate --workspace generator -- --seed 42 --out ../tracks/generated/seed-42.json
npm run generate --workspace generator -- --seed monaco-2  # prints JSON to stdout if no --out
```

Programmatic:

```ts
import { generateTrack } from "@f1track/generator";
const track = generateTrack({ seed: 42 });
```
