"use client";

import { Upload } from "lucide-react";

import { useListExport, type QueryParams } from "@datarango/api";
import { Button } from "@datarango/ui";

/**
 * Downloads a list as CSV from its gateway `…/export` route, with the filters
 * the page is showing. The file holds every matching row, not just this page.
 */
export const ExportButton = ({
  path,
  params,
  name,
  disabled,
}: {
  /** The list's gateway path, e.g. "/staff/flags". */
  path: string;
  params?: QueryParams;
  /** File name stem, e.g. "feature-flags". */
  name: string;
  disabled?: boolean;
}) => {
  const { exportList, exporting } = useListExport();
  return (
    <Button
      size="sm"
      variant="outline"
      disabled={disabled || exporting}
      onClick={() => exportList(path, params, name)}
    >
      <Upload className="size-3" />
      Export
    </Button>
  );
};
