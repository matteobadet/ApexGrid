import type { Cell } from "./state.js";
import type { EditorState } from "./state.js";
import type { Tool } from "./palette.js";

/** Applies a place/erase tool click to the editor state. Returns a status message, if any. */
export function applyPlacementTool(state: EditorState, cell: Cell, tool: Tool): string | null {
  if (tool.kind === "place") {
    state.placeTile(cell, tool.tileType, tool.rotation);
    return null;
  }
  if (tool.kind === "erase") {
    state.eraseTile(cell);
    return null;
  }
  return null;
}
