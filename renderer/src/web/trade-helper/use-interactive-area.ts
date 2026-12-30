import { onBeforeUnmount, onMounted, type Ref } from "vue";
import { Host } from "@/web/background/IPC";

/**
 * Keeps the Host informed about the position of an element that should be
 * clickable while the game is focused.
 */
export function useInteractiveArea(
  el: Ref<HTMLElement | null>,
  isEnabled: () => boolean,
) {
  const POLL_INTERVAL_MS = 250;
  let lastSent = "null";

  // Position depends on the anchor, content, font size, window size and
  // visibility of the parent. Reading it is cheap compared to tracking those.
  function update() {
    const rect = isEnabled() ? el.value?.getBoundingClientRect() : undefined;
    const area = rect?.width
      ? {
          x: window.screenX + rect.x,
          y: window.screenY + rect.y,
          width: rect.width,
          height: rect.height,
        }
      : null;

    const key = JSON.stringify(area);
    if (key === lastSent) return;
    lastSent = key;
    Host.sendEvent({
      name: "OVERLAY->MAIN::interactive-area",
      payload: { area },
    });
  }

  let timerId: ReturnType<typeof setInterval> | undefined;
  onMounted(() => {
    if (Host.isElectron) timerId = setInterval(update, POLL_INTERVAL_MS);
  });
  onBeforeUnmount(() => {
    clearInterval(timerId);
  });
}
