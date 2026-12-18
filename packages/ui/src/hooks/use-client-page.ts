"use client";

import { useEffect, useMemo, useState } from "react";

/**
 * Pages a list that is already in the browser (small lists the API returns
 * whole, or ones filtered on the page). Spread `table` into `DataTable`:
 * it shows the rows it is given, so they are sliced here. Going past the end
 * (rows removed, a filter narrowed) snaps back to the last page.
 */
export const useClientPage = <T>(all: readonly T[], pageSize = 20) => {
  const [page, setPage] = useState(1);
  const last = Math.max(1, Math.ceil(all.length / pageSize));

  useEffect(() => {
    if (page > last) setPage(last);
  }, [page, last]);

  const rows = useMemo(
    () => all.slice((Math.min(page, last) - 1) * pageSize, Math.min(page, last) * pageSize),
    [all, page, last, pageSize],
  );

  return {
    rows,
    page,
    setPage,
    table: {
      total: all.length,
      page: Math.min(page, last),
      pageSize,
      onPageChange: setPage,
      showPageSizeChange: false,
    },
  };
};
