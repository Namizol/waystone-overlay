import { onBeforeUnmount, onMounted } from "vue";
import { Host } from "@/web/background/IPC";

const NOT_TEXT_INPUTS = [
  "button",
  "checkbox",
  "color",
  "file",
  "image",
  "radio",
  "range",
  "reset",
  "submit",
];

export function isTextField(el: Element | null): boolean {
  if (el instanceof HTMLTextAreaElement) return true;
  if (el instanceof HTMLInputElement) return !NOT_TEXT_INPUTS.includes(el.type);
  return el instanceof HTMLElement && el.isContentEditable;
}

/**
 * The game keeps the keyboard while the overlay is being used, it's borrowed
 * only for typing. Text fields don't receive `focus` event until then.
 */
export function useKeyboardFocus(isPlaying: () => boolean) {
  function handleClick() {
    // give a chance to handlers that move the focus or remove the field
    setTimeout(() => {
      if (!isPlaying()) return;
      Host.sendEvent({
        name: "OVERLAY->MAIN::keyboard",
        payload: { wanted: isTextField(document.activeElement) },
      });
    }, 0);
  }

  onMounted(() => {
    if (Host.isElectron) document.addEventListener("click", handleClick, true);
  });
  onBeforeUnmount(() => {
    document.removeEventListener("click", handleClick, true);
  });
}
