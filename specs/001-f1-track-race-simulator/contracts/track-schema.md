# Contract: Track JSON Schema (Phase 1 design source for tracks/schema/track.schema.json)

```jsonc
{
  "id": "monza_short",
  "name": "Monza Short",
  "grid": { "width": 40, "height": 30, "tileSize": 128 },
  "tiles": [
    { "x": 0, "y": 0, "type": "straight", "rotation": 0 },
    { "x": 1, "y": 0, "type": "curve", "rotation": 90 }
  ],
  "checkpoints": [
    { "id": 0, "x": 0, "y": 64, "x2": 128, "y2": 64 }
  ],
  "startPositions": [
    { "x": 32, "y": 64, "angle": 0 }
  ]
}
```

## Field rules

- `id`: kebab/snake case, unique across `tracks/fixed/`, matches the filename stem.
- `grid.tileSize`: fixed at 128 for V1 (matches existing sprites) — not meant to vary per track.
- `tiles`: sparse list, only cells that are part of the track. Any `(x,y)` not listed is
  off-track (wall). No duplicate `(x,y)` pairs.
- `tiles[].type`: `"straight" | "curve"`. `rotation`: `0 | 90 | 180 | 270`, degrees clockwise —
  selects both the sprite orientation **and** the drivable sub-area used for collision (a
  straight's road band, or a curve's pivot corner — see `server/src/simulation/collision.ts` and
  research.md). Getting a curve's rotation wrong from its actual neighbors produces a tile whose
  visual connections don't match where cars can actually drive, which reads as the car getting
  stuck at that tile.
- `checkpoints`: ordered by `id` starting at 0. `id: 0` is also the start/finish line. Each entry
  is a world-space segment `(x,y)-(x2,y2)` a car must cross, in ascending `id` order, to count a
  lap when it re-crosses `id: 0`.
- `startPositions`: one entry per grid slot on the starting straight, ordered — car *N* connecting
  gets `startPositions[N % length]` (implementation detail, not part of the contract itself).

## Validation rules (enforced by `tracks/validate.ts`, shared by fixed tracks / editor / generator)

1. **Connectivity**: the `tiles` set forms a single connected component under 4-directional
   adjacency.
2. **Simple loop**: every tile has exactly 2 track-adjacent neighbors (no dead ends, no
   branching/intersections) — the tile graph is a single cycle.
3. **No overlap**: no duplicate `(x,y)` tile coordinates.
4. **Exactly one start/finish**: exactly one checkpoint with `id: 0`, and it lies on a tile that
   is part of the loop.
5. **Checkpoint coverage**: checkpoints, in `id` order, are reachable in sequence while walking
   the loop starting from `id: 0` (no checkpoint requires backtracking).
6. **At least one start position**, lying on/adjacent to the `id: 0` segment.

A track failing any rule is rejected: the fixed-tracks build step fails the build, the editor
refuses to export, and the generator discards the attempt and retries with a new seed.
