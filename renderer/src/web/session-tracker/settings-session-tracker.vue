<template>
  <div class="flex max-w-md flex-col gap-4 p-2">
    <HotkeysGeneric :hotkeys="hotkeys" />
    <UiCheckbox v-model="showInGame">{{ t(":show_in_game") }}</UiCheckbox>
    <UiCheckbox v-model="countIncoming">{{ t(":count_incoming") }}</UiCheckbox>
    <UiCheckbox v-model="countOutgoing">{{ t(":count_outgoing") }}</UiCheckbox>
    <div class="italic text-gray-500">{{ t(":count_help") }}</div>
  </div>
</template>

<script lang="ts">
export default {
  name: "session_tracker.name",
};
</script>

<script setup lang="ts">
import { computed } from "vue";
import { useI18nNs } from "@/web/i18n";
import {
  _configModelValue,
  configModelValue,
  configProp,
  findWidget,
} from "../settings/utils";
import type { SessionTrackerWidget } from "./widget";

import UiCheckbox from "@/web/ui/UiCheckbox.vue";
import HotkeysGeneric, { HotkeySchema } from "../settings/HotkeysGeneric.vue";

const props = defineProps(configProp());
const { t } = useI18nNs("session_tracker");

const widget = computed(() =>
  findWidget<SessionTrackerWidget>("session-tracker", props.config)!,
);

const hotkeys = computed<HotkeySchema[]>(() => [
  {
    translationKey: "session_tracker.toggle_key",
    config: _configModelValue(widget.value, "toggleKey"),
  },
]);
const showInGame = configModelValue(() => widget.value, "showInGame");
const countIncoming = configModelValue(() => widget.value, "countIncoming");
const countOutgoing = configModelValue(() => widget.value, "countOutgoing");
</script>
