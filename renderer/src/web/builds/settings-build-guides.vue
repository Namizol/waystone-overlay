<template>
  <div class="flex max-w-md flex-col gap-4 p-2">
    <HotkeysGeneric :hotkeys="hotkeys" />
  </div>
</template>

<script lang="ts">
export default {
  name: "build_guides.name",
};
</script>

<script setup lang="ts">
import { computed } from "vue";
import { _configModelValue, configProp, findWidget } from "../settings/utils";
import type { BuildGuidesWidget } from "./widget";

import HotkeysGeneric, { HotkeySchema } from "../settings/HotkeysGeneric.vue";

const props = defineProps(configProp());

const hotkeys = computed<HotkeySchema[]>(() => [
  {
    translationKey: "build_guides.toggle_key",
    config: _configModelValue(
      findWidget<BuildGuidesWidget>("build-guides", props.config)!,
      "toggleKey",
    ),
  },
]);
</script>
