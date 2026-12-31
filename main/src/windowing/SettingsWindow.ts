import path from "path";
import { BrowserWindow, shell } from "electron";
import { APP_NAME } from "../../../ipc/app-info";

/** Settings in a usual window, available when the game is not running. */
export class SettingsWindow {
  private window?: BrowserWindow;
  private url?: string;

  setPort(port: number) {
    const base =
      process.env.VITE_DEV_SERVER_URL || `http://localhost:${port}/index.html`;
    this.url = `${base}#settings`;
  }

  open = () => {
    if (this.window) {
      if (this.window.isMinimized()) this.window.restore();
      this.window.show();
      this.window.focus();
      return;
    }
    if (!this.url) return;

    const window = new BrowserWindow({
      icon: path.join(__dirname, process.env.STATIC!, "icon.png"),
      title: APP_NAME,
      width: 880,
      height: 680,
      minWidth: 640,
      minHeight: 400,
      backgroundColor: "#1a202c",
      autoHideMenuBar: true,
      show: false,
      webPreferences: { spellcheck: false },
    });
    this.window = window;
    window.removeMenu();
    window.once("ready-to-show", () => {
      window.show();
    });
    window.on("closed", () => {
      this.window = undefined;
    });
    window.webContents.setWindowOpenHandler(({ url }) => {
      if (/^https?:\/\//i.test(url)) shell.openExternal(url);
      return { action: "deny" };
    });
    window.loadURL(this.url).catch(() => {});
  };
}
