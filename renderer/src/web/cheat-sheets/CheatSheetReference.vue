<template>
  <div class="flex flex-col gap-4 overflow-y-auto">
    <table v-for="sheet of SHEETS" :key="sheet.title" class="w-full">
      <thead>
        <tr>
          <th colspan="2" class="pb-1 text-left font-normal text-gray-100">
            {{ t(sheet.title) }}
          </th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="[code, key] of sheet.rows" :key="code">
          <td class="w-48 whitespace-nowrap pr-2 align-top">
            <code class="select-all rounded bg-gray-800 px-1 text-gray-100">{{
              code
            }}</code>
          </td>
          <td class="pb-1 leading-tight">{{ t(key) }}</td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<script setup lang="ts">
import { useI18nNs } from "@/web/i18n";

const { t } = useI18nNs("cheat_sheets");

const SHEETS: Array<{ title: string; rows: Array<[string, string]> }> = [
  {
    title: ":ref_search",
    rows: [
      ['"life|mana"', ":ref_or"],
      ['"life" "mana"', ":ref_and"],
      ['"!corrupted"', ":ref_not"],
      ['"tier: 1[0-5]"', ":ref_range"],
      ['"[4-9]\\d% inc"', ":ref_digits"],
      ['"rar.*found"', ":ref_wildcard"],
      ['"^rar"  "ted$"', ":ref_anchor"],
    ],
  },
  {
    title: ":ref_chat",
    rows: [
      ["/hideout", ":ref_hideout"],
      ["/invite <name>", ":ref_invite"],
      ["/tradewith <name>", ":ref_tradewith"],
      ["/kick <name>", ":ref_kick"],
      ["/dnd", ":ref_dnd"],
      ["/exit", ":ref_exit"],
      ["#  %  $  &  @", ":ref_channels"],
    ],
  },
];
</script>
