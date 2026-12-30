import type { Anchor, Widget } from "@/web/overlay/widgets";
import type { WhisperLang } from "./whisper-parser";

export interface TradeHelperWidget extends Widget {
  anchor: Anchor;
  /** Empty string = default text in the language of the other player */
  waitMessage: string;
  thanksMessage: string;
  showOutgoing: boolean;
  playSound: boolean;
  /** Allow to click buttons without opening the overlay first */
  clickableInGame: boolean;
  /** 0 = never */
  dismissAfterMinutes: number;
}

export const DEFAULT_MESSAGES: Record<
  "waitMessage" | "thanksMessage",
  Record<WhisperLang, string>
> = {
  waitMessage: {
    en: "One moment please, I'll be right there.",
    de: "Einen Moment bitte, bin gleich da.",
  },
  thanksMessage: {
    en: "Thank you, good luck!",
    de: "Danke, viel Glück!",
  },
};
