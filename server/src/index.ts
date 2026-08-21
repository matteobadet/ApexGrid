import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { loadTrackFromFile } from "./simulation/track.js";
import { World } from "./simulation/world.js";
import { SessionManager } from "./net/session.js";
import { DriverServer } from "./net/tcpServer.js";
import { SpectatorServer } from "./net/wsServer.js";
import { TICK_MS } from "./config.js";

const __dirname = dirname(fileURLToPath(import.meta.url));

const trackId = process.argv[2] ?? "basic_oval";
const trackPath = join(__dirname, "..", "..", "tracks", "fixed", `${trackId}.json`);

const loadedTrack = loadTrackFromFile(trackPath);
const world = new World(loadedTrack);
const sessions = new SessionManager(world);

const driverServer = new DriverServer(world, sessions);
const spectatorServer = new SpectatorServer(world);

driverServer.listen();

setInterval(() => {
  world.tickOnce();
  driverServer.broadcastTelemetry();
  spectatorServer.broadcastState();
  sessions.sweepExpired();
}, TICK_MS);

console.log(`[world] loaded track "${world.track.name}" (${world.track.id})`);
