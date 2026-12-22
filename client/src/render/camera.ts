import type { TrackGrid } from "@f1track/shared";

export interface Camera {
  scale: number;
  offsetX: number;
  offsetY: number;
}

/** Room kept free of the track, in canvas pixels (HUD, control bar) and world units (scenery). */
export interface Frame {
  left?: number;
  top?: number;
  right?: number;
  bottom?: number;
  worldPadding?: number;
}

/** Scales/centers the track grid to fit the canvas, with a small margin. */
export function fitCamera(grid: TrackGrid, canvasWidth: number, canvasHeight: number, frame: Frame = {}): Camera {
  const { left = 0, top = 0, right = 0, bottom = 0, worldPadding = 0 } = frame;
  const worldWidth = grid.width * grid.tileSize;
  const worldHeight = grid.height * grid.tileSize;
  const width = canvasWidth - left - right;
  const height = canvasHeight - top - bottom;
  const margin = worldPadding > 0 ? 1 : 0.95;
  const scale =
    Math.min(width / (worldWidth + worldPadding * 2), height / (worldHeight + worldPadding * 2)) * margin;
  return {
    scale,
    offsetX: left + (width - worldWidth * scale) / 2,
    offsetY: top + (height - worldHeight * scale) / 2,
  };
}

export function worldToScreen(camera: Camera, x: number, y: number): { x: number; y: number } {
  return { x: x * camera.scale + camera.offsetX, y: y * camera.scale + camera.offsetY };
}

export function screenToWorld(camera: Camera, x: number, y: number): { x: number; y: number } {
  return { x: (x - camera.offsetX) / camera.scale, y: (y - camera.offsetY) / camera.scale };
}
