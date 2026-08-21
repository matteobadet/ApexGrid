import type { Rotation, Tile, Vec2 } from "@f1track/shared";
import { tileKey } from "./track.js";

/**
 * Distance (px) from a tile's edge that's off-track (kerb) — must match the sprite art exactly:
 * straight tiles have an 80px-wide drivable band centered in a 128px tile (24px kerb each side),
 * and curve tiles are a quarter-annulus with inner radius 24 / outer radius (tileSize - 24), so
 * the two connect seamlessly at tile boundaries. See client/public/sprites/ and research.md.
 */
const ROAD_MARGIN = 24;

/** The corner each curve rotation sweeps around (see contracts/track-schema.md tile rotation). */
function curvePivot(rotation: Rotation, tileSize: number): Vec2 {
  switch (rotation) {
    case 0:
      return { x: 0, y: 0 };
    case 90:
      return { x: tileSize, y: 0 };
    case 180:
      return { x: tileSize, y: tileSize };
    case 270:
      return { x: 0, y: tileSize };
  }
}

/** Is a point local to its tile (0..tileSize) actually on the painted road, not the kerb/grass? */
function isWithinDrivableArea(localX: number, localY: number, tile: Tile, tileSize: number): boolean {
  if (tile.type === "straight") {
    return tile.rotation === 0 || tile.rotation === 180
      ? localY >= ROAD_MARGIN && localY <= tileSize - ROAD_MARGIN
      : localX >= ROAD_MARGIN && localX <= tileSize - ROAD_MARGIN;
  }
  const pivot = curvePivot(tile.rotation, tileSize);
  const dist = Math.hypot(localX - pivot.x, localY - pivot.y);
  return dist >= ROAD_MARGIN && dist <= tileSize - ROAD_MARGIN;
}

/**
 * A car stays on track only where the tile's art actually draws road — not just anywhere inside
 * a track-flagged cell. This is what makes the painted kerb/grass genuinely act as a wall
 * (FR-008), rather than being purely decorative.
 */
export function isOnTrack(pos: Vec2, tileSize: number, trackTiles: Map<string, Tile>): boolean {
  const tx = Math.floor(pos.x / tileSize);
  const ty = Math.floor(pos.y / tileSize);
  const tile = trackTiles.get(tileKey(tx, ty));
  if (!tile) return false;
  const localX = pos.x - tx * tileSize;
  const localY = pos.y - ty * tileSize;
  return isWithinDrivableArea(localX, localY, tile, tileSize);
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
  trackTiles: Map<string, Tile>,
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
