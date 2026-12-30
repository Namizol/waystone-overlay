<template>
  <div class="flex min-h-0 gap-2">
    <div class="flex w-36 shrink-0 flex-col gap-1 overflow-y-auto">
      <button
        v-for="note of notes"
        :key="note.id"
        class="truncate rounded px-2 py-1 text-left"
        :class="
          note.id === selected?.id
            ? 'bg-gray-700 text-gray-100'
            : 'bg-gray-800 hover:bg-gray-700'
        "
        @click="selectedId = note.id"
      >
        {{ note.title || t(":untitled") }}
      </button>
      <button class="btn" @click="add">
        <i class="fas fa-plus" /> {{ t(":add_note") }}
      </button>
    </div>
    <div v-if="selected" class="flex min-w-0 flex-1 flex-col gap-1">
      <div class="flex gap-1">
        <input
          v-model="selected.title"
          class="min-w-0 flex-1 rounded bg-gray-700 px-1 text-gray-100"
          :placeholder="t(':untitled')"
        />
        <label class="btn cursor-pointer" :title="t(':add_image')">
          <i class="fas fa-image" />
          <input
            type="file"
            class="hidden"
            accept="image/*"
            @input="handleFile"
          />
        </label>
        <button
          class="btn"
          :class="{ 'text-red-400': isRemoveArmed }"
          :title="t('Remove')"
          @click="remove"
          @mouseleave="isRemoveArmed = false"
        >
          <i class="fas fa-trash" />
          <template v-if="isRemoveArmed"> {{ t(":confirm") }}</template>
        </button>
      </div>
      <textarea
        v-model="selected.body"
        class="min-h-0 flex-1 resize-none rounded bg-gray-800 p-2 font-mono text-gray-100"
        spellcheck="false"
        :placeholder="t(':note_placeholder')"
      />
      <div v-if="selected.images.length" class="flex flex-wrap gap-1">
        <div
          v-for="image of selected.images"
          :key="image"
          class="relative h-20 w-32 rounded bg-gray-800 p-1"
        >
          <FullscreenImage :src="image" class="overflow-hidden rounded" />
          <button
            class="absolute right-0 top-0 rounded-bl bg-gray-900 px-1 text-red-400"
            @click="removeImage(image)"
          >
            <i class="fas fa-times" />
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, shallowRef } from "vue";
import { Host } from "@/web/background/IPC";
import { useI18nNs } from "@/web/i18n";
import type { CheatSheetsWidget } from "./widget";

import FullscreenImage from "@/web/ui/FullscreenImage.vue";

const props = defineProps<{
  config: CheatSheetsWidget;
}>();

const { t } = useI18nNs("cheat_sheets");

const notes = computed(() => props.config.notes);
const selectedId = shallowRef<number | null>(null);
const selected = computed(
  () =>
    notes.value.find((note) => note.id === selectedId.value) ?? notes.value[0],
);

function add() {
  const id = Math.max(0, ...notes.value.map((note) => note.id)) + 1;
  props.config.notes.push({ id, title: "", body: "", images: [] });
  selectedId.value = id;
}

const isRemoveArmed = shallowRef(false);
function remove() {
  if (!isRemoveArmed.value) {
    isRemoveArmed.value = true;
    return;
  }
  isRemoveArmed.value = false;
  const { id } = selected.value;
  props.config.notes = notes.value.filter((note) => note.id !== id);
}

async function handleFile(e: Event) {
  const target = e.target as HTMLInputElement;
  const noteId = selected.value.id;
  try {
    const name = await Host.importFile(target.files![0]);
    // config could be replaced while the file was uploading
    const note = notes.value.find((note) => note.id === noteId);
    if (note && !note.images.includes(name)) note.images.push(name);
  } finally {
    target.value = "";
  }
}

function removeImage(name: string) {
  selected.value.images = selected.value.images.filter((_) => _ !== name);
}
</script>
