<template>
  <widget
    :config="config"
    :hideable="false"
    :removable="false"
    move-handles="corners"
    :always-clickable="isPlaying"
    :has-actions="!isPlaying"
    v-slot="{ isEditing }"
  >
    <div
      v-if="isPlaying"
      class="flex items-center gap-1 rounded border border-gray-700 bg-gray-900 p-1 text-base opacity-90 hover:opacity-100"
    >
      <button
        class="w-8 rounded border py-1.5 text-center leading-none text-gray-100"
        :class="
          isOpen
            ? 'border-gray-500 bg-gray-700'
            : 'border-gray-800 bg-gray-800 hover:border-gray-600'
        "
        :title="t(isOpen ? ':close_overlay' : ':open_overlay')"
        @click="toggleOverlay"
      >
        <i class="fas fa-gem" />
      </button>
      <template v-if="!config.collapsed">
        <button
          v-for="widget in widgets"
          :key="widget.wmId"
          class="w-8 whitespace-nowrap rounded border py-1.5 text-center leading-none text-gray-100"
          :class="
            isOpen && widget.wmWants === 'show'
              ? 'border-gray-500 bg-gray-700'
              : 'border-gray-800 bg-gray-800 hover:border-gray-600'
          "
          :title="widget.name"
          @click="toggleTool(widget)"
        >
          <i v-if="widget.icon" class="fas" :class="widget.icon" />
          <template v-else>{{ shortTitle(widget.title!) }}</template>
        </button>
        <ui-popover trigger="click">
          <template #target>
            <button class="rounded px-1.5 py-1 leading-none text-gray-600">
              <i class="fas fa-ellipsis-h" />
            </button>
          </template>
          <template #content>
            <div class="flex flex-col justify-center text-base">
              <textarea
                class="mb-1 block resize-none rounded bg-gray-700 px-2 py-1.5 text-gray-100"
                rows="1"
                spellcheck="false"
                :placeholder="t(':price_check')"
                @input="handleItemPaste"
              ></textarea>
              <div
                class="select-none whitespace-nowrap px-1 text-sm text-gray-600"
              >
                {{ t(":add") }}
              </div>
              <button
                v-for="spec in instantiableWidgets"
                :key="spec.type"
                class="whitespace-nowrap rounded px-1 text-left hover:bg-gray-400"
                @click="createOfType(spec.type)"
              >
                {{ t(spec.trNameKey ?? spec.type) }}
              </button>
            </div>
          </template>
        </ui-popover>
      </template>
      <button
        class="rounded px-1 py-1 leading-none text-gray-600 hover:text-gray-100"
        :title="t(config.collapsed ? ':expand' : ':collapse')"
        @click="toggleCollapsed"
      >
        <i
          class="fas"
          :class="config.collapsed ? 'fa-angle-right' : 'fa-angle-left'"
        />
      </button>
    </div>
    <div v-else class="widget-default-style">
      <div class="flex items-center gap-1 p-1 text-base">
        <template v-for="widget in widgets" :key="widget.wmId">
          <button
            @click="toggle(widget)"
            :class="
              widget.wmWants === 'show' ? 'border-gray-500' : 'border-gray-800'
            "
            class="whitespace-nowrap rounded border bg-gray-800 p-2 leading-none text-gray-100"
          >
            <i
              v-if="widget.icon"
              class="fas align-bottom"
              :class="widget.icon"
            />
            <template v-if="widget.title">{{ widget.title }}</template>
          </button>
        </template>
        <ui-popover>
          <template #target>
            <button class="rounded px-2 py-1 leading-none text-gray-600">
              <i class="fas fa-ellipsis-h"></i>
            </button>
          </template>
          <template #content>
            <div class="flex flex-col justify-center text-base">
              <div
                class="select-none whitespace-nowrap px-1 text-sm text-gray-600"
              >
                {{ t(":add") }}
              </div>
              <button
                v-for="spec in instantiableWidgets"
                :key="spec.type"
                class="whitespace-nowrap rounded px-1 text-left hover:bg-gray-400"
                @click="createOfType(spec.type)"
              >
                {{ t(spec.trNameKey ?? spec.type) }}
              </button>
            </div>
          </template>
        </ui-popover>
      </div>
      <div v-if="isEditing" class="whitespace-nowrap px-2 pb-1 text-gray-100">
        <ui-toggle v-model="config.alwaysShow">{{
          t(":always_show")
        }}</ui-toggle>
      </div>
      <div v-else class="px-1 pb-1">
        <textarea
          class="block resize-none rounded bg-gray-700 px-2 py-1.5"
          rows="1"
          spellcheck="false"
          :placeholder="t(':price_check')"
          @input="handleItemPaste"
        ></textarea>
        <div v-if="priceCheckKey" class="px-1 pt-1 text-gray-400">
          {{ t(":price_check_key", [priceCheckKey]) }}
        </div>
      </div>
    </div>
  </widget>
</template>

<script lang="ts">
import { defineComponent, PropType, computed, inject } from "vue";
import UiToggle from "@/web/ui/UiToggle.vue";
import UiPopover from "@/web/ui/Popover.vue";
import {
  Widget as IWidget,
  WidgetManager,
  WidgetMenu,
  WidgetSpec,
} from "./interfaces";
import { registry } from "./widget-registry";
import type { PriceCheckWidget } from "./widgets";
import { AppConfig, saveConfig } from "@/web/Config";
import { Host } from "@/web/background/IPC";
import Widget from "./Widget.vue";
import { useI18nNs } from "@/web/i18n";

const TOOL_NAMES: Record<string, string> = {
  "settings": "radial_menu.settings",
  "item-search": "item_search.name",
  "trade-helper": "trade_helper.name",
  "session-tracker": "session_tracker.name",
  "cheat-sheets": "cheat_sheets.name",
  "build-guides": "build_guides.name",
};

/** Small enough for the dock, full title is in the tooltip */
function shortTitle(title: string) {
  const words = title.split(/\s+/).filter(Boolean);
  return words.length > 1
    ? words
        .slice(0, 2)
        .map((word) => Array.from(word)[0].toUpperCase())
        .join("")
    : Array.from(title).slice(0, 2).join("");
}

export default defineComponent({
  widget: {
    type: "menu",
    instances: "single",
    initInstance: (): WidgetMenu => {
      return {
        wmId: 0,
        wmType: "menu",
        wmTitle: "",
        wmWants: "show",
        wmZorder: 1,
        wmFlags: ["invisible-on-blur", "menu::skip"],
        anchor: {
          pos: "tl",
          x: 5,
          y: 5,
        },
        alwaysShow: false,
      };
    },
  } satisfies WidgetSpec,
  components: { Widget, UiToggle, UiPopover },
  props: {
    config: {
      type: Object as PropType<WidgetMenu>,
      required: true,
    },
  },
  setup(props) {
    const wm = inject<WidgetManager>("wm")!;

    const widgets = computed(() => {
      return wm.widgets.value
        .filter(
          (widget) =>
            !widget.wmFlags.includes("menu::skip") &&
            (wm.isPlaying.value ||
              props.config.alwaysShow ||
              widget.wmWants === "hide"),
        )
        .map((widget) => {
          const regexMatch = widget.wmTitle.match(
            /^(?:\{icon=(?<icon>[^}]+)\}\s*)?(?<title>.*)$/,
          );
          return {
            wmId: widget.wmId,
            wmWants: widget.wmWants,
            title:
              regexMatch?.groups!.title ||
              (!regexMatch?.groups!.icon ? `#${widget.wmId}` : undefined),
            icon: regexMatch?.groups!.icon,
            name: TOOL_NAMES[widget.wmType]
              ? t(TOOL_NAMES[widget.wmType])
              : regexMatch?.groups!.title,
          };
        });
    });

    const { t } = useI18nNs("widget_menu");

    const priceCheckKey = computed(() => {
      const { hotkey, hotkeyHold } =
        AppConfig<PriceCheckWidget>("price-check")!;
      return hotkey ? `${hotkeyHold} + ${hotkey}` : null;
    });

    return {
      t,
      priceCheckKey,
      widgets,
      instantiableWidgets: computed(() => {
        return registry.widgets
          .filter(({ widget }) => widget.instances === "multi")
          .map(({ widget }) => widget);
      }),
      shortTitle,
      isPlaying: wm.isPlaying,
      isOpen: wm.active,
      createOfType(type: string) {
        wm.create(type);
        // new widgets are not visible until then
        Host.sendEvent({ name: "OVERLAY->MAIN::open", payload: undefined });
      },
      toggleCollapsed() {
        props.config.collapsed = !props.config.collapsed;
        saveConfig();
      },
      toggleOverlay() {
        if (wm.active.value) {
          wm.closeOverlay();
        } else {
          Host.sendEvent({ name: "OVERLAY->MAIN::open", payload: undefined });
        }
      },
      toggleTool(widget: Pick<IWidget, "wmId" | "wmWants">) {
        if (wm.active.value && widget.wmWants === "show") {
          wm.hide(widget.wmId);
        } else {
          wm.openTool(widget.wmId);
        }
      },
      toggle(widget: Pick<IWidget, "wmId" | "wmWants">) {
        if (widget.wmWants === "hide") {
          wm.show(widget.wmId);
        } else {
          wm.hide(widget.wmId);
        }
      },
      handleItemPaste(e: Event) {
        const target = e.target as HTMLInputElement;
        const inputRect = target.getBoundingClientRect();
        Host.selfDispatch({
          name: "MAIN->CLIENT::item-text",
          payload: {
            clipboard: target.value,
            position: {
              x: window.screenX + inputRect.x + inputRect.width / 2,
              y: window.screenY + inputRect.y + inputRect.height / 2,
            },
            focusOverlay: true,
            target: "price-check",
          },
        });
        target.value = "";
      },
    };
  },
});
</script>
