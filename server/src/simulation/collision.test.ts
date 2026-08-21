import { describe, expect, it } from "vitest";
import { isOnTrack, resolveWallCollision } from "./collision.js";
import { createCar, stepCar } from "./car.js";

const TILE_SIZE = 128;
// A single track tile at (0,0): world x/y in [0,128).
const SINGLE_TILE = new Set(["0,0"]);

describe("isOnTrack", () => {
  it("is true inside the tile and false just outside it", () => {
    expect(isOnTrack({ x: 64, y: 64 }, TILE_SIZE, SINGLE_TILE)).toBe(true);
    expect(isOnTrack({ x: 130, y: 64 }, TILE_SIZE, SINGLE_TILE)).toBe(false);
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
