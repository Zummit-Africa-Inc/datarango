"use client";

import { useCallback, useState } from "react";
import { toast } from "sonner";

import { getApi } from "./configure";
import { scopedClient, useApiPathScope } from "./path-scope";
import type { QueryParams } from "./types";

const today = () => new Date().toISOString().slice(0, 10);

/**
 * Downloads a list as CSV from its gateway `…/export` twin, with the same
 * filters the table shows. The gateway lifts the page size, so the file holds
 * every matching row (up to its export cap), not just the visible page.
 */
export const useListExport = () => {
  const [exporting, setExporting] = useState(false);
  const via = useApiPathScope();

  const exportList = useCallback(
    async (listPath: string, params: QueryParams | undefined, name: string) => {
      setExporting(true);
      try {
        const path = `${listPath.replace(/\/$/, "")}/export`;
        const clean = Object.fromEntries(
          Object.entries(params ?? {}).filter(
            ([key, value]) =>
              value !== undefined &&
              value !== null &&
              value !== "" &&
              key !== "page" &&
              key !== "pageSize",
          ),
        ) as QueryParams;
        const { blob, filename } = await scopedClient(via, getApi()).download(path, {
          params: clean,
        });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = filename ?? `${name}-${today()}.csv`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(url);
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "The export failed.");
      } finally {
        setExporting(false);
      }
    },
    [via],
  );

  return { exportList, exporting };
};
