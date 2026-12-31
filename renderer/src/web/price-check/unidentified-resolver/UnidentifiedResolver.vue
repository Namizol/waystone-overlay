<template>
  <div v-if="show" class="layout-column">
    <div class="evaluate-panel m-2 px-2 py-1 text-center text-gray-400">
      {{ t("item.identification", [baseType]) }}
    </div>
    <div class="flex flex-col gap-1 overflow-auto px-2 pb-2">
      <div
        v-for="{ item, price, isLoading } in pricedVariants"
        :key="item.refName"
        class="flex"
      >
        <button
          @click="select(item)"
          class="flex w-full items-center gap-x-3 rounded bg-gray-800 px-2 py-1 hover:bg-gray-700"
        >
          <img
            :src="
              item.icon === '%NOT_FOUND%' || item.icon === ''
                ? '/images/404.png'
                : item.icon
            "
            class="h-10 w-10 object-contain"
          />
          <div class="flex-1 text-left leading-tight text-[#d08144]">
            {{ item.name }}
          </div>
          <div v-if="isLoading" class="px-1 text-gray-600">…</div>
          <item-quick-price
            v-else
            :price="price"
            :show-img="false"
            :show-arrow="false"
          />
        </button>
      </div>
    </div>
  </div>
</template>

<script lang="ts">
import {
  defineComponent,
  PropType,
  computed,
  onUnmounted,
  shallowRef,
  watch,
} from "vue";
import { useI18n } from "vue-i18n";
import { BaseType, ITEMS_ITERATOR } from "@/assets/data";
import { ItemRarity, ParsedItem } from "@/parser";
import ItemQuickPrice from "@/web/ui/ItemQuickPrice.vue";
import { usePoeninja } from "@/web/background/Prices";
import { useLeagues } from "@/web/background/Leagues";
import { fetchUniquePrice } from "../trade/live-price";
import { getDetailsId } from "../trends/getDetailsId";

export default defineComponent({
  components: { ItemQuickPrice },
  emits: ["identify"],
  props: {
    item: {
      type: Object as PropType<ParsedItem | null>,
      default: null,
    },
  },
  setup(props, ctx) {
    const identifiedVariants = computed(() => {
      const baseType = props.item!.info.refName;
      const possible: BaseType[] = [];
      for (const match of ITEMS_ITERATOR(JSON.stringify(baseType))) {
        if (match.refName === "INCOMPLETE") continue;
        if (match.namespace === "UNIQUE" && match.unique!.base === baseType) {
          // TODO currently ignoring variants
          if (!possible.some((unique) => unique.refName === match.refName)) {
            possible.push(match);
          }
        }
      }
      if (possible.length === 1) {
        select(possible[0]);
      }

      return possible;
    });

    const { xchgRate, findPriceByQuery, autoCurrency } = usePoeninja();

    const leagues = useLeagues();
    /** in divines, null if there are no listings */
    const livePrices = shallowRef(new Map<string, number | null>());

    /** The most valuable first, that's what makes the item worth keeping */
    const pricedVariants = computed(() => {
      // prices are loaded together with the rate
      const isLoaded = xchgRate.value != null;
      return identifiedVariants.value
        .map((info) => {
          const query = getDetailsId({ ...props.item!, info });
          const found = isLoaded && query ? findPriceByQuery(query) : null;
          const live = livePrices.value.get(info.refName);
          const value = found?.primaryValue ?? live;
          return {
            item: info,
            value: value ?? -1,
            price: value ? autoCurrency(value) : undefined,
            isLoading: value === undefined,
          };
        })
        .sort((a, b) => b.value - a.value);
    });

    const show = computed(() => {
      if (!props.item) return false;

      return (
        props.item.rarity === ItemRarity.Unique &&
        props.item.isUnidentified &&
        !props.item.info.unique
      );
    });

    // Overview has no Uniques for permanent leagues, so ask the trade site
    let lastLookup = 0;
    watch(
      [() => props.item, () => xchgRate.value],
      async ([item, rate], [prevItem]) => {
        const id = ++lastLookup;
        if (item !== prevItem) livePrices.value = new Map();
        if (!show.value || !rate) return;

        const league = leagues.selectedId.value;
        const missing = pricedVariants.value.filter((v) => v.isLoading);
        for (const { item: info } of missing) {
          const price = league
            ? await fetchUniquePrice(
                { ...item!, info },
                league,
                () => id !== lastLookup,
              )
            : null;
          if (id !== lastLookup) return;
          livePrices.value = new Map(livePrices.value).set(
            info.refName,
            price && price / rate,
          );
        }
      },
      { immediate: true },
    );
    onUnmounted(() => {
      lastLookup = -1;
    });

    function select(info: BaseType) {
      const newItem: ParsedItem = {
        ...props.item!,
        info,
      };
      ctx.emit("identify", newItem);
    }

    const { t } = useI18n();

    return {
      t,
      pricedVariants,
      show,
      baseType: computed(() => props.item!.info.name),
      select,
    };
  },
});
</script>
