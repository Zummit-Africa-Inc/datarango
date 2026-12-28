import { beforeEach, describe, expect, it, vi } from "vitest";

import { emptyNotebook, listFiles, saveNotebook } from "./contents";
import { joinSource, splitSource, type NotebookDocument } from "./types";

const api = vi.hoisted(() => ({ get: vi.fn(), put: vi.fn() }));
vi.mock("@datarango/api", () => ({ getApi: () => api }));

beforeEach(() => {
  api.get.mockReset().mockResolvedValue({ content: [] });
  api.put.mockReset().mockResolvedValue({});
});

const withText = (text: string): NotebookDocument => ({
  ...emptyNotebook(),
  cells: [{ cell_type: "markdown", id: "a", source: [text], metadata: {} }],
});

describe("file addresses", () => {
  it("lists the root without a trailing slash", async () => {
    await listFiles("s1");
    expect(api.get.mock.calls[0]![0]).toBe("/notebook/kernels/s1/api/contents");
  });

  it("encodes each part of a path but keeps its slashes", async () => {
    await listFiles("s1", "my work/50% #1");
    expect(api.get.mock.calls[0]![0]).toBe(
      "/notebook/kernels/s1/api/contents/my%20work/50%25%20%231",
    );
  });
});

describe("saving while the page closes", () => {
  const keepalive = () => (api.put.mock.calls[0]![2] as { keepalive: boolean }).keepalive;

  it("outlives the page when the notebook is small", async () => {
    await saveNotebook("s1", "a.ipynb", withText("x".repeat(1000)), { unloading: true });
    expect(keepalive()).toBe(true);
  });

  it("is an ordinary request at any other time", async () => {
    await saveNotebook("s1", "a.ipynb", withText("x"));
    expect(keepalive()).toBe(false);
  });

  it("counts bytes: the browser refuses a keepalive body over 64 KiB", async () => {
    // 40,000 characters, 80,000 bytes.
    await saveNotebook("s1", "a.ipynb", withText("م".repeat(40_000)), { unloading: true });
    expect(keepalive()).toBe(false);
  });
});

describe("cell text", () => {
  it.each(["", "a", "a\n", "a\nb", "\n\na\n"])("%j survives a save and reload", (text) => {
    expect(joinSource(splitSource(text))).toBe(text);
  });

  it("is stored as lines that keep their newline, as Jupyter writes it", () => {
    expect(splitSource("a\nb\n")).toEqual(["a\n", "b\n"]);
  });
});
