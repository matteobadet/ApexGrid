import type { Rotation, TileType } from "@f1track/shared";

export type Tool =
  | { kind: "place"; tileType: TileType; rotation: Rotation }
  | { kind: "erase" }
  | { kind: "checkpoint" };

const NEXT_ROTATION: Record<Rotation, Rotation> = { 0: 90, 90: 180, 180: 270, 270: 0 };

/** Manages the editor toolbar's DOM (tool buttons + rotation) and the currently selected tool. */
export class Palette {
  private tool: Tool = { kind: "place", tileType: "straight", rotation: 0 };
  private readonly buttons: Record<string, HTMLButtonElement>;

  constructor(private readonly onChange: () => void) {
    this.buttons = {
      straight: document.getElementById("tool-straight") as HTMLButtonElement,
      curve: document.getElementById("tool-curve") as HTMLButtonElement,
      erase: document.getElementById("tool-erase") as HTMLButtonElement,
      checkpoint: document.getElementById("tool-checkpoint") as HTMLButtonElement,
    };
    const rotateButton = document.getElementById("tool-rotate") as HTMLButtonElement;

    this.buttons.straight.addEventListener("click", () => this.selectPlace("straight"));
    this.buttons.curve.addEventListener("click", () => this.selectPlace("curve"));
    this.buttons.erase.addEventListener("click", () => this.select({ kind: "erase" }));
    this.buttons.checkpoint.addEventListener("click", () => this.select({ kind: "checkpoint" }));
    rotateButton.addEventListener("click", () => {
      if (this.tool.kind === "place") {
        this.tool = { ...this.tool, rotation: NEXT_ROTATION[this.tool.rotation] };
        this.onChange();
      }
    });

    this.updateActiveStyles();
  }

  getTool(): Tool {
    return this.tool;
  }

  private selectPlace(tileType: TileType): void {
    const rotation = this.tool.kind === "place" ? this.tool.rotation : 0;
    this.select({ kind: "place", tileType, rotation });
  }

  private select(tool: Tool): void {
    this.tool = tool;
    this.updateActiveStyles();
    this.onChange();
  }

  private updateActiveStyles(): void {
    const activeKey =
      this.tool.kind === "place" ? this.tool.tileType : this.tool.kind === "erase" ? "erase" : "checkpoint";
    for (const [key, button] of Object.entries(this.buttons)) {
      button.classList.toggle("active", key === activeKey);
    }
  }
}
