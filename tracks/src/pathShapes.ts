/**
 * Small helpers for authoring fixed-track sources as a sequence of grid moves rather than a
 * raw tile list. Not part of the runtime game — this is an authoring-time convenience used to
 * hand-design the 20 fixed tracks (see generateFixedSources.ts), distinct from the procedural
 * generator in generator/ (volet 3), which produces new tracks at runtime.
 */

export type Direction = "N" | "S" | "E" | "W";

/** A simple rectangular ring (like a stadium oval), W x H tiles. Requires W,H >= 2. */
export function rectangleRing(width: number, height: number): string {
  if (width < 2 || height < 2) throw new Error("rectangleRing requires width,height >= 2");
  return "E".repeat(width - 1) + "S".repeat(height - 1) + "W".repeat(width - 1) + "N".repeat(height - 1);
}

/**
 * An L-shaped ring: an A x B bounding box with a C x D notch removed from its top-right corner.
 * Requires 1 <= C <= A-2 and 1 <= D <= B-2 so every remaining edge stays at least 1 tile long.
 */
export function lShape(a: number, b: number, c: number, d: number): string {
  if (c < 1 || c > a - 2 || d < 1 || d > b - 2) {
    throw new Error(`lShape(${a},${b},${c},${d}) notch must satisfy 1<=c<=a-2 and 1<=d<=b-2`);
  }
  return (
    "E".repeat(a - 1 - c) +
    "S".repeat(d) +
    "E".repeat(c) +
    "S".repeat(b - 1 - d) +
    "W".repeat(a - 1) +
    "N".repeat(b - 1)
  );
}

export function mirrorHorizontal(moves: string): string {
  return moves.replace(/[EW]/g, (m) => (m === "E" ? "W" : "E"));
}

export function mirrorVertical(moves: string): string {
  return moves.replace(/[NS]/g, (m) => (m === "N" ? "S" : "N"));
}

/**
 * Rotates a closed loop's move sequence so it starts partway along a straight run instead of
 * at a corner — the start/finish line must sit on a straight tile (see build.ts).
 */
export function rotateToStraightStart(moves: string): string {
  const n = moves.length;
  for (let i = 0; i < n; i++) {
    if (moves[i] === moves[(i - 1 + n) % n]) {
      return moves.slice(i) + moves.slice(0, i);
    }
  }
  throw new Error("no straight run (two consecutive equal moves) found to place the start/finish line");
}
