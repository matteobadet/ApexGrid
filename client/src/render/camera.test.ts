import { describe, expect, it } from "vitest";
import { fitCamera, screenToWorld, worldToScreen } from "./camera.js";

describe("fitCamera", () => {
  it("centers the grid and scales to the limiting dimension", () => {
    const camera = fitCamera({ width: 6, height: 4, tileSize: 128 }, 800, 450);
    expect(camera.scale).toBeCloseTo(0.835, 2);
    expect(camera.offsetX).toBeCloseTo(79.375, 2);
    expect(camera.offsetY).toBeCloseTo(11.25, 2);
  });
});

describe("worldToScreen / screenToWorld", () => {
  it("are inverses of each other", () => {
    const camera = fitCamera({ width: 6, height: 4, tileSize: 128 }, 800, 450);
    const world = { x: 200, y: 300 };
    const screen = worldToScreen(camera, world.x, world.y);
    const back = screenToWorld(camera, screen.x, screen.y);
    expect(back.x).toBeCloseTo(world.x, 6);
    expect(back.y).toBeCloseTo(world.y, 6);
  });
});
