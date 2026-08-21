import { describe, expect, it } from "vitest";
import type { Tile } from "@f1track/shared";
import { isOnTrack, resolveWallCollision } from "./collision.js";
import { createCar, stepCar } from "./car.js";

const TILE_SIZE = 128;
// A single straight track tile at (0,0): world x/y in [0,128), drivable band y in [24,104].
const SINGLE_TILE = new Map<string, Tile>([["0,0", { x: 0, y: 0, type: "straight", rotation: 0 }]]);

describe("isOnTrack", () => {
  it("is true inside the tile and false just outside it", () => {
    expect(isOnTrack({ x: 64, y: 64 }, TILE_SIZE, SINGLE_TILE)).toBe(true);
    expect(isOnTrack({ x: 130, y: 64 }, TILE_SIZE, SINGLE_TILE)).toBe(false);
  });

  it("treats the painted kerb margin of a straight tile as off-track, not just the cell edge", () => {
    expect(isOnTrack({ x: 64, y: 10 }, TILE_SIZE, SINGLE_TILE)).toBe(false); // in the kerb band
    expect(isOnTrack({ x: 64, y: 24 }, TILE_SIZE, SINGLE_TILE)).toBe(true); // right at the road's inner edge
  });

  it("treats a curve tile as a quarter-annulus around its pivot corner, not the full cell", () => {
    const curveTile = new Map<string, import("@f1track/shared").Tile>([
      ["0,0", { x: 0, y: 0, type: "curve", rotation: 0 }], // pivot at the tile's top-left corner
    ]);
    expect(isOnTrack({ x: 5, y: 5 }, TILE_SIZE, curveTile)).toBe(false); // inside the inner cutout
    expect(isOnTrack({ x: 127, y: 127 }, TILE_SIZE, curveTile)).toBe(false); // beyond the outer edge
    expect(isOnTrack({ x: 0, y: 64 }, TILE_SIZE, curveTile)).toBe(true); // mid-band, on the road
    expect(isOnTrack({ x: 64, y: 64 }, TILE_SIZE, curveTile)).toBe(true); // tile center is always drivable
  });
});

describe("resolveWallCollision", () => {
  it("stops a car dead against a wall with no lateral escape (SC-008)", () => {
    const prev = { x: 100, y: 64 };
    const candidate = { x: 140, y: 64 }; // straight into the wall on the right, and slideY also off-track
    const result = resolveWallCollision(prev, candidate, TILE_SIZE, SINGLE_TILE);
    expect(result.blocked).toBe(true);
    expect(result.position).toEqual(prev);
  });

  it("lets a car through when the candidate position stays on track", () => {
    const prev = { x: 64, y: 64 };
    const candidate = { x: 70, y: 64 };
    const result = resolveWallCollision(prev, candidate, TILE_SIZE, SINGLE_TILE);
    expect(result.blocked).toBe(false);
    expect(result.position).toEqual(candidate);
  });
});

describe("stepCar full-throttle into a wall", () => {
  it("never leaves the track tile, however long throttle is held (SC-008)", () => {
    const car = createCar("car_1", "Wall Tester", { x: 64, y: 64, angle: 0 }, 4); // facing +x, straight at the wall
    car.throttle = 1;

    for (let i = 0; i < 300; i++) {
      stepCar(car, 1 / 30, TILE_SIZE, SINGLE_TILE);
      expect(isOnTrack(car.position, TILE_SIZE, SINGLE_TILE)).toBe(true);
    }
    expect(car.speed).toBe(0);
  });
});
