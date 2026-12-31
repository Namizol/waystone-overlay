import { describe, expect, it } from "vitest";
import {
  FilterTag,
  type StatFilter,
} from "@/web/price-check/filters/interfaces";
import {
  setUnidentifiedRange,
  widenProperty,
} from "@/web/price-check/filters/broad-range";
import { ItemRarity, type ParsedItem } from "@/parser";
import type { ItemFilters } from "@/web/price-check/filters/interfaces";

function widen(tag: FilterTag, value: number, min: number | "", dp = false) {
  const stat = { tag, roll: { value, min, dp } } as StatFilter;
  widenProperty(stat, 10);
  return stat.roll!.min;
}

describe("widenProperty", () => {
  it("ignores limits of the mods", () => {
    expect(widen(FilterTag.Property, 133, 131)).toBe(119);
    expect(widen(FilterTag.Property, 1.56, 1.53, true)).toBe(1.4);
  });
  it("never makes the range smaller", () => {
    expect(widen(FilterTag.Property, 100, 50)).toBe(50);
  });
  it("keeps mods and empty limits", () => {
    expect(widen(FilterTag.Explicit, 133, 131)).toBe(131);
    expect(widen(FilterTag.Property, 133, "")).toBe("");
  });
});

describe("setUnidentifiedRange", () => {
  const create = () =>
    ({
      unidentified: { value: true, disabled: false },
      itemLevel: { value: 80, disabled: false },
    }) as ItemFilters;

  it.each([
    [ItemRarity.Unique, true, false],
    [ItemRarity.Rare, false, true],
  ])("%s", (rarity, unidentified, itemLevel) => {
    const filters = create();
    const item = { rarity } as ParsedItem;
    setUnidentifiedRange(filters, create(), item, true);
    expect(filters.unidentified!.disabled).toBe(unidentified);
    expect(filters.itemLevel!.disabled).toBe(itemLevel);
    setUnidentifiedRange(filters, create(), item, false);
    expect(filters).toEqual(create());
  });
});
