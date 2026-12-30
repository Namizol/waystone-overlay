import path from "path";
import { promises as fs } from "fs";
import { app, shell } from "electron";
import type { ServerEvents } from "../server";
import type { Logger } from "../RemoteLogger";

/** Saves exported sessions and shows them in the file manager. */
export class FileExporter {
  private exportsPath = path.join(
    app.getPath("userData"),
    "apt-data",
    "exports",
  );

  constructor(server: ServerEvents, logger: Logger) {
    server.onEventAnyClient("CLIENT->MAIN::user-action", async (e) => {
      if (e.action !== "export-session") return;

      const format = e.format === "json" ? "json" : "csv";
      const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
      const filePath = path.join(
        this.exportsPath,
        `session-${timestamp}.${format}`,
      );
      try {
        await fs.mkdir(this.exportsPath, { recursive: true });
        await fs.writeFile(filePath, e.contents, "utf8");
        shell.showItemInFolder(filePath);
      } catch (err) {
        logger.write(
          `error [FileExporter] Failed to save session: ${(err as Error).message}`,
        );
      }
    });
  }
}
