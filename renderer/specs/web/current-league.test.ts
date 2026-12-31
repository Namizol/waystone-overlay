import { describe, expect, it } from "vitest";
import { findCurrentLeague } from "@/web/background/current-league";

const find = (...ids: string[]) => findCurrentLeague(ids.map((id) => ({ id })));

describe("findCurrentLeague", () => {
  it("prefers temporary softcore league in any order", () => {
    const current = "Conquerors of Wraeclast";
    expect(find(current, `HC ${current}`, "Standard", "Hardcore")).toBe(
      current,
    );
    expect(find("Standard", "Hardcore", `HC ${current}`, current)).toBe(
      current,
    );
  });
  it("uses Standard between the leagues", () => {
    expect(find("Hardcore", "Standard")).toBe("Standard");
    expect(find()).toBeUndefined();
  });
});
