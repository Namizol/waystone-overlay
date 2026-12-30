import { beforeEach, describe, expect, it, vi } from "vitest";
import { useTrades } from "@/web/trade-helper/trades";

const NOW = Date.parse("2026/12/30 12:00:00");

function log(text: string, time = "2026/12/30 12:00:00") {
  useTrades().handleLine(
    `${time} 167841593 3ef232c2 [INFO Client 438888] ${text}`,
    NOW,
  );
}
function offer(player: string, item = "Foo", prefix = "@From") {
  log(
    `${prefix} ${player}: Hi, I would like to buy your ${item} listed for 5 exalted in Standard (stash tab "a"; position: left 1, top 2)`,
  );
}

describe("trades", () => {
  const { trades, setTrading, dismissAll, dismissOlderThan, onCompleted } =
    useTrades();
  const completed = vi.fn();
  onCompleted(completed);

  beforeEach(() => {
    dismissAll();
    completed.mockClear();
  });

  it("adds offers and refreshes repeated ones", () => {
    offer("A");
    offer("A");
    offer("A", "Bar");
    offer("B");
    expect(trades.value.map((t) => [t.player, t.item])).toEqual([
      ["A", "Foo"],
      ["A", "Bar"],
      ["B", "Foo"],
    ]);
  });

  it("ignores old lines, log could be parsed again", () => {
    log(
      '@From A: Hi, I would like to buy your Foo in Standard (stash tab "a"; position: left 1, top 2)',
      "2026/12/30 11:50:00",
    );
    expect(trades.value).toHaveLength(0);
  });

  it("tracks presence and follow-up messages", () => {
    offer("A");
    offer("B");
    log(": A has joined the area.");
    log("@From A: hello");
    log("@To B: not from B");
    expect(trades.value[0]).toMatchObject({
      isInArea: true,
      lastMessage: "hello",
    });
    expect(trades.value[1]).toMatchObject({
      isInArea: false,
      lastMessage: null,
    });
    log(": A has left the area.");
    expect(trades.value[0].isInArea).toBe(false);
  });

  it("completes the trade that was started from the panel", () => {
    offer("A");
    offer("B");
    log(": A has joined the area.");
    setTrading(trades.value[1].id);
    log(": Trade accepted.");
    expect(completed).toHaveBeenCalledOnce();
    expect(completed.mock.calls[0][0]).toMatchObject({ player: "B" });
    expect(trades.value.map((t) => t.player)).toEqual(["A"]);
  });

  it("completes the trade with the only player in the area", () => {
    offer("A");
    offer("B");
    log(": B hat das Gebiet betreten.");
    log(": Handel angenommen.");
    expect(completed.mock.calls[0][0]).toMatchObject({ player: "B" });
  });

  it("doesn't guess when it's ambiguous", () => {
    offer("A");
    offer("B");
    log(": Trade accepted.");
    log(": A has joined the area.");
    log(": B has joined the area.");
    log(": Trade accepted.");
    expect(completed).not.toHaveBeenCalled();
    expect(trades.value).toHaveLength(2);
  });

  it("forgets the started trade when it's cancelled", () => {
    offer("A");
    setTrading(trades.value[0].id);
    log(": Trade cancelled.");
    log(": Trade accepted.");
    expect(completed).not.toHaveBeenCalled();
  });

  it("dismisses expired offers", () => {
    offer("A");
    dismissOlderThan(60_000, NOW + 59_000);
    expect(trades.value).toHaveLength(1);
    dismissOlderThan(60_000, NOW + 61_000);
    expect(trades.value).toHaveLength(0);
  });
});
