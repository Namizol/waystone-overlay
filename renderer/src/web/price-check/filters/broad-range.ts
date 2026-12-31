import { ItemRarity, type ParsedItem } from "@/parser";
import { FilterTag, type ItemFilters, type StatFilter } from "./interfaces";

/**
 * By default, DPS and defences can't go below the lowest roll of the same
 * mods. Items with other mods but similar DPS are just as good for a buyer.
 */
export function widenProperty(stat: StatFilter, percent: number): void {
  const { roll, tag } = stat;
  if (tag !== FilterTag.Property || typeof roll?.min !== "number") return;
  const precision = roll.dp ? 100 : 1;
  const min =
    Math.floor(roll.value * (1 - percent / 100) * precision) / precision;
  roll.min = Math.min(roll.min, min);
}

/**
 * Unidentified uniques are rarely listed, identified ones show the value too.
 * For other items it's a different price, only item level can be ignored.
 */
export function setUnidentifiedRange(
  filters: ItemFilters,
  defaults: ItemFilters,
  item: ParsedItem,
  isBroad: boolean,
): void {
  const keys =
    item.rarity === ItemRarity.Unique
      ? (["unidentified", "unidentifiedTier"] as const)
      : (["itemLevel"] as const);
  for (const key of keys) {
    const filter = filters[key];
    if (filter) filter.disabled = isBroad || defaults[key]!.disabled;
  }
}
