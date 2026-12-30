import { promises as fs, watchFile, unwatchFile } from "fs";
import path from "path";
import { app } from "electron";
import { newestFile } from "./utils";
import { steamLibraries } from "./steam";
import { ServerEvents } from "../server";
import { Logger } from "../RemoteLogger";
import { FileWriter } from "./FileWriter";

const POSSIBLE_PATH =
  process.platform === "win32"
    ? [
        "C:\\Program Files (x86)\\Grinding Gear Games\\Path of Exile 2\\logs\\Client.txt",
        "C:\\Program Files (x86)\\Steam\\steamapps\\common\\Path of Exile 2\\logs\\Client.txt",
      ]
    : process.platform === "linux"
      ? [
          path.join(
            app.getPath("home"),
            ".wine/drive_c/Program Files (x86)/Grinding Gear Games/Path of Exile 2/logs/Client.txt",
          ),
          path.join(
            app.getPath("home"),
            ".local/share/Steam/steamapps/common/Path of Exile 2/logs/Client.txt",
          ),
        ]
      : process.platform === "darwin"
        ? [
            path.join(
              app.getPath("home"),
              "Library/Caches/com.GGG.PathOfExile/Logs/Client.txt",
            ),
          ]
        : [];

export class GameLogWatcher {
  private _wantedPath: string | null = null;
  get actualPath() {
    return this._state?.path ?? null;
  }

  private _state: {
    offset: number;
    path: string;
    file: fs.FileHandle;
    isReading: boolean;
    readBuff: Buffer;
  } | null = null;

  constructor(
    private server: ServerEvents,
    private logger: Logger,
    private fileWriter: FileWriter,
  ) {
    this.server.onEventAnyClient("CLIENT->MAIN::re-parse-log", async () => {
      if (this._state) {
        // so have file and user set allow client-log to true
        if (!this._state.isReading) {
          this.fileWriter.flushClientLogFile();
          this._state.offset = 0;
          this._state.isReading = true;
          this.readToEOF();
        } else {
          this.logger.write(
            "warn [GameLogWatcher] Asked to re-parse log but currently reading, skipping",
          );
        }
      }
    });
  }

  async restart(logFile: string, readLog: boolean) {
    if (!readLog) {
      this.logger.write("info [GameLogWatcher] disabled");
      // otherwise enabling it again with the same path would be ignored
      this._wantedPath = null;
      if (this._state) {
        unwatchFile(this._state.path);
        await this._state.file.close();
        this._state = null;
      }
      return;
    }

    if (this._wantedPath !== logFile) {
      this._wantedPath = logFile;
      if (this._state) {
        unwatchFile(this._state.path);
        await this._state.file.close();
        this._state = null;
      }
    } else {
      return;
    }

    if (!logFile.length) {
      const libraries = await steamLibraries();
      const guessedPath = await newestFile([
        ...POSSIBLE_PATH,
        ...libraries.map((library) =>
          path.join(
            library,
            "steamapps/common/Path of Exile 2/logs/Client.txt",
          ),
        ),
      ]);
      // settings were changed while we were searching
      if (this._wantedPath !== "") return;
      if (!guessedPath) {
        this.logger.write("error [GameLogWatcher] No log file found");
        return;
      }
      logFile = guessedPath;
    }

    try {
      const file = await fs.open(logFile, "r");
      const stats = await file.stat();
      watchFile(logFile, { interval: 450 }, this.handleFileChange.bind(this));
      this._state = {
        path: logFile,
        file,
        offset: stats.size,
        isReading: false,
        readBuff: Buffer.allocUnsafe(64 * 1024),
      };
      this.logger.write(`info [GameLogWatcher] watching ${logFile}`);
    } catch {
      this.logger.write("error [GameLogWatcher] Failed to watch file.");
    }
  }

  private handleFileChange() {
    if (this._state && !this._state.isReading) {
      this._state.isReading = true;
      this.readToEOF();
    }
  }

  private async readToEOF() {
    if (!this._state) return;

    const state = this._state;
    const { file, readBuff, offset } = state;
    const { bytesRead } = await file.read(readBuff, 0, readBuff.length, offset);

    // Game may be in the middle of writing a line, and a multi-byte character
    // may be cut by the buffer. Leave incomplete line for the next read.
    let completeBytes = readBuff.subarray(0, bytesRead).lastIndexOf(0x0a) + 1;
    if (!completeBytes && bytesRead === readBuff.length) {
      completeBytes = bytesRead;
    }

    if (completeBytes) {
      const str = readBuff.toString("utf8", 0, completeBytes);
      const lines = str
        .split("\n")
        .map((line) => line.trim())
        .filter((line) => line.length);
      this.server.sendEventTo("broadcast", {
        name: "MAIN->CLIENT::game-log",
        payload: { lines },
      });
    }

    // may be restarted while we were reading
    if (this._state !== state) return;
    if (completeBytes) {
      state.offset += completeBytes;
      this.readToEOF();
    } else {
      state.isReading = false;
    }
  }
}
