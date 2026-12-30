import fs from "fs/promises";

/** File which was changed last, e.g. of standalone and Steam versions */
export async function newestFile(paths: string[]): Promise<string | null> {
  let newest: { path: string; mtimeMs: number } | null = null;
  for (const path of paths) {
    try {
      const { mtimeMs } = await fs.stat(path);
      if (!newest || mtimeMs > newest.mtimeMs) newest = { path, mtimeMs };
    } catch {}
  }
  return newest?.path ?? null;
}

export async function guessFileLocation(
  entries: Iterable<string>,
): Promise<string | null | undefined> {
  let found: string | null | undefined;
  for (const path of entries) {
    try {
      await fs.access(path, fs.constants.R_OK);
      if (found != null) {
        // don't allow multiple matches (i.e. standalone + Steam)
        return null;
      } else {
        found = path;
      }
    } catch {}
  }
  return found;
}
