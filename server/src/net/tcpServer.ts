import { createServer, type AddressInfo, type Server, type Socket } from "node:net";
import type { ErrorMessage, WelcomeMessage } from "@f1track/shared";
import type { World } from "../simulation/world.js";
import type { SessionManager } from "./session.js";
import { parseDriverLine, serializeMessage } from "./protocol.js";
import { RateLimiter } from "./rateLimit.js";
import { ACCEL, BRAKE_DECEL, MAX_SPEED, TCP_PORT, TICK_RATE } from "../config.js";

interface Connection {
  socket: Socket;
  buffer: string;
  token: string | null;
  carId: string | null;
  rateLimiter: RateLimiter;
}

function send(socket: Socket, message: object): void {
  if (socket.writable) socket.write(serializeMessage(message));
}

/**
 * TCP driver-script socket: NDJSON framing, handshake/token, rate limiting, and pushing
 * per-car telemetry every tick. See contracts/network-protocol.md for the message contract.
 */
export class DriverServer {
  private readonly server: Server;
  private readonly connectionsByCarId = new Map<string, Connection>();

  constructor(
    private readonly world: World,
    private readonly sessions: SessionManager,
  ) {
    this.server = createServer((socket) => this.onConnection(socket));
  }

  listen(port = TCP_PORT): void {
    this.server.listen(port, () => {
      console.log(`[tcp] driver socket listening on ${(this.server.address() as AddressInfo).port}`);
    });
  }

  close(): void {
    this.server.close();
  }

  get port(): number {
    return (this.server.address() as AddressInfo).port;
  }

  /** Called once per simulation tick: pushes personalized telemetry to every connected script. */
  broadcastTelemetry(): void {
    for (const [carId, conn] of this.connectionsByCarId) {
      const telemetry = this.world.buildTelemetryFor(carId);
      if (telemetry) send(conn.socket, telemetry);
    }
  }

  private onConnection(socket: Socket): void {
    const conn: Connection = {
      socket,
      buffer: "",
      token: null,
      carId: null,
      rateLimiter: new RateLimiter(),
    };
    socket.setEncoding("utf-8");

    socket.on("data", (chunk: string) => {
      conn.buffer += chunk;
      let newlineIndex: number;
      while ((newlineIndex = conn.buffer.indexOf("\n")) >= 0) {
        const line = conn.buffer.slice(0, newlineIndex);
        conn.buffer = conn.buffer.slice(newlineIndex + 1);
        this.handleLine(conn, line);
      }
    });

    socket.on("close", () => {
      if (conn.carId) this.connectionsByCarId.delete(conn.carId);
      if (conn.token) this.sessions.markDisconnected(conn.token);
    });

    socket.on("error", () => {
      // 'close' still fires afterwards and performs cleanup
    });
  }

  private handleLine(conn: Connection, line: string): void {
    if (!conn.rateLimiter.allow()) {
      if (conn.rateLimiter.shouldDisconnect()) {
        const err: ErrorMessage = {
          type: "error",
          code: "RATE_LIMIT",
          message: "too many messages, disconnecting",
        };
        send(conn.socket, err);
        conn.socket.end();
      }
      return;
    }

    const result = parseDriverLine(line);
    if (result.ok === "empty") return;
    if (!result.ok) {
      const err: ErrorMessage = { type: "error", code: "BAD_MESSAGE", message: result.error };
      send(conn.socket, err);
      return;
    }

    const message = result.message;
    if (message.type === "hello") {
      const { carId, token } = this.sessions.handleHello(message.carName, message.token);
      conn.token = token;
      conn.carId = carId;
      this.connectionsByCarId.set(carId, conn);
      const welcome: WelcomeMessage = {
        type: "welcome",
        carId,
        token,
        tickRate: TICK_RATE,
        trackId: this.world.track.id,
        maxSpeed: MAX_SPEED,
        accelRate: ACCEL,
        brakeRate: BRAKE_DECEL,
      };
      send(conn.socket, welcome);
      return;
    }

    // message.type === "input"
    if (!conn.token || message.token !== conn.token || !conn.carId) {
      const err: ErrorMessage = {
        type: "error",
        code: "BAD_TOKEN",
        message: "unknown or expired token",
      };
      send(conn.socket, err);
      return;
    }
    this.world.applyInput(conn.carId, message.throttle, message.brake, message.steer);
  }
}
