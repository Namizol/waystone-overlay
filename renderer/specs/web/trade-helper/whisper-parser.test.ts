import { describe, expect, it } from "vitest";
import {
  parseAmount,
  parseTradeLogText,
  type TradeOffer,
} from "@/web/trade-helper/whisper-parser";

function parseOffer(text: string): TradeOffer {
  const event = parseTradeLogText(text);
  if (event?.type !== "offer") throw new Error(`not an offer: ${text}`);
  return event.offer;
}

describe("whisper-parser", () => {
  it("parses incoming English offer", () => {
    expect(
      parseOffer(
        '@From <£¤O> CoolWindBreather: Hi, I would like to buy your Hate Strap, Leather Belt listed for 5 exalted in Dawn of the Hunt (stash tab "~price 5 exalted q1"; position: left 1, top 14)',
      ),
    ).toEqual({
      direction: "incoming",
      player: "CoolWindBreather",
      lang: "en",
      item: "Hate Strap, Leather Belt",
      itemAmount: null,
      price: { amount: 5, currency: "exalted" },
      league: "Dawn of the Hunt",
      stash: { tab: "~price 5 exalted q1", left: 1, top: 14 },
      note: "",
    });
  });

  it("parses incoming German offer", () => {
    expect(
      parseOffer(
        "@Von Käufer_Eins: Hi, ich möchte 'Hassriemen, Ledergürtel' zum angebotenen Preis von 1,5 divine in der Standard-Liga kaufen (Truhenfach \"Verkauf (1)\"; Position: 3 von links, 12 von oben) geht 1?",
      ),
    ).toEqual({
      direction: "incoming",
      player: "Käufer_Eins",
      lang: "de",
      item: "Hassriemen, Ledergürtel",
      itemAmount: null,
      price: { amount: 1.5, currency: "divine" },
      league: "Standard",
      stash: { tab: "Verkauf (1)", left: 3, top: 12 },
      note: "geht 1?",
    });
  });

  it("detects direction independently of the message language", () => {
    const en =
      'Hi, I would like to buy your Foo in Standard (stash tab "a"; position: left 1, top 2)';
    const de =
      "Hi, ich möchte 'Foo' in der Standard-Liga kaufen (Truhenfach \"a\"; Position: 1 von links, 2 von oben)";
    for (const [prefix, direction] of [
      ["@From", "incoming"],
      ["@Von", "incoming"],
      ["@To", "outgoing"],
      ["@An", "outgoing"],
    ]) {
      for (const [message, lang] of [
        [en, "en"],
        [de, "de"],
      ]) {
        expect(parseOffer(`${prefix} Someone: ${message}`)).toMatchObject({
          direction,
          lang,
          item: "Foo",
          price: null,
          league: "Standard",
        });
      }
    }
  });

  it("parses bulk offers", () => {
    expect(
      parseOffer(
        "@From Bulk: Hi, I'd like to buy your 300 Chaos Orb for my 2 Divine Orb in Standard.",
      ),
    ).toMatchObject({
      item: "Chaos Orb",
      itemAmount: 300,
      price: { amount: 2, currency: "Divine Orb" },
      league: "Standard",
      stash: null,
    });
    expect(
      parseOffer(
        "@Von Bulk: Hi, ich möchte '300 Chaossphäre' zum angebotenen Preis von '2 Göttliche Sphäre' in der 'HC Standard'-Liga kaufen.",
      ),
    ).toMatchObject({
      item: "Chaossphäre",
      itemAmount: 300,
      price: { amount: 2, currency: "Göttliche Sphäre" },
      league: "HC Standard",
      stash: null,
    });
  });

  it("keeps apostrophes and prepositions in item names", () => {
    expect(
      parseOffer(
        '@From A: Hi, I would like to buy your Perfect Jeweller\'s Orb listed for 3 exalted in Rise of the Abyssal (stash tab "in for (a) "b""; position: left 7, top 1)',
      ),
    ).toMatchObject({
      item: "Perfect Jeweller's Orb",
      league: "Rise of the Abyssal",
      stash: { tab: 'in for (a) "b"', left: 7, top: 1 },
    });
  });

  it("returns regular whispers separately", () => {
    expect(parseTradeLogText("@From Buyer: still there?")).toEqual({
      type: "whisper",
      direction: "incoming",
      player: "Buyer",
      message: "still there?",
    });
  });

  it("parses system messages in both languages", () => {
    for (const text of [
      ": Buyer has joined the area.",
      ": Buyer hat das Gebiet betreten.",
    ]) {
      expect(parseTradeLogText(text)).toEqual({
        type: "joined-area",
        player: "Buyer",
      });
    }
    for (const text of [": Trade accepted.", ": Handel angenommen."]) {
      expect(parseTradeLogText(text)).toEqual({ type: "trade-accepted" });
    }
    expect(parseTradeLogText(": Trade cancelled.")).toEqual({
      type: "trade-cancelled",
    });
  });

  it("ignores other channels", () => {
    for (const text of [
      "#Someone: Trade accepted.",
      '$Someone: @From A: Hi, I would like to buy your Foo listed for 1 chaos in Standard (stash tab "a"; position: left 1, top 2)',
      "Someone: Trade accepted.",
      ": You have joined global chat channel 100 English.",
    ]) {
      expect(parseTradeLogText(text)).toBeNull();
    }
  });

  it("parses amounts", () => {
    expect(parseAmount("1")).toBe(1);
    expect(parseAmount("1.5")).toBe(1.5);
    expect(parseAmount("1,5")).toBe(1.5);
    expect(parseAmount("1,500")).toBe(1500);
  });
});
