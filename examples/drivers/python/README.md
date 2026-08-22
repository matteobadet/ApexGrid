# Example driver: Python

`basic_driver.py` is a minimal, dependency-free (standard library only) driver script for F1
Track. It demonstrates the full protocol lifecycle: connect, handshake, receive a token, then
drive using telemetry.

It is intentionally simple — full throttle, proportional steering toward the next checkpoint —
not a competitive driving strategy. Use it as a starting point, or as a reference for writing a
driver in a different language; the full message contract is documented in
[`docs/protocol.md`](../../../docs/protocol.md).

## Run it

Requires Python 3.9+, no extra packages.

```bash
python basic_driver.py --host localhost --port 7878 --name "Test Bot"
```

Run it against a local F1 Track server (see the repository root `README.md` /
`specs/001-f1-track-race-simulator/quickstart.md` for how to start one).

## `wall_follower_bot.py`

A second example with a completely different strategy: it never looks at `nextCheckpoints` to
steer. It only reacts to the 5 wall-distance sensors (`distanceAhead`, `distanceAheadLeft`,
`distanceAheadRight`, `distanceLeft`, `distanceRight`) — steering to stay centered between the
two nearest walls, and easing off the throttle (then braking) as a wall ahead gets close. It has
no idea where the track actually leads; it just follows the corridor it's currently in, the way a
maze-solving robot with only proximity sensors would.

```bash
python wall_follower_bot.py --host localhost --port 7878 --name "Wall Follower"
```
