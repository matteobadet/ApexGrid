import type { ClientToSpectatorMessage, ControlAckMessage, TrackListMessage } from "@f1track/shared";
import type { World } from "../simulation/world.js";
import type { TrackLibrary } from "../simulation/trackLibrary.js";

export interface AdminResult {
  response: ControlAckMessage | TrackListMessage;
  /** True if every connected spectator should be sent a fresh `track` message. */
  trackChanged: boolean;
}

function ack(ok: boolean, message: string): ControlAckMessage {
  return { type: "controlAck", ok, message };
}

/**
 * Handles the spectator connection's admin commands (track selector/importer, launch/pause/stop
 * — see client/src/spectator/controls.ts). This is the one place the spectator WebSocket stops
 * being purely read-only; see Constitution III amendment for the trust-model caveat (no auth).
 */
export class AdminController {
  constructor(
    private readonly world: World,
    private readonly library: TrackLibrary,
  ) {}

  handleMessage(raw: string): AdminResult {
    let message: ClientToSpectatorMessage;
    try {
      message = JSON.parse(raw);
    } catch {
      return { response: ack(false, "invalid JSON"), trackChanged: false };
    }

    switch (message.type) {
      case "listTracks":
        return { response: { type: "trackList", tracks: this.library.list() }, trackChanged: false };

      case "launch":
        this.world.launch();
        return { response: ack(true, "race launched"), trackChanged: false };

      case "pause":
        this.world.pauseRace();
        return { response: ack(true, "race paused"), trackChanged: false };

      case "stop":
        this.world.stopRace();
        return { response: ack(true, "race stopped and reset"), trackChanged: false };

      case "selectTrack":
        try {
          const loaded = this.library.loadById(message.trackId);
          this.world.selectTrack(loaded);
          return { response: ack(true, `track "${loaded.track.name}" loaded`), trackChanged: true };
        } catch (err) {
          return { response: ack(false, (err as Error).message), trackChanged: false };
        }

      case "importTrack":
        try {
          const loaded = this.library.import(message.track, JSON.stringify(message.track).length);
          this.world.selectTrack(loaded);
          return { response: ack(true, `track "${loaded.track.name}" imported and loaded`), trackChanged: true };
        } catch (err) {
          return { response: ack(false, (err as Error).message), trackChanged: false };
        }

      default:
        return { response: ack(false, "unknown command"), trackChanged: false };
    }
  }
}
