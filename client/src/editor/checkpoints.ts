import { EDITOR_TILE_SIZE, type Cell, type EditorState } from "./state.js";

/** Applies a checkpoint-tool click. Returns an error message if the click was rejected. */
export function applyCheckpointTool(state: EditorState, cell: Cell): string | null {
  return state.toggleCheckpoint(cell);
}

/** Draws each checkpoint as a numbered segment across its tile — id 0 is the start/finish line. */
export function drawCheckpoints(ctx: CanvasRenderingContext2D, state: EditorState): void {
  state.checkpointCells.forEach((cell, id) => {
    const tile = state.tiles.get(`${cell.x},${cell.y}`);
    if (!tile) return;
    const wx = cell.x * EDITOR_TILE_SIZE;
    const wy = cell.y * EDITOR_TILE_SIZE;
    const vertical = tile.rotation === 0 || tile.rotation === 180;

    ctx.save();
    ctx.strokeStyle = id === 0 ? "#ffd166" : "#5ad1ff";
    ctx.lineWidth = 4;
    ctx.beginPath();
    if (vertical) {
      ctx.moveTo(wx + EDITOR_TILE_SIZE / 2, wy);
      ctx.lineTo(wx + EDITOR_TILE_SIZE / 2, wy + EDITOR_TILE_SIZE);
    } else {
      ctx.moveTo(wx, wy + EDITOR_TILE_SIZE / 2);
      ctx.lineTo(wx + EDITOR_TILE_SIZE, wy + EDITOR_TILE_SIZE / 2);
    }
    ctx.stroke();

    ctx.fillStyle = "#0d0f14";
    ctx.beginPath();
    ctx.arc(wx + EDITOR_TILE_SIZE / 2, wy + EDITOR_TILE_SIZE / 2, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = id === 0 ? "#ffd166" : "#5ad1ff";
    ctx.font = "bold 16px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(id), wx + EDITOR_TILE_SIZE / 2, wy + EDITOR_TILE_SIZE / 2 + 1);
    ctx.restore();
  });
}
