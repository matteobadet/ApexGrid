import type { StateMessage, Track } from "@f1track/shared";
import { SpectatorClient } from "../net/wsClient.js";
import { findFinishCell, type Cell } from "../render/tiles.js";
import { Backdrop } from "../render/backdrop.js";
import { CarRenderer, findCarNear } from "../render/cars.js";
import { fitCamera, screenToWorld, type Camera } from "../render/camera.js";
import { Hud } from "./hud.js";
import { ControlPanel } from "./controls.js";

function wsUrl(): string {
  const params = new URLSearchParams(window.location.search);
  const override = params.get("ws");
  if (override) return override;

  const { hostname, protocol, host } = window.location;
  const isLocal = hostname === "localhost" || hostname === "127.0.0.1";
  if (isLocal) return `ws://${hostname}:7879`;

  // Behind a reverse proxy (production), the driver TCP port is exposed directly but the
  // spectator WS is routed through the same host/port via an ingress path to avoid mixed-content
  // blocking (a https:// page cannot open a plain ws:// connection).
  const wsProtocol = protocol === "https:" ? "wss:" : "ws:";
  return `${wsProtocol}//${host}/ws`;
}

export function startSpectator(): void {
  const canvas = document.getElementById("track-canvas") as HTMLCanvasElement;
  const ctx = canvas.getContext("2d")!;
  const connectionBanner = document.getElementById("connection-banner")!;

  const backdrop = new Backdrop();
  const hudEl = document.getElementById("hud")!;
  const panelEl = document.getElementById("control-panel")!;
  const carRenderer = new CarRenderer();
  const hud = new Hud();

  let track: Track | null = null;
  let latestState: StateMessage | null = null;
  let camera: Camera | null = null;
  let targetedCarId: string | null = null;
  let finishCell: Cell | null = null;

  function resizeCanvas(): void {
    canvas.width = canvas.clientWidth * window.devicePixelRatio;
    canvas.height = canvas.clientHeight * window.devicePixelRatio;
    frameTrack();
  }

  // keeps the track clear of the standings and the control bar
  function frameTrack(): void {
    if (!track) return;
    const ratio = window.devicePixelRatio;
    const view = canvas.getBoundingClientRect();
    const hudBox = hudEl.getBoundingClientRect();
    const panelBox = panelEl.getBoundingClientRect();
    const wide = view.width >= 900;
    camera = fitCamera(track.grid, canvas.width, canvas.height, {
      left: wide ? (hudBox.right - view.left + 8) * ratio : 8 * ratio,
      top: ((wide ? panelBox.bottom : hudBox.bottom) - view.top + 6) * ratio,
      right: 8 * ratio,
      bottom: (wide ? 32 : view.bottom - panelBox.top + 8) * ratio,
      worldPadding: 62,
    });
  }
  window.addEventListener("resize", resizeCanvas);
  const panelsObserver = new ResizeObserver(frameTrack);
  panelsObserver.observe(hudEl);
  panelsObserver.observe(panelEl);

  const client = new SpectatorClient(wsUrl(), {
    onTrack: (receivedTrack) => {
      track = receivedTrack;
      finishCell = findFinishCell(track.grid.tileSize, track.checkpoints.find((c) => c.id === 0));
      resizeCanvas();
      controls.setCurrentTrack(track.id);
      controls.requestTrackList();
    },
    onState: (state) => {
      latestState = state;
      controls.updateRaceState(state.raceState);
    },
    onConnectionChange: (connected) => {
      connectionBanner.classList.toggle("visible", !connected);
      if (!connected) {
        latestState = null;
        targetedCarId = null;
      }
    },
    onTrackList: (message) => controls.onTrackList(message),
    onControlAck: (message) => controls.onControlAck(message),
  });

  const controls = new ControlPanel(client);

  canvas.addEventListener("click", (event) => {
    if (!camera || !latestState) return;
    const rect = canvas.getBoundingClientRect();
    const screenX = ((event.clientX - rect.left) / rect.width) * canvas.width;
    const screenY = ((event.clientY - rect.top) / rect.height) * canvas.height;
    const worldPoint = screenToWorld(camera, screenX, screenY);
    const hit = findCarNear(latestState.cars, worldPoint);
    targetedCarId = hit ? hit.carId : null;
  });

  function render(): void {
    requestAnimationFrame(render);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = "#0d0f14";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    if (!track || !camera) return;

    backdrop.draw(ctx, canvas, camera, track, finishCell, performance.now());

    ctx.save();
    ctx.setTransform(camera.scale, 0, 0, camera.scale, camera.offsetX, camera.offsetY);
    if (latestState) {
      carRenderer.drawCars(ctx, latestState.cars, targetedCarId, camera.scale / window.devicePixelRatio);
    }
    ctx.restore();

    if (latestState) {
      hud.update(latestState.tick, latestState.cars, latestState.raceState, targetedCarId);
    }
  }

  carRenderer.whenReady().then(() => {
    resizeCanvas();
    client.connect();
    requestAnimationFrame(render);
  });
}
