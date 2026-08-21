import type {
  CarSummary,
  CheckpointRef,
  RaceState,
  Track,
  TelemetryMessage,
  Vec2,
  YouTelemetry,
} from "@f1track/shared";
import type { CarState } from "../types.js";
import type { LoadedTrack } from "./track.js";
import { createCar, resetCarToStart, stepCar } from "./car.js";
import { probeWallDistance, segmentsIntersect } from "./geometry.js";
import { INPUT_TIMEOUT_MS, TICK_MS, WALL_PROBE_MAX_RANGE, WALL_PROBE_STEP } from "../config.js";

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function summaryOf(car: CarState): CarSummary {
  return {
    carId: car.carId,
    carName: car.carName,
    position: car.position,
    angle: car.angle,
    lap: car.lap,
    rank: car.rank,
  };
}

export class World {
  loadedTrack: LoadedTrack;
  readonly cars = new Map<string, CarState>();
  tick = 0;
  raceState: RaceState = "running";
  private nextStartSlot = 0;

  constructor(loadedTrack: LoadedTrack) {
    this.loadedTrack = loadedTrack;
  }

  get track(): Track {
    return this.loadedTrack.track;
  }

  private nextStart(): { x: number; y: number; angle: number } {
    const starts = this.track.startPositions;
    const start = starts[this.nextStartSlot % starts.length];
    this.nextStartSlot++;
    return start;
  }

  addCar(carId: string, carName: string): CarState {
    const car = createCar(carId, carName, this.nextStart(), this.track.checkpoints.length);
    this.cars.set(carId, car);
    return car;
  }

  hasCar(carId: string): boolean {
    return this.cars.has(carId);
  }

  removeCar(carId: string): void {
    this.cars.delete(carId);
  }

  /** Admin control: (re)starts the tick loop advancing the simulation. */
  launch(): void {
    this.raceState = "running";
  }

  /** Admin control: freezes the simulation in place (cars keep their position/lap). */
  pauseRace(): void {
    if (this.raceState === "running") this.raceState = "paused";
  }

  /** Admin control: freezes the simulation and resets every car back to the grid. */
  stopRace(): void {
    this.raceState = "waiting";
    this.nextStartSlot = 0;
    for (const car of this.cars.values()) {
      resetCarToStart(car, this.nextStart(), this.track.checkpoints.length);
    }
  }

  /**
   * Admin control: swaps in a different track. Existing connected cars are kept (their driver
   * scripts don't need to reconnect) but reset onto the new track's grid, since their previous
   * position/checkpoint progress refers to a track that's no longer loaded.
   */
  selectTrack(loadedTrack: LoadedTrack): void {
    this.loadedTrack = loadedTrack;
    this.raceState = "waiting";
    this.nextStartSlot = 0;
    for (const car of this.cars.values()) {
      resetCarToStart(car, this.nextStart(), this.track.checkpoints.length);
    }
  }

  applyInput(carId: string, throttle: number, brake: number, steer: number): void {
    const car = this.cars.get(carId);
    if (!car) return;
    car.throttle = clamp(throttle, 0, 1);
    car.brake = clamp(brake, 0, 1);
    car.steer = clamp(steer, -1, 1);
    car.lastInputAt = Date.now();
  }

  /**
   * One 30Hz simulation step: input timeout -> physics/collision -> checkpoints -> ranks.
   * A no-op while paused/waiting (admin control) — cars stay exactly where they are.
   */
  tickOnce(): void {
    if (this.raceState !== "running") return;

    const now = Date.now();
    for (const car of this.cars.values()) {
      if (now - car.lastInputAt > INPUT_TIMEOUT_MS) {
        car.throttle = 0;
        car.brake = 0;
        car.steer = 0;
      }
    }

    for (const car of this.cars.values()) {
      const prevPos: Vec2 = { x: car.position.x, y: car.position.y };
      stepCar(car, TICK_MS / 1000, this.track.grid.tileSize, this.loadedTrack.trackTiles);
      this.updateCheckpointProgress(car, prevPos, car.position);
    }

    this.updateRanks();
    this.tick++;
  }

  private updateCheckpointProgress(car: CarState, prevPos: Vec2, newPos: Vec2): void {
    const checkpoints = this.track.checkpoints;
    const n = checkpoints.length;
    const idx = car.nextCheckpointIndex;
    const expected = checkpoints[idx];
    const p3: Vec2 = { x: expected.x, y: expected.y };
    const p4: Vec2 = { x: expected.x2, y: expected.y2 };

    if (segmentsIntersect(prevPos, newPos, p3, p4)) {
      if (idx === 0) car.lap++;
      car.nextCheckpointIndex = (idx + 1) % n;
    }
  }

  private updateRanks(): void {
    const n = this.track.checkpoints.length;
    const scored = [...this.cars.values()].map((car) => ({
      car,
      score: car.lap * 100_000 + (car.nextCheckpointIndex === 0 ? n : car.nextCheckpointIndex),
    }));
    scored.sort((a, b) => b.score - a.score);
    scored.forEach(({ car }, i) => {
      car.rank = i + 1;
    });
  }

  buildTelemetryFor(carId: string): TelemetryMessage | null {
    const car = this.cars.get(carId);
    if (!car) return null;

    const checkpoints = this.track.checkpoints;
    const n = checkpoints.length;
    const nextCheckpoints: CheckpointRef[] = [];
    for (let i = 0; i < Math.min(2, n); i++) {
      const cp = checkpoints[(car.nextCheckpointIndex + i) % n];
      nextCheckpoints.push({ id: cp.id, position: { x: (cp.x + cp.x2) / 2, y: (cp.y + cp.y2) / 2 } });
    }

    const tileSize = this.track.grid.tileSize;
    const trackTiles = this.loadedTrack.trackTiles;
    const you: YouTelemetry = {
      carId: car.carId,
      position: car.position,
      velocity: car.velocity,
      speed: car.speed,
      angle: car.angle,
      lap: car.lap,
      lapProgress: (car.nextCheckpointIndex === 0 ? n : car.nextCheckpointIndex) / n,
      distanceToLeftWall: probeWallDistance(
        car.position,
        car.angle - Math.PI / 2,
        tileSize,
        trackTiles,
        WALL_PROBE_STEP,
        WALL_PROBE_MAX_RANGE,
      ),
      distanceToRightWall: probeWallDistance(
        car.position,
        car.angle + Math.PI / 2,
        tileSize,
        trackTiles,
        WALL_PROBE_STEP,
        WALL_PROBE_MAX_RANGE,
      ),
      nextCheckpoints,
      rank: car.rank,
    };

    const cars: CarSummary[] = [...this.cars.values()]
      .filter((c) => c.carId !== carId)
      .map(summaryOf);

    return { type: "telemetry", tick: this.tick, you, cars, raceState: this.raceState };
  }

  carsSummary(): CarSummary[] {
    return [...this.cars.values()].map(summaryOf);
  }
}
