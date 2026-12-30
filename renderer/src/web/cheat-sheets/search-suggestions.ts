import { CLIENT_STRINGS as _$, STATS_ITERATOR } from "@/assets/data";

export type SuggestionSource = "waystone" | "item";

/** Lines without modifiers, in the language of the game */
function waystoneProperties(): string[] {
  return [
    `${_$.WAYSTONE_TIER}#`,
    `${_$.WAYSTONE_RARITY}+#%`,
    `${_$.WAYSTONE_PACK_SIZE}+#%`,
    `${_$.WAYSTONE_MAGIC_MONSTERS}+#%`,
    `${_$.WAYSTONE_RARE_MONSTERS}+#%`,
    `${_$.WAYSTONE_MONSTER_RARITY}+#%`,
    `${_$.WAYSTONE_EFFECTIVENESS}+#%`,
    `${_$.WAYSTONE_DROP_CHANCE}+#%`,
    `${_$.WAYSTONE_REVIVES}#`,
  ];
}

function itemProperties(): string[] {
  return [`${_$.ITEM_LEVEL}#`, `${_$.QUALITY}+#%`, _$.SOCKETS.trim()];
}

function commonProperties(): string[] {
  return [
    `${_$.RARITY}${_$.RARITY_NORMAL}`,
    `${_$.RARITY}${_$.RARITY_MAGIC}`,
    `${_$.RARITY}${_$.RARITY_RARE}`,
    `${_$.RARITY}${_$.RARITY_UNIQUE}`,
    _$.CORRUPTED,
  ];
}

export function loadSuggestions(source: SuggestionSource): string[] {
  const stats = new Set<string>();
  const isWaystone = source === "waystone";
  for (const stat of STATS_ITERATOR(
    isWaystone ? '"fromAreaMods": true' : '"matchers"',
  )) {
    for (const { string } of stat.matchers ?? []) {
      stats.add(string);
    }
  }
  return [
    ...(isWaystone ? waystoneProperties() : itemProperties()),
    ...commonProperties(),
    ...Array.from(stats).sort((a, b) => a.localeCompare(b)),
  ];
}

export function filterSuggestions(
  suggestions: string[],
  query: string,
  limit: number,
) {
  const words = query.toLowerCase().split(" ").filter(Boolean);
  const out: string[] = [];
  for (const text of suggestions) {
    const lowerCased = text.toLowerCase();
    if (words.every((word) => lowerCased.includes(word))) {
      out.push(text);
      if (out.length === limit) break;
    }
  }
  return out;
}
