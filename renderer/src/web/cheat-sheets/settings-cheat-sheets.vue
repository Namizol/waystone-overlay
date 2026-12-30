<template>
  <div class="flex max-w-md flex-col gap-4 p-2">
    <HotkeysGeneric :hotkeys="hotkeys" />
  </div>
</template>

<script lang="ts">
export default {
  name: "cheat_sheets.name",
};
</script>

<script setup lang="ts">
import { computed } from "vue";
import { _configModelValue, configProp, findWidget } from "../settings/utils";
import type { CheatSheetsWidget } from "./widget";

import HotkeysGeneric, { HotkeySchema } from "../settings/HotkeysGeneric.vue";

const props = defineProps(configProp());

const hotkeys = computed<HotkeySchema[]>(() => [
  {
    translationKey: "cheat_sheets.open_key",
    config: _configModelValue(
      findWidget<CheatSheetsWidget>("cheat-sheets", props.config)!,
      "openKey",
    ),
  },
]);
</script>
