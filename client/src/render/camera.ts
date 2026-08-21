import type { TrackGrid } from "@f1track/shared";

export interface Camera {
  scale: number;
  offsetX: number;
  offsetY: number;
}

/** Scales/centers the track grid to fit the canvas, with a small margin. */
export function fitCamera(grid: TrackGrid, canvasWidth: number, canvasHeight: number): Camera {
  const worldWidth = grid.width * grid.tileSize;
  const worldHeight = grid.height * grid.tileSize;
  const scale = Math.min(canvasWidth / worldWidth, canvasHeight / worldHeight) * 0.95;
  return {
    scale,
    offsetX: (canvasWidth - worldWidth * scale) / 2,
    offsetY: (canvasHeight - worldHeight * scale) / 2,
  };
}

export function worldToScreen(camera: Camera, x: number, y: number): { x: number; y: number } {
  return { x: x * camera.scale + camera.offsetX, y: y * camera.scale + camera.offsetY };
}

export function screenToWorld(camera: Camera, x: number, y: number): { x: number; y: number } {
  return { x: (x - camera.offsetX) / camera.scale, y: (y - camera.offsetY) / camera.scale };
}
