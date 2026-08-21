import type { Track } from "@f1track/shared";
import { buildTrack, rotateToStraightStart, validateTrack } from "@f1track/tracks";
import { createRng, pick, randomInt, seedFromString } from "./rng.js";

type Direction = "N" | "S" | "E" | "W";

const DELTAS: Record<Direction, [number, number]> = {
  N: [0, -1],
  S: [0, 1],
  E: [1, 0],
  W: [-1, 0],
};
const OPPOSITE: Record<Direction, Direction> = { N: "S", S: "N", E: "W", W: "E" };
const ALL_DIRS: Direction[] = ["N", "S", "E", "W"];

const MIN_LEGS = 5;
const MAX_LEGS = 9;
const MIN_LEG_LENGTH = 2;
const MAX_LEG_LENGTH = 5;
const DEFAULT_MAX_ATTEMPTS = 200;

/**
 * Random walk of straight "corridor" legs (Isaac-style room/segment placement, adapted to a
 * single-width closed loop instead of a filled dungeon) — see specs/.../research.md. Returns
 * null if the walk self-intersects before it can be closed; the caller retries with a new seed.
 */
function attemptWalk(rng: () => number): string | null {
  const visited = new Set<string>(["0,0"]);
  let x = 0;
  let y = 0;
  let lastDir: Direction | null = null;
  let moves = "";

  const legCount = randomInt(rng, MIN_LEGS, MAX_LEGS);
  for (let leg = 0; leg < legCount; leg++) {
    const candidates = ALL_DIRS.filter((d) => lastDir === null || d !== OPPOSITE[lastDir]);
    const dir = pick(rng, candidates);
    const length = randomInt(rng, MIN_LEG_LENGTH, MAX_LEG_LENGTH);

    for (let step = 0; step < length; step++) {
      const [dx, dy] = DELTAS[dir];
      x += dx;
      y += dy;
      const key = `${x},${y}`;
      if (visited.has(key)) return null;
      visited.add(key);
      moves += dir;
    }
    lastDir = dir;
  }

  const closing = closeLoop(x, y, visited);
  return closing === null ? null : moves + closing;
}

/** Tries to route straight back to (0,0) from (x,y) without crossing any already-visited cell. */
function closeLoop(x: number, y: number, visited: Set<string>): string | null {
  for (const axisOrder of ["xy", "yx"] as const) {
    const trial = new Set(visited);
    let cx = x;
    let cy = y;
    let ok = true;
    let seq = "";

    const walkAxis = (getPos: () => number, applyDelta: (dir: Direction) => void, dirFor: (v: number) => Direction) => {
      if (!ok) return;
      const dir = dirFor(getPos());
      const steps = Math.abs(getPos());
      for (let i = 0; i < steps && ok; i++) {
        applyDelta(dir);
        const key = `${cx},${cy}`;
        if (cx === 0 && cy === 0) {
          seq += dir;
          continue;
        }
        if (trial.has(key)) {
          ok = false;
          break;
        }
        trial.add(key);
        seq += dir;
      }
    };

    const stepX = () => walkAxis(() => cx, (dir) => (cx += DELTAS[dir][0]), (v) => (v > 0 ? "W" : "E"));
    const stepY = () => walkAxis(() => cy, (dir) => (cy += DELTAS[dir][1]), (v) => (v > 0 ? "N" : "S"));

    if (axisOrder === "xy") {
      stepX();
      stepY();
    } else {
      stepY();
      stepX();
    }

    if (ok && cx === 0 && cy === 0 && seq.length > 0) return seq;
  }
  return null;
}

export interface GenerateTrackOptions {
  id?: string;
  name?: string;
  seed?: number | string;
  maxAttempts?: number;
}

/**
 * Generates a new, randomly-shaped closed-loop track, retrying with a derived seed whenever an
 * attempt self-intersects or fails validation (Constitution V — same validator as the fixed
 * tracks and the editor). Deterministic: the same seed always produces the same track.
 */
export function generateTrack(options: GenerateTrackOptions = {}): Track {
  const baseSeed =
    (typeof options.seed === "string" ? seedFromString(options.seed) : options.seed ?? Date.now()) >>> 0;
  const maxAttempts = options.maxAttempts ?? DEFAULT_MAX_ATTEMPTS;
  const id = options.id ?? `generated_${baseSeed.toString(16)}`;
  const name = options.name ?? `Circuit généré #${baseSeed.toString(16)}`;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const rng = createRng((baseSeed + attempt * 0x9e3779b1) >>> 0);
    const rawPath = attemptWalk(rng);
    if (!rawPath) continue;

    try {
      const path = rotateToStraightStart(rawPath);
      const track = buildTrack({ id, name, path });
      if (validateTrack(track).valid) return track;
    } catch {
      continue;
    }
  }

  throw new Error(`could not generate a valid track after ${maxAttempts} attempts (seed ${baseSeed})`);
}
