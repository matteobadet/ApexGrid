import { describe, expect, it } from "vitest";
import type { Track } from "@f1track/shared";
import { World } from "./world.js";
import { loadTrack } from "./track.js";

// A minimal 2x2 loop with a single checkpoint (it doubles as the start/finish line) — the
// smallest track the editor can export. Regression test for a bug where a car's initial
// nextCheckpointIndex (hardcoded to 1) was out of bounds whenever a track had only 1 checkpoint,
// crashing the tick loop on the very first tick.
const SINGLE_CHECKPOINT_TRACK: Track = {
  id: "single_checkpoint",
  name: "Single Checkpoint",
  grid: { width: 2, height: 2, tileSize: 128 },
  tiles: [
    { x: 0, y: 0, type: "straight", rotation: 0 },
    { x: 1, y: 0, type: "curve", rotation: 90 },
    { x: 1, y: 1, type: "curve", rotation: 180 },
    { x: 0, y: 1, type: "curve", rotation: 270 },
  ],
  checkpoints: [{ id: 0, x: 64, y: 0, x2: 64, y2: 128 }],
  startPosition: { x: 64, y: 64, angle: 0 },
};

describe("World with a single-checkpoint track", () => {
  it("does not crash ticking a car whose only checkpoint is the start/finish line", () => {
    const world = new World(loadTrack(SINGLE_CHECKPOINT_TRACK));
    const car = world.addCar("car_1", "Solo");
    world.applyInput(car.carId, 1, 0, 0); // full throttle, no steer

    expect(() => {
      for (let i = 0; i < 60; i++) world.tickOnce();
    }).not.toThrow();
    expect(car.nextCheckpointIndex).toBe(0);
  });
});

describe("buildTelemetryFor wall-distance sensors", () => {
  it("reports 5 independent directional distances and the car's current acceleration", () => {
    const world = new World(loadTrack(SINGLE_CHECKPOINT_TRACK));
    const car = world.addCar("car_1", "Solo");
    world.applyInput(car.carId, 1, 0, 0);
    world.tickOnce();

    const telemetry = world.buildTelemetryFor(car.carId)!;
    const { distanceAhead, distanceAheadLeft, distanceAheadRight, distanceLeft, distanceRight } = telemetry.you;

    for (const distance of [distanceAhead, distanceAheadLeft, distanceAheadRight, distanceLeft, distanceRight]) {
      expect(distance).toBeGreaterThanOrEqual(0);
    }
    // Not every direction can be identical on a real track — this would only happen if the
    // probe angles collapsed into one (a regression in how they're derived from car.angle).
    const distinctValues = new Set([distanceAhead, distanceAheadLeft, distanceAheadRight, distanceLeft, distanceRight]);
    expect(distinctValues.size).toBeGreaterThan(1);

    expect(telemetry.you.acceleration).toBe(car.acceleration);
  });
});

describe("admin race controls", () => {
  it("pauseRace freezes the car in place and stops the tick counter", () => {
    const world = new World(loadTrack(SINGLE_CHECKPOINT_TRACK));
    const car = world.addCar("car_1", "Solo");
    world.applyInput(car.carId, 1, 0, 0);
    world.tickOnce();
    const frozenPosition = { ...car.position };
    const frozenTick = world.tick;

    world.pauseRace();
    expect(world.raceState).toBe("paused");
    for (let i = 0; i < 10; i++) world.tickOnce();

    expect(car.position).toEqual(frozenPosition);
    expect(world.tick).toBe(frozenTick);
  });

  it("launch resumes a paused race", () => {
    const world = new World(loadTrack(SINGLE_CHECKPOINT_TRACK));
    const car = world.addCar("car_1", "Solo");
    world.applyInput(car.carId, 1, 0, 0);
    world.pauseRace();
    world.tickOnce();
    const frozenPosition = { ...car.position };

    world.launch();
    expect(world.raceState).toBe("running");
    world.tickOnce();

    expect(car.position).not.toEqual(frozenPosition);
  });

  it("stopRace resets every car to the grid and waits for the next launch", () => {
    const world = new World(loadTrack(SINGLE_CHECKPOINT_TRACK));
    const car = world.addCar("car_1", "Solo");
    world.applyInput(car.carId, 1, 0, 0);
    for (let i = 0; i < 30; i++) world.tickOnce();
    expect(car.position).not.toEqual({ x: 64, y: 64 });

    world.stopRace();

    expect(world.raceState).toBe("waiting");
    expect(car.position).toEqual({ x: 64, y: 64 });
    expect(car.lap).toBe(0);
    expect(car.speed).toBe(0);
  });

  it("selectTrack swaps the active track and resets connected cars onto its grid", () => {
    const world = new World(loadTrack(SINGLE_CHECKPOINT_TRACK));
    const car = world.addCar("car_1", "Solo");
    world.applyInput(car.carId, 1, 0, 0);
    for (let i = 0; i < 30; i++) world.tickOnce();

    const otherTrack: Track = {
      ...SINGLE_CHECKPOINT_TRACK,
      id: "other",
      name: "Other",
      startPosition: { x: 192, y: 64, angle: 0 }, // a different (still valid) start cell
    };
    world.selectTrack(loadTrack(otherTrack));

    expect(world.track.id).toBe("other");
    expect(world.raceState).toBe("waiting");
    expect(car.position).toEqual({ x: 192, y: 64 });
  });
});
