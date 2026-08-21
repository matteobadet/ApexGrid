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

  it("rejects a start/finish placed on a corner", () => {
    // Raw rectangleRing() output starts at a corner (E then, eventually, N) — not rotated.
    expect(() => buildTrack({ id: "bad", name: "Bad", path: rectangleRing(6, 4) })).toThrow(
      /straight run/,
    );
  });
});
