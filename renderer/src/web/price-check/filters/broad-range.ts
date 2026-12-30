import { FilterTag, type StatFilter } from "./interfaces";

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
