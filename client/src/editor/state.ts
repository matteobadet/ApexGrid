import type { Rotation, Tile, TileType } from "@f1track/shared";

export const EDITOR_GRID_COLS = 20;
export const EDITOR_GRID_ROWS = 14;
export const EDITOR_TILE_SIZE = 128;

export interface Cell {
  x: number;
  y: number;
}

export function cellKey(cell: Cell): string {
  return `${cell.x},${cell.y}`;
}

export function inBounds(cell: Cell): boolean {
  return cell.x >= 0 && cell.x < EDITOR_GRID_COLS && cell.y >= 0 && cell.y < EDITOR_GRID_ROWS;
}

/** Mutable in-memory state for the track editor — tiles keyed by cell, checkpoints in click order. */
export class EditorState {
  readonly tiles = new Map<string, Tile>();
  /** Cell of each checkpoint, in placement order — index 0 is always the start/finish line. */
  readonly checkpointCells: Cell[] = [];

  placeTile(cell: Cell, type: TileType, rotation: Rotation): void {
    if (!inBounds(cell)) return;
    this.tiles.set(cellKey(cell), { x: cell.x, y: cell.y, type, rotation });
  }

  eraseTile(cell: Cell): void {
    this.tiles.delete(cellKey(cell));
    const idx = this.checkpointCells.findIndex((c) => c.x === cell.x && c.y === cell.y);
    if (idx >= 0) this.checkpointCells.splice(idx, 1);
  }

  toggleCheckpoint(cell: Cell): string | null {
    const tile = this.tiles.get(cellKey(cell));
    if (!tile) return "Placez d'abord une tuile ici avant d'y ajouter un checkpoint.";
    if (tile.type !== "straight") {
      return "Les checkpoints ne peuvent être placés que sur une ligne droite (pas un virage).";
    }
    const idx = this.checkpointCells.findIndex((c) => c.x === cell.x && c.y === cell.y);
    if (idx >= 0) {
      this.checkpointCells.splice(idx, 1);
    } else {
      this.checkpointCells.push({ x: cell.x, y: cell.y });
    }
    return null;
  }

  clearCheckpoints(): void {
    this.checkpointCells.length = 0;
  }

  clearAll(): void {
    this.tiles.clear();
    this.checkpointCells.length = 0;
  }
}
