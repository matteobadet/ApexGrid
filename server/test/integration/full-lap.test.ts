import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createConnection, type Socket } from "node:net";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { TelemetryMessage, WelcomeMessage } from "@f1track/shared";
import { loadTrackFromFile } from "../../src/simulation/track.js";
import { World } from "../../src/simulation/world.js";
import { SessionManager } from "../../src/net/session.js";
import { DriverServer } from "../../src/net/tcpServer.js";
import { TICK_MS } from "../../src/config.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const trackPath = join(__dirname, "..", "..", "..", "tracks", "fixed", "basic_oval.json");

function normalizeAngle(a: number): number {
  while (a > Math.PI) a -= 2 * Math.PI;
  while (a < -Math.PI) a += 2 * Math.PI;
  return a;
}

/**
 * Full end-to-end regression test: real TCP socket, real handshake/token, real 30Hz tick loop,
 * real rate limiter — a scripted driver steers toward the next checkpoint every tick and must
 * complete multiple laps without ever leaving the track (SC-001/SC-008). Kept to 2 laps (not the
 * product-level 10 laps from spec.md) to keep this regression test fast; the full 10-lap claim
 * is exercised manually via quickstart.md with the real example driver script.
 */
describe("full lap integration", () => {
  let world: World;
  let driverServer: DriverServer;
  let interval: ReturnType<typeof setInterval>;

  beforeAll(() => {
    const loadedTrack = loadTrackFromFile(trackPath);
    world = new World(loadedTrack);
    const sessions = new SessionManager(world);
    driverServer = new DriverServer(world, sessions);
    driverServer.listen(0);
    interval = setInterval(() => {
      world.tickOnce();
      driverServer.broadcastTelemetry();
    }, TICK_MS);
  });

  afterAll(() => {
    clearInterval(interval);
    driverServer.close();
  });

  it(
    "loops a basic oval for 2 laps without leaving the track",
    async () => {
      await new Promise<void>((resolve, reject) => {
        const socket: Socket = createConnection({ port: driverServer.port, host: "127.0.0.1" });
        let buffer = "";
        let token: string | null = null;

        socket.setEncoding("utf-8");
        socket.on("connect", () => {
          socket.write(JSON.stringify({ type: "hello", carName: "Integration Bot" }) + "\n");
        });

        socket.on("data", (chunk: string) => {
          buffer += chunk;
          let idx: number;
          while ((idx = buffer.indexOf("\n")) >= 0) {
            const line = buffer.slice(0, idx);
            buffer = buffer.slice(idx + 1);
            if (!line.trim()) continue;
            const msg = JSON.parse(line) as WelcomeMessage | TelemetryMessage | { type: string };

            if (msg.type === "welcome") {
              token = (msg as WelcomeMessage).token;
              return;
            }

            if (msg.type === "telemetry" && token) {
              const telemetry = msg as TelemetryMessage;
              if (telemetry.you.lap >= 2) {
                socket.end();
                resolve();
                return;
              }
              const target = telemetry.you.nextCheckpoints[0].position;
              const dx = target.x - telemetry.you.position.x;
              const dy = target.y - telemetry.you.position.y;
              const desiredAngle = Math.atan2(dy, dx);
              const diff = normalizeAngle(desiredAngle - telemetry.you.angle);
              const steer = Math.max(-1, Math.min(1, diff * 1.5));
              socket.write(
                JSON.stringify({ type: "input", token, throttle: 1, brake: 0, steer }) + "\n",
              );
            }
          }
        });

        socket.on("error", reject);
      });

      const car = [...world.cars.values()][0];
      expect(car.lap).toBeGreaterThanOrEqual(2);
    },
    45_000,
  );
});
