import { expect, it } from "vitest";
import { limitMovement } from "@/web/overlay/drag-window";

it("keeps the window on the screen", () => {
  // window at 100-300, screen is 1000 wide
  expect(limitMovement(50, 100, 300, 1000)).toBe(50);
  expect(limitMovement(-500, 100, 300, 1000)).toBe(-100);
  expect(limitMovement(5000, 100, 300, 1000)).toBe(700);
});

it("allows to return a window that is partially outside", () => {
  expect(limitMovement(-50, 900, 1100, 1000)).toBe(-50);
  expect(limitMovement(50, 900, 1100, 1000)).toBe(0);
  expect(limitMovement(50, -20, 180, 1000)).toBe(50);
});
