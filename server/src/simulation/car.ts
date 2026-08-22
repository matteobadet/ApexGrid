import type { Tile } from "@f1track/shared";
import type { CarState } from "../types.js";
import { ACCEL, BRAKE_DECEL, MAX_SPEED, TURN_RATE } from "../config.js";
import { resolveWallCollision } from "./collision.js";

export function createCar(
  carId: string,
  carName: string,
  start: { x: number; y: number; angle: number },
  checkpointCount: number,
): CarState {
  const car: CarState = {
    carId,
    carName,
    position: { x: 0, y: 0 },
    velocity: { x: 0, y: 0 },
    speed: 0,
    acceleration: 0,
    angle: 0,
    throttle: 0,
    brake: 0,
    steer: 0,
    lap: 0,
    nextCheckpointIndex: 0,
    lastInputAt: Date.now(),
    rank: 1,
  };
  resetCarToStart(car, start, checkpointCount);
  return car;
}

/**
 * Puts a car back on the grid (used both when it first joins and by the admin "stop"/"select
 * track" controls) — position, physics state, lap and checkpoint progress all reset.
 */
export function resetCarToStart(
  car: CarState,
  start: { x: number; y: number; angle: number },
  checkpointCount: number,
): void {
  car.position = { x: start.x, y: start.y };
  car.velocity = { x: 0, y: 0 };
  car.speed = 0;
  car.acceleration = 0;
  car.angle = start.angle;
  car.throttle = 0;
  car.brake = 0;
  car.steer = 0;
  car.lap = 0;
  // Normally the next expected checkpoint after the start line (index 1). With only a single
  // checkpoint on the whole track (that checkpoint IS the start/finish line), index 1 would be
  // out of bounds — wrap so the car immediately expects to re-cross checkpoint 0 to lap.
  car.nextCheckpointIndex = 1 % checkpointCount;
  car.lastInputAt = Date.now();
  car.rank = 1;
}

/**
 * Integrates one simulation tick of simplified arcade physics (Constitution IV: no friction,
 * no drift, no damage) and resolves collision against the track's walls (FR-008/SC-008).
 */
export function stepCar(
  car: CarState,
  dtSeconds: number,
  tileSize: number,
  trackTiles: Map<string, Tile>,
): void {
  const previousSpeed = car.speed;

  car.speed += car.throttle * ACCEL * dtSeconds;
  car.speed -= car.brake * BRAKE_DECEL * dtSeconds;
  car.speed = Math.max(0, Math.min(MAX_SPEED, car.speed));

  car.angle += car.steer * TURN_RATE * dtSeconds;

  const prevPos = { x: car.position.x, y: car.position.y };
  const candidatePos = {
    x: car.position.x + Math.cos(car.angle) * car.speed * dtSeconds,
    y: car.position.y + Math.sin(car.angle) * car.speed * dtSeconds,
  };

  const resolution = resolveWallCollision(prevPos, candidatePos, tileSize, trackTiles);
  car.position = resolution.position;
  if (resolution.blocked) {
    car.speed = 0;
  }

  car.acceleration = (car.speed - previousSpeed) / dtSeconds;

  car.velocity = {
    x: Math.cos(car.angle) * car.speed,
    y: Math.sin(car.angle) * car.speed,
  };
}
