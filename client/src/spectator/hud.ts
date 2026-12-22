import type { CarSummary, RaceState } from "@f1track/shared";
import { liveryOf } from "../render/cars.js";

// The project fixes the simulation tick at 30Hz (Constitution — Contraintes Techniques); the
// spectator protocol doesn't repeat that rate per-message, so it's used here as a display-only
// constant to turn a tick count into an elapsed-time readout.
const ASSUMED_TICK_RATE = 30;

function formatChrono(tick: number): string {
  const totalSeconds = Math.floor(tick / ASSUMED_TICK_RATE);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

export class Hud {
  private readonly chronoEl: HTMLElement;
  private readonly standingsEl: HTMLElement;

  constructor() {
    this.chronoEl = document.getElementById("chrono")!;
    this.standingsEl = document.getElementById("standings")!;
  }

  update(tick: number, cars: CarSummary[], raceState: RaceState, targetedCarId: string | null): void {
    const chrono = raceState === "waiting" ? "--:--" : formatChrono(tick);
    this.chronoEl.textContent = raceState === "paused" ? `${chrono} ⏸` : chrono;

    const sorted = [...cars].sort((a, b) => a.rank - b.rank);
    this.standingsEl.innerHTML = sorted
      .map((car) => {
        const label = `${escapeHtml(car.carName)} — tour ${car.lap}`;
        const swatch = `<i style="background:${liveryOf(car.carId)}"></i>`;
        return car.carId === targetedCarId
          ? `<li class="you">${swatch}${label}</li>`
          : `<li>${swatch}${label}</li>`;
      })
      .join("");
  }
}

function escapeHtml(value: string): string {
  const div = document.createElement("div");
  div.textContent = value;
  return div.innerHTML;
}
