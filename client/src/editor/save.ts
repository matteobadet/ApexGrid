import type { Checkpoint, StartPosition, Tile, Track } from "@f1track/shared";
import { validateTrack } from "@f1track/tracks";
import { EDITOR_TILE_SIZE, type EditorState } from "./state.js";

export interface ExportResult {
  track?: Track;
  errors: string[];
}

const NEIGHBOR_OFFSETS: Array<[number, number]> = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

/**
 * Builds a Track from the editor's freeform tile placements and validates it with the exact
 * same validator used for the fixed tracks and the procedural generator (Constitution V), so
 * the editor can never export a circuit that isn't actually playable (FR-019).
 */
export function exportTrack(state: EditorState, id: string, name: string): ExportResult {
  const tiles: Tile[] = [...state.tiles.values()];
  if (tiles.length === 0) {
    return { errors: ["Le circuit est vide — placez au moins quelques tuiles."] };
  }
  if (state.checkpointCells.length === 0) {
    return { errors: ["Placez au moins un checkpoint (le premier posé devient la ligne de départ/arrivée)."] };
  }

  const checkpoints: Checkpoint[] = state.checkpointCells.map((cell, id) => {
    const tile = state.tiles.get(`${cell.x},${cell.y}`)!;
    const wx = cell.x * EDITOR_TILE_SIZE;
    const wy = cell.y * EDITOR_TILE_SIZE;
    const vertical = tile.rotation === 0 || tile.rotation === 180;
    return vertical
      ? { id, x: wx + EDITOR_TILE_SIZE / 2, y: wy, x2: wx + EDITOR_TILE_SIZE / 2, y2: wy + EDITOR_TILE_SIZE }
      : { id, x: wx, y: wy + EDITOR_TILE_SIZE / 2, x2: wx + EDITOR_TILE_SIZE, y2: wy + EDITOR_TILE_SIZE / 2 };
  });

  // Every car starts at the same spot — checkpoint 0's tile. The facing angle just needs to
  // point along the corridor, so any neighboring track tile will do (either direction around
  // the loop is a valid race, this only picks which way the car happens to face at t=0).
  const startCell = state.checkpointCells[0];
  const neighborCell = NEIGHBOR_OFFSETS.map(([dx, dy]) => ({ x: startCell.x + dx, y: startCell.y + dy })).find(
    (c) => state.tiles.has(`${c.x},${c.y}`),
  );
  const angle = neighborCell ? Math.atan2(startCell.y - neighborCell.y, startCell.x - neighborCell.x) : 0;
  const startPosition: StartPosition = {
    x: startCell.x * EDITOR_TILE_SIZE + EDITOR_TILE_SIZE / 2,
    y: startCell.y * EDITOR_TILE_SIZE + EDITOR_TILE_SIZE / 2,
    angle,
  };

  const maxX = Math.max(...tiles.map((t) => t.x));
  const maxY = Math.max(...tiles.map((t) => t.y));

  const track: Track = {
    id,
    name,
    grid: { width: maxX + 1, height: maxY + 1, tileSize: EDITOR_TILE_SIZE },
    tiles,
    checkpoints,
    startPosition,
  };

  const result = validateTrack(track);
  return result.valid ? { track, errors: [] } : { errors: result.errors };
}

export function downloadTrack(track: Track): void {
  const blob = new Blob([JSON.stringify(track, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${track.id}.json`;
  link.click();
  URL.revokeObjectURL(url);
}

export function loadTrackIntoState(track: Track, state: EditorState): void {
  state.clearAll();
  for (const tile of track.tiles) {
    state.tiles.set(`${tile.x},${tile.y}`, tile);
  }
  const sorted = [...track.checkpoints].sort((a, b) => a.id - b.id);
  for (const cp of sorted) {
    const cellX = Math.floor((cp.x + cp.x2) / 2 / EDITOR_TILE_SIZE);
    const cellY = Math.floor((cp.y + cp.y2) / 2 / EDITOR_TILE_SIZE);
    state.checkpointCells.push({ x: cellX, y: cellY });
  }
}
