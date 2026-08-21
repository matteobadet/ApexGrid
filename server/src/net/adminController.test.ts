import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { Track } from "@f1track/shared";
import { AdminController } from "./adminController.js";
import { World } from "../simulation/world.js";
import { loadTrack } from "../simulation/track.js";
import { TrackLibrary } from "../simulation/trackLibrary.js";

const TRACK: Track = {
  id: "base_track",
  name: "Base Track",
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

describe("AdminController", () => {
  let fixedDir: string;
  let importedDir: string;
  let world: World;
  let controller: AdminController;

  beforeEach(() => {
    fixedDir = mkdtempSync(join(tmpdir(), "f1track-admin-fixed-"));
    importedDir = join(fixedDir, "..", "admin-imported-" + Math.random().toString(36).slice(2));
    writeFileSync(join(fixedDir, "other_track.json"), JSON.stringify({ ...TRACK, id: "other_track", name: "Other Track" }));
    world = new World(loadTrack(TRACK));
    controller = new AdminController(world, new TrackLibrary(fixedDir, importedDir));
  });

  afterEach(() => {
    rmSync(fixedDir, { recursive: true, force: true });
    rmSync(importedDir, { recursive: true, force: true });
  });

  it("rejects invalid JSON without touching the world", () => {
    const { response, trackChanged } = controller.handleMessage("not json");
    expect(response).toEqual({ type: "controlAck", ok: false, message: "invalid JSON" });
    expect(trackChanged).toBe(false);
  });

  it("listTracks returns every track from the fixed directory", () => {
    const { response } = controller.handleMessage(JSON.stringify({ type: "listTracks" }));
    expect(response).toEqual({ type: "trackList", tracks: [{ id: "other_track", name: "Other Track" }] });
  });

  it("launch/pause/stop drive the world's race state", () => {
    expect(controller.handleMessage(JSON.stringify({ type: "pause" })).response).toMatchObject({ ok: true });
    expect(world.raceState).toBe("paused");
    expect(controller.handleMessage(JSON.stringify({ type: "launch" })).response).toMatchObject({ ok: true });
    expect(world.raceState).toBe("running");
    expect(controller.handleMessage(JSON.stringify({ type: "stop" })).response).toMatchObject({ ok: true });
    expect(world.raceState).toBe("waiting");
  });

  it("selectTrack loads a known track and signals a track change", () => {
    const { response, trackChanged } = controller.handleMessage(
      JSON.stringify({ type: "selectTrack", trackId: "other_track" }),
    );
    expect(response).toMatchObject({ ok: true });
    expect(trackChanged).toBe(true);
    expect(world.track.id).toBe("other_track");
  });

  it("selectTrack reports an error for an unknown id without changing the track", () => {
    const { response, trackChanged } = controller.handleMessage(
      JSON.stringify({ type: "selectTrack", trackId: "nope" }),
    );
    expect(response).toMatchObject({ ok: false });
    expect(trackChanged).toBe(false);
    expect(world.track.id).toBe("base_track");
  });

  it("importTrack validates, persists, loads, and signals a track change", () => {
    const uploaded = { ...TRACK, id: "uploaded", name: "Uploaded" };
    const { response, trackChanged } = controller.handleMessage(
      JSON.stringify({ type: "importTrack", track: uploaded }),
    );
    expect(response).toMatchObject({ ok: true });
    expect(trackChanged).toBe(true);
    expect(world.track.id).toBe("uploaded");
  });
});
