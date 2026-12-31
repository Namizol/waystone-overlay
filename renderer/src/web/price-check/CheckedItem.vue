<template>
  <div v-if="noUniqueSelection" class="layout-column min-h-0 p-2">
    <item-header :item="item" />
    <div class="evaluate-panel mb-2 px-1 pb-1.5 pt-1">
      <filter-name :filters="itemFilters" :item="item" />
      <!-- <price-prediction v-if="showPredictedPrice" class="mb-4" :item="item" /> -->
      <!-- <price-trend v-else :item="item" :filters="itemFilters" /> -->
      <price-trend :item="item" :filters="itemFilters" />
      <filters-block
        ref="filtersComponent"
        :filters="itemFilters"
        :stats="itemStats"
        :item="item"
        :presets="presets"
        @preset="selectPreset"
        @submit="doSearch = true"
      />
      <div
        v-if="(itemStats.length || item.isUnidentified) && tradeAPI === 'trade'"
        class="flex justify-center gap-x-4"
      >
        <ui-radio
          v-for="id of ['quick', 'broad'] as const"
          :key="id"
          :model-value="profile"
          :value="id"
          @update:model-value="setProfile(id)"
          >{{ t(`price_check.profile_${id}`, [broadRange]) }}</ui-radio
        >
      </div>
    </div>
    <trade-listing
      v-if="tradeAPI === 'trade' && doSearch"
      ref="tradeService"
      :filters="itemFilters"
      :stats="itemStats"
      :item="item"
      @empty="handleNoResults"
    />
    <trade-bulk
      v-if="tradeAPI === 'bulk' && doSearch"
      ref="tradeService"
      :filters="itemFilters"
      :item="item"
    />
    <div v-if="!doSearch" class="flex items-center justify-between">
      <div class="flex w-40" @mouseenter="handleSearchMouseenter">
        <button class="btn" @click="doSearch = true" style="min-width: 5rem">
          {{ t("Search") }}
        </button>
      </div>
      <div class="flex flex-row gap-1">
        <trade-links v-if="tradeAPI === 'trade'" :get-link="makeTradeLink" />
      </div>
    </div>
    <div v-if="!doSearch && !autoSearch" class="pt-2 text-gray-400">
      {{ t("price_check.search_hint") }}
    </div>
    <stack-value :filters="itemFilters" :item="item" />

    <div class="mt-auto">
      <div v-if="showSupportLinks" class="border border-dashed p-2">
        <!-- <div class="mb-1">
          {{ t("Support development on") }}
          <a
            href="https://patreon.com/awakened_poe_trade"
            class="inline-flex align-middle animate__animated animate__fadeInRight"
            target="_blank"
            ><img class="inline h-5" src="/images/Patreon.svg"
          /></a>
        </div> -->
        <i18n-t keypath="app.thanks_3rd_party" tag="div">
          <a
            href="https://poe.ninja/support"
            target="_blank"
            class="rounded bg-gray-900 px-1"
            >poe.ninja</a
          >
        </i18n-t>
      </div>
      <tip v-else-if="showTip" :selected="showTip" />
      <item-check-links v-if="showItemCheck" :item="item" :native="false" />
    </div>
  </div>
</template>

<script lang="ts">
import {
  defineComponent,
  PropType,
  watch,
  ref,
  nextTick,
  onUnmounted,
  computed,
  ComponentPublicInstance,
} from "vue";
import { useI18n } from "vue-i18n";
import { ItemRarity, ParsedItem } from "@/parser";
import TradeListing from "./trade/TradeListing.vue";
import TradeBulk from "./trade/TradeBulk.vue";
import TradeLinks from "./trade/TradeLinks.vue";
import { apiToSatisfySearch, getTradeEndpoint } from "./trade/common";
import PriceTrend from "./trends/PriceTrend.vue";
import FiltersBlock from "./filters/FiltersBlock.vue";
import { setUnidentifiedRange, widenProperty } from "./filters/broad-range";
import { selectKeyStats } from "./filters/select-key-stats";
import { createPresets } from "./filters/create-presets";
import PricePrediction from "./price-prediction/PricePrediction.vue";
import StackValue from "./stack-value/StackValue.vue";
import FilterName from "./filters/FilterName.vue";
import ItemHeader from "./filters/ItemHeader.vue";
import UiRadio from "@/web/ui/UiRadio.vue";
import Tip from "../help/Tip.vue";
import { createTradeRequest } from "./trade/pathofexile-trade";
import { AppConfig, TipsFrequency } from "@/web/Config";
import { FilterPreset } from "./filters/interfaces";
import { PriceCheckWidget } from "../overlay/interfaces";
import { useLeagues } from "@/web/background/Leagues";
import { randomTip, TIP_FREQUENCY_MAP } from "../help/tips";
import ItemCheckLinks from "../item-check/ItemCheckLinks.vue";

let _showSupportLinksCounter = 0;
let _showTipCounter = 15;

export default defineComponent({
  name: "CheckedItem",
  emits: ["item-editor-selection"],
  components: {
    PricePrediction,
    TradeListing,
    TradeBulk,
    TradeLinks,
    PriceTrend,
    FiltersBlock,
    FilterName,
    ItemHeader,
    UiRadio,
    StackValue,
    Tip,
    ItemCheckLinks,
  },
  props: {
    item: {
      type: Object as PropType<ParsedItem>,
      required: true,
    },
    advancedCheck: {
      type: Boolean,
      required: true,
    },
  },
  setup(props, ctx) {
    const widget = computed(() => AppConfig<PriceCheckWidget>("price-check")!);
    const leagues = useLeagues();

    const presets = ref<{ active: string; presets: FilterPreset[] }>(null!);
    const itemFilters = computed(
      () =>
        presets.value.presets.find(
          (preset) => preset.id === presets.value.active,
        )!.filters,
    );
    const itemStats = computed(
      () =>
        presets.value.presets.find(
          (preset) => preset.id === presets.value.active,
        )!.stats,
    );
    const doSearch = ref(false);
    const tradeAPI = ref<"trade" | "bulk">("bulk");

    const profile = ref<"quick" | "broad">("quick");
    const broadRange = computed(() => widget.value.searchStatRange || 10);

    function makePresets(item: ParsedItem, currency: string | null) {
      return createPresets(item, {
        league: leagues.selectedId.value!,
        collapseListings: widget.value.collapseListings,
        activateStockFilter: widget.value.activateStockFilter,
        searchStatRange: profile.value === "quick" ? 0 : broadRange.value,
        useEn:
          (AppConfig().language === "cmn-Hant" &&
            AppConfig().realm === "pc-ggg") ||
          AppConfig().preferredTradeSite === "www",
        currency,
        listingType: widget.value.listingType,
        defaultAllSelected: widget.value.defaultAllSelected,
      });
    }

    /** Changes only the ranges, everything selected by user is kept */
    function setProfile(id: "quick" | "broad") {
      if (profile.value === id) return;
      profile.value = id;
      const fresh = makePresets(props.item, itemFilters.value.trade.currency);
      for (const preset of presets.value.presets) {
        const source = fresh.presets.find((_) => _.id === preset.id);
        if (source && props.item.isUnidentified) {
          setUnidentifiedRange(
            preset.filters,
            source.filters,
            props.item,
            id === "broad",
          );
        }
        for (const stat of preset.stats) {
          const roll = source?.stats.find(
            (_) => _.tag === stat.tag && _.statRef === stat.statRef,
          )?.roll;
          if (!roll || !stat.roll) continue;
          stat.roll.default = roll.default;
          stat.roll.min = roll.min;
          stat.roll.max = roll.max;
          if (id === "broad") widenProperty(stat, broadRange.value);
        }
      }
      nextTick(() => {
        doSearch.value = true;
      });
    }

    function handleNoResults() {
      if (autoSearch.value && profile.value === "quick") setProfile("broad");
    }

    const autoSearch = computed(() => {
      const { keepOpen, lockedInitialSearch, smartInitialSearch } =
        widget.value;
      // both hotkeys do the same in this mode
      if (keepOpen) return lockedInitialSearch || smartInitialSearch;
      return props.advancedCheck ? lockedInitialSearch : smartInitialSearch;
    });
    let searchTimer: ReturnType<typeof setTimeout> | undefined;
    function searchAfterChange() {
      clearTimeout(searchTimer);
      if (!autoSearch.value) return;
      // number of requests is limited by trade site
      searchTimer = setTimeout(() => {
        doSearch.value = true;
      }, 1000);
    }
    onUnmounted(() => {
      clearTimeout(searchTimer);
    });

    // TradeListing.vue OR TradeBulk.vue
    const tradeService = ref<{ execSearch(): void } | null>(null);
    // FiltersBlock.vue
    const filtersComponent = ref<ComponentPublicInstance>(null!);

    watch(
      () => props.item,
      (item, prevItem) => {
        performance.mark("checked-item-item-changed");
        const prevCurrency =
          presets.value != null ? itemFilters.value.trade.currency : null;

        profile.value = "quick";
        presets.value = makePresets(
          item,
          prevItem &&
            item.info.namespace === prevItem.info.namespace &&
            item.info.refName === prevItem.info.refName
            ? prevCurrency
            : widget.value.defaultCurrency,
        );

        clearTimeout(searchTimer);
        if (
          autoSearch.value &&
          !item.isUnidentified &&
          (item.rarity === ItemRarity.Magic || item.rarity === ItemRarity.Rare)
        ) {
          selectKeyStats(itemStats.value);
        }
        doSearch.value = autoSearch.value;

        tradeAPI.value = apiToSatisfySearch(
          props.item,
          itemStats.value,
          itemFilters.value,
        );

        if (tradeAPI.value === "bulk") {
          itemFilters.value.trade.listingType = "online";
        }
        performance.mark("checked-item-switch-item-end");
      },
      { immediate: true, deep: true },
    );

    watch(
      () => [props.item, doSearch.value],
      () => {
        if (doSearch.value === false) return;

        tradeAPI.value = apiToSatisfySearch(
          props.item,
          itemStats.value,
          itemFilters.value,
        );

        // NOTE: child `trade-xxx` component renders/receives props on nextTick
        nextTick(() => {
          if (
            tradeService.value &&
            (tradeAPI.value === "trade" || widget.value.bulkApi)
          ) {
            tradeService.value.execSearch();
          }
        });
      },
      { deep: false, immediate: true },
    );

    watch(
      () => [props.item, doSearch.value, itemStats.value, itemFilters.value],
      (curr, prev) => {
        const cItem = curr[0];
        const pItem = prev[0];
        const cIntaracted = curr[1];
        const pIntaracted = prev[1];

        if (cItem === pItem && cIntaracted === true && pIntaracted === true) {
          // results are outdated, search again as soon as user is done
          doSearch.value = false;
          searchAfterChange();
        } else if (cItem === pItem && !cIntaracted && !pIntaracted) {
          searchAfterChange();
        }
      },
      { deep: true },
    );

    watch(
      () => [props.item, JSON.stringify(itemFilters.value.trade)],
      (curr, prev) => {
        const cItem = curr[0];
        const pItem = prev[0];
        const cTrade = curr[1];
        const pTrade = prev[1];

        if (cItem === pItem && cTrade !== pTrade) {
          nextTick(() => {
            doSearch.value = true;
          });
        }
      },
      { deep: false },
    );

    const noUniqueSelection = computed(() => {
      return !(
        props.item.rarity === ItemRarity.Unique &&
        props.item.isUnidentified &&
        props.item.info.unique == null
      );
    });

    function handleSearchMouseenter(e: MouseEvent) {
      if (
        (filtersComponent.value.$el as HTMLElement).contains(
          e.relatedTarget as HTMLElement,
        )
      ) {
        doSearch.value = true;

        if (document.activeElement instanceof HTMLElement) {
          document.activeElement.blur();
        }
      }
    }

    const showSupportLinks = ref(false);
    const showTip = ref(0);
    watch(
      () => [props.item, doSearch.value],
      ([cItem, cInteracted], [pItem]) => {
        if (
          _showSupportLinksCounter >= 13 &&
          (!cInteracted || tradeAPI.value === "bulk")
        ) {
          showSupportLinks.value = true;
          _showSupportLinksCounter = 0;
        } else {
          showSupportLinks.value = false;
          if (
            AppConfig().tipsFrequency !== TipsFrequency.Never &&
            (AppConfig().tipsFrequency === TipsFrequency.Always ||
              _showTipCounter >=
                TIP_FREQUENCY_MAP[AppConfig().tipsFrequency]) &&
            !cInteracted
          ) {
            _showTipCounter = 0;
            showTip.value = randomTip();
          } else {
            showTip.value = 0;
            if (cItem !== pItem) {
              _showTipCounter += 1;
            }
          }

          if (cItem !== pItem) {
            _showSupportLinksCounter += 1;
          }
        }
      },
    );

    watch(
      () => itemFilters.value.itemEditorSelection,
      (val) => {
        ctx.emit("item-editor-selection", val);
      },
      { deep: true },
    );

    const { t } = useI18n();

    return {
      t,
      itemFilters,
      itemStats,
      doSearch,
      profile,
      broadRange,
      setProfile,
      handleNoResults,
      autoSearch,
      tradeAPI,
      tradeService,
      filtersComponent,
      showTip,
      noUniqueSelection,
      handleSearchMouseenter,
      showSupportLinks,
      presets: computed(() =>
        presets.value.presets.map((preset) => ({
          id: preset.id,
          active: preset.id === presets.value.active,
        })),
      ),
      selectPreset(id: string) {
        presets.value.active = id;
      },
      makeTradeLink() {
        return `https://${getTradeEndpoint()}/trade2/search/poe2/${itemFilters.value.trade.league}?q=${JSON.stringify(createTradeRequest(itemFilters.value, itemStats.value, props.item))}`;
      },
      showItemCheck: computed(() => widget.value.showItemCheck),
    };
  },
});
</script>
