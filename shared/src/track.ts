export type TileType = "straight" | "curve";
export type Rotation = 0 | 90 | 180 | 270;

export interface Tile {
  x: number;
  y: number;
  type: TileType;
  rotation: Rotation;
}

export interface Checkpoint {
  id: number;
  x: number;
  y: number;
  x2: number;
  y2: number;
}

export interface StartPosition {
  x: number;
  y: number;
  angle: number;
}

export interface TrackGrid {
  width: number;
  height: number;
  tileSize: number;
}

export interface Track {
  id: string;
  name: string;
  grid: TrackGrid;
  tiles: Tile[];
  checkpoints: Checkpoint[];
  /** Every car starts here, at the same position and heading — no staggered grid. */
  startPosition: StartPosition;
}
