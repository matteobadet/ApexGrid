import { WebSocketServer, type WebSocket } from "ws";
import type { StateMessage, TrackMessage } from "@f1track/shared";
import type { World } from "../simulation/world.js";
import type { AdminController } from "./adminController.js";
import { WS_PORT } from "../config.js";

/** Hard cap on an inbound spectator message (mainly the track importer) — no auth on this path. */
const MAX_MESSAGE_BYTES = 300_000;

/**
 * Spectator WebSocket. Broadcasts track/state to everyone; also accepts the admin commands
 * handled by AdminController (track selector/importer, launch/pause/stop) — see Constitution III
 * amendment. Anything that isn't valid JSON or exceeds the size cap gets a `controlAck` error
 * back instead of being applied.
 */
export class SpectatorServer {
  private readonly wss: WebSocketServer;

  constructor(
    private readonly world: World,
    private readonly controller: AdminController,
  ) {
    this.wss = new WebSocketServer({ port: WS_PORT });
    this.wss.on("listening", () => {
      console.log(`[ws] spectator socket listening on ${WS_PORT}`);
    });
    this.wss.on("connection", (ws) => {
      this.sendTrackTo(ws);

      ws.on("message", (data) => {
        const raw = data.toString();
        if (raw.length > MAX_MESSAGE_BYTES) {
          ws.send(JSON.stringify({ type: "controlAck", ok: false, message: "message too large" }));
          return;
        }
        const { response, trackChanged } = this.controller.handleMessage(raw);
        ws.send(JSON.stringify(response));
        if (trackChanged) this.broadcastTrack();
      });
    });
  }

  private sendTrackTo(ws: WebSocket): void {
    const trackMsg: TrackMessage = { type: "track", track: this.world.track };
    ws.send(JSON.stringify(trackMsg));
  }

  broadcastTrack(): void {
    const payload = JSON.stringify({ type: "track", track: this.world.track } satisfies TrackMessage);
    for (const client of this.wss.clients) {
      if (client.readyState === client.OPEN) client.send(payload);
    }
  }

  broadcastState(): void {
    const stateMsg: StateMessage = {
      type: "state",
      tick: this.world.tick,
      cars: this.world.carsSummary(),
      raceState: this.world.raceState,
    };
    const payload = JSON.stringify(stateMsg);
    for (const client of this.wss.clients) {
      if (client.readyState === client.OPEN) client.send(payload);
    }
  }

  close(): void {
    this.wss.close();
  }
}
