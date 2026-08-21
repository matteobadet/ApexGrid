import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { loadTrackFromFile } from "./simulation/track.js";
import { TrackLibrary } from "./simulation/trackLibrary.js";
import { World } from "./simulation/world.js";
import { SessionManager } from "./net/session.js";
import { AdminController } from "./net/adminController.js";
import { DriverServer } from "./net/tcpServer.js";
import { SpectatorServer } from "./net/wsServer.js";
import { TICK_MS } from "./config.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const tracksRoot = join(__dirname, "..", "..", "tracks");
const fixedDir = join(tracksRoot, "fixed");
const importedDir = join(tracksRoot, "imported");

const trackId = process.argv[2] ?? "basic_oval";
const loadedTrack = loadTrackFromFile(join(fixedDir, `${trackId}.json`));

const world = new World(loadedTrack);
const sessions = new SessionManager(world);
const trackLibrary = new TrackLibrary(fixedDir, importedDir);
const adminController = new AdminController(world, trackLibrary);

const driverServer = new DriverServer(world, sessions);
const spectatorServer = new SpectatorServer(world, adminController);

driverServer.listen();

setInterval(() => {
  world.tickOnce();
  driverServer.broadcastTelemetry();
  spectatorServer.broadcastState();
  sessions.sweepExpired();
}, TICK_MS);

console.log(`[world] loaded track "${world.track.name}" (${world.track.id})`);
