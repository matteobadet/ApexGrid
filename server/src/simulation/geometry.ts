import type { Tile, Vec2 } from "@f1track/shared";
import { isOnTrack } from "./collision.js";

function cross(o: Vec2, a: Vec2, b: Vec2): number {
  return (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
}

/** Standard orientation-based segment intersection test (p1-p2 vs p3-p4). */
export function segmentsIntersect(p1: Vec2, p2: Vec2, p3: Vec2, p4: Vec2): boolean {
  const d1 = cross(p3, p4, p1);
  const d2 = cross(p3, p4, p2);
  const d3 = cross(p1, p2, p3);
  const d4 = cross(p1, p2, p4);

  if (((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0))) {
    return true;
  }
  return false;
}

/**
 * Casts a short ray perpendicular to the car's heading, in tile-membership steps, to estimate
 * distance to the nearest off-track cell. Telemetry hint only (contracts/network-protocol.md),
 * not used for collision itself.
 */
export function probeWallDistance(
  position: Vec2,
  directionAngle: number,
  tileSize: number,
  trackTiles: Map<string, Tile>,
  step: number,
  maxRange: number,
): number {
  const dx = Math.cos(directionAngle);
  const dy = Math.sin(directionAngle);
  let distance = 0;
  while (distance < maxRange) {
    distance += step;
    const probe: Vec2 = { x: position.x + dx * distance, y: position.y + dy * distance };
    if (!isOnTrack(probe, tileSize, trackTiles)) {
      return distance;
    }
  }
  return maxRange;
}
