import { WebSocketServer } from "ws";
import type { StateMessage, TrackMessage } from "@f1track/shared";
import type { World } from "../simulation/world.js";
import { WS_PORT } from "../config.js";

/**
 * Spectator WebSocket: read-only broadcast (Constitution III — the server is authoritative,
 * the client never influences the simulation). Any inbound client message is ignored.
 */
export class SpectatorServer {
  private readonly wss: WebSocketServer;

  constructor(private readonly world: World) {
    this.wss = new WebSocketServer({ port: WS_PORT });
    this.wss.on("listening", () => {
      console.log(`[ws] spectator socket listening on ${WS_PORT}`);
    });
    this.wss.on("connection", (ws) => {
      const trackMsg: TrackMessage = { type: "track", track: this.world.track };
      ws.send(JSON.stringify(trackMsg));
    });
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
