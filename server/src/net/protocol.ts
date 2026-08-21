import type { DriverToServerMessage } from "@f1track/shared";

export function serializeMessage(message: object): string {
  return JSON.stringify(message) + "\n";
}

export type ParseResult =
  | { ok: true; message: DriverToServerMessage }
  | { ok: false; error: string }
  | { ok: "empty" };

/**
 * Parses one NDJSON line from a driver script into a typed message.
 * Contract: specs/001-f1-track-race-simulator/contracts/network-protocol.md
 */
export function parseDriverLine(line: string): ParseResult {
  const trimmed = line.trim();
  if (trimmed.length === 0) return { ok: "empty" };

  let obj: unknown;
  try {
    obj = JSON.parse(trimmed);
  } catch {
    return { ok: false, error: "invalid JSON" };
  }

  if (typeof obj !== "object" || obj === null || !("type" in obj)) {
    return { ok: false, error: "message missing 'type'" };
  }
  const rec = obj as Record<string, unknown>;

  if (rec.type === "hello" && typeof rec.carName === "string") {
    return {
      ok: true,
      message: {
        type: "hello",
        carName: rec.carName,
        token: typeof rec.token === "string" ? rec.token : undefined,
      },
    };
  }

  if (
    rec.type === "input" &&
    typeof rec.token === "string" &&
    typeof rec.throttle === "number" &&
    typeof rec.brake === "number" &&
    typeof rec.steer === "number"
  ) {
    return {
      ok: true,
      message: {
        type: "input",
        token: rec.token,
        throttle: rec.throttle,
        brake: rec.brake,
        steer: rec.steer,
      },
    };
  }

  return { ok: false, error: `unrecognized message type/shape: ${String(rec.type)}` };
}
