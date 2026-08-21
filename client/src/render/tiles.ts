import type { Tile, TrackGrid } from "@f1track/shared";

const SPRITE_SOURCES: Record<Tile["type"], string> = {
  straight: "/sprites/lignedroite.png",
  curve: "/sprites/virage2.png",
};
const FINISH_SPRITE_SRC = "/sprites/ligne_arrivee.png";

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`failed to load sprite: ${src}`));
    img.src = src;
  });
}

export interface Cell {
  x: number;
  y: number;
}

/** Renders a track's tile grid using the tile sprites (reused as-is, per rotation). */
export class TileRenderer {
  private readonly images = new Map<Tile["type"], HTMLImageElement>();
  private finishImage!: HTMLImageElement;
  private readonly ready: Promise<void>;

  constructor() {
    this.ready = Promise.all([
      ...(Object.entries(SPRITE_SOURCES) as Array<[Tile["type"], string]>).map(([type, src]) =>
        loadImage(src).then((img) => {
          this.images.set(type, img);
        }),
      ),
      loadImage(FINISH_SPRITE_SRC).then((img) => {
        this.finishImage = img;
      }),
    ]).then(() => undefined);
  }

  whenReady(): Promise<void> {
    return this.ready;
  }

  /**
   * `finishCell`, when given, draws the start/finish sprite instead of the plain straight sprite
   * at that one cell (has no effect on a curve tile — the finish sprite only matches a straight's
   * geometry, same as the game only ever places checkpoint 0 on a straight tile).
   */
  drawGrid(ctx: CanvasRenderingContext2D, tiles: Tile[], grid: TrackGrid, finishCell?: Cell | null): void {
    for (const tile of tiles) this.drawTile(ctx, tile, grid, finishCell);
  }

  private drawTile(ctx: CanvasRenderingContext2D, tile: Tile, grid: TrackGrid, finishCell?: Cell | null): void {
    const isFinish = tile.type === "straight" && finishCell?.x === tile.x && finishCell?.y === tile.y;
    const img = isFinish ? this.finishImage : this.images.get(tile.type);
    if (!img) return;
    const size = grid.tileSize;
    const cx = tile.x * size + size / 2;
    const cy = tile.y * size + size / 2;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate((tile.rotation * Math.PI) / 180);
    ctx.drawImage(img, -size / 2, -size / 2, size, size);
    ctx.restore();
  }
}

/** The tile cell that carries checkpoint 0 (the start/finish line), if any. */
export function findFinishCell(tileSize: number, checkpoint0: { x: number; y: number; x2: number; y2: number } | undefined): Cell | null {
  if (!checkpoint0) return null;
  return {
    x: Math.floor((checkpoint0.x + checkpoint0.x2) / 2 / tileSize),
    y: Math.floor((checkpoint0.y + checkpoint0.y2) / 2 / tileSize),
  };
}
