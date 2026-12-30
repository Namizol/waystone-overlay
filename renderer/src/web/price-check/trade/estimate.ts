export type Reliability = "high" | "medium" | "low";

export interface PriceEstimate {
  value: number;
  min: number;
  max: number;
  reliability: Reliability;
  /** number of listings it is based on */
  count: number;
}

// much cheaper than the others: bait, mistake, or long gone
const LOWBALL_FACTOR = 0.3;
const CHEAPEST_LISTINGS = 10;

/**
 * Item sells for about as much as the cheapest similar ones are listed for.
 * `prices` are the cheapest listings, one per seller, in the same currency.
 */
export function estimatePrice(prices: number[]): PriceEstimate | null {
  const sorted = prices.filter((price) => price > 0).sort((a, b) => a - b);
  if (!sorted.length) return null;

  const threshold = median(sorted) * LOWBALL_FACTOR;
  const kept = sorted
    .filter((price) => price >= threshold)
    .slice(0, CHEAPEST_LISTINGS);

  const min = kept[0];
  const max = kept[kept.length - 1];
  const spread = max / min;
  let reliability: Reliability = "low";
  if (kept.length >= 8 && spread <= 2) reliability = "high";
  else if (kept.length >= 5 && spread <= 5) reliability = "medium";

  return { value: median(kept), min, max, reliability, count: kept.length };
}

function median(sorted: number[]): number {
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}
