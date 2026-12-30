import { FilterTag, type StatFilter } from "./interfaces";

const MAX_SELECTED = 4;
const FALLBACK_SELECTED = 2;
const GOOD_TIER = 2;

const DPS = ["Total DPS: #", "Physical DPS: #", "Elemental DPS: #"];

const ATTACK_SPEED = "Attacks per Second: #";

// even the best tier hardly changes the price
const UNIMPORTANT = [
  "# to Accuracy Rating",
  "#% increased Light Radius",
  "#% reduced Attribute Requirements",
  "# to Strength",
  "# to Dexterity",
  "# to Intelligence",
  "# to Stun Threshold",
  "#% increased Mana Regeneration Rate",
  "# Life Regeneration per second",
];

const VALUABLE = [
  "Armour: #",
  "Evasion Rating: #",
  "Energy Shield: #",
  "Spirit: #%",
  "+# total maximum Life",
  "+# total maximum Energy Shield",
  "#% increased Movement Speed",
  "#% total Elemental Resistance",
  "# total maximum Spirit",
];

/**
 * Search without any stats finds the cheapest item of the same category,
 * which says nothing about the price. Selects a few stats that usually
 * matter, unless something is selected already.
 */
export function selectKeyStats(stats: StatFilter[]): void {
  if (stats.some((stat) => !stat.disabled)) return;
  const visible = stats.filter((stat) => !stat.hidden);

  const selected = new Set<StatFilter>();
  const dps = visible
    .filter((stat) => DPS.includes(stat.statRef))
    .sort((a, b) => (b.roll?.value ?? 0) - (a.roll?.value ?? 0));
  if (dps.length) {
    selected.add(dps[0]);
    const speed = visible.find((stat) => stat.statRef === ATTACK_SPEED);
    if (speed && bestTier(speed) <= GOOD_TIER) selected.add(speed);
  } else {
    for (const ref of VALUABLE) {
      const stat = visible.find((stat) => stat.statRef === ref);
      if (stat) selected.add(stat);
    }
  }

  const byTier = visible
    .filter((stat) => stat.tag === FilterTag.Explicit)
    .map((stat) => ({ stat, tier: bestTier(stat) }))
    .sort((a, b) => a.tier - b.tier);
  for (const { stat, tier } of byTier) {
    if (tier <= GOOD_TIER && !UNIMPORTANT.includes(stat.statRef)) {
      selected.add(stat);
    }
  }
  if (!selected.size) {
    for (const { stat } of byTier.slice(0, FALLBACK_SELECTED)) {
      selected.add(stat);
    }
  }
  if (!selected.size) {
    for (const stat of visible.slice(0, FALLBACK_SELECTED)) selected.add(stat);
  }

  for (const stat of Array.from(selected).slice(0, MAX_SELECTED)) {
    stat.disabled = false;
  }
}

function bestTier(stat: StatFilter): number {
  return Math.min(
    ...stat.sources.map((source) => source.modifier.info.tier ?? Infinity),
    Infinity,
  );
}
