import { readFileSync } from "node:fs";
import type { Track } from "@f1track/shared";
import { validateTrack } from "@f1track/tracks";

export interface LoadedTrack {
  track: Track;
  /** "x,y" tile-cell keys, for O(1) on-track membership tests (collision.ts). */
  trackTiles: Set<string>;
}

export function tileKey(x: number, y: number): string {
  return `${x},${y}`;
}

export function loadTrackFromFile(path: string): LoadedTrack {
  const raw = readFileSync(path, "utf-8");
  const track = JSON.parse(raw) as Track;
  return loadTrack(track);
}

export function loadTrack(track: Track): LoadedTrack {
  const result = validateTrack(track);
  if (!result.valid) {
    throw new Error(
      `Track "${track.id}" failed validation:\n` + result.errors.map((e) => ` - ${e}`).join("\n"),
    );
  }
  const trackTiles = new Set(track.tiles.map((t) => tileKey(t.x, t.y)));
  return { track, trackTiles };
}
