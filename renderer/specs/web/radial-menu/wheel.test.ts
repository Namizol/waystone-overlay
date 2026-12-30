import { describe, expect, it } from "vitest";
import { clampCenter, createWheel } from "@/web/radial-menu/wheel";

describe("wheel", () => {
  it("places sectors clockwise from the top", () => {
    const wheel = createWheel(4, 50, 150);
    expect(wheel.map(({ labelX, labelY }) => [labelX, labelY])).toEqual([
      [0, -100],
      [100, 0],
      [0, 100],
      [-100, 0],
    ]);
  });

  it("creates valid paths for any number of sectors", () => {
    for (let count = 1; count <= 12; ++count) {
      for (const { path } of createWheel(count, 50, 150)) {
        expect(path).not.toMatch(/NaN|Infinity|e/);
      }
    }
  });

  it("stays on the screen", () => {
    expect(clampCenter(10, 160, 1920)).toBe(160);
    expect(clampCenter(1900, 160, 1920)).toBe(1760);
    expect(clampCenter(500, 160, 1920)).toBe(500);
    expect(clampCenter(10, 160, 200)).toBe(100);
  });
});
