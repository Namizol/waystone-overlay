import type { Widget } from "@/web/overlay/widgets";

export type RadialAction =
  | { type: "command"; text: string; send: boolean }
  | { type: "widget"; wmType: string };

export interface RadialItem {
  id: number;
  /** Empty string = name of the tool, or text of the command */
  label: string;
  action: RadialAction;
}

export interface RadialMenuWidget extends Widget {
  hotkey: string | null;
  items: RadialItem[];
}

export const RADIAL_MENU_TARGET = "radial-menu";
export const MAX_RADIAL_ITEMS = 12;

/** Tools that can be opened from the menu, and their translation keys */
export const RADIAL_TOOLS: Record<string, { nameKey: string; icon: string }> = {
  "trade-helper": { nameKey: "trade_helper.name", icon: "fa-handshake" },
  "session-tracker": { nameKey: "session_tracker.name", icon: "fa-coins" },
  "cheat-sheets": { nameKey: "cheat_sheets.name", icon: "fa-book" },
  "build-guides": { nameKey: "build_guides.name", icon: "fa-sitemap" },
  "item-search": { nameKey: "item_search.name", icon: "fa-search" },
  "settings": { nameKey: "radial_menu.settings", icon: "fa-cog" },
};

const COMMAND_ICONS: Record<string, string> = {
  "/hideout": "fa-home",
  "/dnd": "fa-moon",
  "/afk": "fa-mug-hot",
  "/remaining": "fa-skull",
  "/passives": "fa-project-diagram",
  "/invite": "fa-user-plus",
  "/tradewith": "fa-handshake",
  "/kick": "fa-user-slash",
  "/exit": "fa-sign-out-alt",
};

export function itemIcon({ action }: RadialItem) {
  return action.type === "widget"
    ? (RADIAL_TOOLS[action.wmType]?.icon ?? "fa-window-maximize")
    : (COMMAND_ICONS[action.text.split(" ", 1)[0]] ?? "fa-comment");
}
