import { getApi } from "@datarango/api";

import { type ContentsEntry, type NotebookDocument } from "./types";

/**
 * The learner's files, through the Jupyter contents API of their own kernel.
 *
 * They live on the per-user home volume, so they outlive the session: a new
 * kernel next week sees the same notebooks. That is also why there is no
 * datarango-side "notebooks" table — the volume is the source of truth.
 */

const encodePath = (path: string) => path.split("/").map(encodeURIComponent).join("/");

export const kernelBase = (sessionId: string) => `/notebook/kernels/${sessionId}`;

// The root has no trailing slash: Jupyter answers `/api/contents/` with an
// empty listing of a different directory, while `/api/contents` is the root.
const contentsUrl = (sessionId: string, path: string) =>
  `${kernelBase(sessionId)}/api/contents${path ? `/${encodePath(path)}` : ""}`;

export const listFiles = async (sessionId: string, dir = ""): Promise<ContentsEntry[]> => {
  const res = await getApi().get<{ content: ContentsEntry[] }>(contentsUrl(sessionId, dir), {
    params: { content: 1 },
  });
  return res.content;
};

export const readNotebook = async (sessionId: string, path: string): Promise<NotebookDocument> => {
  const res = await getApi().get<{ content: NotebookDocument }>(contentsUrl(sessionId, path), {
    params: { type: "notebook", content: 1 },
  });
  return res.content;
};

// Keepalive bodies are capped at 64 KiB per page, counted in bytes, not characters;
// leave room for anything else in flight.
const KEEPALIVE_MAX = 48 * 1024;

/**
 * Writes the notebook. `unloading` lets the request finish after the tab is
 * gone (a reload or close mid-edit), when the document is small enough for
 * the browser's keepalive budget.
 */
export const saveNotebook = (
  sessionId: string,
  path: string,
  content: NotebookDocument,
  { unloading = false }: { unloading?: boolean } = {},
) => {
  const body = { type: "notebook", format: "json", content };
  const keepalive =
    unloading && new TextEncoder().encode(JSON.stringify(body)).length <= KEEPALIVE_MAX;
  return getApi().put<ContentsEntry>(contentsUrl(sessionId, path), body, { keepalive });
};

export const emptyNotebook = (): NotebookDocument => ({
  nbformat: 4,
  nbformat_minor: 5,
  metadata: {
    kernelspec: { name: "python3", display_name: "Python 3", language: "python" },
    language_info: { name: "python" },
  },
  cells: [
    {
      cell_type: "code",
      id: crypto.randomUUID().slice(0, 8),
      source: [],
      metadata: {},
      execution_count: null,
      outputs: [],
    },
  ],
});

/**
 * Creates `Untitled.ipynb`, `Untitled1.ipynb`, … with one empty cell.
 *
 * Jupyter picks the free name itself (POST), so a new notebook can never land
 * on an existing file: picking it here from a listing once overwrote the open
 * notebook when that listing was stale. The content is then written with a
 * proper kernelspec, which Jupyter's untitled notebook lacks.
 */
export const createNotebook = async (sessionId: string) => {
  const entry = await getApi().post<ContentsEntry>(contentsUrl(sessionId, ""), {
    type: "notebook",
  });
  return saveNotebook(sessionId, entry.path, emptyNotebook());
};

export const renameFile = (sessionId: string, from: string, to: string) =>
  getApi().patch<ContentsEntry>(contentsUrl(sessionId, from), { path: to });

export const deleteFile = (sessionId: string, path: string) =>
  getApi().delete<void>(contentsUrl(sessionId, path));
