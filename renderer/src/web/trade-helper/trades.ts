import { createGlobalState } from "@vueuse/core";
import { readonly, ref } from "vue";
import { LogRegex } from "@/web/client-log/client-log";
import { parseTradeLogText, type TradeOffer } from "./whisper-parser";

export interface ActiveTrade extends TradeOffer {
  id: number;
  receivedAt: number;
  /** `/tradewith` was used, waiting for the trade to be accepted */
  isTrading: boolean;
  isInArea: boolean;
  lastMessage: string | null;
}

const MAX_TRADES = 20;
// whole log can be parsed again on request, whispers in it are long gone
const MAX_LINE_AGE_MS = 2 * 60 * 1000;

type TradeListener = (trade: Readonly<ActiveTrade>) => void;

export const useTrades = createGlobalState(() => {
  const trades = ref<ActiveTrade[]>([]);
  const offerListeners = new Set<TradeListener>();
  const completedListeners = new Set<TradeListener>();
  let nextId = 1;

  function handleLine(line: string, now = Date.now()) {
    const match = line.match(LogRegex);
    if (!match) return;
    if (now - Date.parse(match.groups!.datetime) > MAX_LINE_AGE_MS) return;

    const event = parseTradeLogText(match.groups!.text);
    if (!event) return;

    switch (event.type) {
      case "offer":
        addOffer(event.offer, now);
        break;
      case "whisper":
        if (event.direction === "incoming") {
          for (const trade of byPlayer(event.player)) {
            trade.lastMessage = event.message;
          }
        }
        break;
      case "joined-area":
      case "left-area":
        for (const trade of byPlayer(event.player)) {
          trade.isInArea = event.type === "joined-area";
        }
        break;
      case "trade-accepted": {
        const trade = findCurrentTrade();
        if (trade) complete(trade.id);
        break;
      }
      case "trade-cancelled":
        for (const trade of trades.value) {
          trade.isTrading = false;
        }
        break;
    }
  }

  function byPlayer(player: string) {
    return trades.value.filter((trade) => trade.player === player);
  }

  function addOffer(offer: TradeOffer, now: number) {
    const existing = trades.value.find((trade) => isSameOffer(trade, offer));
    if (existing) {
      existing.receivedAt = now;
      if (offer.note) existing.note = offer.note;
      return;
    }

    const trade: ActiveTrade = {
      ...offer,
      id: nextId++,
      receivedAt: now,
      isTrading: false,
      isInArea: byPlayer(offer.player).some((trade) => trade.isInArea),
      lastMessage: null,
    };
    trades.value = [...trades.value, trade].slice(-MAX_TRADES);
    offerListeners.forEach((cb) => {
      cb(trade);
    });
  }

  /**
   * Game doesn't tell with whom the trade was. When it is ambiguous we don't
   * guess, user can still mark it as completed.
   */
  function findCurrentTrade(): ActiveTrade | undefined {
    const trading = trades.value.filter((trade) => trade.isTrading);
    if (trading.length) return trading.length === 1 ? trading[0] : undefined;

    const inArea = trades.value.filter((trade) => trade.isInArea);
    return inArea.length === 1 ? inArea[0] : undefined;
  }

  function setTrading(id: number) {
    for (const trade of trades.value) {
      trade.isTrading = trade.id === id;
    }
  }

  function complete(id: number) {
    const trade = trades.value.find((trade) => trade.id === id);
    if (!trade) return;
    dismiss(id);
    completedListeners.forEach((cb) => {
      cb(trade);
    });
  }

  function dismiss(id: number) {
    trades.value = trades.value.filter((trade) => trade.id !== id);
  }

  function dismissAll() {
    trades.value = [];
  }

  function dismissOlderThan(ageMs: number, now = Date.now()) {
    if (trades.value.some((trade) => now - trade.receivedAt > ageMs)) {
      trades.value = trades.value.filter(
        (trade) => now - trade.receivedAt <= ageMs,
      );
    }
  }

  function subscribe(set: Set<TradeListener>, cb: TradeListener) {
    set.add(cb);
    return () => {
      set.delete(cb);
    };
  }

  return {
    trades: readonly(trades),
    handleLine,
    setTrading,
    complete,
    dismiss,
    dismissAll,
    dismissOlderThan,
    onOffer: (cb: TradeListener) => subscribe(offerListeners, cb),
    onCompleted: (cb: TradeListener) => subscribe(completedListeners, cb),
  };
});

function isSameOffer(a: TradeOffer, b: TradeOffer) {
  return (
    a.direction === b.direction &&
    a.player === b.player &&
    a.item === b.item &&
    a.itemAmount === b.itemAmount &&
    a.price?.amount === b.price?.amount &&
    a.price?.currency === b.price?.currency &&
    a.stash?.tab === b.stash?.tab &&
    a.stash?.left === b.stash?.left &&
    a.stash?.top === b.stash?.top
  );
}
