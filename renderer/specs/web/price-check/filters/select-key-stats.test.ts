import { describe, expect, it } from "vitest";
import {
  FilterTag,
  type StatFilter,
} from "@/web/price-check/filters/interfaces";
import { selectKeyStats } from "@/web/price-check/filters/select-key-stats";

function stat(
  statRef: string,
  opts: Partial<StatFilter> & { value?: number; tier?: number } = {},
): StatFilter {
  const { value = 1, tier, ...rest } = opts;
  return {
    tradeId: [statRef],
    statRef,
    text: statRef,
    tag: FilterTag.Pseudo,
    sources: tier ? [{ modifier: { info: { tier } } } as any] : [],
    roll: { value } as any,
    disabled: true,
    ...rest,
  };
}
const explicit = (ref: string, tier: number) =>
  stat(ref, { tag: FilterTag.Explicit, tier });

function select(stats: StatFilter[]) {
  selectKeyStats(stats);
  return stats.filter((s) => !s.disabled).map((s) => s.statRef);
}

describe("selectKeyStats", () => {
  it("uses highest dps of weapons", () => {
    expect(
      select([
        stat("Physical DPS: #", { value: 133 }),
        stat("Attacks per Second: #"),
        stat("Elemental DPS: #", { value: 20 }),
        explicit("# to Accuracy Rating", 5),
      ]),
    ).toEqual(["Physical DPS: #"]);
  });
  it("adds good attack speed and mods, but no unimportant ones", () => {
    expect(
      select([
        stat("Physical DPS: #", { value: 133 }),
        stat("Attacks per Second: #", { tier: 2 }),
        explicit("# to Accuracy Rating", 1),
        explicit("# to Level of all Melee Skills", 2),
      ]),
    ).toEqual([
      "Physical DPS: #",
      "Attacks per Second: #",
      "# to Level of all Melee Skills",
    ]);
  });
  it("combines defences and good tiers up to the limit", () => {
    expect(
      select([
        explicit("bad", 6),
        explicit("good", 1),
        stat("Armour: #"),
        stat("+# total maximum Life"),
        stat("#% total Elemental Resistance"),
      ]),
    ).toEqual([
      "good",
      "Armour: #",
      "+# total maximum Life",
      "#% total Elemental Resistance",
    ]);
  });
  it("falls back to best explicit stats", () => {
    expect(
      select([explicit("a", 7), explicit("b", 4), explicit("c", 5)]),
    ).toEqual(["b", "c"]);
  });
  it("keeps existing selection and ignores hidden stats", () => {
    expect(select([stat("x", { disabled: false }), stat("Armour: #")])).toEqual(
      ["x"],
    );
    expect(select([stat("Armour: #", { hidden: "reason" })])).toEqual([]);
  });
});
