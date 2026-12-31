import path from "path";
import { promises as fs } from "fs";
import { randomUUID } from "crypto";
import { app, session, shell, type DownloadItem } from "electron";
import type { ServerEvents } from "../server";
import type { Logger } from "../RemoteLogger";
import type { IpcEventPayload } from "../../../ipc/types";
import {
  isBuildFile,
  isGuideUrl,
  isWebUrl,
  MAX_BUILD_SIZE,
  numberedFileName,
  toBuildFileName,
} from "./build-file";

const PARTITION = "persist:maxroll";
const MAX_COPIES = 50;

type Result = IpcEventPayload<"MAIN->CLIENT::build-file">["result"];

/**
 * Build files that are downloaded in the window with build guides are saved to
 * the folder where the game looks for them.
 */
export class BuildFiles {
  private readonly buildsPath = path.join(
    app.getPath("documents"),
    "My Games",
    "Path of Exile 2",
    "BuildPlanner",
  );

  constructor(
    private server: ServerEvents,
    private logger: Logger,
  ) {
    const guides = session.fromPartition(PARTITION);
    guides.setPermissionRequestHandler((_, permission, allow) => {
      allow(permission === "clipboard-sanitized-write");
    });
    guides.on("will-download", (_, item) => {
      this.handleDownload(item);
    });

    app.on("web-contents-created", (_, contents) => {
      if (contents.session !== guides) return;
      contents.on("will-navigate", (e) => {
        if (isGuideUrl(e.url)) return;
        e.preventDefault();
        if (isWebUrl(e.url)) shell.openExternal(e.url);
      });
      contents.setWindowOpenHandler(({ url }) => {
        if (isGuideUrl(url)) {
          contents.loadURL(url).catch(() => {});
        } else if (isWebUrl(url)) {
          shell.openExternal(url);
        }
        return { action: "deny" };
      });
    });

    server.onEventAnyClient("CLIENT->MAIN::user-action", async (e) => {
      if (e.action !== "open-builds-folder") return;
      try {
        await fs.mkdir(this.buildsPath, { recursive: true });
        await shell.openPath(this.buildsPath);
      } catch (err) {
        this.logError(err);
      }
    });
  }

  private handleDownload(item: DownloadItem) {
    const fileName = toBuildFileName(item.getFilename());
    if (!fileName || item.getTotalBytes() > MAX_BUILD_SIZE) {
      item.cancel();
      this.report("not-a-build", item.getFilename());
      return;
    }

    const tempPath = path.join(app.getPath("temp"), `${randomUUID()}.build`);
    item.setSavePath(tempPath);
    item.on("updated", () => {
      // size is not always known in advance
      if (item.getReceivedBytes() > MAX_BUILD_SIZE) item.cancel();
    });
    item.once("done", async (_, state) => {
      try {
        if (state !== "completed") {
          this.report("failed", fileName);
          return;
        }
        const contents = await fs.readFile(tempPath, "utf8");
        if (!isBuildFile(contents)) {
          this.report("not-a-build", fileName);
          return;
        }
        const saved = await saveBuild(this.buildsPath, fileName, contents);
        this.report(saved.result, saved.fileName);
      } catch (err) {
        this.logError(err);
        this.report("failed", fileName);
      } finally {
        await fs.rm(tempPath, { force: true }).catch(() => {});
      }
    });
  }

  private report(result: Result, fileName: string) {
    this.server.sendEventTo("broadcast", {
      name: "MAIN->CLIENT::build-file",
      payload: { result, fileName },
    });
  }

  private logError(err: unknown) {
    this.logger.write(`error [BuildFiles] ${(err as Error).message}`);
  }
}

/** Never overwrites a different build. */
async function saveBuild(
  folder: string,
  fileName: string,
  contents: string,
): Promise<{ result: Result; fileName: string }> {
  await fs.mkdir(folder, { recursive: true });
  for (let i = 1; i <= MAX_COPIES; ++i) {
    const name = numberedFileName(fileName, i);
    const filePath = path.join(folder, name);
    try {
      await fs.writeFile(filePath, contents, { encoding: "utf8", flag: "wx" });
      return { result: "saved", fileName: name };
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code !== "EEXIST") throw err;
      if ((await fs.readFile(filePath, "utf8")) === contents) {
        return { result: "already-exists", fileName: name };
      }
    }
  }
  throw new Error(`Too many files with the name "${fileName}"`);
}
