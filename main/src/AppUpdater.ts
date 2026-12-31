import { autoUpdater } from "electron-updater";
import type { ServerEvents } from "./server";
import type { Logger } from "./RemoteLogger";
import type { UpdateInfo } from "../../ipc/types";

/**
 * Installs updates from GitHub releases. Repository is set by `publish` in
 * electron-builder.yml, which is included in the build as app-update.yml
 */

const CHECK_INTERVAL_MS = 4 * 60 * 60 * 1000;
const RETRY_INTERVAL_MS = 15 * 60 * 1000;

export class AppUpdater {
  private _retryTimer: NodeJS.Timeout | undefined;
  private _checkedAtStartup = false;
  private _info: UpdateInfo = { state: "initial" };

  public readonly noAutoUpdatesReason: Extract<
    UpdateInfo,
    { state: "update-available" }
  >["noDownloadReason"] = null;

  get info() {
    return this._info;
  }

  set info(info: UpdateInfo) {
    this._info = info;
    this.server.sendEventTo("broadcast", {
      name: "MAIN->CLIENT::updater-state",
      payload: info,
    });
  }

  constructor(
    private server: ServerEvents,
    private logger: Logger,
  ) {
    setInterval(this.check, CHECK_INTERVAL_MS);

    this.server.onEventAnyClient("CLIENT->MAIN::user-action", ({ action }) => {
      if (action === "check-for-update") {
        this.check();
      } else if (action === "update-and-restart") {
        autoUpdater.quitAndInstall(false);
      }
    });

    // https://www.electron.build/configuration/nsis.html#portable
    autoUpdater.autoDownload = !process.env.PORTABLE_EXECUTABLE_DIR;

    if (!autoUpdater.autoDownload || process.platform === "darwin") {
      this.noAutoUpdatesReason = "not-supported";
    } else if (process.argv.includes("--no-updates")) {
      autoUpdater.autoDownload = false;
      this.noAutoUpdatesReason = "disabled-by-flag";
    }

    autoUpdater.on("checking-for-update", () => {
      this.info = { state: "checking-for-update" };
    });
    autoUpdater.on("update-available", (info: { version: string }) => {
      this.info = {
        state: "update-available",
        version: info.version,
        noDownloadReason: this.noAutoUpdatesReason,
      };
    });
    autoUpdater.on("update-not-available", () => {
      this.info = { state: "update-not-available", checkedAt: Date.now() };
    });
    autoUpdater.on("error", (err) => {
      this.logger.write(`error [AppUpdater] ${err.message.split("\n", 1)[0]}`);
      this.info = { state: "error", checkedAt: Date.now() };
      clearTimeout(this._retryTimer);
      this._retryTimer = setTimeout(this.check, RETRY_INTERVAL_MS);
    });
    autoUpdater.on("update-downloaded", (info: { version: string }) => {
      this.info = { state: "update-downloaded", version: info.version };
    });
    autoUpdater.on("download-progress", ({ percent }) => {
      const progress = Math.floor(percent);
      if (
        this._info.state === "update-available" &&
        this._info.progress !== progress
      ) {
        this.info = { ...this._info, progress };
      }
    });
  }

  checkAtStartup() {
    if (!this._checkedAtStartup) {
      this._checkedAtStartup = true;
      this.check();
    }
  }

  private check = async () => {
    clearTimeout(this._retryTimer);
    try {
      await autoUpdater.checkForUpdates();
    } catch {
      // handled by event
    }
  };
}
