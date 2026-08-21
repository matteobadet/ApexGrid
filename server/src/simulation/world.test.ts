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
  startPositions: [{ x: 64, y: 64, angle: 0 }],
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
