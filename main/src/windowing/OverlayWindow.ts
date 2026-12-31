import path from "path";
import { BrowserWindow, dialog, shell, Menu } from "electron";
import {
  OverlayController,
  OVERLAY_WINDOW_OPTS,
} from "electron-overlay-window";
import { uIOhook, UiohookKey } from "uiohook-napi";
import type { ServerEvents } from "../server";
import type { Logger } from "../RemoteLogger";
import type { GameWindow } from "./GameWindow";
import { APP_NAME } from "../../../ipc/app-info";

const TYPING_DURATION_MS = 500;
const ISOLATED_WORLD_ID = 1001;
const IS_TEXT_FIELD_FOCUSED = `(() => {
  let el = document.activeElement;
  while (el?.shadowRoot?.activeElement) el = el.shadowRoot.activeElement;
  if (!el) return false;
  return el.isContentEditable || el.tagName === "TEXTAREA" ||
    (el.tagName === "INPUT" &&
      !/^(button|checkbox|color|file|image|radio|range|reset|submit)$/.test(el.type));
})()`;

export class OverlayWindow {
  public isInteractable = false;
  public wasUsedRecently = true;
  private window?: BrowserWindow;
  private overlayKey: string = "Shift + Space";
  private isOverlayKeyUsed = false;
  private shouldShowOverlay = true;
  private hideOverlayOnBlur = false;
  /** Overlay can be used without taking the keyboard from the game */
  private isPlaying = false;
  private isTransient = false;
  private hasKeyboard = false;
  private isClickThrough = true;
  private ignoreEscapeUntil = 0;

  constructor(
    private server: ServerEvents,
    private logger: Logger,
    private poeWindow: GameWindow,
  ) {
    this.server.onEventAnyClient(
      "OVERLAY->MAIN::focus-game",
      this.assertGameActive,
    );
    this.server.onEventAnyClient("OVERLAY->MAIN::open", () => {
      this.assertOverlayActive();
    });
    this.server.onEventAnyClient("OVERLAY->MAIN::keyboard", (e) => {
      if (e.wanted) this.takeKeyboard();
      else this.releaseKeyboard();
    });
    OverlayController.events.on("focus", () => {
      process.nextTick(this.handleGameFocus);
    });
    uIOhook.on("keydown", (e) => {
      // the game receives this key too
      if (
        e.keycode === UiohookKey.Escape &&
        this.isPlaying &&
        this.poeWindow.isActive &&
        Date.now() > this.ignoreEscapeUntil
      ) {
        this.closeTransient();
      }
    });
    this.poeWindow.on("active-change", this.handlePoeWindowActiveChange);
    this.poeWindow.onAttach(this.handleOverlayAttached);

    this.server.onEventAnyClient("CLIENT->MAIN::used-recently", (e) => {
      this.wasUsedRecently = e.isOverlay;
    });

    if (process.argv.includes("--no-overlay")) return;

    this.server.onEventAnyClient("OVERLAY->MAIN::render-state", (e) => {
      this.shouldShowOverlay = e.shouldShow;
      this.syncWindowVisibility();
    });

    this.window = new BrowserWindow({
      icon: path.join(__dirname, process.env.STATIC!, "icon.png"),
      ...OVERLAY_WINDOW_OPTS,
      width: 800,
      height: 600,
      webPreferences: {
        allowRunningInsecureContent: false,
        webviewTag: true,
        spellcheck: false,
      },
    });

    this.window.setMenu(
      Menu.buildFromTemplate([
        { role: "editMenu" },
        { role: "reload" },
        { role: "toggleDevTools" },
      ]),
    );

    this.window.webContents.on("before-input-event", this.handleExtraCommands);
    this.window.webContents.on(
      "did-attach-webview",
      (_, webviewWebContents) => {
        webviewWebContents.on("before-input-event", this.handleExtraCommands);
        this.trackTextFields(webviewWebContents);
      },
    );

    this.window.webContents.setWindowOpenHandler((details) => {
      shell.openExternal(details.url);
      return { action: "deny" };
    });
  }

  loadAppPage(port: number) {
    const url =
      process.env.VITE_DEV_SERVER_URL || `http://localhost:${port}/index.html`;

    if (!this.window) {
      shell.openExternal(url);
      return;
    }

    if (process.env.VITE_DEV_SERVER_URL) {
      this.window.loadURL(url);
      this.window.webContents.openDevTools({ mode: "detach", activate: false });
    } else {
      this.window.loadURL(url);
    }
  }

  assertOverlayActive = (isTransient = false) => {
    if (this.isPlaying) {
      if (!this.isInteractable) {
        this.isInteractable = true;
        this.isTransient = isTransient;
      } else if (this.isTransient && !isTransient) {
        this.isTransient = false;
      } else {
        return;
      }
      this.sendState();
      this.syncWindowVisibility();
      return;
    }

    if (!this.isInteractable) {
      this.isInteractable = true;

      this.onOverlayActive();

      OverlayController.activateOverlay();
      this.poeWindow.isActive = false;
    }
  };

  assertGameActive = () => {
    if (this.isPlaying) {
      this.releaseKeyboard();
      if (this.isInteractable) {
        this.isInteractable = false;
        this.isTransient = false;
        this.sendState();
        this.syncWindowVisibility();
      }
      return;
    }

    if (this.isInteractable) {
      this.isInteractable = false;
      OverlayController.focusTarget();
      this.poeWindow.isActive = true;

      this.onGameActive();
    }
  };

  /** Accept mouse without taking the keyboard focus from the game. */
  setClickThrough(isClickThrough: boolean) {
    this.isClickThrough = isClickThrough;
    if (this.isInteractable && !this.isPlaying) return;
    this.window?.setIgnoreMouseEvents(isClickThrough);
  }

  /** Before typing into the game. Keeps windows open, if possible. */
  prepareForTyping() {
    this.ignoreEscapeUntil = Date.now() + TYPING_DURATION_MS;
    if (this.isPlaying) {
      this.releaseKeyboard();
    } else {
      this.assertGameActive();
    }
  }

  /** Are our clicks not going to activate the window? */
  get isGameKeepingFocus() {
    return this.isPlaying;
  }

  get isUsable() {
    return this.poeWindow.isActive || this.hasKeyboard;
  }

  private takeKeyboard() {
    if (!this.isPlaying || this.hasKeyboard || !this.poeWindow.isActive) return;

    this.hasKeyboard = true;
    this.window?.setFocusable(true);
    this.window?.setSkipTaskbar(true);
    OverlayController.activateOverlay();
    // only our windows should receive clicks, not the whole screen
    this.setClickThrough(this.isClickThrough);
    this.poeWindow.isActive = false;
  }

  private releaseKeyboard() {
    if (!this.hasKeyboard) return;
    this.hasKeyboard = false;
    OverlayController.focusTarget();
    this.poeWindow.isActive = true;
  }

  private readonly handleGameFocus = () => {
    if (!this.isPlaying) return;
    this.hasKeyboard = false;
    this.setFocusable(false);
    // it's reset by OverlayController
    this.setClickThrough(this.isClickThrough);
  };

  /**
   * Windows activates the next window (not necessarily the game) when style of
   * a visible window is changed, so it has to be hidden for a moment.
   */
  private setFocusable(isFocusable: boolean) {
    if (!this.window || this.window.isFocusable() === isFocusable) return;

    const wasVisible = this.window.isVisible();
    if (wasVisible) this.window.hide();
    this.window.setFocusable(isFocusable);
    this.window.setSkipTaskbar(true);
    if (wasVisible) {
      this.window.showInactive();
      this.window.setAlwaysOnTop(true, "screen-saver");
    }
  }

  private closeTransient() {
    if (!this.isInteractable) return;
    if (this.isTransient) {
      this.assertGameActive();
    } else {
      this.server.sendEventTo("broadcast", {
        name: "MAIN->OVERLAY::hide-exclusive-widget",
        payload: undefined,
      });
    }
  }

  /** A page in <webview> can't tell us that it needs the keyboard. */
  private trackTextFields(webContents: Electron.WebContents) {
    webContents.on("before-mouse-event", (_, mouse) => {
      if (!this.isPlaying || mouse.type !== "mouseUp") return;
      setTimeout(async () => {
        if (webContents.isDestroyed()) return;
        const isTextField = await webContents
          .executeJavaScriptInIsolatedWorld(ISOLATED_WORLD_ID, [
            { code: IS_TEXT_FIELD_FOCUSED },
          ])
          .catch(() => false);
        if (isTextField) {
          this.takeKeyboard();
          webContents.focus();
        } else {
          this.releaseKeyboard();
        }
      }, 50);
    });
  }

  toggleActiveState = () => {
    this.isOverlayKeyUsed = true;
    if (this.isInteractable) {
      this.assertGameActive();
    } else {
      this.assertOverlayActive();
    }
  };

  updateOpts(
    overlayKey: string,
    windowTitle: string,
    hideOverlayOnBlur: boolean,
    playWhileOpen: boolean,
  ) {
    this.overlayKey = overlayKey;
    // other platforms can't accept clicks without activating the window
    const isPlaying = playWhileOpen && process.platform === "win32";
    if (isPlaying !== this.isPlaying) {
      this.assertGameActive();
      this.isPlaying = isPlaying;
      this.setFocusable(!isPlaying);
    }
    this.poeWindow.attach(this.window, windowTitle);
    this.hideOverlayOnBlur = hideOverlayOnBlur;
    this.sendState();
  }

  private handleExtraCommands = (
    event: Electron.Event,
    input: Electron.Input,
  ) => {
    if (input.type !== "keyDown") return;

    let { code, control: ctrlKey, shift: shiftKey, alt: altKey } = input;

    if (code.startsWith("Key")) {
      code = code.slice("Key".length);
    } else if (code.startsWith("Digit")) {
      code = code.slice("Digit".length);
    }

    if (shiftKey && altKey) code = `Shift + Alt + ${code}`;
    else if (ctrlKey && shiftKey) code = `Ctrl + Shift + ${code}`;
    else if (ctrlKey && altKey) code = `Ctrl + Alt + ${code}`;
    else if (altKey) code = `Alt + ${code}`;
    else if (ctrlKey) code = `Ctrl + ${code}`;
    else if (shiftKey) code = `Shift + ${code}`;

    switch (code) {
      case "Escape":
      case "Ctrl + W": {
        event.preventDefault();
        process.nextTick(() => {
          if (this.isPlaying) {
            this.releaseKeyboard();
            this.closeTransient();
          } else {
            this.assertGameActive();
          }
        });
        break;
      }
      case this.overlayKey: {
        event.preventDefault();
        process.nextTick(this.toggleActiveState);
        break;
      }
    }
  };

  private handleOverlayAttached = (hasAccess?: boolean) => {
    if (hasAccess === false) {
      this.logger.write(
        "error [Overlay] PoE2 is running with administrator rights",
      );

      dialog.showErrorBox(
        "PoE2 window - No access",
        // ----------------------
        "Path of Exile 2 is running with administrator rights.\n" +
          "\n" +
          `You need to restart ${APP_NAME} with administrator rights.`,
      );
    } else {
      this.server.sendEventTo("broadcast", {
        name: "MAIN->OVERLAY::overlay-attached",
        payload: undefined,
      });
    }
    this.syncWindowVisibility();
  };

  private handlePoeWindowActiveChange = (isActive: boolean) => {
    if (isActive && this.isInteractable && !this.isPlaying) {
      this.isInteractable = false;
    }
    this.sendState();
    this.syncWindowVisibility();
  };

  private sendState() {
    this.server.sendEventTo("broadcast", {
      name: "MAIN->OVERLAY::focus-change",
      payload: {
        game: this.poeWindow.isActive,
        overlay: this.isInteractable,
        usingHotkey: this.isOverlayKeyUsed,
        playing: this.isPlaying,
        transient: this.isTransient,
      },
    });
    this.isOverlayKeyUsed = false;
  }

  private syncWindowVisibility() {
    if (!this.window || !this.hideOverlayOnBlur) return;

    if (
      (this.isInteractable && !this.isPlaying) ||
      this.hasKeyboard ||
      (this.shouldShowOverlay && this.poeWindow.isActive)
    ) {
      this.showOverlay();
    } else if (this.window.isVisible()) {
      this.window.hide();
    }
  }

  private showOverlay() {
    if (!this.window || this.window.isVisible() || !this.hideOverlayOnBlur)
      return;

    this.window.showInactive();
    this.window.setAlwaysOnTop(true, "screen-saver");
  }

  private onGameActive() {
    this.syncWindowVisibility();
  }

  private onOverlayActive() {
    this.showOverlay();
  }
}
