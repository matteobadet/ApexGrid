import type { Checkpoint, StartPosition, Tile, Track } from "@f1track/shared";
import type { Direction } from "./pathShapes.js";

export interface TrackSource {
  id: string;
  name: string;
  /** Sequence of N/E/S/W moves forming a closed, non-self-intersecting loop starting at (0,0). */
  path: string;
  tileSize?: number;
  /** Roughly how many checkpoints to place around the loop (including the start/finish line). */
  checkpointCount?: number;
}

interface Cell {
  x: number;
  y: number;
}

const DELTAS: Record<Direction, Cell> = {
  N: { x: 0, y: -1 },
  S: { x: 0, y: 1 },
  E: { x: 1, y: 0 },
  W: { x: -1, y: 0 },
};

// Curve rotation = which corner of the tile the road's pivot hugs (see server/simulation/
// collision.ts curvePivot): 0=top-left (reaches the N and W edges), 90=top-right (N,E),
// 180=bottom-right (S,E), 270=bottom-left (S,W). Must stay in sync with that function and with
// the curve sprite's art (client/public/sprites/virage2.png).
const OPEN_DIRS_TO_ROTATION: Record<string, 0 | 90 | 180 | 270> = {
  "E,W": 0, // straight, horizontal
  "N,S": 90, // straight, vertical
  "N,W": 0, // curve, pivot top-left
  "E,N": 90, // curve, pivot top-right
  "E,S": 180, // curve, pivot bottom-right
  "S,W": 270, // curve, pivot bottom-left
};

function opposite(dir: Direction): Direction {
  return { N: "S", S: "N", E: "W", W: "E" }[dir] as Direction;
}

function walkPath(path: string): Cell[] {
  const cells: Cell[] = [{ x: 0, y: 0 }];
  let cur: Cell = { x: 0, y: 0 };
  for (const ch of path) {
    const delta = DELTAS[ch as Direction];
    if (!delta) throw new Error(`invalid move '${ch}' in path`);
    cur = { x: cur.x + delta.x, y: cur.y + delta.y };
    cells.push({ ...cur });
  }
  const first = cells[0];
  const last = cells[cells.length - 1];
  if (last.x !== first.x || last.y !== first.y) {
    throw new Error(`path does not close: ends at (${last.x},${last.y}), expected (0,0)`);
  }

  const loopCells = cells.slice(0, -1);
  const seen = new Set<string>();
  for (const cell of loopCells) {
    const key = `${cell.x},${cell.y}`;
    if (seen.has(key)) throw new Error(`path self-intersects at (${cell.x},${cell.y})`);
    seen.add(key);
  }
  return loopCells;
}

function directionBetween(from: Cell, to: Cell): Direction {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  if (dx === 1 && dy === 0) return "E";
  if (dx === -1 && dy === 0) return "W";
  if (dx === 0 && dy === 1) return "S";
  if (dx === 0 && dy === -1) return "N";
  throw new Error(`cells (${from.x},${from.y}) and (${to.x},${to.y}) are not grid-adjacent`);
}

export function buildTrack(source: TrackSource): Track {
  const tileSize = source.tileSize ?? 128;
  const cells = walkPath(source.path);
  const n = cells.length;

  const minX = Math.min(...cells.map((c) => c.x));
  const minY = Math.min(...cells.map((c) => c.y));
  const normalized = cells.map((c) => ({ x: c.x - minX, y: c.y - minY }));

  const incomingDir = (i: number): Direction => directionBetween(normalized[(i - 1 + n) % n], normalized[i]);
  const outgoingDir = (i: number): Direction => directionBetween(normalized[i], normalized[(i + 1) % n]);

  if (incomingDir(0) !== outgoingDir(0)) {
    throw new Error(
      `track "${source.id}": start/finish (cell 0) must sit on a straight run — use rotateToStraightStart()`,
    );
  }

  const tiles: Tile[] = normalized.map((cell, i) => {
    const inDir = incomingDir(i);
    const outDir = outgoingDir(i);
    const isStraight = inDir === outDir;
    const openDirs = [opposite(inDir), outDir].sort().join(",");
    const rotation = OPEN_DIRS_TO_ROTATION[openDirs];
    if (rotation === undefined) throw new Error(`no rotation mapping for open dirs "${openDirs}"`);
    return { x: cell.x, y: cell.y, type: isStraight ? "straight" : "curve", rotation };
  });

  const width = Math.max(...normalized.map((c) => c.x)) + 1;
  const height = Math.max(...normalized.map((c) => c.y)) + 1;

  const desired = source.checkpointCount ?? 8;
  const count = Math.max(2, Math.min(desired, Math.floor(n / 3)));
  const spacing = Math.floor(n / count);

  // A checkpoint's line is a straight cut across the tile, based on the direction of travel at
  // that point. That only reliably intersects a car's actual path if the tile is a straight —
  // a curve tile's drivable area is a quarter-annulus, and a car that isn't aiming for this
  // exact point (e.g. a wall-following script, see examples/) can follow the curve without ever
  // crossing a straight-line cut placed assuming linear travel. So every checkpoint — not just
  // id 0 — is snapped forward to the next straight tile. See research.md.
  const isStraightAt = (i: number): boolean => incomingDir(i % n) === outgoingDir(i % n);

  const checkpoints: Checkpoint[] = [];
  let previousIdx = -1;
  for (let id = 0; id < count; id++) {
    let idx = id === 0 ? 0 : Math.max(id * spacing, previousIdx + 1);
    while (!isStraightAt(idx)) {
      idx++;
      if (idx - id * spacing > n) {
        throw new Error(`track "${source.id}": no straight tile available to place checkpoint ${id}`);
      }
    }
    previousIdx = idx;

    const wrapped = idx % n;
    const cell = normalized[wrapped];
    const out = outgoingDir(wrapped);
    const wx = cell.x * tileSize;
    const wy = cell.y * tileSize;
    const checkpoint: Checkpoint =
      out === "E" || out === "W"
        ? { id, x: wx + tileSize / 2, y: wy, x2: wx + tileSize / 2, y2: wy + tileSize }
        : { id, x: wx, y: wy + tileSize / 2, x2: wx + tileSize, y2: wy + tileSize / 2 };
    checkpoints.push(checkpoint);
  }

  const startAngleOf = (dir: Direction): number =>
    ({ E: 0, S: Math.PI / 2, W: Math.PI, N: -Math.PI / 2 })[dir];

  // Every car starts at the exact same spot (cell 0, on the start/finish line) — no staggered
  // grid; see specs/.../research.md for why a shared start was chosen over per-car slots.
  const startCell0 = normalized[0];
  const angle = startAngleOf(outgoingDir(0));
  const startPosition: StartPosition = {
    x: startCell0.x * tileSize + tileSize / 2,
    y: startCell0.y * tileSize + tileSize / 2,
    angle,
  };

  return {
    id: source.id,
    name: source.name,
    grid: { width, height, tileSize },
    tiles,
    checkpoints,
    startPosition,
  };
}
