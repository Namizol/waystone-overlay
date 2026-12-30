<template>
  <div class="flex min-h-0 flex-col gap-2">
    <div class="flex items-center gap-3">
      <UiRadio v-model="source" value="waystone">{{ t(":waystones") }}</UiRadio>
      <UiRadio v-model="source" value="item">{{ t(":items") }}</UiRadio>
      <input
        v-model="query"
        class="min-w-0 flex-1 rounded bg-gray-700 px-1 text-gray-100"
        :placeholder="t(':search_mods')"
        @keyup.enter="add(query)"
      />
    </div>
    <div
      class="flex min-h-0 flex-1 flex-col overflow-y-auto rounded bg-gray-800 p-1"
    >
      <button
        v-if="query"
        class="shrink-0 truncate rounded px-1 text-left text-gray-100 hover:bg-gray-700"
        @click="add(query)"
      >
        <i class="fas fa-plus" /> {{ t(":add_text", [query]) }}
      </button>
      <button
        v-for="text of suggestions"
        :key="text"
        class="shrink-0 truncate rounded px-1 text-left hover:bg-gray-700"
        :title="text"
        @click="add(text)"
      >
        {{ text }}
      </button>
    </div>
    <div
      v-if="terms.length"
      class="flex flex-col gap-1 overflow-y-auto"
      style="max-height: 9rem"
    >
      <div v-for="term of terms" :key="term.id" class="flex items-center gap-1">
        <select v-model="term.mode" class="rounded bg-gray-700 px-1">
          <option value="any">{{ t(":mode_any") }}</option>
          <option value="all">{{ t(":mode_all") }}</option>
          <option value="none">{{ t(":mode_none") }}</option>
        </select>
        <span class="min-w-0 flex-1 truncate text-gray-100" :title="term.text">
          {{ term.text }}
        </span>
        <input
          v-if="term.text.includes('#')"
          v-model.number="term.min"
          type="number"
          min="0"
          class="font-poe w-16 rounded bg-gray-700 px-1 text-center"
          :placeholder="t(':min')"
        />
        <button
          class="px-1 text-gray-500 hover:text-red-400"
          :title="t('Remove')"
          @click="terms = terms.filter((_) => _ !== term)"
        >
          <i class="fas fa-times" />
        </button>
      </div>
    </div>
    <div class="flex flex-col gap-1">
      <div class="flex gap-1">
        <input
          :value="result"
          readonly
          class="min-w-0 flex-1 rounded bg-gray-700 px-1 font-mono text-gray-100"
          :placeholder="t(':result')"
        />
        <span
          class="self-center"
          :class="{ 'text-red-400': result.length > MAX_SEARCH_LENGTH }"
          >{{ result.length }}/{{ MAX_SEARCH_LENGTH }}</span
        >
      </div>
      <div class="flex gap-1">
        <button class="btn" :disabled="!result" @click="search(result)">
          <i class="fas fa-search" /> {{ t(":search_in_stash") }}
        </button>
        <button class="btn" :disabled="!result" @click="copy">
          <i class="fas fa-copy" /> {{ t(isCopied ? ":copied" : ":copy") }}
        </button>
        <button class="btn" :disabled="!terms.length" @click="terms = []">
          {{ t(":clear") }}
        </button>
        <input
          v-model.trim="saveAs"
          class="ml-auto w-28 rounded bg-gray-700 px-1 text-gray-100"
          :placeholder="t(':save_as')"
          @keyup.enter="save"
        />
        <button
          class="btn"
          :disabled="!result"
          :title="t('Save')"
          @click="save"
        >
          <i class="fas fa-save" />
        </button>
      </div>
    </div>
    <div
      v-if="config.savedSearches.length"
      class="flex flex-wrap gap-1 border-t border-gray-700 pt-2"
    >
      <div
        v-for="saved of config.savedSearches"
        :key="saved.id"
        class="flex rounded bg-gray-800"
      >
        <button
          class="max-w-[12rem] truncate rounded-l px-2 py-1 text-gray-100 hover:bg-gray-700"
          :title="saved.text"
          @click="search(saved.text)"
        >
          {{ saved.name || saved.text }}
        </button>
        <button
          class="px-1 text-gray-500 hover:text-red-400"
          :title="t('Remove')"
          @click="removeSaved(saved.id)"
        >
          <i class="fas fa-times" />
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, shallowRef } from "vue";
import { refAutoReset } from "@vueuse/core";
import { Host } from "@/web/background/IPC";
import { AppConfig } from "@/web/Config";
import { useI18nNs } from "@/web/i18n";
import type { CheatSheetsWidget } from "./widget";
import {
  buildSearch,
  MAX_SEARCH_LENGTH,
  textToPattern,
  type TermMode,
} from "./regex-builder";
import {
  filterSuggestions,
  loadSuggestions,
  type SuggestionSource,
} from "./search-suggestions";

import UiRadio from "@/web/ui/UiRadio.vue";

const props = defineProps<{
  config: CheatSheetsWidget;
}>();

const { t } = useI18nNs("cheat_sheets");

const MAX_SUGGESTIONS = 100;

const source = shallowRef<SuggestionSource>("waystone");
const query = shallowRef("");
const allSuggestions = computed(() => {
  // game data depends on the language
  // eslint-disable-next-line @typescript-eslint/no-unused-expressions
  AppConfig().language;
  return loadSuggestions(source.value);
});
const suggestions = computed(() =>
  filterSuggestions(allSuggestions.value, query.value, MAX_SUGGESTIONS),
);

interface Term {
  id: number;
  text: string;
  mode: TermMode;
  min: number | "";
}

const terms = ref<Term[]>([]);
let lastTermId = 0;

function add(text: string) {
  text = text.trim();
  if (!text || terms.value.some((term) => term.text === text)) return;
  terms.value.push({ id: ++lastTermId, text, mode: "any", min: "" });
  query.value = "";
}

const result = computed(() =>
  buildSearch(
    terms.value.map((term) => ({
      mode: term.mode,
      pattern: textToPattern(term.text, term.min === "" ? undefined : term.min),
    })),
  ),
);

function search(text: string) {
  Host.sendEvent({
    name: "CLIENT->MAIN::user-action",
    payload: { action: "stash-search", text },
  });
}

const isCopied = refAutoReset(false, 1500);
async function copy() {
  await navigator.clipboard.writeText(result.value);
  isCopied.value = true;
}

const saveAs = shallowRef("");
function save() {
  if (!result.value) return;
  const { savedSearches } = props.config;
  savedSearches.push({
    id: Math.max(0, ...savedSearches.map((_) => _.id)) + 1,
    name: saveAs.value,
    text: result.value,
  });
  saveAs.value = "";
}
function removeSaved(id: number) {
  props.config.savedSearches = props.config.savedSearches.filter(
    (saved) => saved.id !== id,
  );
}
</script>
