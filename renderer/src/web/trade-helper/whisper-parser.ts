export type WhisperLang = "en" | "de";

export interface TradePrice {
  amount: number;
  /** As written in the message: trade tag ("exalted") or name ("Exalted Orb") */
  currency: string;
}

export interface StashPosition {
  tab: string;
  left: number;
  top: number;
}

export interface TradeOffer {
  direction: "incoming" | "outgoing";
  player: string;
  lang: WhisperLang;
  item: string;
  /** Known only for bulk trades */
  itemAmount: number | null;
  price: TradePrice | null;
  league: string;
  stash: StashPosition | null;
  /** Anything that player has added after the generated message */
  note: string;
}

export type TradeLogEvent =
  | { type: "offer"; offer: TradeOffer }
  | {
      type: "whisper";
      direction: TradeOffer["direction"];
      player: string;
      message: string;
    }
  | { type: "joined-area" | "left-area"; player: string }
  | { type: "trade-accepted" | "trade-cancelled" };

// Language of the prefix is determined by the game client, language of the
// message by the trade site which the other player uses. They're independent.
const WHISPER_REGEX =
  /^@(?:(?<from>From|Von)|To|An) (?:<.+?> )?(?<player>[^\s:<>]+): (?<message>.*)$/;

const AMOUNT = "\\d+(?:[.,]\\d+)?";
const EN_PREFIX = "^(?:(?:Hi, )?(?:I would|I'd) like to buy your|wtb)";
const EN_STASH =
  '\\(stash(?: tab)? "(?<tab>.*)"; (?:position: )?left (?<left>\\d+), top (?<top>\\d+)\\)';
const EN_PRICE = `(?:listed for|for my) (?<price>${AMOUNT}) (?<currency>.+?)`;
const DE_PREFIX = "^Hi, ich möchte";
const DE_STASH =
  '\\(Truhenfach "(?<tab>.*)"; Position: (?<left>\\d+) von links, (?<top>\\d+) von oben\\)';
const DE_PRICE = `zum angebotenen Preis von '?(?<price>${AMOUNT}) (?<currency>.+?)'?`;
const DE_LEAGUE = "in der '?(?<league>.+?)'?-Liga kaufen";
const NOTE = "\\.?(?<note>.*)$";

// Order matters, from the most specific to the least specific.
const OFFER_REGEXES: Array<{ lang: WhisperLang; regex: RegExp }> = [
  ...[
    `${EN_PREFIX} (?<item>.+) ${EN_PRICE} in (?<league>.+?) ${EN_STASH}${NOTE}`,
    `${EN_PREFIX} (?<item>.+) in (?<league>.+?) ${EN_STASH}${NOTE}`,
    `${EN_PREFIX} (?<item>.+) ${EN_PRICE} in (?<league>[^.]+)${NOTE}`,
    `${EN_PREFIX} (?<item>.+) in (?<league>[^.]+)${NOTE}`,
  ].map((source) => ({ lang: "en" as const, regex: new RegExp(source) })),
  ...[
    `${DE_PREFIX} '?(?<item>.+?)'? ${DE_PRICE} ${DE_LEAGUE} ${DE_STASH}${NOTE}`,
    `${DE_PREFIX} '?(?<item>.+?)'? ${DE_LEAGUE} ${DE_STASH}${NOTE}`,
    `${DE_PREFIX} '?(?<item>.+?)'? ${DE_PRICE} ${DE_LEAGUE}${NOTE}`,
    `${DE_PREFIX} '?(?<item>.+?)'? ${DE_LEAGUE}${NOTE}`,
  ].map((source) => ({ lang: "de" as const, regex: new RegExp(source) })),
];

const BULK_ITEM_REGEX = new RegExp(`^(?<amount>${AMOUNT}) (?<name>.+)$`);

const JOINED_AREA_REGEX =
  /^: (?<player>\S+) (?:has joined the area|hat das Gebiet betreten)\.?$/;
const LEFT_AREA_REGEX =
  /^: (?<player>\S+) (?:has left the area|hat das Gebiet verlassen)\.?$/;
const TRADE_ACCEPTED_REGEX = /^: (?:Trade accepted|Handel angenommen)\.?$/;
const TRADE_CANCELLED_REGEX = /^: (?:Trade cancelled|Handel abgebrochen)\.?$/;

export function parseAmount(text: string): number {
  // "1,5" is a decimal, "1,500" is a thousands separator
  return Number(
    /,\d{3}$/.test(text) ? text.replace(",", "") : text.replace(",", "."),
  );
}

export function parseTradeMessage(
  message: string,
): Omit<TradeOffer, "direction" | "player"> | null {
  for (const { lang, regex } of OFFER_REGEXES) {
    const groups = message.match(regex)?.groups;
    if (!groups) continue;

    const stash =
      groups.tab != null
        ? {
            tab: groups.tab,
            left: Number(groups.left),
            top: Number(groups.top),
          }
        : null;
    const price = groups.price
      ? { amount: parseAmount(groups.price), currency: groups.currency }
      : null;
    // items listed in a stash tab can also start with a number
    const bulk = !stash ? groups.item.match(BULK_ITEM_REGEX)?.groups : null;

    return {
      lang,
      item: bulk ? bulk.name : groups.item,
      itemAmount: bulk ? parseAmount(bulk.amount) : null,
      price,
      league: groups.league.trim(),
      stash,
      note: groups.note.trim(),
    };
  }
  return null;
}

/** @param text text of a log line, without date and process info */
export function parseTradeLogText(text: string): TradeLogEvent | null {
  if (text.startsWith("@")) {
    const groups = text.match(WHISPER_REGEX)?.groups;
    if (!groups) return null;

    const direction = groups.from ? "incoming" : "outgoing";
    const offer = parseTradeMessage(groups.message);
    if (offer) {
      return {
        type: "offer",
        offer: { ...offer, direction, player: groups.player },
      };
    }
    return {
      type: "whisper",
      direction,
      player: groups.player,
      message: groups.message,
    };
  }

  if (text.startsWith(": ")) {
    let match: RegExpMatchArray | null;
    if ((match = text.match(JOINED_AREA_REGEX))) {
      return { type: "joined-area", player: match.groups!.player };
    }
    if ((match = text.match(LEFT_AREA_REGEX))) {
      return { type: "left-area", player: match.groups!.player };
    }
    if (TRADE_ACCEPTED_REGEX.test(text)) return { type: "trade-accepted" };
    if (TRADE_CANCELLED_REGEX.test(text)) return { type: "trade-cancelled" };
  }

  return null;
}
