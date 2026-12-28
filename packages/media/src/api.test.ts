import { describe, expect, it } from "vitest";

import {
  describeRejection,
  formatBytes,
  formatMediaDuration,
  kindForContentType,
  MEDIA_TYPES,
  type MediaKind,
} from "./api";

const MB = 1024 * 1024;
const reject = (kind: MediaKind | null, type: string, size: number) =>
  describeRejection(kind, { type, size } as File);

describe("describeRejection", () => {
  it("takes a file up to its type's limit, and no larger", () => {
    expect(reject("image", "image/png", 10 * MB)).toBeNull();
    expect(reject("image", "image/png", 10 * MB + 1)).toEqual({
      key: "tooLarge",
      format: "PNG",
      max: "10 MB",
      size: "10 MB",
    });
  });

  it("refuses SVG, which can carry script", () => {
    expect(reject("image", "image/svg+xml", 10)).toEqual({
      key: "notAccepted",
      type: "image/svg+xml",
    });
  });

  it("refuses the wrong kind, an unknown type and an empty file", () => {
    expect(reject("video", "image/png", 10)?.key).toBe("notAccepted");
    expect(reject(null, "image/png", 10)?.key).toBe("notAccepted");
    expect(reject("file", "", 10)?.key).toBe("unknownType");
    expect(reject("file", "text/csv", 0)?.key).toBe("empty");
  });
});

it("every type belongs to one kind only", () => {
  for (const { contentType, kind } of MEDIA_TYPES) {
    expect(kindForContentType(` ${contentType.toUpperCase()} `)).toBe(kind);
  }
  expect(new Set(MEDIA_TYPES.map((t) => t.contentType)).size).toBe(MEDIA_TYPES.length);
  expect(kindForContentType("")).toBeNull();
});

it.each([
  [null, "—"],
  [512, "512 B"],
  [1536, "1.5 KB"],
  [20 * MB, "20 MB"],
  [5000 * 1024 * MB, "5000 GB"],
])("formatBytes(%s) is %s", (bytes, text) => {
  expect(formatBytes(bytes)).toBe(text);
});

it("formatMediaDuration rounds before it splits, so 59.6 seconds is a minute", () => {
  expect(formatMediaDuration(59.6)).toBe("1m");
  expect(formatMediaDuration(3725)).toBe("1h 02m");
});
