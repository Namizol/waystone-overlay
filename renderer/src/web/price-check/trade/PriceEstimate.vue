<template>
  <div class="evaluate-panel mb-2 px-2 py-1.5 text-center">
    <div class="text-gray-400">{{ t(":estimate") }}</div>
    <div v-if="loading" class="text-xl leading-tight text-gray-600">…</div>
    <template v-else-if="estimate">
      <div
        class="flex items-center justify-center gap-x-1 text-xl leading-tight text-white"
      >
        <span class="font-sans">≈</span>
        <span>{{ format(estimate.value) }}</span>
        <img :src="unit.icon" class="h-6 w-6" />
      </div>
      <div class="text-xs text-gray-500">
        {{ t(":estimate_range") }}
        <span class="text-gray-200"
          >{{ format(estimate.min) }}–{{ format(estimate.max) }}
          {{ unit.abbrev }}</span
        >
        · {{ t(":estimate_reliability") }}
        <span :class="RELIABILITY_COLOR[estimate.reliability]">{{
          t(`:reliability_${estimate.reliability}`)
        }}</span>
      </div>
      <div class="text-xs text-gray-600">
        {{ t(":estimate_based_on", [estimate.count]) }}
      </div>
    </template>
    <div v-else class="text-gray-600">{{ t(":estimate_none") }}</div>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useI18nNs } from "@/web/i18n";
import { displayRounding, usePoeninja } from "@/web/background/Prices";
import type { PricingResult } from "./pathofexile-trade";
import { estimatePrice, type Reliability } from "./estimate";

const props = defineProps<{
  results: PricingResult[];
  loading: boolean;
}>();

const { t } = useI18nNs("trade_result");
const { xchgRate, xchgRateCurrency } = usePoeninja();

const RELIABILITY_COLOR: Record<Reliability, string> = {
  high: "text-green-500",
  medium: "text-yellow-500",
  low: "text-red-500",
};

function toCore(result: PricingResult): number {
  const { priceAmount, priceCurrency, normalizedValue } = result;
  if (priceCurrency === xchgRateCurrency.value?.id) return priceAmount;
  if (priceCurrency === "divine") return priceAmount * (xchgRate.value ?? 0);
  if (!normalizedValue) return 0;
  return normalizedValue.currency === "div"
    ? normalizedValue.min * (xchgRate.value ?? 0)
    : normalizedValue.min;
}

const estimate = computed(() => estimatePrice(props.results.map(toCore)));

const unit = computed(() => {
  const rate = xchgRate.value;
  if (rate && estimate.value && estimate.value.value >= rate) {
    return { divisor: rate, abbrev: "div", icon: "/images/divine.png" };
  }
  return {
    divisor: 1,
    abbrev: xchgRateCurrency.value?.abbrev ?? "",
    icon: xchgRateCurrency.value?.icon ?? "/images/exa.png",
  };
});

function format(value: number) {
  return displayRounding(value / unit.value.divisor);
}
</script>
