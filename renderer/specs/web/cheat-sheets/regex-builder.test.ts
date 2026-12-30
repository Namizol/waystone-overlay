import { beforeAll, describe, expect, it } from "vitest";
import { setupTests } from "@specs/vitest.setup";
import { init, loadForLang } from "@/assets/data";
import {
  buildSearch,
  numberAtLeast,
  textToPattern,
} from "@/web/cheat-sheets/regex-builder";
import {
  filterSuggestions,
  loadSuggestions,
} from "@/web/cheat-sheets/search-suggestions";

describe("regex-builder", () => {
  it("numberAtLeast matches exactly the requested range", () => {
    const failed: number[][] = [];
    for (let min = 0; min <= 320; ++min) {
      const regex = new RegExp(`^(?:${numberAtLeast(min)})$`);
      // pattern covers numbers with one more digit than `min` has
      const max = min ? 10 ** (String(min).length + 1) - 1 : 9;
      for (let n = 0; n <= max; ++n) {
        if (regex.test(String(n)) !== n >= min) failed.push([min, n]);
      }
    }
    expect(failed).toEqual([]);
  });

  it("creates readable number patterns", () => {
    expect(numberAtLeast(45)).toBe("4[5-9]|[5-9]\\d|\\d\\d\\d");
    expect(numberAtLeast(40)).toBe("[4-9]\\d|\\d\\d\\d");
    expect(numberAtLeast(5)).toBe("[5-9]|\\d\\d");
  });

  it("converts item lines to patterns", () => {
    expect(textToPattern("#% increased Rarity of Items found")).toBe(
      "% increased Rarity of Items found",
    );
    const pattern = textToPattern("#% increased Rarity of Items found", 40);
    const regex = new RegExp(pattern, "i");
    expect(regex.test("39% increased rarity of items found")).toBe(false);
    expect(regex.test("40% increased rarity of items found")).toBe(true);
    expect(regex.test("125% increased rarity of items found")).toBe(true);

    const property = new RegExp(textToPattern("Item Rarity: +#%", 40));
    expect(property.test("Item Rarity: +9%")).toBe(false);
    expect(property.test("Item Rarity: +55% (augmented)")).toBe(true);
    expect(textToPattern('a "b" (c)')).toBe("a .b. \\(c\\)");
  });

  it("combines terms", () => {
    expect(
      buildSearch([
        { mode: "any", pattern: "a" },
        { mode: "all", pattern: "b" },
        { mode: "none", pattern: "c" },
        { mode: "any", pattern: "d" },
        { mode: "none", pattern: "e" },
        { mode: "all", pattern: "" },
      ]),
    ).toBe('"!c|e" "a|d" "b"');
    expect(buildSearch([])).toBe("");
  });
});

describe("search-suggestions", () => {
  beforeAll(async () => {
    setupTests();
    await init("en");
  });

  it("offers mods in the language of the game", async () => {
    const en = loadSuggestions("waystone");
    expect(en).toContain("Waystone Tier: #");
    expect(en).toContain("#% increased Pack Size");
    expect(loadSuggestions("item").length).toBeGreaterThan(en.length);

    await loadForLang("de");
    expect(loadSuggestions("waystone")).toContain("Wegsteinlevel: #");
    await loadForLang("en");
  });

  it("filters by all words", () => {
    expect(
      filterSuggestions(["Foo bar", "Foo", "bar foo"], "FOO b", 9),
    ).toEqual(["Foo bar", "bar foo"]);
    expect(filterSuggestions(["a", "a", "a"], "", 2)).toHaveLength(2);
  });
});
