import { beforeAll, describe, expect, it } from "vitest";
import { setupTests } from "@specs/vitest.setup";
import { init } from "@/assets/data";
import { currencyIcon, resolveCurrency } from "@/web/trade-helper/currency";

describe("resolveCurrency", () => {
  beforeAll(async () => {
    setupTests();
    await init("en");
  });

  it.each([
    ["exalted", "Exalted Orb"],
    ["divine", "Divine Orb"],
    ["Divine Orb", "Divine Orb"],
    ["Göttliche Sphäre", "Divine Orb"],
    ["annul", "Orb of Annulment"],
  ])("resolves %s", (text, ref) => {
    expect(resolveCurrency(text)).toBe(ref);
    expect(currencyIcon(ref)).toBeTruthy();
  });

  it("ignores items that aren't currency", () => {
    expect(resolveCurrency("Leather Belt")).toBeNull();
    expect(resolveCurrency("something else")).toBeNull();
  });
});
