<template>
  <div
    id="overlay-window"
    class="relative h-full w-full overflow-hidden"
    :style="{ '--game-panel': poePanelWidth.toFixed(4) + 'px' }"
  >
    <!-- <div style="border: 4px solid red; top: 0; left: 0; height: 100%; width: 100%; position: absolute;"></div> -->
    <div
      style="top: 0; left: 0; height: 100%; width: 100%; position: absolute"
      :style="{ background: overlayBackground }"
      @click="handleBackgroundClick"
    ></div>
    <template v-for="widget of widgets" :key="widget.wmId">
      <component
        v-show="isVisible(widget.wmId)"
        :config="widget"
        :id="`widget-${widget.wmId}`"
        :is="registry.getWidgetComponent(widget.wmType)"
      />
    </template>
    <pre
      v-if="showLogs"
      class="widget-default-style mx-auto mt-6 overflow-hidden p-4"
      style="
        max-width: 38rem;
        z-index: 999;
        position: absolute;
        left: 0;
        right: 0;
      "
      >{{ logs }}</pre>
    <loading-animation />
    <div
      v-if="showEditingNotification"
      class="widget-default-style mx-auto mt-6 bg-blue-600 p-6 text-center text-base"
      style="
        min-width: 30rem;
        z-index: 998;
        width: fit-content;
        position: absolute;
        left: 0;
        right: 0;
      "
    >
      <i18n-t keypath="reopen_settings">
        <span class="rounded bg-blue-800 px-1">{{ overlayKey }}</span>
      </i18n-t>
    </div>
    <!-- <template v-if="isDev">
      <dev-widget text="DEV" />
    </template> -->
    <!-- <div v-show="!gameFocused && !active">
      <div style="right: 24px; bottom: 24px; position: absolute;" class="bg-red-500 p-2 rounded">Game window is not active</div>
    </div> -->
  </div>
</template>

<script lang="ts">
import {
  defineComponent,
  provide,
  shallowRef,
  watch,
  readonly,
  computed,
  onMounted,
  nextTick,
} from "vue";
import { useI18n } from "vue-i18n";
import { Host } from "@/web/background/IPC";
import { Widget, WidgetManager } from "./interfaces";
import { registry } from "./widget-registry.js";
import {
  AppConfig,
  saveConfig,
  pushHostConfig,
  updateConfig,
  type Config,
} from "@/web/Config";
import { applyChanges } from "@/web/settings/apply-changes";
import { useInteractiveAreas } from "./interactive-areas";
import { useKeyboardFocus } from "./keyboard-focus";
import LoadingAnimation from "./LoadingAnimation.vue";
// ---
import { usePoeninja } from "@/web/background/Prices";
import { useLeagues } from "@/web/background/Leagues";
import { useClientLog } from "@/web/client-log/client-log";
import DevWidget from "./DevWidget.vue";

type WMID = Widget["wmId"];

export default defineComponent({
  components: {
    LoadingAnimation,
    DevWidget,
  },
  setup() {
    usePoeninja();
    useLeagues().load();
    const { handleLine } = useClientLog();

    const active = shallowRef(!Host.isElectron);
    const gameFocused = shallowRef(false);
    // game keeps the keyboard while the overlay is open
    const isPlaying = shallowRef(false);
    // opened only for a price check, other windows should not appear
    const isTransient = shallowRef(false);
    const hideUI = shallowRef(false);
    const showEditingNotification = shallowRef(false);

    watch(active, (active) => {
      if (active) {
        showEditingNotification.value = false;
      }
    });

    const widgets = computed<Widget[]>({
      get() {
        return AppConfig().widgets;
      },
      set(value) {
        AppConfig().widgets = value;
      },
    });

    window.addEventListener("blur", () => {
      nextTick(() => {
        saveConfig();
      });
    });
    window.addEventListener("focus", () => {
      Host.sendEvent({
        name: "CLIENT->MAIN::used-recently",
        payload: { isOverlay: Host.isElectron },
      });
    });

    Host.onEvent("MAIN->CLIENT::apply-settings", ({ base, edited }) => {
      updateConfig(
        applyChanges<Config>(JSON.parse(base), JSON.parse(edited), AppConfig()),
      );
      saveConfig({ force: true });
      pushHostConfig();
    });
    Host.onEvent("MAIN->CLIENT::config-changed", () => {
      const widget = topmostOrExclusiveWidget.value;
      if (widget.wmType === "settings") {
        hide(widget.wmId);
      }
    });

    Host.onEvent("MAIN->OVERLAY::focus-change", (state) => {
      const wasActive = active.value;
      active.value = state.overlay;
      gameFocused.value = state.game;
      isPlaying.value = state.playing;
      isTransient.value = state.overlay && state.transient;

      if (state.playing && wasActive && !state.overlay) {
        // window has never been focused, so there will be no `blur`
        nextTick(() => {
          saveConfig();
        });
      }
      nextTick(closeIfEmpty);

      if (active.value === false) {
        for (const w of widgets.value) {
          if (w.wmFlags.includes("hide-on-blur")) {
            hide(w.wmId);
          }
        }
      } else {
        for (const w of widgets.value) {
          if (w.wmFlags.includes("hide-on-focus")) {
            hide(w.wmId);
          }
        }
      }
    });
    Host.onEvent("MAIN->OVERLAY::hide-exclusive-widget", () => {
      if (!isPlaying.value) return;
      for (const w of widgets.value) {
        if (w.wmFlags.includes("hide-on-blur")) {
          hide(w.wmId);
        }
      }
    });
    Host.onEvent("MAIN->OVERLAY::visibility", (e) => {
      hideUI.value = !e.isVisible;
    });

    const lineQueue: string[] = [];
    let processing = false;
    Host.onEvent("MAIN->CLIENT::game-log", (e) => {
      lineQueue.push(...e.lines);
      processQueue();
    });
    function processQueue() {
      if (processing) return;
      processing = true;
      while (lineQueue.length) {
        handleLine(lineQueue.shift()!);
      }
      processing = false;
    }

    onMounted(() => {
      nextTick(() => {
        Host.sendEvent({
          name: "CLIENT->MAIN::used-recently",
          payload: { isOverlay: Host.isElectron },
        });
        pushHostConfig();
      });
    });

    const size = (() => {
      const size = shallowRef({
        width: window.innerWidth,
        height: window.innerHeight,
      });
      window.addEventListener("resize", () => {
        size.value = {
          width: window.innerWidth,
          height: window.innerHeight,
        };
      });
      return readonly(size);
    })();

    function show(wmId: WMID) {
      bringToTop(wmId);
      const topmostWidget = topmostOrExclusiveWidget.value;
      if (topmostWidget.wmZorder === "exclusive") {
        hide(topmostWidget.wmId);
      }
      widgets.value.find((_) => _.wmId === wmId)!.wmWants = "show";
    }

    function hide(wmId: WMID) {
      widgets.value.find((_) => _.wmId === wmId)!.wmWants = "hide";
    }

    /** Opens the overlay too, when it's necessary. */
    function openTool(wmId: WMID) {
      if (isPlaying.value && (!active.value || isTransient.value)) {
        // show only this one, not everything that was open the last time
        for (const w of widgets.value) {
          if (
            w.wmId !== wmId &&
            w.wmType !== "menu" &&
            w.wmFlags.includes("invisible-on-blur")
          ) {
            hide(w.wmId);
          }
        }
        active.value = true;
        isTransient.value = false;
      }
      show(wmId);
      Host.sendEvent({ name: "OVERLAY->MAIN::open", payload: undefined });
    }

    function closeWindow(wmId: WMID) {
      hide(wmId);
      if (!isPlaying.value) closeOverlay();
    }

    function closeOverlay() {
      Host.sendEvent({
        name: "OVERLAY->MAIN::focus-game",
        payload: undefined,
      });
    }

    function closeIfEmpty() {
      if (!active.value || !isTransient.value) return;
      const isEmpty = !widgets.value.some(
        (w) => w.wmWants === "show" && isTransientWidget(w),
      );
      if (isEmpty) closeOverlay();
    }

    function remove(wmId: WMID) {
      widgets.value = widgets.value.filter((_) => _.wmId !== wmId);
    }

    function setFlag(
      wmId: WMID,
      flag: Widget["wmFlags"][number],
      state: boolean,
    ) {
      const widget = AppConfig().widgets.find((_) => _.wmId === wmId)!;
      const hasFlag = widget.wmFlags.includes(flag);
      if (state === false && hasFlag === true) {
        widget.wmFlags = widget.wmFlags.filter((_) => _ !== flag);
        return true;
      }
      if (state === true && hasFlag === false) {
        widget.wmFlags.push(flag);
        return true;
      }
      return false;
    }

    function bringToTop(wmId: WMID) {
      if (wmId === topmostWidget.value.wmId) return;

      const widget = AppConfig().widgets.find((_) => _.wmId === wmId)!;
      if (widget.wmZorder !== "exclusive") {
        widget.wmZorder = (topmostWidget.value.wmZorder as number) + 1;
      }
    }

    function create(wmType: Widget["wmType"]) {
      AppConfig().widgets.push({
        wmId: Math.max(0, ...AppConfig().widgets.map((_) => _.wmId)) + 1,
        wmType,
        wmTitle: "",
        wmWants: "hide",
        wmZorder: null,
        wmFlags: ["uninitialized"],
      });
    }

    function isTransientWidget(w: Widget) {
      return (
        w.wmFlags.includes("hide-on-blur") || w.wmFlags.includes("has-browser")
      );
    }

    function isShownNow(w: Widget) {
      if (isPlaying.value && w.wmType === "menu") {
        return AppConfig().dockInGame || (active.value && !isTransient.value);
      }
      if (!w.wmFlags.includes("invisible-on-blur")) return true;
      return active.value && (!isTransient.value || isTransientWidget(w));
    }

    const visibilityState = computed(() => {
      let showExclusive = AppConfig().widgets.find(
        (w) => w.wmZorder === "exclusive" && w.wmWants === "show",
      );
      if (showExclusive && !isShownNow(showExclusive)) {
        showExclusive = undefined;
      }

      return AppConfig().widgets.map((w) => ({
        wmId: w.wmId,
        isVisible: hideUI.value
          ? active.value &&
            w.wmWants === "show" &&
            w.wmFlags.includes("ignore-ui-visibility")
          : !isShownNow(w)
            ? false
            : showExclusive
              ? w === showExclusive ||
                // keep the dock, unless it's a large window
                (isPlaying.value &&
                  w.wmType === "menu" &&
                  isTransientWidget(showExclusive))
              : w.wmWants === "show",
      }));
    });

    watch(
      () =>
        widgets.value.some((w) => w.wmWants === "show" && isTransientWidget(w)),
      () => {
        nextTick(closeIfEmpty);
      },
    );

    useInteractiveAreas(() => isPlaying.value && active.value);
    useKeyboardFocus(() => isPlaying.value);

    const isOverlayVisible = computed(() => {
      if (!Host.isElectron) return true;
      if (active.value) return true;
      if (showEditingNotification.value) return true;
      if (AppConfig().logKeys) return true;

      return visibilityState.value.some((w) => w.isVisible);
    });

    watch(
      isOverlayVisible,
      (curr, prev) => {
        if (curr === prev) return;

        Host.sendEvent({
          name: "OVERLAY->MAIN::render-state",
          payload: { shouldShow: curr },
        });
      },
      { immediate: true },
    );

    const topmostWidget = computed<Widget>(() => {
      // guaranteed to always exist because of the 'widget-menu'
      return AppConfig()
        .widgets.filter((w) => w.wmZorder !== "exclusive" && w.wmZorder != null)
        .sort((a, b) => (b.wmZorder as number) - (a.wmZorder as number))[0];
    });

    const topmostOrExclusiveWidget = computed<Widget>(() => {
      const showExclusive = AppConfig().widgets.find(
        (w) => w.wmZorder === "exclusive" && w.wmWants === "show",
      );

      return showExclusive || topmostWidget.value;
    });

    watch(
      topmostOrExclusiveWidget,
      (widget, wasWidget) => {
        showEditingNotification.value = widget.wmType === "settings";
        // TODO: hack, should find a better way to save config
        if (
          wasWidget &&
          wasWidget.wmZorder === "exclusive" &&
          wasWidget.wmType !== "settings"
        ) {
          saveConfig();
        }
      },
      { immediate: false },
    );

    const poePanelWidth = computed(() => {
      if (!Host.isElectron) return 0;
      // sidebar is 986px at Wx1600H
      const ratio = 986 / 1600;
      return size.value.height * ratio;
    });

    provide<WidgetManager>("wm", {
      poePanelWidth,
      size,
      active,
      isPlaying,
      widgets: computed(() => AppConfig().widgets),
      show,
      hide,
      openTool,
      closeWindow,
      closeOverlay,
      remove,
      bringToTop,
      create,
      setFlag,
    });

    function handleBackgroundClick() {
      if (AppConfig().overlayAlwaysClose) {
        Host.sendEvent({
          name: "OVERLAY->MAIN::focus-game",
          payload: undefined,
        });
      } else if (!Host.isElectron) {
        const widget = topmostOrExclusiveWidget.value;
        if (widget.wmZorder === "exclusive") {
          hide(widget.wmId);
        }
      } else if (AppConfig().overlayBackgroundClose) {
        Host.sendEvent({
          name: "OVERLAY->MAIN::focus-game",
          payload: undefined,
        });
      }
    }

    const overlayBackground = computed<string | undefined>(() => {
      if (!active.value || isPlaying.value) return undefined;
      return AppConfig().overlayBackground;
    });

    function isVisible(wmId: Widget["wmId"]): boolean {
      return visibilityState.value.find((_) => _.wmId === wmId)!.isVisible;
    }

    document.addEventListener("click", (e) => {
      if (e.target instanceof HTMLInputElement && e.target.type === "file") {
        showEditingNotification.value = true;
      }
    });

    function sliceLastLines(text: string, numLines: number) {
      let lfIndex = text.length - 1;
      for (let i = 0; i < numLines; i++) {
        lfIndex = text.lastIndexOf("\n", lfIndex - 1);
        if (lfIndex === -1) return text;
      }
      return text.slice(lfIndex + 1);
    }

    const { t } = useI18n();

    return {
      t,
      poePanelWidth,
      overlayBackground,
      widgets: computed(() => AppConfig().widgets),
      handleBackgroundClick,
      isVisible,
      overlayKey: computed(() => AppConfig().overlayKey),
      get showLogs() {
        return !active.value && AppConfig().logKeys;
      },
      logs: computed(() => sliceLastLines(Host.logs.value, 11)),
      showEditingNotification: computed(
        () => !active.value && showEditingNotification.value,
      ),
      registry,
      isDev: import.meta.env.DEV,
    };
  },
});
</script>
