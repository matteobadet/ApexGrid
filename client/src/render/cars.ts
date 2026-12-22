import type { CarSummary, Vec2 } from "@f1track/shared";
import { disc, poly, shade, type Pt } from "./lowpoly.js";

/** Non-targeted cars stay visible but dim — never fully invisible (FR-014). */
const NON_TARGET_OPACITY = 0.35;
/** World-space click tolerance for targeting, in px (a bit larger than the car itself). */
const HIT_TEST_RADIUS = 24;
/** Smallest on-screen car length, so cars stay visible on small screens. */
const MIN_SCREEN_LENGTH = 22;
const LENGTH = 40;

const LIVERIES = ["#e4572e", "#1f9bd1", "#f2c14e", "#8a63c9", "#f4f1e8", "#2f9e77", "#e86a92", "#f08a24"];
const assigned = new Map<string, string>();

/** One livery per car, in order of appearance ; shared with the standings. */
export function liveryOf(carId: string): string {
  let color = assigned.get(carId);
  if (!color) {
    color = LIVERIES[assigned.size % LIVERIES.length];
    assigned.set(carId, color);
  }
  return color;
}

/** Low-poly single-seater seen from above, facing east (game angle 0). */
function paintCar(ctx: CanvasRenderingContext2D, color: string): void {
  const face = (pts: Pt[], fill: string) => poly(ctx, pts, fill, 0.4);
  // suspensions, puis pneus
  ctx.fillStyle = "#2c2a35";
  ctx.fillRect(9, -9, 2, 18);
  ctx.fillRect(-12, -10, 2, 20);
  for (const [x, y, w] of [[5.5, -11.5, 9], [5.5, 6.5, 9], [-17, -12.5, 10.5], [-17, 6.5, 10.5]]) {
    ctx.fillStyle = "#1d1b24";
    ctx.fillRect(x, y, w, y === -12.5 || (w > 10 && y > 0) ? 6 : 5);
    ctx.fillStyle = "#55525f";
    ctx.fillRect(x + 1.5, y + 1, w - 3, 1.5);
  }
  // aileron arriere et aileron avant
  face([[-20, -9], [-15, -9], [-15, 0], [-20, 0]], shade(color, 0.2));
  face([[-20, 0], [-15, 0], [-15, 9], [-20, 9]], shade(color, -0.25));
  face([[15, -9.5], [19, -8], [19, 0], [15, 0]], shade(color, 0.3));
  face([[15, 0], [19, 0], [19, 8], [15, 9.5]], shade(color, -0.2));
  // coque : nez effile et pontons, moitie claire, moitie ombree
  face([[20, 0], [8, -2.8], [3, -6.5], [-9, -6], [-15, -3], [-15, 0]], shade(color, 0.12));
  face([[20, 0], [8, 2.8], [3, 6.5], [-9, 6], [-15, 3], [-15, 0]], shade(color, -0.18));
  face([[6, 0], [1, -3], [-13, 0]], shade(color, 0.36));
  // cockpit et casque
  face([[4, 0], [1, -2.8], [-4, 0], [1, 2.8]], "#23212d");
  disc(ctx, -0.5, 0, 2.1, "#fbf6e9");
}

export class CarRenderer {
  private readonly sprites = new Map<string, HTMLCanvasElement>();

  whenReady(): Promise<void> {
    return Promise.resolve();
  }

  private sprite(color: string): HTMLCanvasElement {
    let canvas = this.sprites.get(color);
    if (!canvas) {
      canvas = document.createElement("canvas");
      canvas.width = 44 * 4;
      canvas.height = 28 * 4;
      const ctx = canvas.getContext("2d")!;
      ctx.setTransform(4, 0, 0, 4, canvas.width / 2, canvas.height / 2);
      paintCar(ctx, color);
      this.sprites.set(color, canvas);
    }
    return canvas;
  }

  drawCars(ctx: CanvasRenderingContext2D, cars: CarSummary[], targetedCarId: string | null, zoom = 1): void {
    const size = Math.max(1, MIN_SCREEN_LENGTH / (LENGTH * zoom));
    // liveries are assigned in a stable order, whatever the ranking
    for (const id of cars.map((car) => car.carId).sort()) liveryOf(id);
    for (const car of cars) {
      const targeted = car.carId === targetedCarId;
      ctx.save();
      ctx.globalAlpha = targetedCarId === null || targeted ? 1 : NON_TARGET_OPACITY;
      ctx.translate(car.position.x, car.position.y);
      ctx.scale(size, size);
      if (targeted) {
        ctx.beginPath();
        ctx.arc(0, 0, 27, 0, Math.PI * 2);
        ctx.strokeStyle = "#ffd166";
        ctx.lineWidth = 3;
        ctx.stroke();
      }
      // ombre portee, toujours du meme cote quel que soit le cap
      ctx.save();
      ctx.translate(5, 5);
      ctx.rotate(car.angle);
      ctx.fillStyle = "rgba(30,24,52,0.3)";
      ctx.fillRect(-19, -10, 38, 20);
      ctx.restore();
      ctx.rotate(car.angle);
      ctx.drawImage(this.sprite(liveryOf(car.carId)), -22, -14, 44, 28);
      ctx.restore();
    }
  }
}

/** Finds the car nearest a world-space point, within HIT_TEST_RADIUS — used for click-to-target. */
export function findCarNear(cars: CarSummary[], point: Vec2): CarSummary | null {
  let closest: CarSummary | null = null;
  let closestDist = HIT_TEST_RADIUS;
  for (const car of cars) {
    const dx = car.position.x - point.x;
    const dy = car.position.y - point.y;
    const dist = Math.hypot(dx, dy);
    if (dist <= closestDist) {
      closest = car;
      closestDist = dist;
    }
  }
  return closest;
}
