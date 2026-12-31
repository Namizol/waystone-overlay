import type { ComputedRef, Ref } from "vue";
import type { Widget } from "@/web/overlay/widgets";
export * from "@/web/overlay/widgets";

export interface WidgetManager {
  poePanelWidth: ComputedRef<number>;
  size: Ref<{ width: number; height: number }>;
  active: Ref<boolean>;
  /** game keeps the keyboard while the overlay is open */
  isPlaying: Ref<boolean>;
  widgets: ComputedRef<Widget[]>;
  show: (wmId: number) => void;
  hide: (wmId: number) => void;
  /** opens the overlay too, when it's necessary */
  openTool: (wmId: number) => void;
  /** also closes the overlay, if it was open only for this window */
  closeWindow: (wmId: number) => void;
  closeOverlay: () => void;
  remove: (wmId: number) => void;
  bringToTop: (wmId: number) => void;
  create: (wmType: string) => void;
  setFlag: (wmId: number, flag: string, state: boolean) => void;
}
