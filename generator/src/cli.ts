import { writeFileSync } from "node:fs";
import { generateTrack } from "./generateTrack.js";

function parseArgs(argv: string[]): Record<string, string> {
  const args: Record<string, string> = {};
  for (let i = 0; i < argv.length; i++) {
    if (argv[i].startsWith("--")) {
      args[argv[i].slice(2)] = argv[i + 1];
      i++;
    }
  }
  return args;
}

const args = parseArgs(process.argv.slice(2));
const track = generateTrack({ seed: args.seed, id: args.id, name: args.name });
const json = JSON.stringify(track, null, 2) + "\n";

if (args.out) {
  writeFileSync(args.out, json);
  console.log(`wrote ${args.out} — track "${track.name}" (${track.tiles.length} tiles)`);
} else {
  console.log(json);
}
