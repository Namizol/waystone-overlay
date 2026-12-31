import { Point, Rectangle, screen } from "electron";
import { uIOhook, UiohookMouseEvent } from "uiohook-napi";
import type { OverlayWindow } from "./OverlayWindow";
import type { GameWindow } from "./GameWindow";
import type { ServerEvents } from "../server";
import { isPointInsideRect, roundRect } from "./WidgetAreaTracker";

// OverlayController makes the window click-through again when the game regains
// focus, that event arrives slightly after our own state change.
const REFOCUS_GRACE_MS = 150;

/**
 * Makes some areas of the overlay clickable while the game is being played.
 *
 * Usually the game doesn't lose focus at all (see `playWhileOpen`). Otherwise,
 * a click activates the overlay, and focus is returned as soon as cursor
 * leaves the areas.
 */
export class InteractiveAreas {
  private areas: Rectangle[] = [];
  private cursor: Point = { x: 0, y: 0 };
  private isHovering = false;
  private isActivatedByClick = false;
  private ignoreUntil = 0;
  /** Buttons that are being held, and where they were pressed */
  private pressed = new Set<unknown>();

  constructor(
    server: ServerEvents,
    private overlay: OverlayWindow,
    private poeWindow: GameWindow,
  ) {
    server.onEventAnyClient("OVERLAY->MAIN::interactive-areas", (e) => {
      this.areas = e.areas.map(toPhysicalRect);
      this.update();
    });

    this.poeWindow.on("active-change", (isActive) => {
      this.pressed.clear();
      if (isActive && !this.overlay.isGameKeepingFocus) {
        this.isHovering = false;
        this.isActivatedByClick = false;
        this.ignoreUntil = Date.now() + REFOCUS_GRACE_MS;
      }
    });

    uIOhook.on("mousemove", this.handleMouseMove);
    uIOhook.on("mousedown", this.handleMouseDown);
    uIOhook.on("mouseup", this.handleMouseUp);
  }

  private readonly handleMouseMove = (e: UiohookMouseEvent) => {
    this.cursor = { x: e.x, y: e.y };
    if (!this.areas.length && !this.isHovering) return;
    this.update();
  };

  private update() {
    if (Date.now() < this.ignoreUntil) return;
    // don't interrupt attacks and movement in the game when cursor passes over
    // our windows, nor dragging of our windows when it leaves them
    if (this.pressed.size) return;

    // user has opened the overlay on their own
    if (
      !this.overlay.isGameKeepingFocus &&
      this.overlay.isInteractable &&
      !this.isActivatedByClick
    ) {
      this.isHovering = false;
      return;
    }

    const isInside =
      (this.overlay.isUsable || this.isActivatedByClick) &&
      this.areas.some((area) => isPointInsideRect(this.cursor, area));

    if (isInside && !this.isHovering) {
      this.isHovering = true;
      this.overlay.setClickThrough(false);
    } else if (!isInside && this.isHovering) {
      this.release();
    }
  }

  private readonly handleMouseDown = (e: UiohookMouseEvent) => {
    if (this.overlay.isGameKeepingFocus) {
      this.pressed.add(e.button);
    } else if (this.isHovering && !this.overlay.isInteractable) {
      this.isActivatedByClick = true;
      this.overlay.assertOverlayActive();
    }
  };

  private readonly handleMouseUp = (e: UiohookMouseEvent) => {
    this.pressed.delete(e.button);
    // let the window receive this event first
    setTimeout(() => {
      this.update();
    }, 0);
  };

  private release() {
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
