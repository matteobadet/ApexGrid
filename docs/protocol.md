# F1 Track — Network Protocol

This document is the complete, standalone reference for writing a driver script. You do not need
to read the server's source code — everything your script needs to send and expect to receive is
described here.

There are two independent connections:

1. **Driver script → server**: raw TCP socket. This is how you control a car. One connection =
   one car.
2. **Spectator → server**: WebSocket, read-only. This is for building a viewer/dashboard, not for
   driving. It is documented at the end of this file for completeness.

## 1. Transport & framing

- Connect a plain TCP socket to the server's driver port (default **7878**).
- Every message, in both directions, is exactly **one JSON object per line**, UTF-8 encoded,
  terminated by a single `\n` (newline) character. This is sometimes called NDJSON.
- There is no other framing: no length prefix, no binary header. Any text-capable TCP client in
  any language can speak this protocol.
- Unknown fields in a message you receive should be ignored (the protocol may grow new optional
  fields over time without breaking existing scripts).

## 2. Handshake

The first line your script sends **must** be a `hello` message with the name you want your car to
display:

```json
{"type":"hello","carName":"Scuderia Bot"}
```

The server responds with `welcome`:

```json
{
  "type": "welcome",
  "carId": "car_7f3a",
  "token": "9f1c2a3b-...",
  "tickRate": 30,
  "trackId": "basic_oval",
  "maxSpeed": 220,
  "accelRate": 300,
  "brakeRate": 400
}
```

- `carId` identifies your car internally.
- `token` is your session key. **You must include it in every message you send from now on.**
  There is no separate login/account system — the token is the only thing that proves a message
  belongs to your car.
- `tickRate` is the server's simulation rate in Hz (how often physics/telemetry update).
- `trackId` is the circuit currently loaded.
- `maxSpeed` (px/s), `accelRate` (px/s² gained per tick at full throttle) and `brakeRate` (px/s²
  lost per tick at full brake) describe your car's physical limits — e.g. `maxSpeed / accelRate`
  tells you roughly how many seconds it takes to reach top speed from a stop.

### Reconnecting

If your script's TCP connection drops (network hiccup, restart, etc.), you can reconnect and
resume the *same* car — same position, same lap count, same checkpoint progress — by sending
`hello` again with your previous token:

```json
{"type":"hello","carName":"Scuderia Bot","token":"9f1c2a3b-..."}
```

If the token is still valid, `welcome` comes back with the same `carId`. If it has expired (the
reconnection window is limited — don't wait too long), you'll get a fresh `carId`/`token` and your
car restarts as new.

## 3. Driving: sending `input`

At any point after `welcome`, send `input` messages to control your car:

```json
{"type":"input","token":"9f1c2a3b-...","throttle":0.8,"brake":0.0,"steer":-0.3}
```

| Field      | Range   | Meaning                                      |
|------------|---------|-----------------------------------------------|
| `throttle` | 0 to 1  | how hard you're accelerating                  |
| `brake`    | 0 to 1  | how hard you're braking                       |
| `steer`    | -1 to 1 | negative = steer left, positive = steer right |

**Important details:**

- The server only ever applies the **last** `input` it received before each simulation tick.
  There is no queue — sending 10 inputs between two ticks has the same effect as sending 1.
- **Rate limit**: don't send more than ~60 messages per second on this connection. Anything past
  that is silently dropped; repeatedly hitting the limit gets you disconnected. In practice,
  sending one `input` per tick (matching `tickRate`, i.e. ~30/s) is more than enough — there's no
  benefit to sending faster.
- **Timeout**: if the server hasn't received a valid `input` from you in the last 500ms, it
  automatically applies a neutral command (`throttle=0, brake=0, steer=0`) to your car until you
  send a new one. Your car won't run away on its own if your script stalls, but it also won't
  brake or steer for you — send inputs regularly.

## 4. Reading `telemetry`

Every simulation tick, the server sends you a `telemetry` message with everything you need to
decide your next move:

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

- `you` is your own car's full state. `angle` is in radians (0 = facing +x, increasing
  clockwise in screen coordinates). `nextCheckpoints` gives you the checkpoint(s) you need to
  reach next, in order — steering toward `nextCheckpoints[0].position` is the simplest way to
  follow the track.
- `acceleration` (px/s²) is how fast `speed` is currently changing: positive while gaining speed,
  negative while braking or (after a wall impact) being forced to a stop, `0` while coasting at a
  steady speed (there's no friction — see Constitution IV — so `throttle=brake=0` holds speed,
  it doesn't decay it).
- `distanceAhead`, `distanceAheadLeft`, `distanceAheadRight`, `distanceLeft` and `distanceRight`
  (px) are how far the nearest wall is in each direction relative to your car's current heading:
  straight ahead, 45° to each side, and directly to each side. Use these to react to an upcoming
  wall/turn before you're already on top of it — `distanceAhead` shrinking fast is your cue to
  brake or turn.
- `cars` lists every *other* car currently racing (not you), with a smaller set of fields.
- `raceState` is `"waiting"`, `"running"`, `"paused"`, or `"finished"`. Physics only advance
  while `"running"` — your car sits exactly still (and `tick` stops incrementing) whenever an
  operator pauses or stops the race from the spectator page's control panel (§6).

A basic strategy — full throttle, steer toward `nextCheckpoints[0]` — is enough to complete laps
on a simple circuit. See [`examples/drivers/python/basic_driver.py`](../examples/drivers/python/basic_driver.py)
for a working implementation of exactly that.

## 5. Errors

The server may send you an `error` message instead of (or in addition to) normal traffic:

```json
{"type":"error","code":"RATE_LIMIT","message":"too many messages, disconnecting"}
```

| Code          | Meaning                                                        |
|---------------|------------------------------------------------------------------|
| `RATE_LIMIT`  | You exceeded the message rate limit; the connection is closing. |
| `BAD_TOKEN`   | An `input` was sent with an unknown/expired token.               |
| `BAD_MESSAGE` | A line couldn't be parsed (bad JSON, unknown `type`, missing field). Non-fatal — fix and keep sending. |

## 6. Spectator connection (WebSocket)

If you're building a viewer instead of a driver script, connect a WebSocket to the server's
spectator port (default **7879**) instead of the TCP port above.

On connect, you get the full circuit once:

```json
{"type":"track","track": { "id": "basic_oval", "name": "Basic Oval", "grid": {"...": "..."}, "tiles": ["..."], "checkpoints": ["..."], "startPosition": {"...": "..."} }}
```
You also get a fresh `track` message any time the active circuit changes (see admin commands
below) — not just on your own connect.

Then, periodically, the live race state:

```json
{"type":"state","tick":12345,"cars":[{"carId":"car_7f3a","carName":"Scuderia Bot","position":{"x":120.4,"y":88.2},"angle":1.57,"lap":2,"rank":1}],"raceState":"running"}
```

### Admin commands (spectator → server)

Unlike everything else on this connection, these messages DO act on the simulation — they back
the control panel (track selector/importer, launch/pause/stop) on the spectator page. **There is
no authentication**: anything connected to this port can send them. Every message gets exactly
one reply, either a `trackList` or a `controlAck`.

```json
{"type":"listTracks"}
→ {"type":"trackList","tracks":[{"id":"basic_oval","name":"Basic Oval"}, {"...": "..."}]}

{"type":"selectTrack","trackId":"sprint_oval"}
→ {"type":"controlAck","ok":true,"message":"track \"Sprint Oval\" loaded"}
  (also triggers a fresh `track` broadcast to every connected spectator)

{"type":"importTrack","track": { "id": "my_track", "...": "..." }}
→ {"type":"controlAck","ok":true,"message":"track \"My Track\" imported and loaded"}
  (the full Track JSON — same shape as a `track` message's payload; validated the same way as
  every other circuit in the project, id must be unique and match `^[a-z0-9_]+$`, ~256KB cap;
  also triggers a fresh `track` broadcast on success)

{"type":"launch"}
→ {"type":"controlAck","ok":true,"message":"race launched"}

{"type":"pause"}
→ {"type":"controlAck","ok":true,"message":"race paused"}

{"type":"stop"}
→ {"type":"controlAck","ok":true,"message":"race stopped and reset"}
  (every connected car is reset to its starting grid position, lap 0)
```

`selectTrack`/`importTrack` reset every currently-connected car onto the new track's grid
(position, lap, checkpoint progress) rather than disconnecting them — a driver script doesn't
need to reconnect when the operator changes circuit, its next telemetry just reflects the new
track. A `controlAck` with `"ok":false` means the command was rejected (unknown track id, invalid
upload, malformed JSON, …); the `message` explains why and nothing changes.

## 7. Coordinates

All positions are in world pixels, matching the circuit's `grid.tileSize` (128px per tile in the
tracks shipped with this project). Origin `(0,0)` is the top-left corner of the grid; `x`
increases to the right, `y` increases downward.
