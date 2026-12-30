<template>
  <div
    :class="$style.wheel"
    :style="{
      left: `${center.x}px`,
      top: `${center.y}px`,
      width: `${outerRadius * 2}px`,
      height: `${outerRadius * 2}px`,
    }"
  >
    <svg
      :viewBox="`${-outerRadius} ${-outerRadius} ${outerRadius * 2} ${outerRadius * 2}`"
      class="h-full w-full"
    >
      <path
        v-for="entry of entries"
        :key="entry.item.id"
        :d="entry.sector.path"
        :class="$style.sector"
        @click="select(entry.item)"
      />
      <circle
        :r="innerRadius - 4"
        :class="[$style.sector, $style.close]"
        @click="close"
      />
    </svg>
    <div
      v-for="entry of entries"
      :key="entry.item.id"
      :class="$style.label"
      :style="{
        left: `${outerRadius + entry.sector.labelX}px`,
        top: `${outerRadius + entry.sector.labelY}px`,
      }"
    >
      <i class="fas text-lg" :class="entry.icon" />
      <span class="line-clamp-2 w-full break-words">{{ entry.label }}</span>
    </div>
    <div :class="$style.label" style="left: 50%; top: 50%">
      <i class="fas fa-times text-lg" />
    </div>
  </div>
</template>

<script lang="ts">
import type { WidgetSpec } from "../overlay/interfaces";
import type { RadialMenuWidget } from "./widget";

export default {
  widget: {
    type: "radial-menu",
    instances: "single",
    initInstance: (): RadialMenuWidget => {
      return {
        wmId: 0,
        wmType: "radial-menu",
        wmTitle: "",
        wmWants: "hide",
        wmZorder: "exclusive",
        wmFlags: [
          "hide-on-blur",
          "invisible-on-blur",
          "menu::skip",
          "ignore-ui-visibility",
        ],
        hotkey: "F6",
        items: [
          {
            id: 1,
            label: "",
            action: { type: "command", text: "/hideout", send: true },
          },
          {
            id: 2,
            label: "",
            action: { type: "widget", wmType: "trade-helper" },
          },
          {
            id: 3,
            label: "",
            action: { type: "command", text: "/dnd", send: true },
          },
          {
            id: 4,
            label: "",
            action: { type: "widget", wmType: "session-tracker" },
          },
          {
            id: 5,
            label: "",
            action: { type: "command", text: "/remaining", send: true },
          },
          {
            id: 6,
            label: "",
            action: { type: "widget", wmType: "cheat-sheets" },
          },
          {
            id: 7,
            label: "",
            action: { type: "command", text: "/passives", send: true },
          },
          {
            id: 8,
            label: "",
            action: { type: "widget", wmType: "settings" },
          },
        ],
      };
    },
  } satisfies WidgetSpec,
};
</script>

<script setup lang="ts">
import { computed, inject, nextTick, onUnmounted, shallowRef } from "vue";
import { useI18n } from "vue-i18n";
import { Host } from "@/web/background/IPC";
import { AppConfig } from "@/web/Config";
import { sendToChat } from "@/web/chat";
import type { WidgetManager } from "../overlay/interfaces";
import {
  itemIcon,
  RADIAL_MENU_TARGET,
  RADIAL_TOOLS,
  type RadialItem,
} from "./widget";
import { clampCenter, createWheel } from "./wheel";

const props = defineProps<{
  config: RadialMenuWidget;
}>();

const wm = inject<WidgetManager>("wm")!;
const { t } = useI18n();

nextTick(() => {
  wm.hide(props.config.wmId);
});

const openedAt = shallowRef<{ x: number; y: number } | null>(null);

const controller = Host.onEvent("MAIN->CLIENT::widget-action", (e) => {
  if (e.target !== RADIAL_MENU_TARGET) return;
  openedAt.value = e.position
    ? { x: e.position.x - window.screenX, y: e.position.y - window.screenY }
    : null;
  wm.show(props.config.wmId);
});
onUnmounted(() => {
  controller.abort();
});

const outerRadius = computed(() => AppConfig().fontSize * 10);
const innerRadius = computed(() => AppConfig().fontSize * 3);

const center = computed(() => {
  const { width, height } = wm.size.value;
  const { x, y } = openedAt.value ?? { x: width / 2, y: height / 2 };
  return {
    x: clampCenter(x, outerRadius.value, width),
    y: clampCenter(y, outerRadius.value, height),
  };
});

const entries = computed(() => {
  const { items } = props.config;
  const wheel = createWheel(items.length, innerRadius.value, outerRadius.value);
  return items.map((item, i) => ({
    item,
    sector: wheel[i],
    icon: itemIcon(item),
    label:
      item.label ||
      (item.action.type === "widget"
        ? t(RADIAL_TOOLS[item.action.wmType]?.nameKey ?? item.action.wmType)
        : item.action.text),
  }));
});

function select({ action }: RadialItem) {
  wm.hide(props.config.wmId);
  if (action.type === "command") {
    sendToChat(action.text, action.send);
  } else {
    const widget = wm.widgets.value.find((w) => w.wmType === action.wmType);
    if (widget) wm.show(widget.wmId);
  }
}

function close() {
  wm.hide(props.config.wmId);
  Host.sendEvent({ name: "OVERLAY->MAIN::focus-game", payload: undefined });
}
</script>

<style lang="postcss" module>
.wheel {
  position: absolute;
  transform: translate(-50%, -50%);
  pointer-events: none;
}

.sector {
  @apply fill-gray-900 stroke-gray-700;
  fill-opacity: 0.94;
  pointer-events: auto;
  cursor: pointer;

  &:hover {
    @apply fill-gray-700 stroke-gray-400;
  }
}

.close:hover {
  @apply fill-red-900;
}

.label {
  position: absolute;
  transform: translate(-50%, -50%);
  width: 6rem;
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  @apply gap-1 leading-tight text-gray-100;
}
</style>
