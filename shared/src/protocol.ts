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
  /** px/s, the speed a car can never exceed. */
  maxSpeed: number;
  /** px/s^2 gained per tick at full throttle. */
  accelRate: number;
  /** px/s^2 lost per tick at full brake. */
  brakeRate: number;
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
  /** px/s^2, change in speed since the previous tick — positive while accelerating, negative
   * while braking/coasting-down. */
  acceleration: number;
  angle: number;
  lap: number;
  lapProgress: number;
  /** Distance (px) to the nearest wall in each direction relative to the car's heading. */
  distanceAhead: number;
  distanceAheadLeft: number;
  distanceAheadRight: number;
  distanceLeft: number;
  distanceRight: number;
  nextCheckpoints: CheckpointRef[];
  rank: number;
}

export type RaceState = "waiting" | "running" | "paused" | "finished";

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

export interface TrackSummary {
  id: string;
  name: string;
}

export interface TrackListMessage {
  type: "trackList";
  tracks: TrackSummary[];
}

export interface ControlAckMessage {
  type: "controlAck";
  ok: boolean;
  message: string;
}

export type ServerToSpectatorMessage = TrackMessage | StateMessage | TrackListMessage | ControlAckMessage;

/**
 * Admin/control commands, spectator -> server. Unlike the rest of the spectator connection
 * these DO act on the simulation (select/import a track, launch/pause/stop the race) — see
 * Constitution III amendment and docs/protocol.md for the trust-model caveat: there is no
 * authentication, so anyone with the spectator page can issue these.
 */
export interface ListTracksMessage {
  type: "listTracks";
}

export interface SelectTrackMessage {
  type: "selectTrack";
  trackId: string;
}

export interface ImportTrackMessage {
  type: "importTrack";
  track: Track;
}

export interface LaunchMessage {
  type: "launch";
}

export interface PauseMessage {
  type: "pause";
}

export interface StopMessage {
  type: "stop";
}

export type ClientToSpectatorMessage =
  | ListTracksMessage
  | SelectTrackMessage
  | ImportTrackMessage
  | LaunchMessage
  | PauseMessage
  | StopMessage;
