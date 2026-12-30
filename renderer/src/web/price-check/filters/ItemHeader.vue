<template>
  <div
    class="evaluate-header text-center text-lg leading-tight"
    :class="COLOR[item.rarity ?? ''] ?? 'text-gray-200'"
  >
    <div v-if="name" class="truncate">{{ name }}</div>
    <div class="truncate">{{ item.info.name }}</div>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { ItemRarity, type ParsedItem } from "@/parser";

const props = defineProps<{ item: ParsedItem }>();

const COLOR: Record<string, string> = {
  [ItemRarity.Magic]: "text-[#8888ff]",
  [ItemRarity.Rare]: "text-[#ffff77]",
  [ItemRarity.Unique]: "text-[#d08144]",
};

// not kept by parser: class, rarity, name, base
const name = computed(() => {
  if (props.item.rarity !== ItemRarity.Rare) return null;
  const header = props.item.rawText.split("--------")[0].trim().split(/\r?\n/);
  return header.length === 4 ? header[2] : null;
});
</script>
