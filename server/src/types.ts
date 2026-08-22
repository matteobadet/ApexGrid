import type { Vec2 } from "@f1track/shared";

export interface CarState {
  carId: string;
  carName: string;
  position: Vec2;
  velocity: Vec2;
  speed: number; // scalar forward speed, px/s
  acceleration: number; // px/s^2, change in speed since the previous tick (telemetry only)
  angle: number; // radians
  throttle: number; // 0..1, last applied command
  brake: number; // 0..1
  steer: number; // -1..1
  lap: number;
  /** Index into track.checkpoints of the next checkpoint this car must cross. */
  nextCheckpointIndex: number;
  lastInputAt: number; // epoch ms of last valid input received
  rank: number;
}
