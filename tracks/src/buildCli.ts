import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { buildTrack, type TrackSource } from "./build.js";
import { validateTrack } from "./validate.js";

// CLI: compile every tracks/fixed/*.source.json into its final validated *.json. Kept separate
// from build.ts so that browser code (the editor) can import the pure buildTrack() function
// without pulling in node:fs/node:path — see client/src/editor/save.ts.

const __dirname = dirname(fileURLToPath(import.meta.url));
const fixedDir = join(__dirname, "..", "fixed");

function main(): void {
  const sourceFiles = readdirSync(fixedDir).filter((f) => f.endsWith(".source.json"));
  let failures = 0;

  for (const file of sourceFiles) {
    const source = JSON.parse(readFileSync(join(fixedDir, file), "utf-8")) as TrackSource;
    try {
      const track = buildTrack(source);
      const result = validateTrack(track);
      if (!result.valid) {
        failures++;
        console.log(`FAIL ${file}`);
        for (const err of result.errors) console.log(`     - ${err}`);
        continue;
      }
      const outPath = join(fixedDir, `${source.id}.json`);
      writeFileSync(outPath, JSON.stringify(track, null, 2) + "\n");
      console.log(`OK   ${file} -> ${source.id}.json`);
    } catch (err) {
      failures++;
      console.log(`FAIL ${file}`);
      console.log(`     - ${(err as Error).message}`);
    }
  }

  console.log(`\n${sourceFiles.length - failures}/${sourceFiles.length} sources built`);
  if (failures > 0) process.exit(1);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  main();
}
