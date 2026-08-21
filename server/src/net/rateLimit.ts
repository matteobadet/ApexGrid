import {
  RATE_LIMIT_MESSAGES_PER_WINDOW,
  RATE_LIMIT_VIOLATIONS_BEFORE_DISCONNECT,
  RATE_LIMIT_WINDOW_MS,
} from "../config.js";

/**
 * ~60 msg/s sliding window per connection (contracts/network-protocol.md). Excess messages are
 * dropped; repeated abuse (several full windows in a row) triggers a disconnect.
 */
export class RateLimiter {
  private timestamps: number[] = [];
  private violations = 0;

  allow(now = Date.now()): boolean {
    const windowStart = now - RATE_LIMIT_WINDOW_MS;
    this.timestamps = this.timestamps.filter((t) => t > windowStart);
    if (this.timestamps.length >= RATE_LIMIT_MESSAGES_PER_WINDOW) {
      this.violations++;
      return false;
    }
    this.violations = 0;
    this.timestamps.push(now);
    return true;
  }

  shouldDisconnect(): boolean {
    return this.violations >= RATE_LIMIT_VIOLATIONS_BEFORE_DISCONNECT;
  }
}
