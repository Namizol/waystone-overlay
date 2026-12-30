import { execFile } from "child_process";
import { promises as fs } from "fs";
import path from "path";
import { promisify } from "util";

async function steamFolder(): Promise<string | null> {
  try {
    const { stdout } = await promisify(execFile)(
      path.join(process.env.SystemRoot ?? "C:\\Windows", "System32\\reg.exe"),
      ["query", "HKCU\\Software\\Valve\\Steam", "/v", "SteamPath"],
      { windowsHide: true, timeout: 5000 },
    );
    return stdout.match(/SteamPath\s+REG_SZ\s+(.+)/)?.[1].trim() ?? null;
  } catch {
    return null;
  }
}

/** Games can be installed on any drive, not only next to Steam itself. */
export async function steamLibraries(): Promise<string[]> {
  if (process.platform !== "win32") return [];
  const steam = await steamFolder();
  if (!steam) return [];
  try {
    const vdf = await fs.readFile(
      path.join(steam, "steamapps", "libraryfolders.vdf"),
      "utf8",
    );
    return [steam, ...parseLibraryFolders(vdf)];
  } catch {
    return [steam];
  }
}

function parseLibraryFolders(vdf: string): string[] {
  return Array.from(vdf.matchAll(/"path"\s+"([^"]+)"/g), (match) =>
    match[1].replaceAll("\\\\", "\\"),
  );
}
