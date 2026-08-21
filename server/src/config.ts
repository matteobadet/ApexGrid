export const TICK_RATE = 30;
export const TICK_MS = 1000 / TICK_RATE;

export const TCP_PORT = 7878;
export const WS_PORT = 7879;

/** Contract: docs/protocol.md — no input received for this long -> neutral command applied. */
export const INPUT_TIMEOUT_MS = 500;

/** Contract: docs/protocol.md — ~60 msg/s per connection, excess dropped. */
export const RATE_LIMIT_MESSAGES_PER_WINDOW = 60;
export const RATE_LIMIT_WINDOW_MS = 1000;
/** Number of rate-limited windows in a row before the connection is dropped for abuse. */
export const RATE_LIMIT_VIOLATIONS_BEFORE_DISCONNECT = 5;

/** How long a disconnected script may reconnect with its token and resume the same car. */
export const RECONNECT_GRACE_MS = 30_000;

// Simplified arcade physics (Constitution IV: no friction, no drift, no damage).
export const MAX_SPEED = 220; // px/s
export const ACCEL = 300; // px/s^2
export const BRAKE_DECEL = 400; // px/s^2
export const TURN_RATE = 3; // rad/s at full steer

export const WALL_PROBE_STEP = 4; // px, resolution for distanceToLeftWall/RightWall
export const WALL_PROBE_MAX_RANGE = 256; // px
