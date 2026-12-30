import {
  ITEM_BY_REF,
  ITEM_BY_TRANSLATED,
  TRADE_TAG_TO_REF,
} from "@/assets/data";

// Game data is loaded only for the selected language (and English), but we can
// receive messages in both of the supported ones.
const GERMAN_NAMES = new Map([
  ["göttliche sphäre", "Divine Orb"],
  ["erhabene sphäre", "Exalted Orb"],
  ["chaossphäre", "Chaos Orb"],
  ["sphäre der annullierung", "Orb of Annulment"],
  ["spiegel von kalandra", "Mirror of Kalandra"],
  ["hoheitliche sphäre", "Regal Orb"],
  ["vaalsphäre", "Vaal Orb"],
]);

const LOCAL_ICONS = new Map([
  ["Divine Orb", "/images/divine.png"],
  ["Exalted Orb", "/images/exa.png"],
  ["Chaos Orb", "/images/chaos.png"],
  ["Orb of Annulment", "/images/annul.png"],
]);

/**
 * @param text trade tag or a name of currency
 * @returns English name, or `null` when it is not a currency
 */
export function resolveCurrency(text: string): string | null {
  const tagRef = TRADE_TAG_TO_REF.get(text.toLowerCase());
  if (tagRef) return tagRef;

  const item = (ITEM_BY_REF("ITEM", text) ??
    ITEM_BY_TRANSLATED("ITEM", text))?.[0];
  if (item?.craftable?.category === "Currency") return item.refName;

  return GERMAN_NAMES.get(text.toLowerCase()) ?? null;
}

/** Name in the user's language */
export function currencyName(ref: string): string {
  return ITEM_BY_REF("ITEM", ref)?.[0].name ?? ref;
}

export function currencyIcon(ref: string): string | undefined {
  return LOCAL_ICONS.get(ref) ?? ITEM_BY_REF("ITEM", ref)?.[0].icon;
}
