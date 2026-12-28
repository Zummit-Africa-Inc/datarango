import { describe, expect, it } from "vitest";

import { detectPlatform, formatDuration, linkProblem, platformInfo } from "./media-platforms";

describe("detectPlatform", () => {
  it.each([
    ["video", "https://m.youtube.com/watch?v=abc", "youtube"],
    ["video", " https://youtu.be/abc ", "youtube"],
    ["video", "https://team.wistia.com/medias/x", "wistia"],
    ["video", "https://notyoutube.com/watch?v=abc", "direct"],
    ["video", "https://youtube.com.evil.test/x", "direct"],
    ["audio", "https://open.spotify.com/episode/x", "spotify"],
    ["audio", "https://youtu.be/abc", "direct"],
    ["video", "javascript:alert(1)", null],
    ["video", "not a link", null],
  ] as const)("%s %s is %s", (kind, url, platform) => {
    expect(detectPlatform(kind, url)).toBe(platform);
  });
});

describe("linkProblem", () => {
  it("wants a web address on the chosen platform's own site", () => {
    expect(linkProblem("video", "vimeo", "https://vimeo.com/1")).toBeNull();
    expect(linkProblem("video", "vimeo", "https://youtu.be/1")).toBe("wrongHost");
    expect(linkProblem("video", "vimeo", "ftp://vimeo.com/1")).toBe("notUrl");
  });

  it("takes any site for a direct link, and says nothing about an empty one", () => {
    expect(linkProblem("video", "direct", "https://cdn.test/a.mp4")).toBeNull();
    expect(linkProblem("video", "vimeo", "  ")).toBeNull();
  });
});

it("an unknown or missing platform falls back to an upload", () => {
  expect(platformInfo("video", "gone").id).toBe("upload");
  expect(platformInfo("audio", null).id).toBe("upload");
});

it.each([
  [null, "—"],
  [0, "—"],
  [45, "45s"],
  [180, "3m"],
  [750, "12m 30s"],
  [3900, "1h 05m"],
])("formatDuration(%s) is %s", (seconds, text) => {
  expect(formatDuration(seconds)).toBe(text);
});
