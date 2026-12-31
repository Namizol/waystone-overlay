<template>
  <Widget
    :config="config"
    move-handles="corners"
    :removable="false"
    :inline-edit="false"
  >
    <div
      ref="panel"
      class="widget-default-style flex min-h-0 flex-col gap-1 overflow-y-auto p-1 text-gray-400"
      style="width: 19rem"
    >
      <div
        v-if="isActive || trades.length > 1"
        class="flex items-baseline gap-1 px-1 leading-tight"
      >
        <span>{{ t(":name") }}</span>
        <button
          v-if="trades.length"
          @click="dismissAll"
          class="ml-auto hover:text-gray-100"
        >
          {{ t(":dismiss_all") }}
        </button>
      </div>
      <div v-if="!isLogEnabled" class="rounded bg-gray-800 p-2">
        <div class="mb-2">{{ t(":log_required") }}</div>
        <button class="btn w-full" @click="enableLog">
          {{ t(":enable_log") }}
        </button>
      </div>
      <div v-else-if="!trades.length" class="px-1 pb-1">{{ t(":empty") }}</div>
      <TradeCard
        v-for="trade of trades"
        :key="trade.id"
        :trade="trade"
        :now="now"
        @action="handleAction(trade, $event)"
        @dismiss="dismiss(trade.id)"
      />
    </div>
  </Widget>
</template>

<script lang="ts">
import { useLeagues } from "@/web/background/Leagues";
import type { WidgetSpec } from "../overlay/interfaces";
import type { TradeHelperWidget } from "./widget";

export default {
  widget: {
    type: "trade-helper",
    instances: "single",
    initInstance: (): TradeHelperWidget => {
      return {
        wmId: 0,
        wmType: "trade-helper",
        wmTitle: "{icon=fa-handshake}",
        wmWants: "show",
        wmZorder: null,
        wmFlags: ["invisible-on-blur"],
        anchor: {
          pos: "tr",
          x: 62,
          y: 12,
        },
        waitMessage: "",
        thanksMessage: "",
        showOutgoing: true,
        playSound: true,
        clickableInGame: true,
        dismissAfterMinutes: 15,
      };
    },
  } satisfies WidgetSpec,
};
</script>

<script setup lang="ts">
import { computed, inject, onUnmounted, ref, shallowRef, watch } from "vue";
import { Host } from "@/web/background/IPC";
import { AppConfig, pushHostConfig, saveConfig } from "@/web/Config";
import { sendToChat } from "@/web/chat";
import { useI18nNs } from "@/web/i18n";
import type { WidgetManager } from "../overlay/interfaces";
import { useTrades, type ActiveTrade } from "./trades";
import { DEFAULT_MESSAGES } from "./widget";
import { playNotificationSound } from "./notification-sound";
import { useInteractiveArea } from "./use-interactive-area";

import Widget from "../overlay/Widget.vue";
import TradeCard, { type TradeAction } from "./TradeCard.vue";

const props = defineProps<{
  config: TradeHelperWidget;
}>();

const wm = inject<WidgetManager>("wm")!;
const { t } = useI18nNs("trade_helper");

const store = useTrades();
const { dismiss, dismissAll } = store;

const trades = computed(() =>
  store.trades.value.filter(
    (trade) => props.config.showOutgoing || trade.direction === "incoming",
  ),
);
const isActive = computed(() => wm.active.value);
const isLogEnabled = computed(() => AppConfig().readClientLog);

const logController = Host.onEvent("MAIN->CLIENT::game-log", ({ lines }) => {
  for (const line of lines) store.handleLine(line);
});
const leagues = useLeagues();
const unsubscribe = store.onOffer((trade) => {
  if (trade.direction === "outgoing") leagues.notice(trade.league);
  if (
    Host.isElectron &&
    props.config.playSound &&
    props.config.wmWants === "show" &&
    trade.direction === "incoming"
  ) {
    playNotificationSound();
  }
});

const now = shallowRef(Date.now());
const timerId = setInterval(() => {
  now.value = Date.now();
  if (props.config.dismissAfterMinutes > 0) {
    store.dismissOlderThan(props.config.dismissAfterMinutes * 60 * 1000);
  }
}, 1000);

onUnmounted(() => {
  logController.abort();
  unsubscribe();
  clearInterval(timerId);
});

// Panel is visible in the game only when there is something to show.
watch(
  () => trades.value.length > 0,
  (hasTrades) => {
    wm.setFlag(props.config.wmId, "invisible-on-blur", !hasTrades);
  },
  { immediate: true },
);

const panel = ref<HTMLElement | null>(null);
useInteractiveArea(
  panel,
  () => props.config.clickableInGame && trades.value.length > 0,
);

function enableLog() {
  AppConfig().readClientLog = true;
  saveConfig();
  pushHostConfig();
}

function message(kind: keyof typeof DEFAULT_MESSAGES, trade: ActiveTrade) {
  return props.config[kind].trim() || DEFAULT_MESSAGES[kind][trade.lang];
}

function handleAction(trade: ActiveTrade, action: TradeAction) {
  const { player } = trade;
  switch (action) {
    case "invite":
      sendToChat(`/invite ${player}`);
      break;
    case "hideout":
      sendToChat(
        trade.direction === "incoming" ? "/hideout" : `/hideout ${player}`,
      );
      break;
    case "trade":
      store.setTrading(trade.id);
      sendToChat(`/tradewith ${player}`);
      break;
    case "kick":
      sendToChat(`/kick ${player}`);
      break;
    case "wait":
      sendToChat(`@${player} ${message("waitMessage", trade)}`);
      break;
    case "thanks":
      sendToChat(`@${player} ${message("thanksMessage", trade)}`);
      break;
    case "highlight":
      Host.sendEvent({
        name: "CLIENT->MAIN::user-action",
        payload: { action: "stash-search", text: stashSearchText(trade.item) },
      });
      break;
    case "done":
      store.complete(trade.id);
      break;
  }
}

/** "Hate Strap, Leather Belt" -> `"Hate Strap"`, base type is on another line */
function stashSearchText(item: string) {
  return `"${item.split(", ")[0].replaceAll('"', "")}"`;
}
</script>
