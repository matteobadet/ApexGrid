import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Track, TrackSummary } from "@f1track/shared";
import { validateTrack } from "@f1track/tracks";
import { loadTrack, type LoadedTrack } from "./track.js";

const ID_PATTERN = /^[a-z0-9_]+$/;
const MAX_IMPORT_BYTES = 256 * 1024;

/**
 * Scans the fixed + imported track directories for the admin track selector, and validates and
 * persists tracks uploaded through the "importer" (client/src/spectator/controls.ts). There is
 * no authentication on this path (Constitution III amendment) — every check here is a genuine
 * safety guard, not just a UX nicety: id format (no path traversal), size cap, no clobbering an
 * existing track, and the same closed-loop validator as everywhere else.
 */
export class TrackLibrary {
  constructor(
    private readonly fixedDir: string,
    private readonly importedDir: string,
  ) {
    if (!existsSync(importedDir)) mkdirSync(importedDir, { recursive: true });
  }

  list(): TrackSummary[] {
    return [...this.scanDir(this.fixedDir), ...this.scanDir(this.importedDir)];
  }

  loadById(trackId: string): LoadedTrack {
    const path = this.findPath(trackId);
    if (!path) throw new Error(`unknown track id "${trackId}"`);
    const track = JSON.parse(readFileSync(path, "utf-8")) as Track;
    return loadTrack(track);
  }

  /** Validates + persists an uploaded track. Throws with a user-facing message on rejection. */
  import(track: Track, rawSizeBytes: number): LoadedTrack {
    if (rawSizeBytes > MAX_IMPORT_BYTES) {
      throw new Error(`track file too large (max ${MAX_IMPORT_BYTES / 1024}KB)`);
    }
    if (typeof track.id !== "string" || !ID_PATTERN.test(track.id)) {
      throw new Error(`invalid track id "${String(track.id)}" (lowercase letters, digits, underscore only)`);
    }
    if (this.findPath(track.id)) {
      throw new Error(`a track with id "${track.id}" already exists — rename it before importing`);
    }
    const result = validateTrack(track);
    if (!result.valid) {
      throw new Error(`invalid track:\n${result.errors.map((e) => `- ${e}`).join("\n")}`);
    }
    writeFileSync(join(this.importedDir, `${track.id}.json`), JSON.stringify(track, null, 2) + "\n");
    return loadTrack(track);
  }

  private findPath(trackId: string): string | null {
    for (const dir of [this.fixedDir, this.importedDir]) {
      const path = join(dir, `${trackId}.json`);
      if (existsSync(path)) return path;
    }
    return null;
  }

  private scanDir(dir: string): TrackSummary[] {
    if (!existsSync(dir)) return [];
    const summaries: TrackSummary[] = [];
    for (const file of readdirSync(dir)) {
      if (!file.endsWith(".json") || file.endsWith(".source.json")) continue;
      try {
        const track = JSON.parse(readFileSync(join(dir, file), "utf-8")) as Track;
        summaries.push({ id: track.id, name: track.name });
      } catch {
        // skip an unreadable/corrupt file rather than failing the whole listing
      }
    }
    return summaries;
  }
}
