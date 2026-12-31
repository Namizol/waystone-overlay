import type { ParsedItem } from "@/parser";
import { AppConfig } from "@/web/Config";
import { usePoeninja } from "@/web/background/Prices";
import type { PriceCheckWidget } from "@/web/overlay/interfaces";
import { createPresets } from "../filters/create-presets";
import { estimatePrice } from "./estimate";
import {
  createTradeRequest,
  requestResults,
  requestTradeResultList,
  type PricingResult,
} from "./pathofexile-trade";

const MAX_ATTEMPTS = 4;
const MAX_WAIT_SECONDS = 30;

/** Price of listing in core currency, 0 if unknown */
export function priceInCore(result: PricingResult): number {
  const { xchgRate, xchgRateCurrency } = usePoeninja();
  const { priceAmount, priceCurrency, normalizedValue } = result;
  if (priceCurrency === xchgRateCurrency.value?.id) return priceAmount;
  if (priceCurrency === "divine") return priceAmount * (xchgRate.value ?? 0);
  if (!normalizedValue) return 0;
  return normalizedValue.currency === "div"
    ? normalizedValue.min * (xchgRate.value ?? 0)
    : normalizedValue.min;
}

/**
 * Value of the Unique by its cheapest listings, in core currency.
 * @returns null if nobody sells it or trade site is not available
 */
export async function fetchUniquePrice(
  item: ParsedItem,
  league: string,
  isCancelled: () => boolean,
): Promise<number | null> {
  const widget = AppConfig<PriceCheckWidget>("price-check")!;
  const { presets } = createPresets(
    { ...item, isUnidentified: false },
    {
      league,
      collapseListings: widget.collapseListings,
      activateStockFilter: false,
      searchStatRange: 0,
      useEn:
        (AppConfig().language === "cmn-Hant" &&
          AppConfig().realm === "pc-ggg") ||
        AppConfig().preferredTradeSite === "www",
      currency: null,
      listingType: widget.listingType,
      defaultAllSelected: false,
    },
  );
  const request = createTradeRequest(presets[0].filters, [], item);

  for (let attempt = 1; !isCancelled(); attempt++) {
    try {
      const list = await requestTradeResultList(request, league);
      if (!list.result.length || isCancelled()) return null;
      const results = await requestResults(list.id, list.result.slice(0, 10), {
        accountName: AppConfig().accountName,
      });
      return estimatePrice(results.map(priceInCore))?.value ?? null;
    } catch (e) {
      const seconds = retryAfterSeconds((e as Error).message);
      if (seconds == null || attempt === MAX_ATTEMPTS) return null;
      if (seconds > MAX_WAIT_SECONDS) return null;
      await new Promise((resolve) => setTimeout(resolve, (seconds + 1) * 1000));
    }
  }
  return null;
}

/** Our own limiter tells how long to wait */
export function retryAfterSeconds(
  message: string | null | undefined,
): number | null {
  const seconds = message?.match(/^Retry after (\d+) seconds$/)?.[1];
  return seconds ? Number(seconds) : null;
}
