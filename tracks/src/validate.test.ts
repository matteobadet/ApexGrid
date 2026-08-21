import { describe, expect, it } from "vitest";
import type { Track } from "@f1track/shared";
import { validateTrack } from "./validate.js";

const TILE_SIZE = 128;

function baseTrack(overrides: Partial<Track> = {}): Track {
  return {
    id: "test",
    name: "Test",
    grid: { width: 4, height: 4, tileSize: TILE_SIZE },
    tiles: [
      { x: 0, y: 0, type: "curve", rotation: 0 },
      { x: 1, y: 0, type: "curve", rotation: 90 },
      { x: 1, y: 1, type: "curve", rotation: 180 },
      { x: 0, y: 1, type: "curve", rotation: 270 },
    ],
    checkpoints: [
      { id: 0, x: 0, y: 64, x2: 128, y2: 64 },
      { id: 1, x: 128, y: 192, x2: 256, y2: 192 },
    ],
    startPositions: [{ x: 64, y: 64, angle: 0 }],
    ...overrides,
  };
}

describe("validateTrack", () => {
  it("accepts a simple closed loop with ordered checkpoints", () => {
    const result = validateTrack(baseTrack());
    expect(result.errors).toEqual([]);
    expect(result.valid).toBe(true);
  });

  it("rejects a track with a branch (degree != 2)", () => {
    const track = baseTrack();
    track.tiles.push({ x: 2, y: 0, type: "straight", rotation: 0 });
    const result = validateTrack(track);
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.includes("track neighbors"))).toBe(true);
  });

  it("rejects a track with duplicate/overlapping tiles", () => {
    const track = baseTrack();
    track.tiles.push({ x: 0, y: 0, type: "straight", rotation: 0 });
    const result = validateTrack(track);
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.includes("duplicate tile"))).toBe(true);
  });

  it("rejects a track missing the start/finish checkpoint", () => {
    const track = baseTrack({
      checkpoints: [{ id: 0, x: 128, y: 192, x2: 256, y2: 192 }].map((c) => ({ ...c, id: 1 })),
    });
    const result = validateTrack(track);
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.includes("checkpoint with id 0"))).toBe(true);
  });

  it("rejects checkpoints whose id order matches neither loop direction", () => {
    // Geometric order around the loop from tile (0,0) is (1,0) -> (1,1) -> (0,1) (or its
    // reverse). Requesting ids in the order (1,1) -> (1,0) -> (0,1) matches neither.
    const track = baseTrack({
      checkpoints: [
        { id: 0, x: 0, y: 64, x2: 128, y2: 64 }, // tile (0,0)
        { id: 1, x: 128, y: 192, x2: 256, y2: 192 }, // tile (1,1)
        { id: 2, x: 128, y: 0, x2: 256, y2: 0 }, // tile (1,0)
        { id: 3, x: 0, y: 192, x2: 128, y2: 192 }, // tile (0,1)
      ],
    });
    const result = validateTrack(track);
    expect(result.valid).toBe(false);
  });

  it("rejects a track with too few tiles to form a loop", () => {
    const track = baseTrack({ tiles: [{ x: 0, y: 0, type: "straight", rotation: 0 }] });
    const result = validateTrack(track);
    expect(result.valid).toBe(false);
  });
});
