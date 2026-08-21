import type { Tile, TrackGrid } from "@f1track/shared";

const SPRITE_SOURCES: Record<Tile["type"], string> = {
  straight: "/sprites/lignedroite.png",
  curve: "/sprites/virage2.png",
};

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`failed to load sprite: ${src}`));
    img.src = src;
  });
}

/** Renders a track's tile grid using the existing tile sprites (reused as-is, per rotation). */
export class TileRenderer {
  private readonly images = new Map<Tile["type"], HTMLImageElement>();
  private readonly ready: Promise<void>;

  constructor() {
    this.ready = Promise.all(
      (Object.entries(SPRITE_SOURCES) as Array<[Tile["type"], string]>).map(([type, src]) =>
        loadImage(src).then((img) => {
          this.images.set(type, img);
        }),
      ),
    ).then(() => undefined);
  }

  whenReady(): Promise<void> {
    return this.ready;
  }

  drawGrid(ctx: CanvasRenderingContext2D, tiles: Tile[], grid: TrackGrid): void {
    for (const tile of tiles) this.drawTile(ctx, tile, grid);
  }

  private drawTile(ctx: CanvasRenderingContext2D, tile: Tile, grid: TrackGrid): void {
    const img = this.images.get(tile.type);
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
