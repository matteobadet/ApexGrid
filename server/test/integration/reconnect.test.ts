import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createConnection, type Socket } from "node:net";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { WelcomeMessage } from "@f1track/shared";
import { loadTrackFromFile } from "../../src/simulation/track.js";
import { World } from "../../src/simulation/world.js";
import { SessionManager } from "../../src/net/session.js";
import { DriverServer } from "../../src/net/tcpServer.js";
import { TICK_MS } from "../../src/config.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const trackPath = join(__dirname, "..", "..", "..", "tracks", "fixed", "basic_oval.json");

function connectAndHello(port: number, carName: string, token?: string): Promise<{ socket: Socket; welcome: WelcomeMessage }> {
  return new Promise((resolve, reject) => {
    const socket = createConnection({ port, host: "127.0.0.1" });
    let buffer = "";
    socket.setEncoding("utf-8");
    socket.on("connect", () => {
      socket.write(JSON.stringify({ type: "hello", carName, token }) + "\n");
    });
    socket.on("data", (chunk: string) => {
      buffer += chunk;
      const idx = buffer.indexOf("\n");
      if (idx >= 0) {
        const welcome = JSON.parse(buffer.slice(0, idx)) as WelcomeMessage;
        resolve({ socket, welcome });
      }
    });
    socket.on("error", reject);
  });
}

/** Contract: reconnecting with a still-valid token resumes the same car (FR-003). */
describe("reconnection", () => {
  let world: World;
  let driverServer: DriverServer;
  let interval: ReturnType<typeof setInterval>;

  beforeAll(() => {
    const loadedTrack = loadTrackFromFile(trackPath);
    world = new World(loadedTrack);
    const sessions = new SessionManager(world);
    driverServer = new DriverServer(world, sessions);
    driverServer.listen(0);
    interval = setInterval(() => world.tickOnce(), TICK_MS);
  });

  afterAll(() => {
    clearInterval(interval);
    driverServer.close();
  });

  it("resumes the same car and does not reset its progress", async () => {
    const first = await connectAndHello(driverServer.port, "Reconnect Bot");
    const carId = first.welcome.carId;
    const token = first.welcome.token;
    const startPosition = { ...world.cars.get(carId)!.position };

    world.applyInput(carId, 1, 0, 0);
    await new Promise((r) => setTimeout(r, 200)); // let a few ticks move the car
    const positionBeforeDisconnect = { ...world.cars.get(carId)!.position };
    expect(positionBeforeDisconnect).not.toEqual(startPosition); // sanity: it actually moved

    first.socket.end();
    await new Promise((r) => setTimeout(r, 50));

    const second = await connectAndHello(driverServer.port, "Reconnect Bot", token);
    expect(second.welcome.carId).toBe(carId);
    // The car keeps its progress across the reconnect instead of being reset to the start line.
    // (It may have kept moving in the meantime — the last applied input is sticky — so we only
    // assert continuity, not an exact position match to the pre-disconnect snapshot.)
    expect(world.cars.get(carId)!.position).not.toEqual(startPosition);
    expect(positionBeforeDisconnect).not.toEqual(startPosition);

    second.socket.end();
  });
});
