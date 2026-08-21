import { randomUUID } from "node:crypto";
import type { World } from "../simulation/world.js";
import { RECONNECT_GRACE_MS } from "../config.js";

interface SessionRecord {
  token: string;
  carId: string;
  connected: boolean;
  disconnectedAt: number | null;
}

export interface HelloResult {
  carId: string;
  token: string;
  reused: boolean;
}

/**
 * Token = session identity for a driver script (no user accounts — contracts/network-protocol.md).
 * Reconnecting with a still-valid token resumes the same car instead of creating a new one.
 */
export class SessionManager {
  private byToken = new Map<string, SessionRecord>();

  constructor(private world: World) {}

  handleHello(carName: string, token: string | undefined): HelloResult {
    if (token) {
      const existing = this.byToken.get(token);
      if (existing && this.world.hasCar(existing.carId)) {
        existing.connected = true;
        existing.disconnectedAt = null;
        return { carId: existing.carId, token: existing.token, reused: true };
      }
    }

    const car = this.world.addCar(`car_${randomUUID().slice(0, 8)}`, carName);
    const newToken = randomUUID();
    this.byToken.set(newToken, {
      token: newToken,
      carId: car.carId,
      connected: true,
      disconnectedAt: null,
    });
    return { carId: car.carId, token: newToken, reused: false };
  }

  markDisconnected(token: string): void {
    const rec = this.byToken.get(token);
    if (!rec) return;
    rec.connected = false;
    rec.disconnectedAt = Date.now();
  }

  /** Removes cars whose reconnection grace window has expired. Call periodically. */
  sweepExpired(now = Date.now()): void {
    for (const [token, rec] of this.byToken) {
      if (!rec.connected && rec.disconnectedAt !== null && now - rec.disconnectedAt > RECONNECT_GRACE_MS) {
        this.world.removeCar(rec.carId);
        this.byToken.delete(token);
      }
    }
  }
}
