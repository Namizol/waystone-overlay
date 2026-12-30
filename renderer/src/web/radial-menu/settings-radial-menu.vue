<template>
  <div class="flex max-w-md flex-col gap-4 p-2">
    <HotkeysGeneric :hotkeys="hotkeys" />
    <div class="italic text-gray-500">{{ t(":help") }}</div>
    <DndContainer
      tag="div"
      class="flex flex-col gap-2"
      v-model="widget.items"
      item-key="id"
      handle="[data-qa=drag-handle]"
      :animation="200"
      :force-fallback="true"
    >
      <template #item="{ element: item }: { element: RadialItem }">
        <div class="flex items-center gap-2">
          <button data-qa="drag-handle" class="cursor-move text-gray-500">
            <i class="fas fa-grip-vertical" />
          </button>
          <i class="fas w-6 text-center" :class="itemIcon(item)" />
          <input
            v-if="item.action.type === 'command'"
            v-model.trim="item.action.text"
            class="font-poe w-40 rounded bg-gray-900 px-1"
            placeholder="/hideout"
          />
          <select
            v-else
            v-model="item.action.wmType"
            class="w-40 rounded bg-gray-700 p-1"
          >
            <option
              v-for="(tool, wmType) in RADIAL_TOOLS"
              :key="wmType"
              :value="wmType"
            >
              {{ t(tool.nameKey) }}
            </option>
          </select>
          <input
            v-model.trim="item.label"
            class="w-24 rounded bg-gray-900 px-1"
            :placeholder="t(':label')"
          />
          <UiToggle
            v-if="item.action.type === 'command'"
            v-model="item.action.send"
            :title="t('settings.chat_cmd_send')"
            >Enter</UiToggle
          >
          <button
            @click="remove(item.id)"
            class="ml-auto text-gray-500"
            :title="t('Remove')"
          >
            <i class="fas fa-times" />
          </button>
        </div>
      </template>
    </DndContainer>
    <div v-if="widget.items.length < MAX_RADIAL_ITEMS" class="flex gap-2">
      <button
        class="btn"
        @click="add({ type: 'command', text: '', send: true })"
      >
        <i class="fas fa-plus" /> {{ t(":add_command") }}
      </button>
      <button
        class="btn"
        @click="add({ type: 'widget', wmType: 'cheat-sheets' })"
      >
        <i class="fas fa-plus" /> {{ t(":add_tool") }}
      </button>
    </div>
  </div>
</template>

<script lang="ts">
export default {
  name: "radial_menu.name",
};
</script>

<script setup lang="ts">
import { computed } from "vue";
import { useI18nNs } from "@/web/i18n";
import { _configModelValue, configProp, findWidget } from "../settings/utils";
import {
  itemIcon,
  MAX_RADIAL_ITEMS,
  RADIAL_TOOLS,
  type RadialAction,
  type RadialItem,
  type RadialMenuWidget,
} from "./widget";

import DndContainer from "vuedraggable";
import UiToggle from "@/web/ui/UiToggle.vue";
import HotkeysGeneric, { HotkeySchema } from "../settings/HotkeysGeneric.vue";

const props = defineProps(configProp());
const { t } = useI18nNs("radial_menu");

const widget = computed(() =>
  findWidget<RadialMenuWidget>("radial-menu", props.config)!,
);

const hotkeys = computed<HotkeySchema[]>(() => [
  {
    translationKey: "radial_menu.hotkey",
    config: _configModelValue(widget.value, "hotkey"),
  },
]);

function add(action: RadialAction) {
  const { items } = widget.value;
  items.push({
    id: Math.max(0, ...items.map((item) => item.id)) + 1,
    label: "",
    action,
  });
}

function remove(id: number) {
  widget.value.items = widget.value.items.filter((item) => item.id !== id);
}
</script>
