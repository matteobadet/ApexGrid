/**
 * One-time authoring script: emits the 20 hand-designed fixed-track *.source.json files under
 * tracks/fixed/, each as a deliberately chosen shape/size (see pathShapes.ts). Run once with
 * `npx tsx src/generateFixedSources.ts`, then compile+validate with `npm run build:fixed`.
 * Not part of the runtime game and not re-run automatically.
 */
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { lShape, mirrorHorizontal, mirrorVertical, rectangleRing, rotateToStraightStart } from "./pathShapes.js";
import type { TrackSource } from "./build.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const fixedDir = join(__dirname, "..", "fixed");

function source(id: string, name: string, rawPath: string, checkpointCount = 8): TrackSource {
  return { id, name, path: rotateToStraightStart(rawPath), checkpointCount };
}

const cornerCutBase = lShape(8, 6, 3, 2);
const hookBase = lShape(10, 7, 4, 3);
const elbowBase = lShape(6, 6, 2, 2);
const bigElbowBase = lShape(12, 9, 5, 4);

const sources: TrackSource[] = [
  // Rectangle rings — variety of size and aspect ratio.
  source("sprint_oval", "Sprint Oval", rectangleRing(6, 4)),
  source("long_straights", "Long Straights", rectangleRing(10, 4)),
  source("tall_hairpin", "Tall Hairpin", rectangleRing(4, 9)),
  source("grand_loop", "Grand Loop", rectangleRing(12, 8)),
  source("compact_ring", "Compact Ring", rectangleRing(5, 5)),
  source("wide_bowl", "Wide Bowl", rectangleRing(14, 5)),
  source("narrow_canyon", "Narrow Canyon", rectangleRing(5, 10)),
  source("giant_speedway", "Giant Speedway", rectangleRing(16, 10)),
  source("square_park", "Square Park", rectangleRing(7, 7)),
  source("mini_oval", "Mini Oval", rectangleRing(4, 4)),

  // L-shaped rings — one notch, four orientations each, two base sizes plus two extra sizes.
  source("corner_cut_east", "Corner Cut East", cornerCutBase),
  source("corner_cut_south", "Corner Cut South", mirrorVertical(cornerCutBase)),
  source("corner_cut_west", "Corner Cut West", mirrorHorizontal(cornerCutBase)),
  source("corner_cut_full", "Corner Cut Full", mirrorHorizontal(mirrorVertical(cornerCutBase))),
  source("hook_turn", "Hook Turn", hookBase),
  source("hook_turn_flip", "Hook Turn Flip", mirrorHorizontal(hookBase)),
  source("elbow_short", "Elbow Short", elbowBase),
  source("elbow_short_flip", "Elbow Short Flip", mirrorVertical(elbowBase)),
  source("big_elbow", "Big Elbow", bigElbowBase),
  source("big_elbow_flip", "Big Elbow Flip", mirrorHorizontal(mirrorVertical(bigElbowBase))),
];

if (sources.length !== 20) throw new Error(`expected exactly 20 sources, got ${sources.length}`);

for (const src of sources) {
  const outPath = join(fixedDir, `${src.id}.source.json`);
  writeFileSync(outPath, JSON.stringify(src, null, 2) + "\n");
  console.log(`wrote ${src.id}.source.json`);
}
