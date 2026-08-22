#!/usr/bin/env python3
"""F1 Track driver script that navigates purely from wall-distance sensors.

Unlike basic_driver.py, this bot never looks at `nextCheckpoints` to steer — it only reacts to
`distanceAhead`, `distanceAheadLeft`, `distanceAheadRight`, `distanceLeft` and `distanceRight`
(see docs/protocol.md §4). It has no idea where the track actually goes; it just tries to stay
centered between the two nearest walls and slows down when a wall is coming up ahead. This is a
classic reactive/"wall-following" strategy — the same idea a proximity-sensor robot would use in
a maze, adapted to a closed racing loop.

Usage:
    python wall_follower_bot.py --host localhost --port 7878 --name "Wall Follower"
"""

from __future__ import annotations

import argparse
import json
import socket

# How strongly to react to a left/right wall-distance imbalance (steer away from the closer
# side). Diagonal sensors get a smaller weight than the direct side sensors: they mostly serve
# to start turning a little early, before the direct side sensors would otherwise catch it.
SIDE_GAIN = 1.0 / 90.0
DIAGONAL_GAIN = 1.0 / 140.0

# Throttle ramps down as the front sensor gets closer than this (px); never below MIN_THROTTLE
# so the car keeps enough momentum to actually steer through a corner instead of stalling.
SLOWDOWN_DISTANCE = 130.0
MIN_THROTTLE = 0.35
# Below this front distance, brake proportionally on top of easing off the throttle.
BRAKE_DISTANCE = 45.0


def read_lines(sock: socket.socket):
    """Yields one decoded JSON message per complete NDJSON line received."""
    buffer = ""
    while True:
        chunk = sock.recv(4096)
        if not chunk:
            return
        buffer += chunk.decode("utf-8")
        while "\n" in buffer:
            line, buffer = buffer.split("\n", 1)
            if line.strip():
                yield json.loads(line)


def send(sock: socket.socket, message: dict) -> None:
    sock.sendall((json.dumps(message) + "\n").encode("utf-8"))


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--host", default="localhost")
    parser.add_argument("--port", type=int, default=7878)
    parser.add_argument("--name", default="Wall Follower")
    args = parser.parse_args()

    sock = socket.create_connection((args.host, args.port))
    print(f"Connected to {args.host}:{args.port}, sending handshake as '{args.name}'...")
    send(sock, {"type": "hello", "carName": args.name})

    token: str | None = None

    for message in read_lines(sock):
        msg_type = message.get("type")

        if msg_type == "welcome":
            token = message["token"]
            print(f"Welcome! carId={message['carId']} token={token} track={message['trackId']}")
            continue

        if msg_type == "error":
            print(f"Server error [{message['code']}]: {message['message']}")
            continue

        if msg_type != "telemetry" or token is None:
            continue

        you = message["you"]

        # Positive steer = right (protocol convention). A wall closer on the right than the left
        # should push us left, i.e. steer should go negative when distanceRight < distanceLeft —
        # which is exactly what (distanceRight - distanceLeft) gives us.
        side_error = you["distanceRight"] - you["distanceLeft"]
        diagonal_error = you["distanceAheadRight"] - you["distanceAheadLeft"]
        steer = side_error * SIDE_GAIN + diagonal_error * DIAGONAL_GAIN
        steer = max(-1.0, min(1.0, steer))

        distance_ahead = you["distanceAhead"]
        throttle = max(MIN_THROTTLE, min(1.0, distance_ahead / SLOWDOWN_DISTANCE))
        brake = max(0.0, (BRAKE_DISTANCE - distance_ahead) / BRAKE_DISTANCE)

        send(sock, {
            "type": "input",
            "token": token,
            "throttle": throttle,
            "brake": brake,
            "steer": steer,
        })

        if message["tick"] % 30 == 0:
            print(
                f"tick={message['tick']} lap={you['lap']} rank={you['rank']} "
                f"ahead={distance_ahead:.0f} left={you['distanceLeft']:.0f} right={you['distanceRight']:.0f} "
                f"pos=({you['position']['x']:.1f},{you['position']['y']:.1f})"
            )


if __name__ == "__main__":
    main()
