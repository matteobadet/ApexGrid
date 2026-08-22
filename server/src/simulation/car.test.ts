import { describe, expect, it } from "vitest";
import type { Tile } from "@f1track/shared";
import { createCar, stepCar } from "./car.js";

const TILE_SIZE = 128;
const OPEN_TILE = new Map<string, Tile>([["0,0", { x: 0, y: 0, type: "straight", rotation: 0 }]]);
// A long straight corridor (world x: 0..640) — enough runway to accelerate, then still have
// room left to brake, without a wall collision confounding the acceleration math being tested.
const LONG_CORRIDOR = new Map<string, Tile>(
  [0, 1, 2, 3, 4].map((x) => [`${x},0`, { x, y: 0, type: "straight", rotation: 0 }]),
);

describe("stepCar acceleration", () => {
  it("is positive while accelerating from a stop", () => {
    const car = createCar("c1", "Test", { x: 64, y: 64, angle: 0 }, 4);
    car.throttle = 1;
    stepCar(car, 1 / 30, TILE_SIZE, LONG_CORRIDOR);
    expect(car.acceleration).toBeGreaterThan(0);
  });

  it("is negative while braking from speed", () => {
    const car = createCar("c1", "Test", { x: 64, y: 64, angle: 0 }, 4);
    car.throttle = 1;
    for (let i = 0; i < 10; i++) stepCar(car, 1 / 30, TILE_SIZE, LONG_CORRIDOR);
    expect(car.speed).toBeGreaterThan(0);

    car.throttle = 0;
    car.brake = 1;
    stepCar(car, 1 / 30, TILE_SIZE, LONG_CORRIDOR);
    expect(car.acceleration).toBeLessThan(0);
  });

  it("is zero while coasting at a steady speed (no friction, Constitution IV)", () => {
    const car = createCar("c1", "Test", { x: 64, y: 64, angle: 0 }, 4);
    car.throttle = 1;
    stepCar(car, 1 / 30, TILE_SIZE, LONG_CORRIDOR);
    car.throttle = 0;
    stepCar(car, 1 / 30, TILE_SIZE, LONG_CORRIDOR);
    expect(car.acceleration).toBe(0);
  });

  it("is sharply negative on the tick a wall collision zeroes the speed", () => {
    const car = createCar("c1", "Test", { x: 64, y: 64, angle: 0 }, 4);
    car.throttle = 1;
    let sawImpact = false;
    for (let i = 0; i < 60 && !sawImpact; i++) {
      const speedBefore = car.speed;
      stepCar(car, 1 / 30, TILE_SIZE, OPEN_TILE);
      if (speedBefore > 0 && car.speed === 0) {
        sawImpact = true;
        expect(car.acceleration).toBeLessThan(0);
      }
    }
    expect(sawImpact).toBe(true);
  });
});
