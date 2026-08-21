import type { Track } from "./track.js";

export interface Vec2 {
  x: number;
  y: number;
}

// --- Driver protocol (raw TCP, NDJSON, both directions) ---

export interface HelloMessage {
  type: "hello";
  carName: string;
  /** Present when the script is trying to resume a previous session. */
  token?: string;
}

export interface WelcomeMessage {
  type: "welcome";
  carId: string;
  token: string;
  tickRate: number;
  trackId: string;
}

export interface InputMessage {
  type: "input";
  token: string;
  /** 0..1 */
  throttle: number;
  /** 0..1 */
  brake: number;
  /** -1..1, negative = left, positive = right */
  steer: number;
}

export interface CheckpointRef {
  id: number;
  position: Vec2;
}

export interface CarSummary {
  carId: string;
  carName: string;
  position: Vec2;
  angle: number;
  lap: number;
  rank: number;
}

export interface YouTelemetry {
  carId: string;
  position: Vec2;
  velocity: Vec2;
  speed: number;
  angle: number;
  lap: number;
  lapProgress: number;
  distanceToLeftWall: number;
  distanceToRightWall: number;
  nextCheckpoints: CheckpointRef[];
  rank: number;
}

export type RaceState = "waiting" | "running" | "finished";

export interface TelemetryMessage {
  type: "telemetry";
  tick: number;
  you: YouTelemetry;
  cars: CarSummary[];
  raceState: RaceState;
}

export type ErrorCode = "RATE_LIMIT" | "BAD_TOKEN" | "BAD_MESSAGE";

export interface ErrorMessage {
  type: "error";
  code: ErrorCode;
  message: string;
}

export type DriverToServerMessage = HelloMessage | InputMessage;
export type ServerToDriverMessage = WelcomeMessage | TelemetryMessage | ErrorMessage;

// --- Spectator protocol (WebSocket, server -> client only) ---

export interface TrackMessage {
  type: "track";
  track: Track;
}

export interface StateMessage {
  type: "state";
  tick: number;
  cars: CarSummary[];
  raceState: RaceState;
}

export type ServerToSpectatorMessage = TrackMessage | StateMessage;
