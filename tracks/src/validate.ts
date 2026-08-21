import type { Track } from "@f1track/shared";

export interface ValidationResult {
  valid: boolean;
  errors: string[];
}

function key(x: number, y: number): string {
  return `${x},${y}`;
}

const NEIGHBOR_OFFSETS: Array<[number, number]> = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

/**
 * Validates that a Track forms a single simple closed loop (no branching, no dead ends,
 * no overlapping tiles) with a consistent, reachable checkpoint sequence.
 * Shared by the fixed-track build, the editor export, and the procedural generator —
 * this is the single source of truth for "is this circuit playable" (Constitution §V).
 */
export function validateTrack(track: Track): ValidationResult {
  const errors: string[] = [];

  if (track.tiles.length < 4) {
    errors.push(`track has ${track.tiles.length} tiles, need at least 4 to form a loop`);
    return { valid: false, errors };
  }

  const tileByKey = new Map<string, (typeof track.tiles)[number]>();
  for (const tile of track.tiles) {
    const k = key(tile.x, tile.y);
    if (tileByKey.has(k)) {
      errors.push(`duplicate tile at (${tile.x},${tile.y})`);
      continue;
    }
    tileByKey.set(k, tile);
  }
  if (errors.length > 0) return { valid: false, errors };

  // Rule: every tile has exactly 2 track-adjacent neighbors (simple cycle, no branch/dead end).
  const neighborsOf = new Map<string, string[]>();
  for (const tile of track.tiles) {
    const k = key(tile.x, tile.y);
    const neighbors: string[] = [];
    for (const [dx, dy] of NEIGHBOR_OFFSETS) {
      const nk = key(tile.x + dx, tile.y + dy);
      if (tileByKey.has(nk)) neighbors.push(nk);
    }
    if (neighbors.length !== 2) {
      errors.push(
        `tile at (${tile.x},${tile.y}) has ${neighbors.length} track neighbors, expected exactly 2 (branch or dead end)`,
      );
    }
    neighborsOf.set(k, neighbors);
  }
  if (errors.length > 0) return { valid: false, errors };

  // Rule: connectivity — a connected graph where every node has degree 2 is a single cycle.
  const startKey = key(track.tiles[0].x, track.tiles[0].y);
  const visited = new Set<string>([startKey]);
  const stack = [startKey];
  while (stack.length > 0) {
    const current = stack.pop()!;
    for (const n of neighborsOf.get(current) ?? []) {
      if (!visited.has(n)) {
        visited.add(n);
        stack.push(n);
      }
    }
  }
  if (visited.size !== tileByKey.size) {
    errors.push(
      `track is not a single connected loop: reached ${visited.size} of ${tileByKey.size} tiles`,
    );
    return { valid: false, errors };
  }

  // Rule: checkpoint ids form a contiguous 0..n-1 sequence, exactly one id === 0.
  const sortedCheckpoints = [...track.checkpoints].sort((a, b) => a.id - b.id);
  const zeroCount = sortedCheckpoints.filter((c) => c.id === 0).length;
  if (zeroCount !== 1) {
    errors.push(`expected exactly one checkpoint with id 0 (start/finish), found ${zeroCount}`);
  }
  sortedCheckpoints.forEach((c, i) => {
    if (c.id !== i) errors.push(`checkpoint ids must be contiguous starting at 0, got ${c.id} at position ${i}`);
  });
  if (errors.length > 0) return { valid: false, errors };
  if (sortedCheckpoints.length < 1) {
    errors.push("track has no checkpoints");
    return { valid: false, errors };
  }

  const tileSize = track.grid.tileSize;
  function cellOfCheckpoint(cx: number, cy: number, cx2: number, cy2: number): string {
    const mx = (cx + cx2) / 2;
    const my = (cy + cy2) / 2;
    return key(Math.floor(mx / tileSize), Math.floor(my / tileSize));
  }

  const checkpointCells = sortedCheckpoints.map((c) => cellOfCheckpoint(c.x, c.y, c.x2, c.y2));
  checkpointCells.forEach((cell, i) => {
    if (!tileByKey.has(cell)) {
      errors.push(`checkpoint ${sortedCheckpoints[i].id} does not lie on a track tile`);
    }
  });
  if (errors.length > 0) return { valid: false, errors };

  // Walk the cycle from checkpoint 0's tile in both directions, keep whichever direction
  // visits the remaining checkpoints in ascending id order without backtracking.
  const zeroCell = checkpointCells[0];
  const [dirA, dirB] = neighborsOf.get(zeroCell) ?? [];
  const walkIndexOf = (firstStep: string | undefined): Map<string, number> | null => {
    if (!firstStep) return null;
    const order = new Map<string, number>([[zeroCell, 0]]);
    let prev = zeroCell;
    let current = firstStep;
    let idx = 1;
    while (current !== zeroCell) {
      order.set(current, idx++);
      const [n1, n2] = neighborsOf.get(current) ?? [];
      const next = n1 === prev ? n2 : n1;
      prev = current;
      current = next;
      if (idx > tileByKey.size + 1) return null; // safety guard, should not happen on a valid cycle
    }
    return order;
  };

  const orderA = walkIndexOf(dirA);
  const orderB = walkIndexOf(dirB);
  const sequenceIsMonotonic = (order: Map<string, number> | null): boolean => {
    if (!order) return false;
    let prevIdx = -1;
    for (const cell of checkpointCells) {
      const idx = order.get(cell);
      if (idx === undefined || idx < prevIdx) return false;
      prevIdx = idx;
    }
    return true;
  };

  if (!sequenceIsMonotonic(orderA) && !sequenceIsMonotonic(orderB)) {
    errors.push(
      "checkpoints are not reachable in ascending id order while walking the loop from checkpoint 0 (backtracking required)",
    );
  }
  if (errors.length > 0) return { valid: false, errors };

  // Rule: at least one start position, adjacent to (or on) the start/finish tile.
  if (track.startPositions.length < 1) {
    errors.push("track has no start positions");
    return { valid: false, errors };
  }
  const zeroTileXY = zeroCell.split(",").map(Number) as [number, number];
  for (const sp of track.startPositions) {
    const spTileX = Math.floor(sp.x / tileSize);
    const spTileY = Math.floor(sp.y / tileSize);
    const dist = Math.max(Math.abs(spTileX - zeroTileXY[0]), Math.abs(spTileY - zeroTileXY[1]));
    if (dist > 1) {
      errors.push(
        `start position (${sp.x},${sp.y}) is too far from the start/finish line (checkpoint 0)`,
      );
    }
  }

  return { valid: errors.length === 0, errors };
}
