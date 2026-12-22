import type { Track } from "@f1track/shared";
import { fitCamera, screenToWorld, type Camera } from "../render/camera.js";
import { paintLawn, paintRoad } from "../render/scenery.js";
import { Palette } from "./palette.js";
import { applyPlacementTool } from "./placement.js";
import { applyCheckpointTool, drawCheckpoints } from "./checkpoints.js";
import { downloadTrack, exportTrack, loadTrackIntoState } from "./save.js";
import { drawEditorGrid } from "./grid.js";
import { EDITOR_GRID_COLS, EDITOR_GRID_ROWS, EDITOR_TILE_SIZE, EditorState } from "./state.js";

function slugify(name: string): string {
  const slug = name
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
  return slug || "circuit_personnalise";
}

export function startEditor(): void {
  const canvas = document.getElementById("track-canvas") as HTMLCanvasElement;
  const ctx = canvas.getContext("2d")!;
  const nameInput = document.getElementById("editor-name") as HTMLInputElement;
  const statusEl = document.getElementById("editor-status")!;
  const fileInput = document.getElementById("editor-file-input") as HTMLInputElement;

  document.getElementById("hud")!.style.display = "none";
  document.getElementById("hint")!.style.display = "none";
  document.getElementById("control-panel")!.style.display = "none";
  document.getElementById("editor-toolbar")!.classList.add("visible");

  const state = new EditorState();
  const toolbar = document.getElementById("editor-toolbar")!;
  const lawn = document.createElement("canvas");
  const nominalGrid = { width: EDITOR_GRID_COLS, height: EDITOR_GRID_ROWS, tileSize: EDITOR_TILE_SIZE };
  let camera: Camera = fitCamera(nominalGrid, canvas.width || 1280, canvas.height || 720);

  function showStatus(message: string | null): void {
    statusEl.textContent = message;
    statusEl.classList.toggle("visible", Boolean(message));
  }

  function resize(): void {
    canvas.width = canvas.clientWidth * window.devicePixelRatio;
    canvas.height = canvas.clientHeight * window.devicePixelRatio;
    // la grille reste entierement sous la barre d'outils
    const top = (toolbar.getBoundingClientRect().bottom - canvas.getBoundingClientRect().top) * window.devicePixelRatio;
    camera = fitCamera(nominalGrid, canvas.width, canvas.height, { top });
    paintBackground();
  }

  function paintBackground(): void {
    lawn.width = canvas.width;
    lawn.height = canvas.height;
    const background = lawn.getContext("2d")!;
    background.setTransform(camera.scale, 0, 0, camera.scale, camera.offsetX, camera.offsetY);
    const area = {
      x0: -camera.offsetX / camera.scale,
      y0: -camera.offsetY / camera.scale,
      x1: (canvas.width - camera.offsetX) / camera.scale,
      y1: (canvas.height - camera.offsetY) / camera.scale,
    };
    paintLawn(background, area);
    // tout ce qui est hors de la grille est assombri : on ne peut pas y poser de tuile
    background.beginPath();
    background.rect(area.x0, area.y0, area.x1 - area.x0, area.y1 - area.y0);
    background.rect(0, 0, nominalGrid.width * EDITOR_TILE_SIZE, nominalGrid.height * EDITOR_TILE_SIZE);
    background.fillStyle = "rgba(30,24,52,0.4)";
    background.fill("evenodd");
  }

  window.addEventListener("resize", () => {
    resize();
    render();
  });

  const palette = new Palette(() => render());

  canvas.addEventListener("click", (event) => {
    const rect = canvas.getBoundingClientRect();
    const screenX = ((event.clientX - rect.left) / rect.width) * canvas.width;
    const screenY = ((event.clientY - rect.top) / rect.height) * canvas.height;
    const world = screenToWorld(camera, screenX, screenY);
    const cell = { x: Math.floor(world.x / EDITOR_TILE_SIZE), y: Math.floor(world.y / EDITOR_TILE_SIZE) };
    if (cell.x < 0 || cell.y < 0 || cell.x >= EDITOR_GRID_COLS || cell.y >= EDITOR_GRID_ROWS) return;

    const tool = palette.getTool();
    const error = tool.kind === "checkpoint" ? applyCheckpointTool(state, cell) : applyPlacementTool(state, cell, tool);
    showStatus(error);
    render();
  });

  document.getElementById("editor-clear-checkpoints")!.addEventListener("click", () => {
    state.clearCheckpoints();
    showStatus(null);
    render();
  });

  document.getElementById("editor-clear")!.addEventListener("click", () => {
    state.clearAll();
    showStatus(null);
    render();
  });

  document.getElementById("editor-save")!.addEventListener("click", () => {
    const id = slugify(nameInput.value);
    const result = exportTrack(state, id, nameInput.value || "Circuit personnalisé");
    if (!result.track) {
      showStatus("Circuit invalide :\n" + result.errors.map((e) => `- ${e}`).join("\n"));
      return;
    }
    downloadTrack(result.track);
    showStatus(`Circuit exporté sous "${id}.json" — placez-le dans tracks/fixed/ pour le jouer.`);
  });

  document.getElementById("editor-load")!.addEventListener("click", () => fileInput.click());
  fileInput.addEventListener("change", () => {
    const file = fileInput.files?.[0];
    if (!file) return;
    file
      .text()
      .then((text) => {
        const track = JSON.parse(text) as Track;
        loadTrackIntoState(track, state);
        nameInput.value = track.name;
        showStatus(`Circuit "${track.name}" chargé.`);
        render();
      })
      .catch(() => showStatus("Impossible de lire ce fichier comme un circuit JSON valide."))
      .finally(() => {
        fileInput.value = "";
      });
  });

  function render(): void {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(lawn, 0, 0);

    ctx.save();
    ctx.setTransform(camera.scale, 0, 0, camera.scale, camera.offsetX, camera.offsetY);
    drawEditorGrid(ctx);
    const first = state.checkpointCells[0];
    const finish = first ? state.tiles.get(`${first.x},${first.y}`) : undefined;
    paintRoad(ctx, [...state.tiles.values()], EDITOR_TILE_SIZE, finish?.type === "straight" ? finish : null);
    drawCheckpoints(ctx, state);
    ctx.restore();
  }

  resize();
  render();
}
