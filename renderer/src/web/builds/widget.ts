import type { Anchor, Widget } from "@/web/overlay/widgets";

export const BUILD_GUIDES_TARGET = "build-guides";
export const BUILD_GUIDES_HOME = "https://maxroll.gg/poe2/build-guides";
/** Main process accepts downloads only from this session */
export const BUILD_GUIDES_PARTITION = "persist:maxroll";

export interface BuildGuidesWidget extends Widget {
  anchor: Anchor;
  toggleKey: string | null;
  /** Percents of the window */
  width: number;
  height: number;
  lastUrl: string;
}

export function isGuideUrl(url: string) {
  try {
    const { protocol, hostname } = new URL(url);
    return (
      protocol === "https:" &&
      (hostname === "maxroll.gg" || hostname.endsWith(".maxroll.gg"))
    );
  } catch {
    return false;
  }
}
