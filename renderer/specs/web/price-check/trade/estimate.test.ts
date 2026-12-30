import { describe, expect, it } from "vitest";
import { estimatePrice } from "@/web/price-check/trade/estimate";

describe("estimatePrice", () => {
  it("needs at least one price", () => {
    expect(estimatePrice([])).toBeNull();
    expect(estimatePrice([0])).toBeNull();
  });
  it("ignores lowball listings", () => {
    expect(estimatePrice([1, 50, 50, 55, 60, 60])).toEqual({
      value: 55,
      min: 50,
      max: 60,
      reliability: "medium",
      count: 5,
    });
  });
  it("uses only the cheapest listings", () => {
    const prices = Array.from({ length: 20 }, (_, i) => 10 + i);
    expect(estimatePrice(prices.toReversed())).toEqual({
      value: 14.5,
      min: 10,
      max: 19,
      reliability: "high",
      count: 10,
    });
  });
  it("isn't sure with few or very different prices", () => {
    expect(estimatePrice([5, 5])!.reliability).toBe("low");
    expect(estimatePrice([10, 15, 20, 40, 60, 60])!.reliability).toBe("low");
  });
});
