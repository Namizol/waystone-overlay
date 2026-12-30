import type { Anchor, Widget } from "@/web/overlay/widgets";

export interface CheatSheetNote {
  id: number;
  title: string;
  body: string;
  /** Names of uploaded files */
  images: string[];
}

export interface SavedSearch {
  id: number;
  name: string;
  text: string;
}

export interface CheatSheetsWidget extends Widget {
  anchor: Anchor;
  openKey: string | null;
  notes: CheatSheetNote[];
  savedSearches: SavedSearch[];
}
