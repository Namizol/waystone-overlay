<template>
  <Widget
    :config="config"
    move-handles="corners"
    :removable="false"
    :inline-edit="false"
  >
    <div
      class="widget-default-style flex flex-col gap-2 p-2 text-gray-400"
      style="width: 34rem; height: 28rem; max-height: 100%"
    >
      <div class="flex gap-1">
        <button
          v-for="{ id, icon } of TABS"
          :key="id"
          class="rounded px-3 py-1.5 leading-none"
          :class="
            id === tab ? 'bg-gray-700 text-gray-100' : 'hover:bg-gray-800'
          "
          @click="tab = id"
        >
          <i class="fas" :class="icon" /> {{ t(`:tab_${id}`) }}
        </button>
      </div>
      <!-- `v-if` on the child would give every tab the same cache key -->
      <KeepAlive v-if="wasShown">
        <component :is="component" :config="config" class="flex-1" />
      </KeepAlive>
    </div>
  </Widget>
</template>

<script lang="ts">
import type { WidgetSpec } from "../overlay/interfaces";
import type { CheatSheetsWidget } from "./widget";

import CheatSheetNotes from "./CheatSheetNotes.vue";
import CheatSheetRegex from "./CheatSheetRegex.vue";
import CheatSheetReference from "./CheatSheetReference.vue";

const TABS = [
  { id: "notes", icon: "fa-sticky-note", component: CheatSheetNotes },
  { id: "regex", icon: "fa-filter", component: CheatSheetRegex },
  { id: "reference", icon: "fa-book", component: CheatSheetReference },
];

export default {
  widget: {
    type: "cheat-sheets",
    instances: "single",
    initInstance: (): CheatSheetsWidget => {
      return {
        wmId: 0,
        wmType: "cheat-sheets",
        wmTitle: "{icon=fa-book}",
        wmWants: "hide",
        wmZorder: null,
        wmFlags: ["invisible-on-blur"],
        anchor: {
          pos: "tl",
          x: 35,
          y: 20,
        },
        openKey: null,
        notes: [{ id: 1, title: "", body: "", images: [] }],
        savedSearches: [],
      };
    },
  } satisfies WidgetSpec,
};
</script>

<script setup lang="ts">
import { computed, inject, onUnmounted, shallowRef, watch } from "vue";
import { Host } from "@/web/background/IPC";
import { useI18nNs } from "@/web/i18n";
import type { WidgetManager } from "../overlay/interfaces";

import Widget from "../overlay/Widget.vue";

const props = defineProps<{
  config: CheatSheetsWidget;
}>();

const wm = inject<WidgetManager>("wm")!;
const { t } = useI18nNs("cheat_sheets");

const tab = shallowRef("notes");
const component = computed(
  () => TABS.find(({ id }) => id === tab.value)!.component,
);

// don't load anything until it's needed
const wasShown = shallowRef(false);
watch(
  () => props.config.wmWants,
  (wmWants) => {
    if (wmWants === "show") wasShown.value = true;
  },
  { immediate: true },
);

const controller = Host.onEvent("MAIN->CLIENT::widget-action", (e) => {
  if (e.target === "cheat-sheets" && Host.isElectron) {
    wm.openTool(props.config.wmId);
  }
});
onUnmounted(() => {
  controller.abort();
});
</script>
