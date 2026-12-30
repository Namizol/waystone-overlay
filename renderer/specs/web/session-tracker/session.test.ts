import { describe, expect, it } from "vitest";
import {
  elapsedAt,
  entriesFromTrade,
  formatElapsed,
  perHour,
  toCsv,
  toJson,
  totalsByCurrency,
  valuate,
} from "@/web/session-tracker/session";
import type { SessionEntry } from "@/web/session-tracker/widget";

const HOUR = 60 * 60 * 1000;

function entry(currency: string, amount: number, note = ""): SessionEntry {
  return { id: 1, ts: 0, source: "manual", currency, amount, note };
}

describe("session", () => {
  it("measures time across pauses", () => {
    expect(elapsedAt({ elapsedMs: 500, startedAt: null }, 9000)).toBe(500);
    expect(elapsedAt({ elapsedMs: 500, startedAt: 8000 }, 9000)).toBe(1500);
    // system clock was changed
    expect(elapsedAt({ elapsedMs: 500, startedAt: 9500 }, 9000)).toBe(500);
    expect(formatElapsed(25 * HOUR + 61_000)).toBe("25:01:01");
  });

  it("calculates profit per hour", () => {
    expect(perHour(10, HOUR / 2)).toBe(20);
    expect(perHour(-3, 3 * HOUR)).toBe(-1);
    expect(perHour(10, 1000)).toBeNull();
  });

  it("sums and valuates currencies", () => {
    const totals = totalsByCurrency([
      entry("Exalted Orb", 150),
      entry("Exalted Orb", -50),
      entry("Divine Orb", 2),
      entry("Unknown", 1),
    ]);
    expect(totals.get("Exalted Orb")).toBe(100);

    const prices: Record<string, number> = {
      "Exalted Orb": 1 / 200,
      "Divine Orb": 1,
    };
    expect(valuate(totals, (currency) => prices[currency])).toEqual({
      divines: 2.5,
      unpriced: ["Unknown"],
    });
  });

  it("creates entries from trades", () => {
    const resolve = (text: string) =>
      ({ "exalted": "Exalted Orb", "Chaos Orb": "Chaos Orb" })[text] ?? null;
    const trade = {
      player: "A",
      item: "Foo",
      itemAmount: null,
      price: { amount: 5, currency: "exalted" },
    };

    expect(
      entriesFromTrade({ ...trade, direction: "incoming" }, resolve),
    ).toEqual([
      {
        source: "trade",
        currency: "Exalted Orb",
        amount: 5,
        note: "Foo (A)",
      },
    ]);
    expect(
      entriesFromTrade({ ...trade, direction: "outgoing" }, resolve)[0].amount,
    ).toBe(-5);
    // exchange of currencies has two sides
    expect(
      entriesFromTrade(
        { ...trade, direction: "incoming", item: "Chaos Orb", itemAmount: 10 },
        resolve,
      ).map(({ currency, amount }) => [currency, amount]),
    ).toEqual([
      ["Exalted Orb", 5],
      ["Chaos Orb", -10],
    ]);
    expect(
      entriesFromTrade(
        { ...trade, direction: "incoming", price: null },
        resolve,
      ),
    ).toEqual([]);
  });

  it("exports safe CSV", () => {
    const csv = toCsv([
      entry("Exalted Orb", -1.5, 'say "hi", ok'),
      entry("Exalted Orb", 1, '=HYPERLINK("x")'),
    ]);
    expect(csv.startsWith("\ufeff")).toBe(true);
    expect(csv.slice(1).split("\r\n")).toEqual([
      "time,source,currency,amount,note",
      '"1970-01-01T00:00:00.000Z","manual","Exalted Orb",-1.5,"say ""hi"", ok"',
      '"1970-01-01T00:00:00.000Z","manual","Exalted Orb",1,"\'=HYPERLINK(""x"")"',
    ]);
  });

  it("exports JSON", () => {
    const json = JSON.parse(
      toJson(
        {
          elapsedMs: HOUR / 2,
          startedAt: null,
          entries: [entry("Divine Orb", 2)],
        },
        2,
        1000,
      ),
    );
    expect(json).toMatchObject({
      durationSeconds: 1800,
      profitInDivines: 2,
      profitInDivinesPerHour: 4,
      totals: { "Divine Orb": 2 },
    });
    expect(json.entries).toHaveLength(1);
  });
});
