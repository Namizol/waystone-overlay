import { inflateRawSync } from "zlib";

const END_OF_DIRECTORY = 0x06054b50;
const DIRECTORY_ENTRY = 0x02014b50;
const LOCAL_ENTRY = 0x04034b50;
const END_SIZE = 22;
const MAX_COMMENT_SIZE = 0xffff;

const FLAG_ENCRYPTED = 1 << 0;
const FLAG_UTF8 = 1 << 11;
const METHOD_STORED = 0;
const METHOD_DEFLATED = 8;

interface ZipLimits {
  maxFiles: number;
  /** Uncompressed */
  maxFileSize: number;
}

/** Reads text files from a small archive. Throws when it's damaged. */
export function readZip(
  zip: Buffer,
  isWanted: (name: string) => boolean,
  { maxFiles, maxFileSize }: ZipLimits,
): Array<{ name: string; contents: string }> {
  const end = findEndOfDirectory(zip);
  const count = zip.readUInt16LE(end + 10);
  let offset = zip.readUInt32LE(end + 16);

  const files: Array<{ name: string; contents: string }> = [];
  for (let i = 0; i < count; ++i) {
    if (zip.readUInt32LE(offset) !== DIRECTORY_ENTRY) {
      throw new Error("Invalid archive");
    }
    const flags = zip.readUInt16LE(offset + 8);
    const method = zip.readUInt16LE(offset + 10);
    const packedSize = zip.readUInt32LE(offset + 20);
    const nameLength = zip.readUInt16LE(offset + 28);
    const extraLength = zip.readUInt16LE(offset + 30);
    const commentLength = zip.readUInt16LE(offset + 32);
    const localOffset = zip.readUInt32LE(offset + 42);
    const name = zip.toString(
      flags & FLAG_UTF8 ? "utf8" : "latin1",
      offset + 46,
      offset + 46 + nameLength,
    );
    offset += 46 + nameLength + extraLength + commentLength;

    if (!isWanted(name)) continue;
    if (files.length === maxFiles) throw new Error("Too many files");
    if (flags & FLAG_ENCRYPTED) throw new Error("Archive is encrypted");
    if (zip.readUInt32LE(localOffset) !== LOCAL_ENTRY) {
      throw new Error("Invalid archive");
    }
    const start =
      localOffset +
      30 +
      zip.readUInt16LE(localOffset + 26) +
      zip.readUInt16LE(localOffset + 28);
    const packed = zip.subarray(start, start + packedSize);
    files.push({
      name,
      contents: unpack(packed, method, maxFileSize).toString("utf8"),
    });
  }
  return files;
}

function unpack(packed: Buffer, method: number, maxSize: number): Buffer {
  if (method === METHOD_DEFLATED) {
    // throws when it's larger
    return inflateRawSync(packed, { maxOutputLength: maxSize });
  }
  if (method === METHOD_STORED && packed.length <= maxSize) return packed;
  throw new Error("Unsupported archive");
}

function findEndOfDirectory(zip: Buffer) {
  const last = zip.length - END_SIZE;
  for (let i = last; i >= Math.max(0, last - MAX_COMMENT_SIZE); --i) {
    if (zip.readUInt32LE(i) === END_OF_DIRECTORY) return i;
  }
  throw new Error("Not an archive");
}
