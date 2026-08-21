import type {
  ClientToSpectatorMessage,
  ControlAckMessage,
  ServerToSpectatorMessage,
  StateMessage,
  Track,
  TrackListMessage,
} from "@f1track/shared";

export interface SpectatorClientHandlers {
  onTrack: (track: Track) => void;
  onState: (state: StateMessage) => void;
  onConnectionChange: (connected: boolean) => void;
  onTrackList: (message: TrackListMessage) => void;
  onControlAck: (message: ControlAckMessage) => void;
}

const RECONNECT_DELAY_MS = 1500;

/**
 * Spectator connection. Mostly read-only (track/state broadcasts), but also carries the admin
 * commands (track selector/importer, launch/pause/stop — see Constitution III amendment): this
 * is the one place the client is allowed to influence the simulation, and only because the user
 * explicitly clicked a control-panel button, never automatically.
 */
export class SpectatorClient {
  private ws: WebSocket | null = null;
  private reconnectTimer: number | null = null;
  private closedByUser = false;

  constructor(
    private readonly url: string,
    private readonly handlers: SpectatorClientHandlers,
  ) {}

  connect(): void {
    this.closedByUser = false;
    const ws = new WebSocket(this.url);
    this.ws = ws;

    ws.addEventListener("open", () => this.handlers.onConnectionChange(true));

    ws.addEventListener("message", (event) => {
      const message = JSON.parse(event.data as string) as ServerToSpectatorMessage;
      if (message.type === "track") this.handlers.onTrack(message.track);
      else if (message.type === "state") this.handlers.onState(message);
      else if (message.type === "trackList") this.handlers.onTrackList(message);
      else if (message.type === "controlAck") this.handlers.onControlAck(message);
    });

    ws.addEventListener("close", () => {
      this.handlers.onConnectionChange(false);
      if (!this.closedByUser) this.scheduleReconnect();
    });

    ws.addEventListener("error", () => ws.close());
  }

  close(): void {
    this.closedByUser = true;
    this.ws?.close();
  }

  send(message: ClientToSpectatorMessage): void {
    if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(message));
  }

  private scheduleReconnect(): void {
    if (this.reconnectTimer !== null) return;
    this.reconnectTimer = window.setTimeout(() => {
      this.reconnectTimer = null;
      this.connect();
    }, RECONNECT_DELAY_MS);
  }
}
