// Decor « Grand Prix en fin de journee, vu du ciel ». Entierement construit a partir de la grille du
// circuit : il s'adapte a tous les traces, importes compris. Dessine une seule fois dans une image.
//
// Geometrie de la piste identique a server/src/simulation/collision.ts : route de 80px dans une
// tuile de 128px (marge de 24px), virages en quart d'anneau de rayons 24 et 104.

import type { Tile, Track } from "@f1track/shared";
import { block, disc, dome, mulberry, noise, poly, shade, shadow, type Pt } from "./lowpoly.js";

const MARGIN = 24;

export interface Area {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Elements animes, redessines a chaque image par ambiance.ts. */
export interface SceneryLife {
  /** Trajet de la montgolfiere, au-dessus de l'interieur du circuit uniquement. */
  balloon: Rect | null;
  flags: Array<{ x: number; y: number; color: string }>;
  glints: Array<{ x: number; y: number; phase: number }>;
}

const TEAM = ["#e4572e", "#1f9bd1", "#f2c14e", "#7b5ea7", "#2f9e77", "#e86a92"];
const CROWD = ["#e4572e", "#f7ecd4", "#2b3a67", "#f2c14e", "#3f8f8a", "#c2476b"];

function pick<T>(list: T[], rand: () => number): T {
  return list[Math.floor(rand() * list.length)];
}

function pivotOf(tile: Tile, size: number): { x: number; y: number; from: number } {
  const x = tile.x * size;
  const y = tile.y * size;
  switch (tile.rotation) {
    case 0:
      return { x, y, from: 0 };
    case 90:
      return { x: x + size, y, from: Math.PI / 2 };
    case 180:
      return { x: x + size, y: y + size, from: Math.PI };
    case 270:
      return { x, y: y + size, from: (3 * Math.PI) / 2 };
  }
}

const horizontal = (tile: Tile) => tile.rotation === 0 || tile.rotation === 180;

/**
 * Bande continue d'une tuile entre deux profondeurs (0..128, mesurees en travers de la route),
 * decoupee en segments pour les facettes et les vibreurs.
 */
function band(tile: Tile, size: number, from: number, to: number, steps: number): Pt[][] {
  const quads: Pt[][] = [];
  if (tile.type === "straight") {
    const x = tile.x * size;
    const y = tile.y * size;
    for (let i = 0; i < steps; i++) {
      const a = (i / steps) * size;
      const b = ((i + 1) / steps) * size;
      quads.push(
        horizontal(tile)
          ? [[x + a, y + from], [x + b, y + from], [x + b, y + to], [x + a, y + to]]
          : [[x + from, y + a], [x + from, y + b], [x + to, y + b], [x + to, y + a]],
      );
    }
    return quads;
  }
  const p = pivotOf(tile, size);
  const at = (r: number, a: number): Pt => [p.x + r * Math.cos(a), p.y + r * Math.sin(a)];
  for (let i = 0; i < steps; i++) {
    const a = p.from + (i / steps) * (Math.PI / 2);
    const b = p.from + ((i + 1) / steps) * (Math.PI / 2);
    quads.push([at(from, a), at(from, b), at(to, b), at(to, a)]);
  }
  return quads;
}

/**
 * Sol en relief : chaque sommet a une altitude, chaque facette est eclairee selon sa pente. Les
 * collines montent au-dela du circuit, l'interieur reste presque plat.
 */
function ground(ctx: CanvasRenderingContext2D, area: Area, seed: number, grid: Area): void {
  const step = 44;
  const cols = Math.ceil((area.x1 - area.x0) / step) + 2;
  const rows = Math.ceil((area.y1 - area.y0) / step) + 2;
  const rand = mulberry(seed);
  const height = (x: number, y: number) => {
    const out = Math.max(grid.x0 - x, x - grid.x1, grid.y0 - y, y - grid.y1, 0);
    const hills = Math.min(1, out / 190);
    return noise(x / 150, y / 150, seed + 3) * (30 + hills * 130) + noise(x / 60, y / 60, seed + 4) * 10;
  };
  const pts: Pt[][] = Array.from({ length: rows }, (_, j) =>
    Array.from({ length: cols }, (_, i): Pt => [
      area.x0 + (i - 1) * step + (j % 2) * step * 0.5 + (rand() - 0.5) * step * 0.6,
      area.y0 + (j - 1) * step + (rand() - 0.5) * step * 0.6,
    ]),
  );
  const facet = (t: Pt[]) => {
    const [a, b, c] = t.map(([x, y]) => [x, y, height(x, y)]);
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    if (nz < 0) [nx, ny, nz] = [-nx, -ny, -nz];
    // lumiere basse venant du haut a gauche
    const light = (-0.56 * nx - 0.66 * ny + 0.5 * nz) / Math.hypot(nx, ny, nz) - 0.5;
    const x = (a[0] + b[0] + c[0]) / 3;
    const y = (a[1] + b[1] + c[1]) / 3;
    const n = noise(x / 330, y / 330, seed);
    const base = n > 0.62 ? "#bcbb52" : n > 0.47 ? "#97b350" : n > 0.34 ? "#78a74e" : "#5c9653";
    const stripe = Math.floor((x + y * 0.45) / 92) % 2 === 0 ? 0.035 : -0.025;
    poly(ctx, t, shade(base, Math.max(-0.42, Math.min(0.36, light * 1.05)) + stripe + (rand() - 0.5) * 0.07), 1);
  };
  for (let j = 0; j < rows - 1; j++) {
    for (let i = 0; i < cols - 1; i++) {
      const a = pts[j][i];
      const b = pts[j][i + 1];
      const c = pts[j + 1][i];
      const d = pts[j + 1][i + 1];
      for (const t of j % 2 === 0 ? [[a, b, c], [b, d, c]] : [[a, b, d], [a, d, c]]) facet(t);
    }
  }
}

/** Chemin de service en gravillons entre deux points, avec un leger coude. */
function path(
  ctx: CanvasRenderingContext2D,
  from: Pt,
  to: Pt,
  rand: () => number,
  avoid: Rect | null,
): void {
  // coude choisi pour contourner le lac ; sans passage possible, pas de chemin
  const length = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1;
  const curve = (bend: number) => {
    const mx = (from[0] + to[0]) / 2 - ((to[1] - from[1]) / length) * bend;
    const my = (from[1] + to[1]) / 2 + ((to[0] - from[0]) / length) * bend;
    return (t: number): Pt => [
      (1 - t) * (1 - t) * from[0] + 2 * t * (1 - t) * mx + t * t * to[0],
      (1 - t) * (1 - t) * from[1] + 2 * t * (1 - t) * my + t * t * to[1],
    ];
  };
  const crosses = (at: (t: number) => Pt) =>
    avoid !== null &&
    Array.from({ length: 23 }, (_, i) => at(i / 22)).some(([x, y]) => overlaps(avoid, { x: x - 9, y: y - 9, w: 18, h: 18 }));
  const bend = (rand() - 0.5) * 80;
  const at = [bend, 130, -130, 240, -240].map(curve).find((c) => !crosses(c));
  if (!at) return;
  const steps = 22;
  for (let i = 0; i < steps; i++) {
    const p = at(i / steps);
    const q = at((i + 1) / steps);
    const len = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
    const nx = (-(q[1] - p[1]) / len) * 9;
    const ny = ((q[0] - p[0]) / len) * 9;
    poly(ctx, [[p[0] + nx, p[1] + ny], [q[0] + nx, q[1] + ny], [q[0] - nx, q[1] - ny], [p[0] - nx, p[1] - ny]], shade("#d6c093", (rand() - 0.5) * 0.14), 1.5);
  }
}

/** Spectateurs installes dans l'herbe : couvertures et silhouettes. */
function picnics(ctx: CanvasRenderingContext2D, clear: (x: number, y: number, r: number) => boolean, area: Area, rand: () => number, taken: Rect[]): void {
  let placed = 0;
  for (let i = 0; i < 700 && placed < 16; i++) {
    const x = area.x0 + rand() * (area.x1 - area.x0);
    const y = area.y0 + rand() * (area.y1 - area.y0);
    if (!clear(x, y, 34)) continue;
    placed++;
    const color = pick(CROWD, rand);
    poly(ctx, [[x - 12, y - 6], [x + 9, y - 11], [x + 13, y + 7], [x - 8, y + 12]], color, 0.5);
    poly(ctx, [[x - 12, y - 6], [x + 9, y - 11], [x - 8, y + 12]], shade(color, 0.18), 0.5);
    for (let k = 0; k < 3; k++) {
      const px = x - 12 + rand() * 28;
      const py = y - 10 + rand() * 26;
      shadow(ctx, px, py, 3, 1.8);
      disc(ctx, px, py, 3.2, pick(CROWD, rand));
      disc(ctx, px - 0.6, py - 0.8, 1.5, "#e9b98f");
    }
    taken.push({ x: x - 26, y: y - 24, w: 52, h: 48 });
  }
}

function gravelTraps(ctx: CanvasRenderingContext2D, track: Track, rand: () => number): void {
  const size = track.grid.tileSize;
  for (const tile of track.tiles) {
    if (tile.type !== "curve") continue;
    const p = pivotOf(tile, size);
    const at = (r: number, a: number): Pt => [p.x + r * Math.cos(a), p.y + r * Math.sin(a)];
    const steps = 9;
    const outer = Array.from({ length: steps + 1 }, (_, i) => 138 + Math.sin((i / steps) * Math.PI) * 26 + rand() * 6);
    for (let i = 0; i < steps; i++) {
      const a = p.from - 0.12 + (i / steps) * (Math.PI / 2 + 0.24);
      const b = p.from - 0.12 + ((i + 1) / steps) * (Math.PI / 2 + 0.24);
      poly(ctx, [at(104, a), at(outer[i], a), at(outer[i + 1], b)], shade("#e2c384", (rand() - 0.4) * 0.22));
      poly(ctx, [at(104, a), at(outer[i + 1], b), at(104, b)], shade("#d3b072", (rand() - 0.4) * 0.22));
    }
    // piles de pneus au bout du bac
    for (let i = 1; i < 12; i++) {
      const [x, y] = at(outer[Math.round((i / 12) * steps)] + 4, p.from + (i / 12) * (Math.PI / 2));
      shadow(ctx, x, y, 6, 1);
      disc(ctx, x, y, 6.5, i % 4 === 0 ? "#e4572e" : "#2c2a35");
      disc(ctx, x - 1, y - 1.2, 2.6, "#6d6a78");
    }
  }
}

/** La piste seule (vibreurs, asphalte, damier), partagee avec l'editeur. */
export function paintRoad(ctx: CanvasRenderingContext2D, tiles: Tile[], size: number, finish: Tile | null): void {

  // accotements : un liseré de terre sous les vibreurs pour detacher la piste de l'herbe
  for (const tile of tiles) {
    for (const q of band(tile, size, 8, size - 8, 8)) poly(ctx, q, "#5c6b45", 1.5);
  }
  for (const tile of tiles) {
    // teinte propre a la case : la piste ne scintille pas quand on en ajoute dans l'editeur
    const rand = mulberry(tile.x * 97 + tile.y + 1);
    for (const q of band(tile, size, MARGIN, size - MARGIN, 8)) {
      poly(ctx, [q[0], q[1], q[2]], shade("#575563", (rand() - 0.5) * 0.09));
      poly(ctx, [q[0], q[2], q[3]], shade("#53515f", (rand() - 0.5) * 0.09));
    }
    // trajectoire gommee
    for (const q of band(tile, size, 50, 78, 8)) poly(ctx, q, "rgba(30,26,44,0.14)", 0);
  }
  for (const tile of tiles) {
    const curve = tile.type === "curve";
    const width = curve ? 13 : 9;
    for (const [from, to] of [[MARGIN - width, MARGIN], [size - MARGIN, size - MARGIN + width]]) {
      band(tile, size, from, to, 8).forEach((q, i) =>
        poly(ctx, q, i % 2 === 0 ? (curve ? "#d8452f" : "#c9543c") : "#f4ead6", 0.6),
      );
    }
    for (const [from, to] of [[MARGIN + 1, MARGIN + 4], [size - MARGIN - 4, size - MARGIN - 1]]) {
      for (const q of band(tile, size, from, to, 8)) poly(ctx, q, "rgba(250,244,230,0.85)", 0.4);
    }
    band(tile, size, 63, 65, 8).forEach((q, i) => {
      if (i % 2 === 0) poly(ctx, q, "rgba(250,244,230,0.26)", 0);
    });
  }

  if (!finish) return;
  const along = horizontal(finish);
  const x = finish.x * size;
  const y = finish.y * size;
  const cell = 10;
  for (let i = 0; i < 8; i++) {
    for (let j = 0; j < 3; j++) {
      ctx.fillStyle = (i + j) % 2 === 0 ? "#fbf6e9" : "#23212d";
      const u = size / 2 - 15 + j * cell;
      const v = MARGIN + i * cell;
      if (along) ctx.fillRect(x + u, y + v, cell, cell);
      else ctx.fillRect(x + v, y + u, cell, cell);
    }
  }
}

/** Cases de la grille de depart, peintes derriere le point de depart. */
function startGrid(ctx: CanvasRenderingContext2D, track: Track): void {
  const { x, y, angle } = track.startPosition;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.strokeStyle = "rgba(250,244,230,0.75)";
  ctx.lineWidth = 2.5;
  for (let i = 0; i < 3; i++) {
    const back = -i * 46;
    const side = i % 2 === 0 ? -15 : 15;
    ctx.beginPath();
    ctx.moveTo(back + 6, side - 11);
    ctx.lineTo(back + 22, side - 11);
    ctx.lineTo(back + 22, side + 11);
    ctx.lineTo(back + 6, side + 11);
    ctx.stroke();
  }
  ctx.restore();
}

/** Repartition des cases vides : interieur de la boucle ou exterieur (remplissage depuis le bord). */
function classify(track: Track): { isTrack: (x: number, y: number) => boolean; infield: Array<[number, number]> } {
  const { width, height } = track.grid;
  const occupied = new Set(track.tiles.map((t) => `${t.x},${t.y}`));
  const outside = new Set<string>();
  const stack: Array<[number, number]> = [[-1, -1]];
  while (stack.length) {
    const [x, y] = stack.pop()!;
    const k = `${x},${y}`;
    if (x < -1 || y < -1 || x > width || y > height || outside.has(k) || occupied.has(k)) continue;
    outside.add(k);
    stack.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
  }
  const infield: Array<[number, number]> = [];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const k = `${x},${y}`;
      if (!occupied.has(k) && !outside.has(k)) infield.push([x, y]);
    }
  }
  return { isTrack: (x, y) => occupied.has(`${x},${y}`), infield };
}

/** Plus grand rectangle de cases libres de l'interieur, hors des zones deja prises. */
function largestFree(cells: Array<[number, number]>, size: number, taken: Rect[]): Rect | null {
  const free = new Set(
    cells
      .filter(([x, y]) => !taken.some((r) => overlaps(r, { x: x * size, y: y * size, w: size, h: size })))
      .map(([x, y]) => `${x},${y}`),
  );
  let best: Rect | null = null;
  let bestScore = 0;
  for (const key of free) {
    const [x, y] = key.split(",").map(Number);
    for (let w = 1; free.has(`${x + w - 1},${y}`); w++) {
      let h = 1;
      while (Array.from({ length: w }, (_, i) => free.has(`${x + i},${y + h}`)).every(Boolean)) h++;
      const score = Math.min(w, 4) * Math.min(h, 3);
      if (score > bestScore) {
        bestScore = score;
        best = { x: x * size, y: y * size, w: Math.min(w, 4) * size, h: Math.min(h, 3) * size };
      }
    }
  }
  return best;
}

function overlaps(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

/** Stands, camions d'ecurie et parasols, le long de la ligne droite des stands, cote interieur. */
function paddock(
  ctx: CanvasRenderingContext2D,
  track: Track,
  finish: Tile,
  infield: Array<[number, number]>,
  rand: () => number,
  taken: Rect[],
  life: SceneryLife,
): void {
  const size = track.grid.tileSize;
  const along = horizontal(finish);
  const inner = new Set(infield.map(([x, y]) => `${x},${y}`));
  const side = [1, -1].find((s) => inner.has(along ? `${finish.x},${finish.y + s}` : `${finish.x + s},${finish.y}`));
  if (!side) return;

  // nombre de cases libres consecutives a cote de la ligne droite
  const free = (i: number) =>
    inner.has(along ? `${finish.x + i},${finish.y + side}` : `${finish.x + side},${finish.y + i}`);
  let first = 0;
  let last = 0;
  while (last - first < 3 && free(last + 1)) last++;
  while (last - first < 3 && free(first - 1)) first--;
  const length = (last - first + 1) * size - 36;
  // place pour les camions si la case suivante est libre aussi
  const deep = inner.has(along ? `${finish.x},${finish.y + side * 2}` : `${finish.x + side * 2},${finish.y}`);

  // repere local : u le long de la piste, v en s'eloignant d'elle
  const origin = along ? (finish.x + first) * size + 18 : (finish.y + first) * size + 18;
  const edge = along
    ? side > 0 ? (finish.y + 1) * size : finish.y * size
    : side > 0 ? (finish.x + 1) * size : finish.x * size;
  const rect = (u: number, v: number, w: number, h: number): Rect => {
    const v0 = side > 0 ? edge + v : edge - v - h;
    return along ? { x: origin + u, y: v0, w, h } : { x: v0, y: origin + u, w: h, h: w };
  };
  const build = (r: Rect, color: string, height: number) => block(ctx, r.x, r.y, r.w, r.h, color, height);
  const spot = (u: number, v: number): Pt =>
    along ? [origin + u, edge + side * v] : [edge + side * v, origin + u];

  // dalle de beton et couloir des stands
  const slabDepth = deep ? size * 1.55 : size * 0.86;
  const slab = rect(-10, 4, length + 20, slabDepth);
  poly(ctx, [[slab.x, slab.y], [slab.x + slab.w, slab.y], [slab.x + slab.w, slab.y + slab.h], [slab.x, slab.y + slab.h]], "#bfb29a");
  const lane = rect(-10, 10, length + 20, 20);
  ctx.fillStyle = "#7d7787";
  ctx.fillRect(lane.x, lane.y, lane.w, lane.h);
  const limit = rect(-10, 30, length + 20, 2.5);
  ctx.fillStyle = "#fbf6e9";
  ctx.fillRect(limit.x, limit.y, limit.w, limit.h);
  taken.push(rect(-20, 0, length + 40, slabDepth + 14));

  const bays = Math.max(2, Math.floor(length / 46));
  const bay = length / bays;
  for (let i = 0; i < bays; i++) {
    const color = TEAM[i % TEAM.length];
    build(rect(i * bay + 2, 42, bay - 4, 40), "#efe4cd", 17);
    const stripe = rect(i * bay + 2, 42, bay - 4, 9);
    ctx.fillStyle = color;
    ctx.fillRect(stripe.x, stripe.y, stripe.w, stripe.h);
    const roof = rect(i * bay + bay / 2 - 7, 60, 14, 12);
    build(roof, "#9d96a6", 5);
  }
  life.flags.push({ x: spot(4, 46)[0], y: spot(4, 46)[1], color: "#e4572e" });
  life.flags.push({ x: spot(length - 4, 46)[0], y: spot(length - 4, 46)[1], color: "#f2c14e" });

  if (!deep) return;
  for (let i = 0; i * 62 + 40 < length; i++) {
    const color = TEAM[(i + 2) % TEAM.length];
    build(rect(i * 62 + 8, 104, 24, 60), color, 14);
    build(rect(i * 62 + 8, 168, 24, 17), "#f4ead6", 12);
    const [px, py] = spot(i * 62 + 47, 120 + rand() * 46);
    shadow(ctx, px, py, 12, 1.2);
    dome(ctx, px, py, 13, TEAM[(i + 4) % TEAM.length], 8, rand, 0);
    disc(ctx, px - 2, py - 3, 2, "#fbf6e9");
    for (let k = 0; k < 4; k++) disc(ctx, px - 14 + rand() * 28, py + 14 + rand() * 12, 2.6, pick(CROWD, rand));
  }
}

/** Tribune a gradins le long du bord exterieur d'une ligne droite. */
function grandstand(ctx: CanvasRenderingContext2D, r: Rect, away: Pt, rand: () => number, roof: string): void {
  const along = r.w > r.h;
  const depth = along ? r.h : r.w;
  const length = along ? r.w : r.h;
  const row = (from: number, thickness: number): Rect => {
    // from est compte depuis le bord proche de la piste
    const flipped = away[along ? 1 : 0] < 0;
    const v = flipped ? depth - from - thickness : from;
    return along ? { x: r.x, y: r.y + v, w: r.w, h: thickness } : { x: r.x + v, y: r.y, w: thickness, h: r.h };
  };
  block(ctx, r.x, r.y, r.w, r.h, "#8d8499", 14);
  for (let i = 0; i < 4; i++) {
    const s = row(3 + i * 9, 8);
    ctx.fillStyle = shade("#d9cdb4", -i * 0.07);
    ctx.fillRect(s.x, s.y, s.w, s.h);
    for (let u = 5; u < length - 4; u += 6.5) {
      if (rand() < 0.18) continue;
      const x = along ? s.x + u + rand() * 2 : s.x + 3 + rand() * 2;
      const y = along ? s.y + 3 + rand() * 2 : s.y + u + rand() * 2;
      disc(ctx, x, y, 2.7, pick(CROWD, rand));
    }
  }
  const cover = row(depth - 16, 18);
  for (let u = 0; u < length; u += 24) {
    const w = Math.min(24, length - u);
    const c = Math.floor(u / 24) % 2 === 0 ? roof : "#f4ead6";
    if (along) block(ctx, cover.x + u, cover.y, w, cover.h, c, 8);
    else block(ctx, cover.x, cover.y + u, cover.w, w, c, 8);
  }
}

function grandstands(
  ctx: CanvasRenderingContext2D,
  track: Track,
  finish: Tile | null,
  area: Area,
  isTrack: (x: number, y: number) => boolean,
  rand: () => number,
  taken: Rect[],
  life: SceneryLife,
): void {
  const size = track.grid.tileSize;
  const { width, height } = track.grid;
  const straights = track.tiles.filter((t) => t.type === "straight");
  const sides = [
    { line: 0, horizontal: true, away: [0, -1] as Pt },
    { line: height - 1, horizontal: true, away: [0, 1] as Pt },
    { line: 0, horizontal: false, away: [-1, 0] as Pt },
    { line: width - 1, horizontal: false, away: [1, 0] as Pt },
  ];
  let count = 0;
  for (const side of sides) {
    // tribunes uniquement en bord de grille : au-dela, rien ne les traverse
    const onSide = straights.filter(
      (t) => horizontal(t) === side.horizontal && (side.horizontal ? t.y : t.x) === side.line,
    );
    if (!onSide.length) continue;
    const coords = onSide.map((t) => (side.horizontal ? t.x : t.y)).sort((a, b) => a - b);
    const hasFinish = finish !== null && onSide.includes(finish);
    const span = Math.min(coords.length, hasFinish ? 5 : 3);
    const start = coords[Math.floor((coords.length - span) / 2)];
    for (let i = 0; i < span; i += 1) {
      const c = start + i;
      if (!coords.includes(c) || (!hasFinish && i % span === span - 1 && span > 2)) continue;
      const near = 6;
      const depth = 54;
      const r: Rect = side.horizontal
        ? { x: c * size + 8, y: side.away[1] < 0 ? side.line * size + near - depth : (side.line + 1) * size - near, w: size - 16, h: depth }
        : { x: side.away[0] < 0 ? side.line * size + near - depth : (side.line + 1) * size - near, y: c * size + 8, w: depth, h: size - 16 };
      if (r.x < area.x0 - 30 || r.y < area.y0 - 30 || r.x + r.w > area.x1 + 30 || r.y + r.h > area.y1 + 30) continue;
      const nx = side.horizontal ? c : side.line + side.away[0];
      const ny = side.horizontal ? side.line + side.away[1] : c;
      if (isTrack(nx, ny)) continue;
      grandstand(ctx, r, side.away, rand, TEAM[count % TEAM.length]);
      taken.push({ x: r.x - 14, y: r.y - 14, w: r.w + 28, h: r.h + 28 });
      if (i % 2 === 0) life.flags.push({ x: r.x + 4, y: r.y + 4, color: TEAM[(count + 3) % TEAM.length] });
    }
    count++;
  }
}

function lake(ctx: CanvasRenderingContext2D, r: Rect, rand: () => number, life: SceneryLife): Rect | null {
  if (r.w < 250 || r.h < 250) return null;
  const cx = r.x + r.w * 0.52;
  const cy = r.y + r.h * 0.5;
  const rx = Math.min(r.w * 0.36, 210);
  const ry = Math.min(r.h * 0.32, 130);
  const sides = 18;
  const radii = Array.from({ length: sides }, () => 0.78 + rand() * 0.36);
  const ring = (k: number): Pt[] =>
    radii.map((v, i) => {
      const a = (i / sides) * Math.PI * 2;
      return [cx + Math.cos(a) * rx * v * k, cy + Math.sin(a) * ry * v * k];
    });
  const bands: Array<[number, string]> = [
    [1.17, "#d9bd80"],
    [1.06, "#8fd0c4"],
    [0.86, "#62b6bd"],
    [0.6, "#4699b3"],
    [0.32, "#3b84a8"],
  ];
  const tinted = (pts: Pt[], color: string) => poly(ctx, pts, shade(color, (rand() - 0.45) * 0.2), 1);
  bands.forEach(([k, color], n) => {
    const outer = ring(k);
    const next = bands[n + 1];
    for (let i = 0; i < sides; i++) {
      const j = (i + 1) % sides;
      if (!next) {
        tinted([[cx, cy], outer[i], outer[j]], color);
        continue;
      }
      const inner = ring(next[0]);
      tinted([outer[i], outer[j], inner[i]], color);
      tinted([outer[j], inner[j], inner[i]], color);
    }
  });
  // ponton et barque
  block(ctx, cx + rx * 0.5, cy - 8, rx * 0.56, 13, "#a9774f", 4);
  poly(ctx, [[cx - 24, cy + 6], [cx - 6, cy], [cx + 16, cy + 6], [cx - 6, cy + 13]], "#e4572e");
  poly(ctx, [[cx - 24, cy + 6], [cx - 6, cy], [cx - 6, cy + 13]], "#f08a5d");
  for (let i = 0; i < 16; i++) {
    life.glints.push({
      x: cx + (rand() - 0.5) * rx * 1.3,
      y: cy + (rand() - 0.5) * ry * 1.3,
      phase: rand() * Math.PI * 2,
    });
  }
  return { x: cx - rx * 1.35, y: cy - ry * 1.4, w: rx * 2.7, h: ry * 2.8 };
}

function helipad(ctx: CanvasRenderingContext2D, r: Rect): void {
  const x = r.x + r.w / 2;
  const y = r.y + r.h / 2;
  disc(ctx, x, y, 46, "#b7ab95");
  disc(ctx, x, y, 38, "#6f6a7c");
  ctx.strokeStyle = "#f4ead6";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(x, y, 31, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = "#f4ead6";
  ctx.fillRect(x - 13, y - 16, 6, 32);
  ctx.fillRect(x + 7, y - 16, 6, 32);
  ctx.fillRect(x - 13, y - 3, 26, 6);
}

/** Parking des spectateurs et village de tentes. */
function village(ctx: CanvasRenderingContext2D, r: Rect, rand: () => number): void {
  const x = r.x + 26;
  const y = r.y + 26;
  const cols = Math.min(8, Math.floor((r.w - 52) / 24));
  ctx.fillStyle = "#b9a782";
  ctx.fillRect(x - 10, y - 10, cols * 24 + 14, 94);
  for (let row = 0; row < 2; row++) {
    for (let i = 0; i < cols; i++) {
      if (rand() < 0.2) continue;
      block(ctx, x + i * 24 + 2, y + row * 46, 14, 26, pick([...CROWD, "#9bb05a"], rand), 6);
    }
  }
  for (let i = 0; i * 52 + 50 < r.w - 30; i++) {
    const tx = x + i * 52 + 14;
    const ty = y + 126 + (i % 2) * 14;
    if (ty > r.y + r.h - 24) break;
    shadow(ctx, tx, ty, 18, 1.2);
    dome(ctx, tx, ty, 20, i % 2 === 0 ? "#f4ead6" : TEAM[i % TEAM.length], 6, rand, 0);
  }
}

/** Vrai si un disque ne touche ni la piste ni un element deja pose. */
function clearance(track: Track, taken: Rect[]): (x: number, y: number, r: number) => boolean {
  const size = track.grid.tileSize;
  return (x, y, r) => {
    for (const t of track.tiles) {
      const reach = t.type === "curve" ? 44 : 4;
      if (x + r > t.x * size - reach && x - r < (t.x + 1) * size + reach && y + r > t.y * size - reach && y - r < (t.y + 1) * size + reach) {
        return false;
      }
    }
    return !taken.some((b) => x + r > b.x && x - r < b.x + b.w && y + r > b.y && y - r < b.y + b.h);
  };
}

/** Champs de lavande, de ble et de tournesols en lanieres. */
function fields(ctx: CanvasRenderingContext2D, r: Rect, rand: () => number): void {
  const x = r.x + 22;
  const y = r.y + 22;
  const w = r.w - 44;
  const h = r.h - 44;
  const plots: Array<[string, string]> = [["#8d6bb8", "#6f5099"], ["#e3b64c", "#c9952f"], ["#b8a45a", "#8f7f3f"]];
  const count = Math.max(2, Math.min(3, Math.floor(w / 110)));
  for (let n = 0; n < count; n++) {
    const [light, dark] = plots[n % plots.length];
    const left = x + (n * w) / count;
    const right = x + ((n + 1) * w) / count - 10;
    const top = y + rand() * 24;
    const bottom = y + h - rand() * 24;
    poly(ctx, [[left - 4, top - 4], [right + 4, top - 2], [right + 2, bottom + 4], [left - 2, bottom + 2]], "#a98a5c", 0);
    for (let u = left; u + 9 <= right; u += 13) {
      for (let v = top; v < bottom - 4; v += 18) {
        const next = Math.min(v + 18, bottom);
        poly(ctx, [[u, v], [u + 4.5, v], [u + 4.5, next], [u, next]], shade(light, (rand() - 0.4) * 0.2), 0.4);
        poly(ctx, [[u + 4.5, v], [u + 9, v], [u + 9, next], [u + 4.5, next]], shade(dark, (rand() - 0.4) * 0.2), 0.4);
      }
    }
  }
  // meules de foin au bord du champ
  for (let i = 0; i < 5; i++) {
    const hx = x + 14 + rand() * (w - 28);
    const hy = y + h - 4 + rand() * 12;
    shadow(ctx, hx, hy, 8, 1.3);
    dome(ctx, hx, hy, 8.5, "#e8c56a", 7, rand, 0.1);
  }
}

/** Bois, rochers et buissons dans les espaces restants, dessines du fond vers l'avant. */
function vegetation(
  ctx: CanvasRenderingContext2D,
  track: Track,
  area: Area,
  taken: Rect[],
  seed: number,
): void {
  const rand = mulberry(seed + 5);
  const clear = clearance(track, taken);
  picnics(ctx, clear, area, rand, taken);
  const items: Array<{ x: number; y: number; r: number; kind: number }> = [];
  const step = 30;
  for (let gy = area.y0 - 20; gy < area.y1 + 20; gy += step) {
    for (let gx = area.x0 - 20; gx < area.x1 + 20; gx += step) {
      const x = gx + (rand() - 0.5) * step;
      const y = gy + (rand() - 0.5) * step;
      const wood = noise(x / 210, y / 210, seed + 9);
      const roll = rand();
      if (wood > 0.56) {
        const r = 12 + rand() * 11;
        if (clear(x, y, r)) items.push({ x, y, r, kind: wood > 0.66 ? 0 : 1 });
      } else if (roll < 0.035) {
        const r = 6 + rand() * 9;
        if (clear(x, y, r)) items.push({ x, y, r, kind: roll < 0.012 ? 2 : 3 });
      } else if (roll > 0.9) {
        if (clear(x, y, 3)) disc(ctx, x, y, 1.8, pick(["#fbf6e9", "#f2c14e", "#e86a92"], rand));
      }
    }
  }
  items.sort((a, b) => a.y - b.y);
  for (const it of items) shadow(ctx, it.x, it.y, it.r * 0.9, it.kind === 0 ? 1.9 : 1.4);
  for (const it of items) {
    if (it.kind === 0) {
      // sapin : deux couronnes en etoile
      dome(ctx, it.x, it.y, it.r, "#2f6b4f", 9, rand, 0.45);
      dome(ctx, it.x - 2, it.y - 3, it.r * 0.6, "#3f8660", 7, rand, 0.4);
    } else if (it.kind === 1) {
      const leaf = pick(["#4f8f46", "#5d9a43", "#77a53f", "#d49b3a"], rand);
      dome(ctx, it.x, it.y, it.r, leaf, 8, rand, 0.25);
      dome(ctx, it.x - it.r * 0.25, it.y - it.r * 0.3, it.r * 0.55, leaf, 6, rand, 0.25);
    } else if (it.kind === 2) {
      dome(ctx, it.x, it.y, it.r, "#a59cb0", 6, rand, 0.5);
    } else {
      dome(ctx, it.x, it.y, it.r * 0.8, "#5f9446", 6, rand, 0.3);
    }
  }
}

/** Fond de l'editeur : la meme herbe a facettes, calme pour que la grille reste lisible. */
export function paintLawn(ctx: CanvasRenderingContext2D, area: Area): void {
  const step = 72;
  const rand = mulberry(21);
  const cols = Math.ceil((area.x1 - area.x0) / step) + 2;
  const rows = Math.ceil((area.y1 - area.y0) / step) + 2;
  const pts: Pt[][] = Array.from({ length: rows }, (_, j) =>
    Array.from({ length: cols }, (_, i): Pt => [
      area.x0 + (i - 1) * step + (j % 2) * step * 0.5 + (rand() - 0.5) * step * 0.6,
      area.y0 + (j - 1) * step + (rand() - 0.5) * step * 0.6,
    ]),
  );
  for (let j = 0; j < rows - 1; j++) {
    for (let i = 0; i < cols - 1; i++) {
      const a = pts[j][i];
      const b = pts[j][i + 1];
      const c = pts[j + 1][i];
      const d = pts[j + 1][i + 1];
      for (const t of j % 2 === 0 ? [[a, b, c], [b, d, c]] : [[a, b, d], [a, d, c]]) {
        poly(ctx, t, shade("#66894f", (rand() - 0.5) * 0.09), 1);
      }
    }
  }
}

/** Lumiere de fin de journee : chaude en haut a gauche, plus froide en bas a droite. */
function eveningLight(ctx: CanvasRenderingContext2D, area: Area): void {
  const g = ctx.createLinearGradient(area.x0, area.y0, area.x1, area.y1);
  g.addColorStop(0, "rgba(255,172,82,0.28)");
  g.addColorStop(0.45, "rgba(255,180,100,0.1)");
  g.addColorStop(1, "rgba(62,40,112,0.24)");
  ctx.fillStyle = g;
  ctx.fillRect(area.x0, area.y0, area.x1 - area.x0, area.y1 - area.y0);
}

/** Dessine tout le decor (coordonnees monde) et retourne les elements a animer. */
export function paintScenery(
  ctx: CanvasRenderingContext2D,
  track: Track,
  area: Area,
  finishCell: { x: number; y: number } | null,
): SceneryLife {
  const seed = [...track.id].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) | 0, 7);
  const rand = mulberry(seed);
  const size = track.grid.tileSize;
  const finish =
    track.tiles.find((t) => t.type === "straight" && t.x === finishCell?.x && t.y === finishCell?.y) ?? null;
  const life: SceneryLife = { balloon: null, flags: [], glints: [] };
  const taken: Rect[] = [];
  const { isTrack, infield } = classify(track);

  ground(ctx, area, seed, { x0: 0, y0: 0, x1: track.grid.width * size, y1: track.grid.height * size });
  gravelTraps(ctx, track, rand);
  if (finish) paddock(ctx, track, finish, infield, rand, taken, life);
  grandstands(ctx, track, finish, area, isTrack, rand, taken, life);

  life.balloon = largestFree(infield, size, taken);
  const pond = largestFree(infield, size, taken);
  let water: Rect | null = null;
  const stops: Pt[] = [];
  if (finish && taken.length) stops.push([taken[0].x + 30, taken[0].y + taken[0].h - 6]);
  if (pond) {
    const used = lake(ctx, pond, rand, life);
    if (used) {
      taken.push(used);
      water = used;
    }
  }
  const parking = largestFree(infield, size, taken);
  if (parking && parking.w >= 2 * size && parking.h >= 2 * size) {
    if (stops.length) path(ctx, stops[0], [parking.x + 40, parking.y + 40], rand, water);
    stops.push([parking.x + parking.w * 0.7, parking.y + 60]);
    village(ctx, parking, rand);
    taken.push({ x: parking.x, y: parking.y, w: parking.w, h: parking.h });
  }
  const pad = largestFree(infield, size, taken);
  if (pad) {
    if (stops.length) path(ctx, stops[stops.length - 1], [pad.x + pad.w / 2, pad.y + pad.h / 2], rand, water);
    helipad(ctx, pad);
    taken.push({ x: pad.x + pad.w / 2 - 60, y: pad.y + pad.h / 2 - 60, w: 120, h: 120 });
  }

  const meadow = largestFree(infield, size, taken);
  if (meadow && meadow.w >= 2 * size && meadow.h >= 2 * size) {
    fields(ctx, meadow, rand);
    taken.push(meadow);
  }

  paintRoad(ctx, track.tiles, size, finish);
  startGrid(ctx, track);
  vegetation(ctx, track, area, taken, seed);
  eveningLight(ctx, area);
  return life;
}
