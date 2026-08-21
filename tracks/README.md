# tracks/

Shared track validator, plus the 20 fixed circuits and the pipeline that produced them.

- `src/validate.ts` — the single closed-loop validator (connectivity, no branching, checkpoint
  order). Used by the server at load time, by the editor before export, and by the procedural
  generator. `npm run validate` checks every `fixed/*.json` at once.
- `src/pathShapes.ts` + `src/build.ts` — an authoring convenience for the 20 fixed tracks: each
  is designed as a short sequence of grid moves (`rectangleRing`/`lShape`, optionally mirrored)
  rather than a hand-typed tile list. `build.ts` turns a `fixed/*.source.json` move sequence into
  a full, validated `fixed/*.json` track (tile types/rotations and checkpoints are derived
  geometrically from the path).
- `src/generateFixedSources.ts` — the one-time script that emitted the 20 `*.source.json` files
  with deliberately chosen shapes/sizes. Not part of the runtime game, and not re-run
  automatically — re-run it only if you want to regenerate/replace the fixed set.
- This is unrelated to `generator/` (volet 3): that package creates *new* tracks at runtime from
  a seed; this pipeline is a fixed, one-time authoring step for the 20 shipped circuits.

## Commands

```bash
npm run gen:sources --workspace tracks   # (re)writes fixed/*.source.json — rarely needed
npm run build:fixed --workspace tracks   # compiles + validates fixed/*.source.json -> fixed/*.json
npm run validate --workspace tracks      # validates every fixed/*.json
```
