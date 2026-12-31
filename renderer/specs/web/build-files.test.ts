import { describe, expect, it } from "vitest";
import {
  isBuildFile,
  isGuideUrl,
  numberedFileName,
  toBuildFileName,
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
  expect(isGuideUrl("https://maxroll.gg.evil.com/")).toBe(false);
  expect(isGuideUrl("https://evilmaxroll.gg/")).toBe(false);
  expect(isGuideUrl("http://maxroll.gg/")).toBe(false);
  expect(isGuideUrl("file:///maxroll.gg")).toBe(false);
});
