import type { TradeOffer } from "../trade-helper/whisper-parser";
import type { SessionEntry, SessionTrackerWidget } from "./widget";

type SessionTime = Pick<SessionTrackerWidget, "elapsedMs" | "startedAt">;
type NewEntry = Omit<SessionEntry, "id" | "ts">;

const HOUR_MS = 60 * 60 * 1000;
// projected value is meaningless at the start of session
const MIN_ELAPSED_MS = 60 * 1000;

export function elapsedAt({ elapsedMs, startedAt }: SessionTime, now: number) {
  return elapsedMs + (startedAt != null ? Math.max(0, now - startedAt) : 0);
}

export function perHour(value: number, elapsedMs: number): number | null {
  return elapsedMs >= MIN_ELAPSED_MS ? (value * HOUR_MS) / elapsedMs : null;
}

export function formatElapsed(ms: number) {
  const seconds = Math.floor(ms / 1000);
  return [
    Math.floor(seconds / 3600),
    Math.floor(seconds / 60) % 60,
    seconds % 60,
  ]
    .map((part) => String(part).padStart(2, "0"))
    .join(":");
}

export function totalsByCurrency(entries: SessionEntry[]) {
  const totals = new Map<string, number>();
  for (const { currency, amount } of entries) {
    totals.set(currency, (totals.get(currency) ?? 0) + amount);
  }
  return totals;
}

export interface Valuation {
  divines: number;
  /** Currencies without a known price, they aren't included in the sum */
  unpriced: string[];
}

/** @param priceOf returns value of one item in Divine Orbs */
export function valuate(
  totals: Map<string, number>,
  priceOf: (currency: string) => number | undefined,
): Valuation {
  const out: Valuation = { divines: 0, unpriced: [] };
  for (const [currency, amount] of totals) {
    const price = priceOf(currency);
    if (price != null) {
      out.divines += amount * price;
    } else if (amount !== 0) {
      out.unpriced.push(currency);
    }
  }
  return out;
}

/**
 * Seller gets the price. If it was an exchange of one currency for another,
 * then the sold currency has to be subtracted as well.
 */
export function entriesFromTrade(
  trade: Pick<
    TradeOffer,
    "direction" | "player" | "item" | "itemAmount" | "price"
  >,
  resolveCurrency: (text: string) => string | null,
): NewEntry[] {
  if (!trade.price) return [];

  const sign = trade.direction === "incoming" ? 1 : -1;
  const itemName = trade.itemAmount
    ? `${trade.itemAmount}x ${trade.item}`
    : trade.item;
  const note = `${itemName} (${trade.player})`;

  const entries: NewEntry[] = [
    {
      source: "trade",
      currency: resolveCurrency(trade.price.currency) ?? trade.price.currency,
      amount: sign * trade.price.amount,
      note,
    },
  ];
  const soldCurrency = trade.itemAmount && resolveCurrency(trade.item);
  if (soldCurrency) {
    entries.push({
      source: "trade",
      currency: soldCurrency,
      amount: -sign * trade.itemAmount!,
      note,
    });
  }
  return entries;
}

function csvCell(value: string | number) {
  if (typeof value === "number") return String(value);
  // Notes contain text from other players, spreadsheet must not execute it
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replaceAll('"', '""')}"`;
}

export function toCsv(entries: SessionEntry[]) {
  const rows = entries.map((entry) =>
    [
      new Date(entry.ts).toISOString(),
      entry.source,
      entry.currency,
      entry.amount,
      entry.note,
    ]
      .map(csvCell)
      .join(","),
  );
  // BOM is required by Excel to detect the encoding
  return "\ufeff" + ["time,source,currency,amount,note", ...rows].join("\r\n");
}

export function toJson(
  session: Pick<SessionTrackerWidget, "elapsedMs" | "startedAt" | "entries">,
  profitInDivines: number | null,
  now: number,
) {
  const elapsedMs = elapsedAt(session, now);
  return JSON.stringify(
    {
      exportedAt: new Date(now).toISOString(),
      durationSeconds: Math.round(elapsedMs / 1000),
      profitInDivines,
      profitInDivinesPerHour:
        profitInDivines != null ? perHour(profitInDivines, elapsedMs) : null,
      totals: Object.fromEntries(totalsByCurrency(session.entries)),
      entries: session.entries.map(
        ({ ts, source, currency, amount, note }) => ({
          time: new Date(ts).toISOString(),
          source,
          currency,
          amount,
          note,
        }),
      ),
    },
    null,
    2,
  );
}
