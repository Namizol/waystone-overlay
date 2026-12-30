<template>
  <div class="flex max-w-md flex-col gap-4 p-2">
    <div>
      <UiCheckbox class="mb-1" v-model="readClientLog">{{
        t("settings.read_client_log")
      }}</UiCheckbox>
      <div class="mb-2 italic text-gray-500">{{ t(":log_required") }}</div>
      <div class="mb-1">{{ t("settings.poe_log_file") }}</div>
      <input
        v-model.trim="clientLog"
        class="block w-full rounded bg-gray-900 px-1 font-sans"
        placeholder="...?/Grinding Gear Games/Path of Exile 2/logs/Client.txt"
      />
    </div>
    <div>
      <UiCheckbox v-model="clickableInGame">{{
        t(":clickable_in_game")
      }}</UiCheckbox>
      <div class="mt-1 italic text-gray-500">
        {{ t(":clickable_in_game_help") }}
      </div>
    </div>
    <UiCheckbox v-model="showOutgoing">{{ t(":show_outgoing") }}</UiCheckbox>
    <UiCheckbox v-model="playSound">{{ t(":play_sound") }}</UiCheckbox>
    <div class="flex items-baseline gap-2">
      <label class="flex-1">{{ t(":dismiss_after") }}</label>
      <input
        v-model.number="dismissAfterMinutes"
        type="number"
        min="0"
        class="font-poe w-16 rounded bg-gray-900 px-1 text-center"
      />
    </div>
    <div v-for="{ key, model } of messages" :key="key">
      <div class="mb-1">{{ t(`:${key}`) }}</div>
      <input
        v-model="model.value"
        class="font-poe block w-full rounded bg-gray-900 px-1"
        :placeholder="`${DEFAULT_MESSAGES[key].en} / ${DEFAULT_MESSAGES[key].de}`"
      />
    </div>
    <div class="italic text-gray-500">{{ t(":message_help") }}</div>
  </div>
</template>

<script lang="ts">
export default {
  name: "trade_helper.name",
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
import { DEFAULT_MESSAGES, type TradeHelperWidget } from "./widget";

import UiCheckbox from "@/web/ui/UiCheckbox.vue";

const props = defineProps(configProp());
const { t } = useI18nNs("trade_helper");

const widget = computed(() =>
  findWidget<TradeHelperWidget>("trade-helper", props.config)!,
);

const readClientLog = configModelValue(() => props.config, "readClientLog");
const clientLog = configModelValue(() => props.config, "clientLog");
const clickableInGame = configModelValue(() => widget.value, "clickableInGame");
const showOutgoing = configModelValue(() => widget.value, "showOutgoing");
const playSound = configModelValue(() => widget.value, "playSound");
const dismissAfterMinutes = configModelValue(
  () => widget.value,
  "dismissAfterMinutes",
);
const messages = computed(() =>
  (["waitMessage", "thanksMessage"] as const).map((key) => ({
    key,
    model: _configModelValue(widget.value, key),
  })),
);
</script>
