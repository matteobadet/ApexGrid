import { describe, expect, it } from "vitest";
import { buildTrack } from "./build.js";
import { validateTrack } from "./validate.js";
import { lShape, rectangleRing, rotateToStraightStart } from "./pathShapes.js";

describe("buildTrack", () => {
  it("builds a valid track from a rectangle ring", () => {
    const track = buildTrack({
      id: "test_rect",
      name: "Test Rect",
      path: rotateToStraightStart(rectangleRing(6, 4)),
    });
    expect(validateTrack(track).valid).toBe(true);
    expect(track.grid.width).toBe(6);
    expect(track.grid.height).toBe(4);
    expect(track.tiles.length).toBe(2 * 6 + 2 * 4 - 4); // perimeter of a 6x4 rectangle
  });

  it("builds a valid track from an L-shape", () => {
    const track = buildTrack({
      id: "test_l",
      name: "Test L",
      path: rotateToStraightStart(lShape(8, 6, 3, 2)),
    });
    const result = validateTrack(track);
    expect(result.errors).toEqual([]);
    expect(result.valid).toBe(true);
  });

  it("rejects a path that doesn't close", () => {
    expect(() => buildTrack({ id: "bad", name: "Bad", path: "EEE" })).toThrow(/does not close/);
  });

  it("rejects a self-intersecting path", () => {
    // A closed 2x2 loop traced twice: closes properly at (0,0), but revisits every cell.
    expect(() => buildTrack({ id: "bad", name: "Bad", path: "ESWNESWN" })).toThrow(/self-intersects/);
  });

  it("never places a checkpoint on a curve tile (a car following the corridor without aiming for a specific point can miss a straight-line cut through an annulus)", () => {
    const track = buildTrack({
      id: "test_l_checkpoints",
      name: "Test L Checkpoints",
      path: rotateToStraightStart(lShape(8, 6, 3, 2)),
      checkpointCount: 8,
    });
    const tileSize = track.grid.tileSize;
    const tileAt = (x: number, y: number) => track.tiles.find((t) => t.x === x && t.y === y);

    // This specific shape/checkpointCount combination is known to naturally land at least one
    // naive checkpoint index on a curve tile — the regression this test guards against.
    expect(track.tiles.some((t) => t.type === "curve")).toBe(true);

    for (const cp of track.checkpoints) {
      const midX = (cp.x + cp.x2) / 2;
      const midY = (cp.y + cp.y2) / 2;
      const tile = tileAt(Math.floor(midX / tileSize), Math.floor(midY / tileSize));
      expect(tile?.type).toBe("straight");
    }
    expect(validateTrack(track).valid).toBe(true);
  });

  it("rejects a start/finish placed on a corner", () => {
    // Raw rectangleRing() output starts at a corner (E then, eventually, N) — not rotated.
    expect(() => buildTrack({ id: "bad", name: "Bad", path: rectangleRing(6, 4) })).toThrow(
      /straight run/,
    );
  });
});
