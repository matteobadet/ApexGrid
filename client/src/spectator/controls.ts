import type { ControlAckMessage, RaceState, TrackListMessage } from "@f1track/shared";
import type { SpectatorClient } from "../net/wsClient.js";

const STATUS_VISIBLE_MS = 4000;

// Kept in sync by hand with the real, tested example scripts (examples/drivers/*), not
// re-derived — this is what the Help modal shows a third party writing their own driver.
const PYTHON_SNIPPET = `import json, math, socket

sock = socket.create_connection(("localhost", 7878))
sock.sendall((json.dumps({"type": "hello", "carName": "Test Bot"}) + "\\n").encode())

token = None
buffer = ""
while True:
    buffer += sock.recv(4096).decode("utf-8")
    while "\\n" in buffer:
        line, buffer = buffer.split("\\n", 1)
        if not line.strip():
            continue
        message = json.loads(line)

        if message["type"] == "welcome":
            token = message["token"]
            continue

        if message["type"] != "telemetry" or token is None:
            continue

        you = message["you"]
        target = you["nextCheckpoints"][0]["position"]
        angle = math.atan2(target["y"] - you["position"]["y"], target["x"] - you["position"]["x"])
        steer = max(-1.0, min(1.0, (angle - you["angle"] + math.pi) % (2 * math.pi) - math.pi))

        sock.sendall((json.dumps({
            "type": "input", "token": token, "throttle": 1.0, "brake": 0.0, "steer": steer,
        }) + "\\n").encode())`;

const NODEJS_SNIPPET = `const net = require("node:net");
const socket = net.createConnection({ host: "localhost", port: 7878 }, () => {
  socket.write(JSON.stringify({ type: "hello", carName: "Test Bot" }) + "\\n");
});

let token = null;
let buffer = "";
socket.setEncoding("utf-8");
socket.on("data", (chunk) => {
  buffer += chunk;
  let i;
  while ((i = buffer.indexOf("\\n")) >= 0) {
    const line = buffer.slice(0, i);
    buffer = buffer.slice(i + 1);
    if (!line.trim()) continue;
    const message = JSON.parse(line);

    if (message.type === "welcome") { token = message.token; continue; }
    if (message.type !== "telemetry" || !token) continue;

    const you = message.you;
    const target = you.nextCheckpoints[0].position;
    const angle = Math.atan2(target.y - you.position.y, target.x - you.position.x);
    let diff = angle - you.angle;
    while (diff > Math.PI) diff -= 2 * Math.PI;
    while (diff < -Math.PI) diff += 2 * Math.PI;
    const steer = Math.max(-1, Math.min(1, diff));

    socket.write(JSON.stringify({ type: "input", token, throttle: 1, brake: 0, steer }) + "\\n");
  }
});`;

/**
 * Wires the spectator control panel: track selector/importer, launch/pause/stop, help modal.
 * Every action here goes through SpectatorClient.send — see Constitution III amendment: this is
 * the one part of the spectator UI that's allowed to influence the simulation, and only ever in
 * direct response to the user clicking something, never automatically.
 */
export class ControlPanel {
  private readonly trackSelect = document.getElementById("track-select") as HTMLSelectElement;
  private readonly btnImport = document.getElementById("btn-import") as HTMLButtonElement;
  private readonly importInput = document.getElementById("import-file-input") as HTMLInputElement;
  private readonly btnLaunch = document.getElementById("btn-launch") as HTMLButtonElement;
  private readonly btnPause = document.getElementById("btn-pause") as HTMLButtonElement;
  private readonly btnStop = document.getElementById("btn-stop") as HTMLButtonElement;
  private readonly btnHelp = document.getElementById("btn-help") as HTMLButtonElement;
  private readonly helpModal = document.getElementById("help-modal")!;
  private readonly statusEl = document.getElementById("control-status")!;
  private statusTimer: number | null = null;
  private currentTrackId: string | null = null;

  constructor(private readonly client: SpectatorClient) {
    this.trackSelect.addEventListener("change", () => {
      this.client.send({ type: "selectTrack", trackId: this.trackSelect.value });
    });

    this.btnImport.addEventListener("click", () => this.importInput.click());
    this.importInput.addEventListener("change", () => this.handleImportFile());

    this.btnLaunch.addEventListener("click", () => this.client.send({ type: "launch" }));
    this.btnPause.addEventListener("click", () => this.client.send({ type: "pause" }));
    this.btnStop.addEventListener("click", () => this.client.send({ type: "stop" }));

    this.btnHelp.addEventListener("click", () => this.helpModal.classList.add("visible"));
    document.getElementById("help-close")!.addEventListener("click", () => {
      this.helpModal.classList.remove("visible");
    });
    this.helpModal.addEventListener("click", (event) => {
      if (event.target === this.helpModal) this.helpModal.classList.remove("visible");
    });

    document.getElementById("help-code-python")!.textContent = PYTHON_SNIPPET;
    document.getElementById("help-code-nodejs")!.textContent = NODEJS_SNIPPET;
  }

  requestTrackList(): void {
    this.client.send({ type: "listTracks" });
  }

  setCurrentTrack(trackId: string): void {
    this.currentTrackId = trackId;
    this.trackSelect.value = trackId;
  }

  onTrackList(message: TrackListMessage): void {
    this.trackSelect.innerHTML = "";
    for (const track of message.tracks) {
      const option = document.createElement("option");
      option.value = track.id;
      option.textContent = track.name;
      this.trackSelect.appendChild(option);
    }
    if (this.currentTrackId) this.trackSelect.value = this.currentTrackId;
  }

  onControlAck(message: ControlAckMessage): void {
    this.statusEl.textContent = message.message;
    this.statusEl.style.color = message.ok ? "#8ce99a" : "#ffd166";
    this.statusEl.classList.add("visible");
    if (this.statusTimer !== null) window.clearTimeout(this.statusTimer);
    this.statusTimer = window.setTimeout(() => this.statusEl.classList.remove("visible"), STATUS_VISIBLE_MS);
  }

  updateRaceState(state: RaceState): void {
    this.btnLaunch.disabled = state === "running";
    this.btnPause.disabled = state !== "running";
    this.btnStop.disabled = state === "waiting";
  }

  private handleImportFile(): void {
    const file = this.importInput.files?.[0];
    if (!file) return;
    file
      .text()
      .then((text) => {
        const track = JSON.parse(text);
        this.client.send({ type: "importTrack", track });
      })
      .catch(() => {
        this.statusEl.textContent = "Fichier JSON invalide.";
        this.statusEl.style.color = "#ffd166";
        this.statusEl.classList.add("visible");
      })
      .finally(() => {
        this.importInput.value = "";
      });
  }
}
