import { Rectangle, screen } from "electron";
import { uIOhook, UiohookMouseEvent } from "uiohook-napi";
import type { OverlayWindow } from "./OverlayWindow";
import type { GameWindow } from "./GameWindow";
import type { ServerEvents } from "../server";
import { isPointInsideRect, roundRect } from "./WidgetAreaTracker";

// OverlayController makes the window click-through again when the game regains
// focus, that event arrives slightly after our own state change.
const REFOCUS_GRACE_MS = 150;

/**
 * Makes one area of the overlay clickable while the game is being played,
 * without pressing the overlay key first.
 *
 * Hovering doesn't take the keyboard focus from the game, only a click does.
 * Focus is returned as soon as cursor leaves the area.
 */
export class HoverAreaTracker {
  private area: Rectangle | null = null;
  private isHovering = false;
  private isActivatedByClick = false;
  private ignoreUntil = 0;

  constructor(
    server: ServerEvents,
    private overlay: OverlayWindow,
    private poeWindow: GameWindow,
  ) {
    server.onEventAnyClient("OVERLAY->MAIN::interactive-area", ({ area }) => {
      this.area = area && toPhysicalRect(area);
      if (!this.area) this.release();
    });

    this.poeWindow.on("active-change", (isActive) => {
      if (isActive) {
        this.isHovering = false;
        this.isActivatedByClick = false;
        this.ignoreUntil = Date.now() + REFOCUS_GRACE_MS;
      }
    });

    uIOhook.on("mousemove", this.handleMouseMove);
    uIOhook.on("mousedown", this.handleMouseDown);
  }

  private readonly handleMouseMove = (e: UiohookMouseEvent) => {
    if (!this.area && !this.isHovering) return;
    if (Date.now() < this.ignoreUntil) return;

    // user has opened the overlay on their own
    if (this.overlay.isInteractable && !this.isActivatedByClick) {
      this.isHovering = false;
      return;
    }

    const isInside =
      this.area != null &&
      (this.poeWindow.isActive || this.isActivatedByClick) &&
      isPointInsideRect(e, this.area);

    if (isInside && !this.isHovering) {
      this.isHovering = true;
      this.overlay.setClickThrough(false);
    } else if (!isInside && this.isHovering) {
      this.release();
    }
  };

  private readonly handleMouseDown = () => {
    if (this.isHovering && !this.overlay.isInteractable) {
      this.isActivatedByClick = true;
      this.overlay.assertOverlayActive();
    }
  };

  private release() {
    if (!this.isHovering) return;
    this.isHovering = false;

    if (this.isActivatedByClick) {
      this.isActivatedByClick = false;
      this.overlay.assertGameActive();
    } else {
      this.overlay.setClickThrough(true);
    }
  }
}

function toPhysicalRect(rect: Rectangle): Rectangle {
  if (process.platform === "win32") {
    return screen.dipToScreenRect(null, roundRect(rect));
  }
  if (process.platform === "linux") {
    const { bounds, nativeOrigin, scaleFactor } =
      screen.getDisplayNearestPoint(rect);
    return roundRect({
      x: (rect.x - bounds.x + nativeOrigin.x) * scaleFactor,
      y: (rect.y - bounds.y + nativeOrigin.y) * scaleFactor,
      width: rect.width * scaleFactor,
      height: rect.height * scaleFactor,
    });
  }
  return rect;
}
