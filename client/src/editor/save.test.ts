import { describe, expect, it } from "vitest";
import { EditorState } from "./state.js";
import { exportTrack } from "./save.js";

function buildValidLoop(): EditorState {
  const state = new EditorState();
  state.placeTile({ x: 0, y: 0 }, "straight", 0);
  state.placeTile({ x: 1, y: 0 }, "curve", 90);
  state.placeTile({ x: 1, y: 1 }, "curve", 180);
  state.placeTile({ x: 0, y: 1 }, "curve", 270);
  state.toggleCheckpoint({ x: 0, y: 0 });
  return state;
}

describe("exportTrack", () => {
  it("exports a valid track from a simple 2x2 loop", () => {
    const result = exportTrack(buildValidLoop(), "test_loop", "Test Loop");
    expect(result.errors).toEqual([]);
    expect(result.track?.checkpoints).toHaveLength(1);
    expect(result.track?.startPositions.length).toBeGreaterThan(0);
  });

  it("rejects an empty board", () => {
    const result = exportTrack(new EditorState(), "empty", "Empty");
    expect(result.track).toBeUndefined();
    expect(result.errors[0]).toMatch(/vide/);
  });

  it("rejects a board with tiles but no checkpoint", () => {
    const state = new EditorState();
    state.placeTile({ x: 0, y: 0 }, "straight", 0);
    const result = exportTrack(state, "no_cp", "No Checkpoint");
    expect(result.track).toBeUndefined();
    expect(result.errors[0]).toMatch(/checkpoint/);
  });

  it("refuses to place a checkpoint on a curve tile", () => {
    const state = new EditorState();
    state.placeTile({ x: 0, y: 0 }, "curve", 0);
    const error = state.toggleCheckpoint({ x: 0, y: 0 });
    expect(error).toMatch(/ligne droite/);
    expect(state.checkpointCells).toHaveLength(0);
  });
});
