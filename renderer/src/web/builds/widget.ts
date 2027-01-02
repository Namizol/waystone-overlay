import type { Anchor, Widget } from "@/web/overlay/widgets";

export const BUILD_GUIDES_TARGET = "build-guides";
export const GUIDE_SITES = [
  {
    id: "maxroll",
    name: "Maxroll",
    domain: "maxroll.gg",
    home: "https://maxroll.gg/poe2/build-guides",
  },
  {
    id: "mobalytics",
    name: "Mobalytics",
    domain: "mobalytics.gg",
    home: "https://mobalytics.gg/poe-2/builds",
  },
];
export type GuideSite = (typeof GUIDE_SITES)[number];
/** Main process accepts downloads only from this session */
export const BUILD_GUIDES_PARTITION = "persist:maxroll";

export interface BuildGuidesWidget extends Widget {
  anchor: Anchor;
  toggleKey: string | null;
  /** Percents of the window */
  width: number;
  height: number;
  lastUrl: string;
  /** Last page of every site, by its id */
  lastUrls?: Record<string, string>;
}

export function findGuideSite(url: string): GuideSite | undefined {
  try {
    const { protocol, hostname } = new URL(url);
    if (protocol !== "https:") return undefined;
    return GUIDE_SITES.find(
      ({ domain }) => hostname === domain || hostname.endsWith(`.${domain}`),
    );
  } catch {
    return undefined;
  }
}
