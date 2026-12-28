import { describe, expect, it } from "vitest";

import { embedUrl, slidesEmbedUrl } from "./media-embed";

describe("embedUrl", () => {
  it.each([
    [
      "youtube",
      "https://www.youtube.com/watch?v=abc&t=5",
      "https://www.youtube-nocookie.com/embed/abc",
    ],
    ["youtube", "https://youtu.be/abc?si=x", "https://www.youtube-nocookie.com/embed/abc"],
    ["youtube", "https://youtube.com/shorts/abc", "https://www.youtube-nocookie.com/embed/abc"],
    ["youtube", "https://youtube.com/@channel", null],
    ["vimeo", "https://vimeo.com/channels/staff/123", "https://player.vimeo.com/video/123?dnt=1"],
    // Unlisted videos only play with the hash from their link.
    ["vimeo", "https://vimeo.com/123/ab12cd", "https://player.vimeo.com/video/123?dnt=1&h=ab12cd"],
    [
      "vimeo",
      "https://player.vimeo.com/video/123?h=ab12cd",
      "https://player.vimeo.com/video/123?dnt=1&h=ab12cd",
    ],
    ["vimeo", "https://vimeo.com/123/settings", "https://player.vimeo.com/video/123?dnt=1"],
    ["vimeo", "https://vimeo.com/about", null],
    ["loom", "https://www.loom.com/share/abc?sid=1", "https://www.loom.com/embed/abc"],
    ["loom", "https://www.loom.com/share/abc/", "https://www.loom.com/embed/abc"],
    ["wistia", "https://x.wistia.com/medias/abc/", "https://fast.wistia.net/embed/iframe/abc"],
    [
      "spotify",
      "https://open.spotify.com/episode/abc?si=1",
      "https://open.spotify.com/embed/episode/abc",
    ],
    ["direct", "https://cdn.test/a.mp4", null],
    ["youtube", "javascript:alert(1)", null],
  ])("%s %s", (platform, url, embed) => {
    expect(embedUrl(platform, url)).toBe(embed);
  });
});

describe("slidesEmbedUrl", () => {
  it.each([
    [
      "https://docs.google.com/presentation/d/abc/edit#slide=1",
      "https://docs.google.com/presentation/d/abc/embed",
    ],
    [
      "https://www.canva.com/design/abc/xyz/edit",
      "https://www.canva.com/design/abc/xyz/view?embed",
    ],
    ["https://canva.com/design/abc/xyz/view", "https://canva.com/design/abc/xyz/view?embed"],
    ["https://notcanva.com/design/abc/edit", "https://notcanva.com/design/abc/edit"],
    ["https://cdn.test/deck.pdf", "https://cdn.test/deck.pdf"],
    ["javascript:alert(1)", null],
  ])("%s", (url, embed) => {
    expect(slidesEmbedUrl(url)).toBe(embed);
  });
});
