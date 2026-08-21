#!/usr/bin/env python3
"""Minimal F1 Track driver script.

Connects to the server's TCP driver port, completes the handshake, and then drives full
throttle while steering toward the next checkpoint each tick. This is intentionally simple —
see docs/protocol.md for the full message contract if you want to build something smarter.

Usage:
    python basic_driver.py --host localhost --port 7878 --name "Test Bot"
"""

from __future__ import annotations

import argparse
import json
import math
import socket


def normalize_angle(angle: float) -> float:
    while angle > math.pi:
        angle -= 2 * math.pi
    while angle < -math.pi:
        angle += 2 * math.pi
    return angle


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
    parser.add_argument("--name", default="Basic Python Bot")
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
        target = you["nextCheckpoints"][0]["position"]

        dx = target["x"] - you["position"]["x"]
        dy = target["y"] - you["position"]["y"]
        desired_angle = math.atan2(dy, dx)
        angle_diff = normalize_angle(desired_angle - you["angle"])

        # Simple proportional steering toward the next checkpoint; full throttle at all times.
        steer = max(-1.0, min(1.0, angle_diff * 1.5))

        send(sock, {
            "type": "input",
            "token": token,
            "throttle": 1.0,
            "brake": 0.0,
            "steer": steer,
        })

        if message["tick"] % 30 == 0:
            print(
                f"tick={message['tick']} lap={you['lap']} rank={you['rank']} "
                f"pos=({you['position']['x']:.1f},{you['position']['y']:.1f})"
            )


if __name__ == "__main__":
    main()
