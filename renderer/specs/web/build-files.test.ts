import { describe, expect, it } from "vitest";
import {
  isBuildFile,
  isGuideUrl,
  numberedFileName,
  toBuildFileName,
  toBuildFolderName,
  unpackBuilds,
} from "../../../main/src/host-files/build-file";

describe("toBuildFileName", () => {
  it("keeps names of build files", () => {
    expect(toBuildFileName("aer0's Ice Shot - Campaign.build")).toBe(
      "aer0's Ice Shot - Campaign.build",
    );
  });
  it("can't leave the folder", () => {
    expect(toBuildFileName("..\\..\\evil.build")).toBe("evil.build");
    expect(toBuildFileName("../a/b.build")).toBe("a b.build");
    expect(toBuildFileName("C:x.build")).toBe("C x.build");
  });
  it.each(["a.exe", "a.build.exe", ".build", "...build", "CON.build", ""])(
    "rejects %j",
    (name) => {
      expect(toBuildFileName(name)).toBe(null);
    },
  );
});

describe("archives", () => {
  // Stufe 1–23.build, x/../../evil.build, sub/evil.build, no.build, readme.txt
  const ZIP = Buffer.from(
    "UEsDBBQAAAgIABgbIl7dpycjHQAAABsAAAASAAAAU3R1ZmUgMeKAkzIzLmJ1aWxkq1bKS8xNVbJSOtyipKNUkFhcnFmWWqxkFR1bCwBQSwMEFAAAAAgAGBsiXkGQVI4aAAAAGAAAABIAAAB4Ly4uLy4uL2V2aWwuYnVpbGSrVspLzE1VslJyVdJRKs7OzMkpVrKKjq0FAFBLAwQUAAAACAAYGyJeOPopnxoAAAAYAAAADgAAAHN1Yi9ldmlsLmJ1aWxkq1bKS8xNVbJSclPSUSrOzszJKVayio6tBQBQSwMEFAAAAAgAGBsiXkEMQ8cIAAAABgAAAAgAAABuby5idWlsZLPJKMnNsQMAUEsDBBQAAAAIABgbIl6sKpPYBAAAAAIAAAAKAAAAcmVhZG1lLnR4dMvIBABQSwECFAAUAAAICAAYGyJe3acnIx0AAAAbAAAAEgAAAAAAAAAAAAAAgAEAAAAAU3R1ZmUgMeKAkzIzLmJ1aWxkUEsBAhQAFAAAAAgAGBsiXkGQVI4aAAAAGAAAABIAAAAAAAAAAAAAAIABTQAAAHgvLi4vLi4vZXZpbC5idWlsZFBLAQIUABQAAAAIABgbIl44+imfGgAAABgAAAAOAAAAAAAAAAAAAACAAZcAAABzdWIvZXZpbC5idWlsZFBLAQIUABQAAAAIABgbIl5BDEPHCAAAAAYAAAAIAAAAAAAAAAAAAACAAd0AAABuby5idWlsZFBLAQIUABQAAAAIABgbIl6sKpPYBAAAAAIAAAAKAAAAAAAAAAAAAACAAQsBAAByZWFkbWUudHh0UEsFBgAAAAAFAAUAKgEAADcBAAAAAA==",
    "base64",
  );

  it("unpacks only builds, without folders", () => {
    expect([...unpackBuilds(ZIP)]).toEqual([
      ["Stufe 1–23.build", '{"name":"Ä","passives":[]}'],
      ["evil.build", '{"name":"E","skills":[]}'],
      ["evil (2).build", '{"name":"F","skills":[]}'],
    ]);
  });
  it("rejects damaged archives", () => {
    expect(() => unpackBuilds(ZIP.subarray(0, 200))).toThrow();
    expect(() => unpackBuilds(Buffer.from("<html></html>"))).toThrow();
  });
  it("uses a safe name of the folder", () => {
    expect(toBuildFolderName("Whirling Assault Squire.zip")).toBe(
      "Whirling Assault Squire",
    );
    expect(toBuildFolderName("..\\..\\a.zip")).toBe("a");
    expect(toBuildFolderName("...zip")).toBe(null);
    expect(toBuildFolderName("a.build")).toBe(null);
  });
});

it("numbers copies", () => {
  expect(numberedFileName("a.build", 1)).toBe("a.build");
  expect(numberedFileName("a.build", 2)).toBe("a (2).build");
});

it("recognizes build files", () => {
  expect(isBuildFile('{"name":"A","passives":[]}')).toBe(true);
  expect(isBuildFile('\uFEFF{"name":"A","ascendancy":"x"}')).toBe(true);
  expect(isBuildFile('{"name":"A"}')).toBe(false);
  expect(isBuildFile("[]")).toBe(false);
  expect(isBuildFile("<html></html>")).toBe(false);
});

it("recognizes the site with guides", () => {
  expect(isGuideUrl("https://maxroll.gg/poe2/build-guides")).toBe(true);
  expect(isGuideUrl("https://mobalytics.gg/poe-2/builds")).toBe(true);
  expect(isGuideUrl("https://evil.gg/mobalytics.gg")).toBe(false);
  expect(isGuideUrl("https://maxroll.gg.evil.com/")).toBe(false);
  expect(isGuideUrl("https://evilmaxroll.gg/")).toBe(false);
  expect(isGuideUrl("http://maxroll.gg/")).toBe(false);
  expect(isGuideUrl("file:///maxroll.gg")).toBe(false);
});
