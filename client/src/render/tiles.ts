export interface Cell {
  x: number;
  y: number;
}

/** The tile cell that carries checkpoint 0 (the start/finish line), if any. */
export function findFinishCell(tileSize: number, checkpoint0: { x: number; y: number; x2: number; y2: number } | undefined): Cell | null {
  if (!checkpoint0) return null;
  return {
    x: Math.floor((checkpoint0.x + checkpoint0.x2) / 2 / tileSize),
    y: Math.floor((checkpoint0.y + checkpoint0.y2) / 2 / tileSize),
  };
}
