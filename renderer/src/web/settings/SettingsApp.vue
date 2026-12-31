<template>
  <div id="app" class="font-poe-sc bg-gray-900 text-sm">
    <SettingsWindow :config="widget" standalone @save="save" />
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, provide, reactive } from "vue";
import { AppConfig, type Config } from "@/web/Config";
import { Host } from "@/web/background/IPC";
import { useLeagues } from "@/web/background/Leagues";
import type { Widget, WidgetManager } from "@/web/overlay/interfaces";
import SettingsWindow from "./SettingsWindow.vue";

const SAVE_TIMEOUT_MS = 500;
let isSaving = false;

useLeagues().load();

// not a part of the config, because it's replaced when the overlay saves it
const widget = reactive<Widget>({
  wmId: 0,
  wmType: "settings",
  wmTitle: "",
  wmWants: "hide",
  wmZorder: "exclusive",
  wmFlags: [],
});

provide<Pick<WidgetManager, "widgets" | "hide" | "setFlag">>("wm", {
  widgets: computed(() => AppConfig().widgets),
  hide: () => {
    if (isSaving) {
      // connection should not be closed before the changes are received
      Host.onEvent("MAIN->CLIENT::config-changed", closeWindow);
      setTimeout(closeWindow, SAVE_TIMEOUT_MS);
    } else {
      closeWindow();
    }
  },
  setFlag: () => {},
});

onMounted(async () => {
  // the component hides itself first
  await nextTick();
  await nextTick();
  widget.wmWants = "show";
});

function closeWindow() {
  window.close();
}

function save(base: Config, edited: Config) {
  isSaving = true;
  // the overlay is the only one who writes the config
  Host.sendEvent({
    name: "CLIENT->MAIN::apply-settings",
    payload: { base: JSON.stringify(base), edited: JSON.stringify(edited) },
  });
}
</script>
