// Petites briques low-poly pour le canvas : facettes ombrees par une lumiere unique (haut gauche).

export type Pt = [number, number];

export function mulberry(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash2(ix: number, iy: number, seed: number): number {
  let h = Math.imul(ix, 374761393) ^ Math.imul(iy, 668265263) ^ Math.imul(seed + 1, 982451653);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967295;
}

export function noise(x: number, y: number, seed: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const u = (x - ix) * (x - ix) * (3 - 2 * (x - ix));
  const v = (y - iy) * (y - iy) * (3 - 2 * (y - iy));
  const a = hash2(ix, iy, seed);
  const b = hash2(ix + 1, iy, seed);
  const c = hash2(ix, iy + 1, seed);
  const d = hash2(ix + 1, iy + 1, seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

/** Eclaircit (k > 0) ou assombrit (k < 0) une couleur #rrggbb ; les ombres tirent vers le violet. */
export function shade(hex: string, k: number): string {
  const n = parseInt(hex.slice(1), 16);
  const target = k > 0 ? [255, 238, 200] : [44, 30, 70];
  const t = Math.min(1, Math.abs(k));
  const c = [n >> 16, (n >> 8) & 255, n & 255].map((v, i) => Math.round(v + (target[i] - v) * t));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}

/** Remplit un polygone ; le liseré de meme couleur masque les joints entre facettes. */
export function poly(ctx: CanvasRenderingContext2D, pts: Pt[], color: string, seam = 0.8): void {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  if (seam > 0) {
    ctx.strokeStyle = color;
    ctx.lineWidth = seam;
    ctx.lineJoin = "round";
    ctx.stroke();
  }
}

export function disc(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string): void {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
}

/**
 * Volume facette vu du ciel : un anneau de points autour d'un sommet, chaque face eclairee selon
 * son orientation (rochers, sapins, feuillages, collines).
 */
export function dome(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color: string,
  sides: number,
  rand: () => number,
  jitter = 0.2,
): void {
  const start = rand() * Math.PI;
  const ring: Pt[] = Array.from({ length: sides }, (_, i) => {
    const a = start + (i / sides) * Math.PI * 2;
    const rr = r * (1 - jitter / 2 + rand() * jitter);
    return [x + Math.cos(a) * rr, y + Math.sin(a) * rr];
  });
  const top: Pt = [x - r * 0.18, y - r * 0.2];
  for (let i = 0; i < sides; i++) {
    const p = ring[i];
    const q = ring[(i + 1) % sides];
    const nx = (p[0] + q[0]) / 2 - x;
    const ny = (p[1] + q[1]) / 2 - y;
    const facing = -(nx * 0.62 + ny * 0.78) / (Math.hypot(nx, ny) || 1);
    poly(ctx, [top, p, q], shade(color, facing * 0.44 + (rand() - 0.5) * 0.08), 0.5);
  }
}

/** Ombre portee allongee vers le bas a droite (soleil bas). */
export function shadow(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, length = 1.3): void {
  ctx.save();
  ctx.translate(x + r * length * 0.62, y + r * length * 0.5);
  ctx.rotate(0.68);
  ctx.beginPath();
  ctx.ellipse(0, 0, r * length, r * 0.72, 0, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(38,30,62,0.24)";
  ctx.fill();
  ctx.restore();
}

/** Bloc (batiment, camion, caisse) : ombre portee, puis toit a deux pans facettes. */
export function block(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
  height = 10,
): void {
  const dx = height * 0.95;
  const dy = height * 0.8;
  poly(
    ctx,
    [[x, y + h], [x + w, y], [x + w + dx, y + dy], [x + w + dx, y + h + dy], [x + dx, y + h + dy]],
    "rgba(38,30,62,0.26)",
    0,
  );
  if (w >= h) {
    const m = y + h / 2;
    poly(ctx, [[x, y], [x + w, y], [x + w, m], [x, m]], shade(color, 0.18), 0.5);
    poly(ctx, [[x, m], [x + w, m], [x + w, y + h], [x, y + h]], shade(color, -0.1), 0.5);
  } else {
    const m = x + w / 2;
    poly(ctx, [[x, y], [m, y], [m, y + h], [x, y + h]], shade(color, 0.18), 0.5);
    poly(ctx, [[m, y], [x + w, y], [x + w, y + h], [m, y + h]], shade(color, -0.1), 0.5);
  }
}
