import type { CarSummary, Vec2 } from "@f1track/shared";

const CAR_SPRITE_SRC = "/sprites/voiture.png";
/** Non-targeted cars stay visible but dim — never fully invisible (FR-014). */
const NON_TARGET_OPACITY = 0.35;
/** World-space click tolerance for targeting, in px (a bit larger than the sprite itself). */
const HIT_TEST_RADIUS = 24;

export class CarRenderer {
  private readonly image = new Image();
  private readonly ready: Promise<void>;

  constructor() {
    this.ready = new Promise((resolve, reject) => {
      this.image.onload = () => resolve();
      this.image.onerror = () => reject(new Error("failed to load sprite: " + CAR_SPRITE_SRC));
      this.image.src = CAR_SPRITE_SRC;
    });
  }

  whenReady(): Promise<void> {
    return this.ready;
  }

  drawCars(ctx: CanvasRenderingContext2D, cars: CarSummary[], targetedCarId: string | null): void {
    for (const car of cars) {
      const opacity = targetedCarId === null || car.carId === targetedCarId ? 1 : NON_TARGET_OPACITY;
      this.drawCar(ctx, car, opacity);
    }
  }

  private drawCar(ctx: CanvasRenderingContext2D, car: CarSummary, opacity: number): void {
    const w = this.image.naturalWidth || 16;
    const h = this.image.naturalHeight || 36;
    ctx.save();
    ctx.globalAlpha = opacity;
    ctx.translate(car.position.x, car.position.y);
    // The sprite faces "up" (north); game angle 0 = +x (east) — rotate to match.
    ctx.rotate(car.angle + Math.PI / 2);
    ctx.drawImage(this.image, -w / 2, -h / 2, w, h);
    ctx.restore();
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
