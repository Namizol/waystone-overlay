<template>
  <div
    :class="[$style.card, { [$style.inArea]: trade.isInArea }]"
    class="flex flex-col gap-1 rounded bg-gray-800 p-1"
  >
    <div class="flex items-baseline gap-1 leading-tight">
      <i
        class="fas"
        :class="
          trade.direction === 'incoming'
            ? 'fa-arrow-down text-green-500'
            : 'fa-arrow-up text-orange-400'
        "
        :title="t(trade.direction === 'incoming' ? ':incoming' : ':outgoing')"
      />
      <span class="font-poe truncate text-gray-100" :title="trade.item">
        <template v-if="trade.itemAmount">{{ trade.itemAmount }}× </template
        >{{ trade.item }}
      </span>
      <button
        @click="$emit('dismiss')"
        class="ml-auto px-1 text-gray-500 hover:text-red-400"
        :title="t(':dismiss')"
      >
        <i class="fas fa-times" />
      </button>
    </div>
    <div class="flex items-center gap-1 leading-tight text-gray-400">
      <span v-if="trade.price" class="flex items-center gap-1 text-gray-100">
        <span>{{ trade.price.amount }}</span>
        <img v-if="price.icon" :src="price.icon" class="h-4 w-4" />
        <span class="whitespace-nowrap">{{ price.name }}</span>
      </span>
      <span v-else>{{ t(":no_price") }}</span>
      <span class="truncate" :title="trade.player">· {{ trade.player }}</span>
      <i
        v-if="trade.isInArea"
        class="fas fa-map-marker-alt text-green-500"
        :title="t(':in_area')"
      />
      <span class="ml-auto whitespace-nowrap">{{ age }}</span>
    </div>
    <div v-if="trade.stash" class="truncate leading-tight text-gray-500">
      <i class="fas fa-box-open" /> {{ trade.stash.tab }} ·
      {{ t(":position", [trade.stash.left, trade.stash.top]) }}
    </div>
    <div
      v-if="message"
      class="truncate italic leading-tight text-gray-300"
      :title="message"
    >
      „{{ message }}“
    </div>
    <div class="flex gap-1">
      <button
        v-for="action of actions"
        :key="action.id"
        @click="$emit('action', action.id)"
        :class="$style.action"
        :title="t(`:${action.id}`)"
      >
        <i class="fas" :class="action.icon" />
      </button>
      <button
        @click="$emit('action', 'done')"
        :class="$style.action"
        class="text-green-500"
        :title="t(':done')"
      >
        <i class="fas fa-check" />
      </button>
    </div>
  </div>
</template>

<script lang="ts">
export type TradeAction =
  | "invite"
  | "hideout"
  | "trade"
  | "highlight"
  | "wait"
  | "thanks"
  | "kick"
  | "done";

const ACTIONS: Record<
  "incoming" | "outgoing",
  Array<{ id: TradeAction; icon: string }>
> = {
  incoming: [
    { id: "invite", icon: "fa-user-plus" },
    { id: "hideout", icon: "fa-home" },
    { id: "highlight", icon: "fa-search" },
    { id: "trade", icon: "fa-handshake" },
    { id: "wait", icon: "fa-clock" },
    { id: "thanks", icon: "fa-thumbs-up" },
    { id: "kick", icon: "fa-user-slash" },
  ],
  outgoing: [
    { id: "hideout", icon: "fa-home" },
    { id: "trade", icon: "fa-handshake" },
    { id: "wait", icon: "fa-clock" },
    { id: "thanks", icon: "fa-thumbs-up" },
  ],
};
</script>

<script setup lang="ts">
import { computed } from "vue";
import { useI18nNs } from "@/web/i18n";
import type { ActiveTrade } from "./trades";
import { currencyIcon, currencyName, resolveCurrency } from "./currency";

const props = defineProps<{
  trade: ActiveTrade;
  now: number;
}>();

defineEmits<{
  (e: "action", action: TradeAction): void;
  (e: "dismiss"): void;
}>();

const { t } = useI18nNs("trade_helper");

const actions = computed(() => ACTIONS[props.trade.direction]);
const message = computed(() => props.trade.lastMessage || props.trade.note);

const price = computed(() => {
  const ref = resolveCurrency(props.trade.price?.currency ?? "");
  return ref
    ? { name: currencyName(ref), icon: currencyIcon(ref) }
    : { name: props.trade.price?.currency, icon: undefined };
});

const age = computed(() => {
  const seconds = Math.max(
    0,
    Math.floor((props.now - props.trade.receivedAt) / 1000),
  );
  return seconds < 60 ? `${seconds}s` : `${Math.floor(seconds / 60)}m`;
});
</script>

<style lang="postcss" module>
.card {
  border-left: 0.1875rem solid transparent;
}

.inArea {
  @apply border-green-600;
}

.action {
  @apply flex-1 rounded bg-gray-700 py-1.5 leading-none;

  &:hover {
    @apply bg-gray-600 text-gray-100;
  }
}
</style>
