import { readdirSync, readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import type { Track } from "@f1track/shared";
import { validateTrack } from "./validate.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const fixedDir = join(__dirname, "..", "fixed");

const files = readdirSync(fixedDir).filter(
  (f) => f.endsWith(".json") && !f.endsWith(".source.json"),
);

if (files.length === 0) {
  console.log("No fixed track files found in", fixedDir);
  process.exit(0);
}

let failures = 0;
for (const file of files) {
  const track = JSON.parse(readFileSync(join(fixedDir, file), "utf-8")) as Track;
  const result = validateTrack(track);
  if (result.valid) {
    console.log(`OK   ${file}`);
  } else {
    failures++;
    console.log(`FAIL ${file}`);
    for (const err of result.errors) console.log(`     - ${err}`);
  }
}

console.log(`\n${files.length - failures}/${files.length} tracks valid`);
if (failures > 0) process.exit(1);
