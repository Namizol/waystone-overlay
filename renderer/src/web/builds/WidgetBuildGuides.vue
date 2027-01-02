<template>
  <Widget
    :config="config"
    move-handles="corners"
    :removable="false"
    :inline-edit="false"
    v-slot="{ isMoving }"
  >
    <div
      class="widget-default-style relative flex flex-col text-gray-400"
      :style="{
        width: `${config.width}vw`,
        height: `${config.height}vh`,
      }"
    >
      <div class="flex items-center gap-1 p-1">
        <button
          v-for="{ id, icon, action } of BUTTONS"
          :key="id"
          class="rounded px-2 py-1 leading-none hover:bg-gray-700 hover:text-gray-100"
          :title="t(`:${id}`)"
          @click="action"
        >
          <i class="fas" :class="icon" />
        </button>
        <button
          v-for="item of GUIDE_SITES"
          :key="item.id"
          class="rounded px-2 py-1 leading-none"
          :class="
            item.id === site.id
              ? 'bg-gray-700 text-gray-100'
              : 'hover:bg-gray-700 hover:text-gray-100'
          "
          @click="openSite(item)"
        >
          {{ item.name }}
        </button>
        <span class="truncate px-1">{{ title || t(":name") }}</span>
        <button
          class="ml-auto rounded px-2 py-1 leading-none hover:bg-gray-700 hover:text-gray-100"
          :title="t(':open_folder')"
          @click="openFolder"
        >
          <i class="fas fa-folder-open" />
        </button>
        <button
          class="rounded px-2 py-1 leading-none hover:bg-red-500 hover:text-red-200"
          @click="wm.hide(config.wmId)"
        >
          <i class="fas fa-times" />
        </button>
      </div>
      <div
        v-if="notice"
        class="px-2 py-1 text-gray-100"
        :class="notice.isError ? 'bg-red-800' : 'bg-green-800'"
      >
        {{ notice.text }}
      </div>
      <webview
        v-if="wasShown"
        ref="webview"
        class="min-h-0 flex-1 bg-gray-800"
        :class="{ 'pointer-events-none': isMoving || isResizing }"
        :partition="BUILD_GUIDES_PARTITION"
        :src="startUrl"
      />
      <div
        :class="$style.resizer"
        data-no-drag
        :style="{
          [config.anchor.pos.endsWith('r') ? 'left' : 'right']: 0,
          [config.anchor.pos.startsWith('b') ? 'top' : 'bottom']: 0,
        }"
        @mousedown.prevent="startResize"
      />
    </div>
  </Widget>
</template>

<script lang="ts">
import type { WidgetSpec } from "../overlay/interfaces";
import {
  BUILD_GUIDES_PARTITION,
  BUILD_GUIDES_TARGET,
  findGuideSite,
  GUIDE_SITES,
  type BuildGuidesWidget,
  type GuideSite,
} from "./widget";

export default {
  widget: {
    type: "build-guides",
    instances: "single",
    initInstance: (): BuildGuidesWidget => {
      return {
        wmId: 0,
        wmType: "build-guides",
        wmTitle: "{icon=fa-sitemap}",
        wmWants: "hide",
        wmZorder: null,
        wmFlags: ["invisible-on-blur"],
        anchor: {
          pos: "tl",
          x: 5,
          y: 15,
        },
        toggleKey: null,
        width: 40,
        height: 65,
        lastUrl: GUIDE_SITES[0].home,
      };
    },
  } satisfies WidgetSpec,
};
</script>

<script setup lang="ts">
import { inject, onUnmounted, shallowRef, watch } from "vue";
import { Host } from "@/web/background/IPC";
import { useI18nNs } from "@/web/i18n";
import type { WidgetManager } from "../overlay/interfaces";

import Widget from "../overlay/Widget.vue";

/** The part of Electron's `WebviewTag` that is used here */
interface Webview extends HTMLElement {
  goBack: () => void;
  canGoBack: () => boolean;
  reload: () => void;
  loadURL: (url: string) => Promise<void>;
  setAudioMuted: (muted: boolean) => void;
}

const NOTICE_DURATION_MS = 8000;

const props = defineProps<{
  config: BuildGuidesWidget;
}>();

const wm = inject<WidgetManager>("wm")!;
const { t } = useI18nNs("build_guides");

const webview = shallowRef<Webview | null>(null);
const title = shallowRef("");
const isReady = shallowRef(false);
const site = shallowRef<GuideSite>(
  findGuideSite(props.config.lastUrl) ?? GUIDE_SITES[0],
);
const startUrl = findGuideSite(props.config.lastUrl)
  ? props.config.lastUrl
  : site.value.home;

function openUrl(url: string) {
  // rejected when the page redirects
  webview.value?.loadURL(url).catch(() => {});
}

function openSite(newSite: GuideSite) {
  if (newSite.id === site.value.id) return;
  site.value = newSite;
  title.value = "";
  openUrl(props.config.lastUrls?.[newSite.id] ?? newSite.home);
}

const BUTTONS = [
  {
    id: "back",
    icon: "fa-arrow-left",
    action: () => {
      if (isReady.value && webview.value!.canGoBack()) webview.value!.goBack();
    },
  },
  {
    id: "home",
    icon: "fa-home",
    action: () => {
      openUrl(site.value.home);
    },
  },
  {
    id: "reload",
    icon: "fa-redo",
    action: () => {
      if (isReady.value) webview.value!.reload();
    },
  },
];

// don't load anything until it's needed
const wasShown = shallowRef(false);
watch(
  () => props.config.wmWants === "show" && wm.active.value,
  (isShown) => {
    if (isShown) wasShown.value = true;
    if (isReady.value) webview.value!.setAudioMuted(!isShown);
  },
  { immediate: true },
);

watch(webview, (el) => {
  if (!el) return;
  const rememberUrl = (e: Event & { url?: string; isMainFrame?: boolean }) => {
    if (e.isMainFrame === false || !e.url) return;
    const urlSite = findGuideSite(e.url);
    if (!urlSite) return;
    site.value = urlSite;
    props.config.lastUrl = e.url;
    props.config.lastUrls = {
      ...props.config.lastUrls,
      [urlSite.id]: e.url,
    };
  };
  el.addEventListener("dom-ready", () => {
    isReady.value = true;
  });
  el.addEventListener("did-navigate", rememberUrl);
  el.addEventListener("did-navigate-in-page", rememberUrl);
  el.addEventListener("page-title-updated", (e) => {
    title.value = (e as Event & { title: string }).title;
  });
  el.addEventListener("did-fail-load", (e) => {
    const { errorCode, isMainFrame } = e as Event & {
      errorCode: number;
      isMainFrame: boolean;
    };
    const ERR_ABORTED = -3;
    if (isMainFrame && errorCode !== ERR_ABORTED) {
      showNotice(t(":load_failed"), true);
    }
  });
});

const notice = shallowRef<{ text: string; isError: boolean } | null>(null);
let noticeTimer: ReturnType<typeof setTimeout> | undefined;
function showNotice(text: string, isError: boolean) {
  notice.value = { text, isError };
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => {
    notice.value = null;
  }, NOTICE_DURATION_MS);
}

const controllers = [
  Host.onEvent("MAIN->CLIENT::build-file", (e) => {
    showNotice(
      t(`:${e.result}`, [
        e.count ? t(":folder", [e.fileName, e.count]) : e.fileName,
      ]),
      e.result === "not-a-build" || e.result === "failed",
    );
  }),
  Host.onEvent("MAIN->CLIENT::widget-action", (e) => {
    if (e.target !== BUILD_GUIDES_TARGET || !Host.isElectron) return;
    if (wm.active.value && props.config.wmWants === "show") {
      wm.hide(props.config.wmId);
    } else {
      wm.openTool(props.config.wmId);
    }
  }),
];
onUnmounted(() => {
  controllers.forEach((controller) => controller.abort());
  clearTimeout(noticeTimer);
});

function openFolder() {
  Host.sendEvent({
    name: "CLIENT->MAIN::user-action",
    payload: { action: "open-builds-folder" },
  });
}

const isResizing = shallowRef(false);
function startResize(start: MouseEvent) {
  const { config } = props;
  const { width, height } = config;
  // size changes in the opposite direction when anchored to right/bottom
  const signX = config.anchor.pos.endsWith("r") ? -1 : 1;
  const signY = config.anchor.pos.startsWith("b") ? -1 : 1;
  isResizing.value = true;

  function resize(e: MouseEvent) {
    const dx = ((e.clientX - start.clientX) / window.innerWidth) * 100;
    const dy = ((e.clientY - start.clientY) / window.innerHeight) * 100;
    config.width = Math.min(Math.max(width + dx * signX, 20), 95);
    config.height = Math.min(Math.max(height + dy * signY, 25), 95);
  }
  function endResize() {
    isResizing.value = false;
    document.removeEventListener("mousemove", resize);
    document.removeEventListener("mouseup", endResize);
  }
  document.addEventListener("mousemove", resize);
  document.addEventListener("mouseup", endResize);
}
</script>

<style lang="postcss" module>
.resizer {
  @apply bg-gray-500;
  position: absolute;
  width: 0.75rem;
  height: 0.75rem;
  opacity: 0.6;
  cursor: move;

  &:hover {
    opacity: 1;
  }
}
</style>
