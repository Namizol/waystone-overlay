import { readZip } from "./zip";

export const MAX_BUILD_SIZE = 2 * 1024 * 1024;
const GUIDE_DOMAINS = ["maxroll.gg", "mobalytics.gg"];
const EXTENSION = ".build";
const MAX_FILES = 100;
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
      GUIDE_DOMAINS.some(
        (domain) => hostname === domain || hostname.endsWith(`.${domain}`),
      )
    );
  } catch {
    return false;
  }
}

/** Name that is safe to use, or `null` if it's not a build file. */
export function toBuildFileName(name: string): string | null {
  return toSafeName(name, EXTENSION);
}

/** Name of the folder for an archive, or `null` if it's not an archive. */
export function toBuildFolderName(name: string): string | null {
  return toSafeName(name, ".zip")?.slice(0, -".zip".length) ?? null;
}

function toSafeName(name: string, extension: string): string | null {
  if (!name.toLowerCase().endsWith(extension)) return null;

  const base = name
    .slice(0, -extension.length)
    // eslint-disable-next-line no-control-regex
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, " ")
    .replace(/\s+/g, " ")
    .slice(0, MAX_NAME_LENGTH)
    .replace(/^[. ]+|[. ]+$/g, "");
  if (!base || RESERVED_NAME.test(base)) return null;
  return base + extension;
}

/** Build files of an archive, folders inside of it are ignored. */
export function unpackBuilds(zip: Buffer): Map<string, string> {
  const files = readZip(zip, (name) => name.toLowerCase().endsWith(EXTENSION), {
    maxFiles: MAX_FILES,
    maxFileSize: MAX_BUILD_SIZE,
  });
  const builds = new Map<string, string>();
  for (const { name, contents } of files) {
    const fileName = toBuildFileName(name.split(/[\\/]/).at(-1)!);
    if (!fileName || !isBuildFile(contents)) continue;

    let n = 1;
    while (builds.has(numberedFileName(fileName, n))) ++n;
    builds.set(numberedFileName(fileName, n), contents);
  }
  return builds;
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
