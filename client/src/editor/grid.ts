import { EDITOR_GRID_COLS, EDITOR_GRID_ROWS, EDITOR_TILE_SIZE } from "./state.js";

/** Faint grid lines over the editable area so empty cells are still visible/clickable. */
export function drawEditorGrid(ctx: CanvasRenderingContext2D): void {
  const width = EDITOR_GRID_COLS * EDITOR_TILE_SIZE;
  const height = EDITOR_GRID_ROWS * EDITOR_TILE_SIZE;

  ctx.save();
  ctx.strokeStyle = "rgba(255,255,255,0.08)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 0; x <= EDITOR_GRID_COLS; x++) {
    ctx.moveTo(x * EDITOR_TILE_SIZE, 0);
    ctx.lineTo(x * EDITOR_TILE_SIZE, height);
  }
  for (let y = 0; y <= EDITOR_GRID_ROWS; y++) {
    ctx.moveTo(0, y * EDITOR_TILE_SIZE);
    ctx.lineTo(width, y * EDITOR_TILE_SIZE);
  }
  ctx.stroke();
  ctx.restore();
}
