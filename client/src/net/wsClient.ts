import type { ServerToSpectatorMessage, StateMessage, Track } from "@f1track/shared";

export interface SpectatorClientHandlers {
  onTrack: (track: Track) => void;
  onState: (state: StateMessage) => void;
  onConnectionChange: (connected: boolean) => void;
}

const RECONNECT_DELAY_MS = 1500;

/**
 * Read-only spectator connection (Constitution III — the client never influences the
 * simulation, so this only ever listens; there is nothing to send).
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

  private scheduleReconnect(): void {
    if (this.reconnectTimer !== null) return;
    this.reconnectTimer = window.setTimeout(() => {
      this.reconnectTimer = null;
      this.connect();
    }, RECONNECT_DELAY_MS);
  }
}
