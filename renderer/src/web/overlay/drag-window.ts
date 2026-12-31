import type { Anchor } from "./interfaces";

const DRAG_THRESHOLD_PX = 5;

/** These need the mouse for themselves */
const NOT_DRAGGABLE = [
  "input",
  "textarea",
  "select",
  "label",
  "a",
  "webview",
  "[contenteditable]",
  "[data-tippy-root]",
  "[data-qa=drag-handle]",
  "[data-no-drag]",
].join(",");

/** Limits movement, so that the window doesn't leave the screen. */
export function limitMovement(
  delta: number,
  start: number,
  end: number,
  size: number,
) {
  return Math.min(
    Math.max(delta, Math.min(-start, 0)),
    Math.max(size - end, 0),
  );
}

export interface DragOptions {
  anchor: Anchor;
  /** The window can also be grabbed by its buttons, they still can be clicked */
  byButtons: boolean;
  onStart: () => void;
  onEnd: () => void;
}

export function startDrag(
  box: HTMLElement,
  start: MouseEvent,
  { anchor, byButtons, onStart, onEnd }: DragOptions,
) {
  const target = start.target as Element;
  if (start.button !== 0 || target.closest(NOT_DRAGGABLE)) return;
  if (!byButtons && target.closest("button")) return;
  // scrollbar
  if (
    start.offsetX > target.clientWidth + target.clientLeft &&
    target.scrollHeight > target.clientHeight
  ) {
    return;
  }

  const rect = box.getBoundingClientRect();
  const { x, y } = anchor;
  let isDragging = false;

  function move(e: MouseEvent) {
    const dx = e.clientX - start.clientX;
    const dy = e.clientY - start.clientY;
    if (!isDragging) {
      if (Math.hypot(dx, dy) < DRAG_THRESHOLD_PX) return;
      isDragging = true;
      onStart();
    }
    e.preventDefault();
    window.getSelection()?.removeAllRanges();
    const { innerWidth, innerHeight } = window;
    anchor.x =
      x +
      (limitMovement(dx, rect.left, rect.right, innerWidth) / innerWidth) * 100;
    anchor.y =
      y +
      (limitMovement(dy, rect.top, rect.bottom, innerHeight) / innerHeight) *
        100;
  }
  function end() {
    document.removeEventListener("mousemove", move);
    document.removeEventListener("mouseup", end);
    if (!isDragging) return;
    // button under the cursor should not be pressed
    window.addEventListener("click", preventClick, true);
    setTimeout(() => {
      window.removeEventListener("click", preventClick, true);
    }, 0);
    onEnd();
  }
  document.addEventListener("mousemove", move);
  document.addEventListener("mouseup", end);
}

function preventClick(e: MouseEvent) {
  e.stopPropagation();
  e.preventDefault();
}
