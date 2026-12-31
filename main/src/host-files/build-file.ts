export const MAX_BUILD_SIZE = 2 * 1024 * 1024;
const EXTENSION = ".build";
const MAX_NAME_LENGTH = 120;
const RESERVED_NAME = /^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i;

export function isWebUrl(url: string) {
  return /^https?:\/\//i.test(url);
}

export function isGuideUrl(url: string) {
  try {
    const { protocol, hostname } = new URL(url);
    return (
      protocol === "https:" &&
      (hostname === "maxroll.gg" || hostname.endsWith(".maxroll.gg"))
    );
  } catch {
    return false;
  }
}

/** Name that is safe to use, or `null` if it's not a build file. */
export function toBuildFileName(name: string): string | null {
  if (!name.toLowerCase().endsWith(EXTENSION)) return null;

  const base = name
    .slice(0, -EXTENSION.length)
    // eslint-disable-next-line no-control-regex
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, " ")
    .replace(/\s+/g, " ")
    .slice(0, MAX_NAME_LENGTH)
    .replace(/^[. ]+|[. ]+$/g, "");
  if (!base || RESERVED_NAME.test(base)) return null;
  return base + EXTENSION;
}

export function numberedFileName(fileName: string, n: number) {
  return n === 1
    ? fileName
    : `${fileName.slice(0, -EXTENSION.length)} (${n})${EXTENSION}`;
}

export function isBuildFile(contents: string) {
  try {
    const build = JSON.parse(contents.replace(/^\uFEFF/, ""));
    return (
      typeof build === "object" &&
      build !== null &&
      !Array.isArray(build) &&
      typeof build.name === "string" &&
      BUILD_FIELDS.some((field) => field in build)
    );
  } catch {
    return false;
  }
}

const BUILD_FIELDS = ["ascendancy", "passives", "skills", "inventory_slots"];
