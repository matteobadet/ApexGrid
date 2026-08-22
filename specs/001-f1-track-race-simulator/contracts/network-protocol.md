# Contract: Network Protocol (Phase 1 design source for docs/protocol.md)

This is the authoritative message contract. `docs/protocol.md` (written during implementation)
is the polished, public-facing copy of this contract — the two must stay in sync; this file is
the design source, that one is the deliverable for third-party script authors.

## Transport 1 — Driver script connection (TCP)

- Raw TCP socket, one connection per script/car.
- Newline-delimited JSON (NDJSON): each message is one JSON object, UTF-8, terminated by `\n`.
- Messages flow both directions on the same connection.

### `hello` (script → server, first message)

```json
{"type":"hello","carName":"Scuderia Bot"}
```
Reconnection variant (script already has a token from a previous connection):
```json
{"type":"hello","carName":"Scuderia Bot","token":"9f1c2a..."}
```

### `welcome` (server → script, reply to `hello`)

```json
{"type":"welcome","carId":"car_7f3a","token":"9f1c2a...","tickRate":30,"trackId":"monza_short","maxSpeed":220,"accelRate":300,"brakeRate":400}
```
If `hello` carried a valid, still-active token, `welcome` rebinds to the existing car (position,
lap, checkpoint progress are preserved) and may return the same token. If the token is unknown or
its grace window expired, the server treats it as a brand-new car and issues a fresh token.
`maxSpeed`/`accelRate`/`brakeRate` mirror `server/src/config.ts` (`MAX_SPEED`/`ACCEL`/
`BRAKE_DECEL`) so a script can reason about its own vehicle limits without hardcoding them.

### `input` (script → server, any time after `welcome`)

```json
{"type":"input","token":"9f1c2a...","throttle":0.8,"brake":0.0,"steer":-0.3}
```
- `throttle` ∈ [0,1], `brake` ∈ [0,1], `steer` ∈ [-1,1] (negative = left, positive = right).
- Only the **last** `input` received before each tick is applied — there is no queue.
- Rate limit: ~60 messages/second per connection. Excess messages within the current window are
  dropped silently (no error emitted per dropped message); repeated abuse closes the connection
  (see `error` code `RATE_LIMIT` sent once before disconnect).
- If no valid `input` has been received for 500ms, the server applies a neutral command
  (`throttle=0`, `brake=0`, `steer=0`) automatically, every tick, until a new `input` arrives.

### `telemetry` (server → script, every tick, personalized per car)

```json
{
  "type": "telemetry",
  "tick": 12345,
  "you": {
    "carId": "car_7f3a",
    "position": {"x": 120.4, "y": 88.2},
    "velocity": {"x": 3.1, "y": 0.4},
    "speed": 12.3,
    "acceleration": 45.0,
    "angle": 1.57,
    "lap": 2,
    "lapProgress": 0.42,
    "distanceAhead": 96.0,
    "distanceAheadLeft": 140.2,
    "distanceAheadRight": 52.7,
    "distanceLeft": 30.1,
    "distanceRight": 28.9,
    "nextCheckpoints": [
      {"id": 5, "position": {"x": 140, "y": 90}},
      {"id": 6, "position": {"x": 160, "y": 95}}
    ],
    "rank": 1
  },
  "cars": [
    {"carId": "car_2b", "carName": "Rival", "position": {"x": 90, "y": 60}, "angle": 0.2, "lap": 2, "rank": 2}
  ],
  "raceState": "running"
}
```
- `raceState` ∈ `"waiting" | "running" | "paused" | "finished"`.
- `cars` lists every other car currently in the race (not `you`), with a reduced field set.
- `nextCheckpoints` gives at least the next checkpoint, optionally a short lookahead.
- `acceleration` (px/s²): `speed` delta since the previous tick — positive accelerating, negative
  braking/impacting a wall, `0` while coasting (no friction, Constitution IV).
- `distanceAhead`/`distanceAheadLeft`/`distanceAheadRight`/`distanceLeft`/`distanceRight` (px):
  wall-probe distance in 5 directions relative to the car's current heading (0°, ±45°, ±90°) —
  see `server/src/simulation/geometry.ts` `probeWallDistance`.

### `error` (server → script, as needed)

```json
{"type":"error","code":"RATE_LIMIT","message":"too many messages, disconnecting"}
{"type":"error","code":"BAD_TOKEN","message":"unknown or expired token"}
{"type":"error","code":"BAD_MESSAGE","message":"could not parse line as JSON"}
```

## Transport 2 — Spectator connection (WebSocket)

Mostly one-way (server broadcasts, client just listens), **except** the admin commands below —
those genuinely act on the simulation. See Constitution III amendment: this is intentional and
unauthenticated (no account system in this project), not an oversight.

### `track` (server → client, on connect, and again whenever the active circuit changes)

```json
{"type":"track","track": { "...": "full Track JSON, see contracts/track-schema.md" }}
```

### `state` (server → client, periodic, at or below tick rate)

```json
{
  "type": "state",
  "tick": 12345,
  "cars": [
    {"carId":"car_7f3a","carName":"Scuderia Bot","position":{"x":120.4,"y":88.2},"angle":1.57,"lap":2,"rank":1}
  ],
  "raceState": "running"
}
```

### Admin commands (client → server) and their replies

```json
{"type":"listTracks"}
→ {"type":"trackList","tracks":[{"id":"basic_oval","name":"Basic Oval"}]}

{"type":"selectTrack","trackId":"sprint_oval"}
{"type":"importTrack","track": { "...": "full Track JSON" }}
{"type":"launch"}
{"type":"pause"}
{"type":"stop"}
→ {"type":"controlAck","ok":true|false,"message":"..."}
```
- `selectTrack`/`importTrack` success also triggers a `track` broadcast to every connected
  spectator (not just the requester), and resets every connected car onto the new grid rather
  than disconnecting it.
- `importTrack`'s `track` field validates through the exact same `validateTrack` as every other
  circuit source (Constitution V); `id` must additionally match `^[a-z0-9_]+$` and not already
  exist, and the payload is capped (~256KB) — see `server/src/simulation/trackLibrary.ts`.
- `stop` resets every car to lap 0 at its starting grid position; `pause` freezes in place
  (`tickOnce` becomes a no-op outside `raceState:"running"`); `launch` (re)starts the tick loop.

## Cross-cutting rules

- All coordinates are in world units (pixels at `tileSize`=128 scale), origin top-left, matching
  `Track.grid`.
- Unknown fields in an incoming message MUST be ignored, not rejected (forward compatibility).
- A malformed line (invalid JSON, or missing `type`) triggers `error` with code `BAD_MESSAGE` and
  is otherwise ignored — it does not close the connection by itself.
