const PERMANENT = new Set(["Standard", "Hardcore"]);

/**
 * Game doesn't tell which league is played, most players are in the newest
 * softcore one. Order of the list is not guaranteed by the trade site.
 */
export function findCurrentLeague(
  leagues: ReadonlyArray<{ id: string }>,
): string | undefined {
  const temporary = leagues.filter(({ id }) => !PERMANENT.has(id));
  const softcore = temporary.find(
    ({ id }) => !/^(HC|SSF|Hardcore|Solo|Ruthless)\b|Ruthless/.test(id),
  );
  return (softcore ?? leagues.find(({ id }) => id === "Standard") ?? leagues[0])
    ?.id;
}
