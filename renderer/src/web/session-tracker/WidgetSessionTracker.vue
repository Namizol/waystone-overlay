<template>
  <Widget
    :config="config"
    move-handles="corners"
    :removable="false"
    :inline-edit="false"
  >
    <div
      class="widget-default-style flex min-h-0 flex-col gap-2 overflow-y-auto p-2 text-gray-400"
      :style="{ width: isActive ? '19rem' : undefined }"
    >
      <div class="flex items-center gap-2">
        <span class="font-mono text-lg leading-none text-gray-100">{{
          formatElapsed(elapsed)
        }}</span>
        <template v-if="isActive">
          <button class="btn" @click="toggle">
            <i class="fas" :class="isRunning ? 'fa-pause' : 'fa-play'" />
            {{ t(isRunning ? ":pause" : ":start") }}
          </button>
          <button
            class="btn ml-auto"
            :class="{ 'text-red-400': isResetArmed }"
            @click="reset"
            @mouseleave="isResetArmed = false"
          >
            <i class="fas fa-redo" />
            {{ t(isResetArmed ? ":reset_confirm" : ":reset") }}
          </button>
        </template>
      </div>

      <div class="flex justify-between gap-4 leading-tight">
        <div v-for="{ key, value } of summary" :key="key">
          <div>{{ t(key) }}</div>
          <div
            v-if="value"
            class="flex items-center gap-1 text-base text-gray-100"
            :class="{ 'text-red-400': value.amount < 0 }"
          >
            {{ formatAmount(value.amount) }}
            <img
              :src="currencyIcon(value.currency)"
              :title="currencyName(value.currency)"
              class="h-5 w-5"
            />
          </div>
          <div v-else class="text-base">–</div>
        </div>
      </div>

      <template v-if="isActive">
        <div v-if="unpriced.length" class="leading-tight text-orange-400">
          {{ t(":unpriced", [unpriced.map(currencyName).join(", ")]) }}
        </div>
        <div v-if="totals.length" class="flex flex-wrap gap-x-3 gap-y-1">
          <span
            v-for="[currency, amount] of totals"
            :key="currency"
            class="flex items-center gap-1"
            :title="currencyName(currency)"
          >
            {{ formatAmount(amount) }}
            <img
              v-if="currencyIcon(currency)"
              :src="currencyIcon(currency)"
              class="h-4 w-4"
            />
            <template v-else>{{ currency }}</template>
          </span>
        </div>

        <div class="flex flex-col gap-1 rounded bg-gray-800 p-1">
          <div class="flex gap-1">
            <input
              v-model.number="newAmount"
              type="number"
              min="0"
              step="any"
              class="font-poe w-16 rounded bg-gray-900 px-1 text-center"
            />
            <select
              v-model="newCurrency"
              class="min-w-0 flex-1 rounded bg-gray-700 p-1"
            >
              <option v-for="ref of currencies" :key="ref" :value="ref">
                {{ currencyName(ref) }}
              </option>
            </select>
            <button
              class="btn text-green-500"
              :disabled="!isAmountValid"
              :title="t(':add')"
              @click="addManual(1)"
            >
              <i class="fas fa-plus" />
            </button>
            <button
              class="btn text-red-400"
              :disabled="!isAmountValid"
              :title="t(':subtract')"
              @click="addManual(-1)"
            >
              <i class="fas fa-minus" />
            </button>
          </div>
          <input
            v-model.trim="newNote"
            class="rounded bg-gray-900 px-1"
            :placeholder="t(':note')"
            @keyup.enter="addManual(1)"
          />
        </div>

        <div
          v-if="config.entries.length"
          class="flex flex-col gap-1 overflow-y-auto"
          style="max-height: 12rem"
        >
          <div
            v-for="entry of recentEntries"
            :key="entry.id"
            class="flex items-center gap-1 leading-tight"
          >
            <span
              class="w-12 shrink-0 text-right"
              :class="entry.amount < 0 ? 'text-red-400' : 'text-green-500'"
              >{{ formatAmount(entry.amount) }}</span
            >
            <img
              v-if="currencyIcon(entry.currency)"
              :src="currencyIcon(entry.currency)"
              :title="currencyName(entry.currency)"
              class="h-4 w-4"
            />
            <span v-else>{{ entry.currency }}</span>
            <span class="truncate" :title="entry.note">{{ entry.note }}</span>
            <button
              class="ml-auto px-1 text-gray-500 hover:text-red-400"
              :title="t('Remove')"
              @click="remove(entry.id)"
            >
              <i class="fas fa-times" />
            </button>
          </div>
        </div>
        <div v-if="config.entries.length" class="flex gap-1">
          <button class="btn flex-1" @click="exportAs('csv')">
            <i class="fas fa-file-export" /> CSV
          </button>
          <button class="btn flex-1" @click="exportAs('json')">
            <i class="fas fa-file-export" /> JSON
          </button>
        </div>
      </template>
    </div>
  </Widget>
</template>

<script lang="ts">
import type { WidgetSpec } from "../overlay/interfaces";
import type { SessionTrackerWidget } from "./widget";

const COMMON_CURRENCIES = [
  "Exalted Orb",
  "Divine Orb",
  "Chaos Orb",
  "Orb of Annulment",
  "Regal Orb",
  "Vaal Orb",
  "Orb of Alchemy",
  "Perfect Jeweller's Orb",
  "Fracturing Orb",
  "Mirror of Kalandra",
];

const CORE_CURRENCY_REFS = {
  exalted: "Exalted Orb",
  chaos: "Chaos Orb",
  div: "Divine Orb",
};

const AUTOSAVE_INTERVAL_MS = 2 * 60 * 1000;

export default {
  widget: {
    type: "session-tracker",
    instances: "single",
    initInstance: (): SessionTrackerWidget => {
      return {
        wmId: 0,
        wmType: "session-tracker",
        wmTitle: "{icon=fa-coins}",
        wmWants: "hide",
        wmZorder: null,
        wmFlags: ["invisible-on-blur"],
        anchor: {
          pos: "tl",
          x: 5,
          y: 20,
        },
        toggleKey: null,
        elapsedMs: 0,
        startedAt: null,
        entries: [],
        countIncoming: true,
        countOutgoing: true,
        showInGame: true,
      };
    },
  } satisfies WidgetSpec,
};
</script>

<script setup lang="ts">
import { computed, inject, onUnmounted, shallowRef, watch } from "vue";
import { useDebounceFn } from "@vueuse/core";
import { Host } from "@/web/background/IPC";
import { usePoeninja } from "@/web/background/Prices";
import { saveConfig } from "@/web/Config";
import { useI18nNs } from "@/web/i18n";
import type { WidgetManager } from "../overlay/interfaces";
import {
  currencyIcon,
  currencyName,
  resolveCurrency,
} from "../trade-helper/currency";
import { useTrades } from "../trade-helper/trades";
import {
  elapsedAt,
  entriesFromTrade,
  formatElapsed,
  perHour,
  toCsv,
  toJson,
  totalsByCurrency,
  valuate,
} from "./session";
import type { SessionEntry } from "./widget";

import Widget from "../overlay/Widget.vue";

const props = defineProps<{
  config: SessionTrackerWidget;
}>();

const wm = inject<WidgetManager>("wm")!;
const { t } = useI18nNs("session_tracker");
const { findPriceByQuery, autoCurrency, queuePricesFetch, xchgRate } =
  usePoeninja();

// App could have been closed long time ago, don't count that time.
if (props.config.startedAt != null) {
  pause();
}

const isActive = computed(() => wm.active.value);
const isRunning = computed(() => props.config.startedAt != null);

const now = shallowRef(Date.now());
const pricesTick = shallowRef(0);
const timerIds = [
  setInterval(() => {
    now.value = Date.now();
  }, 1000),
  setInterval(() => {
    pricesTick.value += 1;
  }, 10_000),
  setInterval(() => {
    if (props.config.startedAt == null) return;
    const ts = Date.now();
    props.config.elapsedMs = elapsedAt(props.config, ts);
    props.config.startedAt = ts;
    saveConfig();
  }, AUTOSAVE_INTERVAL_MS),
];

// `saveConfig` replaces the whole config when it's acknowledged by the Host,
// so avoid having many of them in flight.
const saveSoon = useDebounceFn(() => {
  saveConfig();
}, 1000);

const elapsed = computed(() => elapsedAt(props.config, now.value));

function start() {
  now.value = Date.now();
  props.config.startedAt = now.value;
  saveSoon();
}
function pause() {
  // time since the last autosave is unknown after restart of the app
  props.config.startedAt = null;
}
function toggle() {
  if (isRunning.value) {
    props.config.elapsedMs = elapsedAt(props.config, Date.now());
    pause();
    saveSoon();
  } else {
    start();
  }
}

const isResetArmed = shallowRef(false);
function reset() {
  if (!isResetArmed.value) {
    isResetArmed.value = true;
    return;
  }
  isResetArmed.value = false;
  props.config.elapsedMs = 0;
  props.config.startedAt = null;
  props.config.entries = [];
  saveSoon();
}

function add(newEntries: Array<Omit<SessionEntry, "id" | "ts">>) {
  if (!newEntries.length) return;
  let id = Math.max(0, ...props.config.entries.map((entry) => entry.id));
  props.config.entries.push(
    ...newEntries.map((entry) => ({ id: ++id, ts: Date.now(), ...entry })),
  );
  queuePricesFetch();
  saveSoon();
}
function remove(id: number) {
  props.config.entries = props.config.entries.filter((e) => e.id !== id);
  saveSoon();
}

const newAmount = shallowRef<number | "">(1);
const newCurrency = shallowRef(COMMON_CURRENCIES[0]);
const newNote = shallowRef("");
const isAmountValid = computed(() => Number(newAmount.value) > 0);
const currencies = COMMON_CURRENCIES.filter(
  (ref) => resolveCurrency(ref) != null,
);

function addManual(sign: 1 | -1) {
  if (!isAmountValid.value) return;
  add([
    {
      source: "manual",
      currency: newCurrency.value,
      amount: sign * Number(newAmount.value),
      note: newNote.value,
    },
  ]);
  newNote.value = "";
}

const unsubscribe = useTrades().onCompleted((trade) => {
  // config is shared, trade must not be recorded by both overlay and browser
  if (!Host.isElectron) return;
  const isCounted =
    trade.direction === "incoming"
      ? props.config.countIncoming
      : props.config.countOutgoing;
  if (isCounted) add(entriesFromTrade(trade, resolveCurrency));
});

const hotkeyController = Host.onEvent("MAIN->CLIENT::widget-action", (e) => {
  if (e.target === "session-tracker-toggle" && Host.isElectron) toggle();
});

onUnmounted(() => {
  timerIds.forEach(clearInterval);
  unsubscribe();
  hotkeyController.abort();
});

watch(
  () => [isActive.value, props.config.wmWants],
  () => {
    if (isActive.value && props.config.wmWants === "show") queuePricesFetch();
  },
  { immediate: true },
);
watch(
  () => [
    props.config.showInGame && isRunning.value,
    props.config.wmFlags.length,
  ],
  () => {
    wm.setFlag(
      props.config.wmId,
      "invisible-on-blur",
      !(props.config.showInGame && isRunning.value),
    );
  },
  { immediate: true },
);

const totals = computed(() =>
  Array.from(totalsByCurrency(props.config.entries)).filter(
    ([, amount]) => amount !== 0,
  ),
);
const recentEntries = computed(() => props.config.entries.slice().reverse());

const valuation = computed(() => {
  // price database isn't reactive
  // eslint-disable-next-line @typescript-eslint/no-unused-expressions
  pricesTick.value;
  if (!xchgRate.value) return null;
  return valuate(new Map(totals.value), (currency) =>
    currency === "Divine Orb"
      ? 1
      : findPriceByQuery({ ns: "ITEM", name: currency })?.primaryValue,
  );
});
const unpriced = computed(() => valuation.value?.unpriced ?? []);

interface DisplayValue {
  amount: number;
  currency: string;
}

const profit = computed<DisplayValue | null>(() => {
  if (valuation.value) {
    const { min, currency } = autoCurrency([
      Math.abs(valuation.value.divines),
      Math.abs(valuation.value.divines),
    ]);
    return {
      amount: Math.sign(valuation.value.divines) * min,
      currency: CORE_CURRENCY_REFS[currency],
    };
  }
  // no conversion is needed for a single currency
  if (totals.value.length === 1) {
    const [currency, amount] = totals.value[0];
    return { currency, amount };
  }
  return null;
});

const profitPerHour = computed<DisplayValue | null>(() => {
  if (!profit.value) return null;
  const amount = perHour(profit.value.amount, elapsed.value);
  return amount != null ? { ...profit.value, amount } : null;
});

const summary = computed(() => [
  { key: ":profit", value: profit.value },
  { key: ":profit_per_hour", value: profitPerHour.value },
]);

function formatAmount(amount: number) {
  return amount.toLocaleString(undefined, {
    maximumFractionDigits: Math.abs(amount) >= 100 ? 0 : 2,
  });
}

function exportAs(format: "csv" | "json") {
  Host.sendEvent({
    name: "CLIENT->MAIN::user-action",
    payload: {
      action: "export-session",
      format,
      contents:
        format === "csv"
          ? toCsv(props.config.entries)
          : toJson(props.config, valuation.value?.divines ?? null, Date.now()),
    },
  });
}
</script>
