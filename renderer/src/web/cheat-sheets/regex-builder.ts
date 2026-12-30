/** Limit of the search field in the game */
export const MAX_SEARCH_LENGTH = 250;

export type TermMode = "any" | "all" | "none";

export interface SearchTerm {
  pattern: string;
  mode: TermMode;
}

/** Quotes delimit terms in the search field and can't be escaped */
export function escapeSearchText(text: string) {
  return text.replaceAll('"', ".").replace(/[\\^$*+?()[\]{}|]/g, "\\$&");
}

/**
 * Pattern for integers which are not less than `min`.
 * 45 -> `4[5-9]|[5-9]\d|\d\d\d`
 */
export function numberAtLeast(min: number): string {
  const digits = String(Math.max(0, Math.ceil(min)));
  const alternatives: string[] = [];
  const range = (from: number) =>
    from === 0 ? "\\d" : from === 9 ? "9" : `[${from}-9]`;

  // trailing zeros don't restrict anything: 40 -> `[4-9]\d`
  const significant = Math.max(1, digits.replace(/0+$/, "").length);
  for (let i = significant - 1; i >= 0; --i) {
    const from = Number(digits[i]) + (i === significant - 1 ? 0 : 1);
    if (from > 9) continue;
    alternatives.push(
      digits.slice(0, i) + range(from) + "\\d".repeat(digits.length - i - 1),
    );
  }
  if (digits !== "0") {
    alternatives.push("\\d".repeat(digits.length + 1));
  }
  return alternatives.join("|");
}

/**
 * @param text line of the item, `#` is a placeholder for a number
 * @param min replaces the first placeholder
 */
export function textToPattern(text: string, min?: number): string {
  // game matches each line separately
  const line = longest(text.split("\n"));

  if (min == null || !line.includes("#")) {
    return escapeSearchText(longest(line.split("#")).trim());
  }

  const [before, ...rest] = line.split("#").map(escapeSearchText);
  return `${before}(${numberAtLeast(min)})${rest.join("\\d+")}`.trim();
}

function longest(parts: string[]) {
  return parts.reduce((a, b) => (b.trim().length > a.trim().length ? b : a));
}

export function buildSearch(terms: SearchTerm[]): string {
  const byMode = (mode: TermMode) =>
    terms
      .filter((term) => term.mode === mode && term.pattern)
      .map((term) => term.pattern);

  const parts: string[] = [];
  const none = byMode("none");
  if (none.length) parts.push(`"!${none.join("|")}"`);
  const any = byMode("any");
  if (any.length) parts.push(`"${any.join("|")}"`);
  for (const pattern of byMode("all")) {
    parts.push(`"${pattern}"`);
  }
  return parts.join(" ");
}
