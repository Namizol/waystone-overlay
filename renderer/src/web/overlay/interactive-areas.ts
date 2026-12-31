import { onBeforeUnmount, onMounted } from "vue";
import { Host } from "@/web/background/IPC";

const POLL_INTERVAL_MS = 100;
/**
 * `data-overlay-area="game"` - clickable even when the overlay is closed,
 * otherwise it is clickable only while the overlay is open.
 */
const ALWAYS = "[data-overlay-area=game]";
const WHILE_OPEN = "[data-overlay-area], [data-tippy-root]";

export interface Area {
  x: number;
  y: number;
  width: number;
  height: number;
}

export function findInteractiveAreas(
  root: ParentNode,
  isOpen: boolean,
): Area[] {
  const areas: Area[] = [];
  const add = (el: Element) => {
    // hidden elements have empty rect
    const { x, y, width, height } = el.getBoundingClientRect();
    if (width && height) areas.push({ x, y, width, height });
  };

  if (isOpen) {
    root.querySelectorAll(WHILE_OPEN).forEach(add);
  } else {
    for (const el of root.querySelectorAll(ALWAYS)) {
      add(el);
      el.querySelectorAll("[data-tippy-root]").forEach(add);
    }
  }
  return areas;
}

/**
 * Keeps the Host informed about positions of windows, everything outside of
 * them belongs to the game.
 */
export function useInteractiveAreas(isOpen: () => boolean) {
  let lastSent = "[]";
  let frameId = 0;

  // Position depends on the anchor, content, font size, window size and
  // visibility of parents. Reading it is cheap compared to tracking those.
  function update() {
    const areas = findInteractiveAreas(document, isOpen()).map((area) => ({
      ...area,
      x: window.screenX + area.x,
      y: window.screenY + area.y,
    }));
    const key = JSON.stringify(areas);
    if (key === lastSent) return;
    lastSent = key;
    Host.sendEvent({
      name: "OVERLAY->MAIN::interactive-areas",
      payload: { areas },
    });
  }

  // menus that appear on hover should be reachable immediately
  function updateSoon() {
    cancelAnimationFrame(frameId);
    frameId = requestAnimationFrame(update);
  }

  let timerId: ReturnType<typeof setInterval> | undefined;
  onMounted(() => {
    if (!Host.isElectron) return;
    timerId = setInterval(update, POLL_INTERVAL_MS);
    document.addEventListener("pointerover", updateSoon);
  });
  onBeforeUnmount(() => {
    clearInterval(timerId);
    cancelAnimationFrame(frameId);
    document.removeEventListener("pointerover", updateSoon);
  });
}
