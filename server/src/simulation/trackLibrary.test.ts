import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { Track } from "@f1track/shared";
import { TrackLibrary } from "./trackLibrary.js";

const VALID_TRACK: Track = {
  id: "custom_loop",
  name: "Custom Loop",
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

describe("TrackLibrary", () => {
  let fixedDir: string;
  let importedDir: string;
  let library: TrackLibrary;

  beforeEach(() => {
    fixedDir = mkdtempSync(join(tmpdir(), "f1track-fixed-"));
    importedDir = join(fixedDir, "..", "imported-" + Math.random().toString(36).slice(2));
    writeFileSync(join(fixedDir, "sprint_oval.json"), JSON.stringify({ ...VALID_TRACK, id: "sprint_oval", name: "Sprint Oval" }));
    library = new TrackLibrary(fixedDir, importedDir);
  });

  afterEach(() => {
    rmSync(fixedDir, { recursive: true, force: true });
    rmSync(importedDir, { recursive: true, force: true });
  });

  it("lists fixed tracks", () => {
    expect(library.list()).toEqual([{ id: "sprint_oval", name: "Sprint Oval" }]);
  });

  it("imports a valid track, lists it, and can load it back", () => {
    library.import(VALID_TRACK, JSON.stringify(VALID_TRACK).length);
    expect(library.list()).toContainEqual({ id: "custom_loop", name: "Custom Loop" });
    expect(library.loadById("custom_loop").track.name).toBe("Custom Loop");
  });

  it("rejects an oversized upload", () => {
    expect(() => library.import(VALID_TRACK, 10_000_000)).toThrow(/too large/);
  });

  it("rejects an id with unsafe characters (path traversal guard)", () => {
    const bad = { ...VALID_TRACK, id: "../../etc/passwd" };
    expect(() => library.import(bad, JSON.stringify(bad).length)).toThrow(/invalid track id/);
  });

  it("refuses to clobber an existing track id", () => {
    const clash = { ...VALID_TRACK, id: "sprint_oval" };
    expect(() => library.import(clash, JSON.stringify(clash).length)).toThrow(/already exists/);
  });

  it("rejects a track that fails the closed-loop validator", () => {
    const broken: Track = { ...VALID_TRACK, id: "broken", tiles: VALID_TRACK.tiles.slice(0, 2) };
    expect(() => library.import(broken, JSON.stringify(broken).length)).toThrow(/invalid track/);
  });

  it("throws for an unknown track id", () => {
    expect(() => library.loadById("does_not_exist")).toThrow(/unknown track id/);
  });
});
