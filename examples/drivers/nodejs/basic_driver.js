#!/usr/bin/env node
/**
 * Minimal F1 Track driver script (Node.js, no dependencies).
 *
 * Connects to the server's TCP driver port, completes the handshake, and then drives full
 * throttle while steering toward the next checkpoint each tick. Mirrors
 * examples/drivers/python/basic_driver.py — see docs/protocol.md for the full message contract.
 *
 * Usage:
 *   node basic_driver.js --host localhost --port 7878 --name "Test Bot"
 */

const net = require("node:net");

function argValue(flag, fallback) {
  const index = process.argv.indexOf(flag);
  return index >= 0 ? process.argv[index + 1] : fallback;
}

const host = argValue("--host", "localhost");
const port = Number(argValue("--port", "7878"));
const name = argValue("--name", "Basic Node Bot");

function normalizeAngle(angle) {
  while (angle > Math.PI) angle -= 2 * Math.PI;
  while (angle < -Math.PI) angle += 2 * Math.PI;
  return angle;
}

function send(socket, message) {
  socket.write(JSON.stringify(message) + "\n");
}

const socket = net.createConnection({ host, port }, () => {
  console.log(`Connected to ${host}:${port}, sending handshake as '${name}'...`);
  send(socket, { type: "hello", carName: name });
});

let token = null;
let buffer = "";

socket.setEncoding("utf-8");
socket.on("data", (chunk) => {
  buffer += chunk;
  let newlineIndex;
  while ((newlineIndex = buffer.indexOf("\n")) >= 0) {
    const line = buffer.slice(0, newlineIndex);
    buffer = buffer.slice(newlineIndex + 1);
    if (!line.trim()) continue;
    const message = JSON.parse(line);

    if (message.type === "welcome") {
      token = message.token;
      console.log(`Welcome! carId=${message.carId} token=${token} track=${message.trackId}`);
      continue;
    }

    if (message.type === "error") {
      console.log(`Server error [${message.code}]: ${message.message}`);
      continue;
    }

    if (message.type !== "telemetry" || !token) continue;

    const you = message.you;
    const target = you.nextCheckpoints[0].position;
    const dx = target.x - you.position.x;
    const dy = target.y - you.position.y;
    const desiredAngle = Math.atan2(dy, dx);
    const angleDiff = normalizeAngle(desiredAngle - you.angle);

    // Simple proportional steering toward the next checkpoint; full throttle at all times.
    const steer = Math.max(-1, Math.min(1, angleDiff * 1.5));

    send(socket, { type: "input", token, throttle: 1, brake: 0, steer });

    if (message.tick % 30 === 0) {
      console.log(
        `tick=${message.tick} lap=${you.lap} rank=${you.rank} ` +
          `pos=(${you.position.x.toFixed(1)},${you.position.y.toFixed(1)})`,
      );
    }
  }
});

socket.on("error", (err) => {
  console.error("Connection error:", err.message);
});
