import type { Anchor, Widget } from "@/web/overlay/widgets";

export interface SessionEntry {
  id: number;
  ts: number;
  source: "trade" | "manual";
  /** English name, or a text from the trade message if it isn't known */
  currency: string;
  /** Negative when spent */
  amount: number;
  note: string;
}

export interface SessionTrackerWidget extends Widget {
  anchor: Anchor;
  toggleKey: string | null;
  /** Time before the last start */
  elapsedMs: number;
  startedAt: number | null;
  entries: SessionEntry[];
  countIncoming: boolean;
  countOutgoing: boolean;
  showInGame: boolean;
}
