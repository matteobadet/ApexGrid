import { describe, expect, it } from "vitest";
import { validateTrack } from "@f1track/tracks";
import { generateTrack } from "./generateTrack.js";

describe("generateTrack", () => {
  it("produces a valid closed-loop track for a variety of seeds", () => {
    for (let seed = 0; seed < 30; seed++) {
      const track = generateTrack({ seed });
      const result = validateTrack(track);
      expect(result.errors).toEqual([]);
      expect(result.valid).toBe(true);
    }
  });

  it("is deterministic: the same seed always yields the same track", () => {
    const a = generateTrack({ seed: 12345 });
    const b = generateTrack({ seed: 12345 });
    expect(a.tiles).toEqual(b.tiles);
    expect(a.checkpoints).toEqual(b.checkpoints);
  });

  it("produces different tracks for different seeds (SC-006)", () => {
    const shapes = new Set<string>();
    for (let seed = 0; seed < 15; seed++) {
      const track = generateTrack({ seed });
      shapes.add(JSON.stringify([...track.tiles].sort((a, b) => a.x - b.x || a.y - b.y)));
    }
    expect(shapes.size).toBeGreaterThan(1);
  });

  it("gives up cleanly if given no attempts to work with", () => {
    expect(() => generateTrack({ seed: 1, maxAttempts: 0 })).toThrow(/after 0 attempts/);
  });
});
