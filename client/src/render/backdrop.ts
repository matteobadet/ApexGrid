// Le decor est peint une fois dans une image hors ecran ; chaque frame se contente de la recopier
// puis d'ajouter les rares elements qui bougent (ombres de nuages, drapeaux, reflets du lac).

import type { Track } from "@f1track/shared";
import type { Camera } from "./camera.js";
import { disc, mulberry, poly, shade, type Pt } from "./lowpoly.js";
import { paintScenery, type SceneryLife } from "./scenery.js";

const REPAINT_DELAY_MS = 150;

export class Backdrop {
  private readonly image = document.createElement("canvas");
  private readonly cloud = makeCloud();
  private readonly still = window.matchMedia("(prefers-reduced-motion: reduce)");
  private life: SceneryLife = { balloon: null, flags: [], glints: [] };
  private painted: { camera: Camera; key: string; track: Track } | null = null;
  private wanted = "";
  private wantedSince = 0;

  draw(
    ctx: CanvasRenderingContext2D,
    canvas: HTMLCanvasElement,
    camera: Camera,
    track: Track,
    finishCell: { x: number; y: number } | null,
    now: number,
  ): void {
    const key = [canvas.width, canvas.height, camera.scale, camera.offsetX, camera.offsetY].join(" ");
    if (key !== this.wanted) {
      this.wanted = key;
      this.wantedSince = now;
    }
    // nouveau circuit : tout de suite ; redimensionnement : quand la taille s'est stabilisee
    const stale = this.painted?.key !== key;
    if (!this.painted || this.painted.track !== track || (stale && now - this.wantedSince > REPAINT_DELAY_MS)) {
      this.paint(canvas, camera, track, finishCell);
      this.painted = { camera: { ...camera }, key, track };
    }

    const from = this.painted!.camera;
    const k = camera.scale / from.scale;
    ctx.setTransform(k, 0, 0, k, camera.offsetX - from.offsetX * k, camera.offsetY - from.offsetY * k);
    ctx.drawImage(this.image, 0, 0);

    ctx.setTransform(camera.scale, 0, 0, camera.scale, camera.offsetX, camera.offsetY);
    this.animate(ctx, track, this.still.matches ? 0 : now / 1000);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }

  private paint(
    canvas: HTMLCanvasElement,
    camera: Camera,
    track: Track,
    finishCell: { x: number; y: number } | null,
  ): void {
    this.image.width = canvas.width;
    this.image.height = canvas.height;
    const ctx = this.image.getContext("2d")!;
    ctx.setTransform(camera.scale, 0, 0, camera.scale, camera.offsetX, camera.offsetY);
    const area = {
      x0: -camera.offsetX / camera.scale,
      y0: -camera.offsetY / camera.scale,
      x1: (canvas.width - camera.offsetX) / camera.scale,
      y1: (canvas.height - camera.offsetY) / camera.scale,
    };
    this.life = paintScenery(ctx, track, area, finishCell);
  }

  /** Montgolfiere vue du dessus : elle derive dans l'interieur du circuit, son ombre loin au sol. */
  private balloon(ctx: CanvasRenderingContext2D, t: number): void {
    const home = this.life.balloon;
    // pas de montgolfiere dans un interieur trop etroit : elle masquerait les stands
    if (!home || home.w < 384 || home.h < 256) return;
    const x = home.x + home.w * 0.5 + Math.sin(t / 19) * (home.w / 2 - 110);
    const y = home.y + home.h * 0.5 + Math.sin(t / 13 + 1.6) * (home.h / 2 - 110);
    disc(ctx, x + 46, y + 38, 30, "rgba(38,30,62,0.2)");
    const colors = ["#e4572e", "#f7ecd4", "#f2c14e", "#f7ecd4", "#2f9e77", "#f7ecd4", "#8a63c9", "#f7ecd4"];
    const at = (a: number, r: number): Pt => [x + Math.cos(a) * r, y + Math.sin(a) * r];
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const b = ((i + 1) / 16) * Math.PI * 2;
      const facing = -Math.cos((a + b) / 2 - 0.9);
      poly(ctx, [at(a, 22), at(a, 46), at(b, 46), at(b, 22)], shade(colors[i % 8], facing * 0.24), 0.6);
      poly(ctx, [[x - 5, y - 6], at(a, 22), at(b, 22)], shade(colors[i % 8], facing * 0.1 + 0.2), 0.6);
    }
    disc(ctx, x - 5, y - 6, 3.5, "#4a4458");
  }

  private animate(ctx: CanvasRenderingContext2D, track: Track, t: number): void {
    const width = track.grid.width * track.grid.tileSize;
    const height = track.grid.height * track.grid.tileSize;
    for (const glint of this.life.glints) {
      const a = Math.max(0, Math.sin(t * 1.4 + glint.phase));
      ctx.fillStyle = `rgba(255,248,224,${(a * a * 0.85).toFixed(2)})`;
      ctx.fillRect(glint.x - 5, glint.y - 1, 10, 2);
    }
    for (const [i, flag] of this.life.flags.entries()) {
      const wave = Math.sin(t * 4 + i * 1.7) * 4;
      const top = flag.y - 26;
      ctx.fillStyle = "#4a4458";
      ctx.fillRect(flag.x - 1, top, 2.4, 28);
      poly(ctx, [[flag.x + 1, top], [flag.x + 13, top + 3 + wave * 0.5], [flag.x + 24, top + 5 + wave], [flag.x + 1, top + 14]], flag.color, 0.5);
      disc(ctx, flag.x, top, 2, "#f2c14e");
    }
    this.balloon(ctx, t);
    // ombres de nuages qui traversent lentement le circuit
    for (let i = 0; i < 2; i++) {
      const span = width + 900;
      const x = ((t * (9 + i * 4) + i * span * 0.55 + span * 0.3) % span) - 600;
      const y = height * (i === 0 ? 0.08 : 0.58) + Math.sin(t / 17 + i) * 30;
      ctx.drawImage(this.cloud, x, y, 520 - i * 90, 260 - i * 45);
    }
  }
}

/** Ombre de nuage aux bords doux, preparee une fois. */
function makeCloud(): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = 260;
  canvas.height = 130;
  const ctx = canvas.getContext("2d")!;
  const rand = mulberry(11);
  for (let i = 0; i < 16; i++) {
    const x = 60 + rand() * 140;
    const y = 42 + rand() * 46;
    const r = 24 + rand() * 18;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, "rgba(40,34,80,0.09)");
    g.addColorStop(1, "rgba(40,34,80,0)");
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  return canvas;
}
