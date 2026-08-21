import { describe, expect, it } from "vitest";
import type { CarSummary } from "@f1track/shared";
import { findCarNear } from "./cars.js";

function car(id: string, x: number, y: number): CarSummary {
  return { carId: id, carName: id, position: { x, y }, angle: 0, lap: 0, rank: 1 };
}

describe("findCarNear", () => {
  it("returns the closest car within the hit-test radius", () => {
    const cars = [car("a", 0, 0), car("b", 100, 100)];
    expect(findCarNear(cars, { x: 2, y: 2 })?.carId).toBe("a");
    expect(findCarNear(cars, { x: 102, y: 98 })?.carId).toBe("b");
  });

  it("returns null when no car is close enough", () => {
    const cars = [car("a", 0, 0)];
    expect(findCarNear(cars, { x: 500, y: 500 })).toBeNull();
  });
});
