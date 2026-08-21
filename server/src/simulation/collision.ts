import type { Vec2 } from "@f1track/shared";
import { tileKey } from "./track.js";

/**
 * Collision is resolved at grid-cell granularity: a car stays on track as long as its center
 * falls inside a tile flagged as track, ignoring the precise curve shape drawn inside a tile
 * (Constitution IV — physique volontairement simplifiée; see specs/.../research.md).
 */
export function isOnTrack(pos: Vec2, tileSize: number, trackTiles: Set<string>): boolean {
  const tx = Math.floor(pos.x / tileSize);
  const ty = Math.floor(pos.y / tileSize);
  return trackTiles.has(tileKey(tx, ty));
}

export interface CollisionResolution {
  position: Vec2;
  /** True if the car's forward motion was fully blocked (should also zero out speed). */
  blocked: boolean;
}

/**
 * A car never crosses a wall (FR-008/SC-008): if the candidate position leaves the track, try
 * sliding along one axis first (so a car grazing a wall at an angle doesn't stop dead), and
 * only fully block movement if neither axis keeps it on track.
 */
export function resolveWallCollision(
  prevPos: Vec2,
  candidatePos: Vec2,
  tileSize: number,
  trackTiles: Set<string>,
): CollisionResolution {
  if (isOnTrack(candidatePos, tileSize, trackTiles)) {
    return { position: candidatePos, blocked: false };
  }

  // A slide only counts if it actually moves the car — sliding along an axis the car didn't
  // move on to begin with is a no-op that must not be mistaken for "unblocked".
  const slideX: Vec2 = { x: candidatePos.x, y: prevPos.y };
  if (slideX.x !== prevPos.x && isOnTrack(slideX, tileSize, trackTiles)) {
    return { position: slideX, blocked: false };
  }

  const slideY: Vec2 = { x: prevPos.x, y: candidatePos.y };
  if (slideY.y !== prevPos.y && isOnTrack(slideY, tileSize, trackTiles)) {
    return { position: slideY, blocked: false };
  }

  return { position: prevPos, blocked: true };
}
