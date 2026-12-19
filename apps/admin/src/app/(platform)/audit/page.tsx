"use client";

import { ScrollText } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { useListExport } from "@datarango/api";
import { useStaffPermission } from "@datarango/auth";
import {
  Badge,
  Button,
  createColumns,
  DataTable,
  PageLayout,
  Skeleton,
  useServerList,
} from "@datarango/ui";

import { Notice } from "@/components/people-ui";
import {
  AUDIT_CATEGORIES,
  AUDIT_PATH,
  auditCategoryLabel,
  auditParams,
  useAuditLog,
  type AuditCategory,
  type AuditEntry,
} from "@/hooks/operations";

const PAGE = 50;

/**
 * The platform audit log: every privileged action in every organization, plus
 * the platform-level ones. Read only; nobody can change it.
 */
export default function AuditPage() {
  const canView = useStaffPermission("audit:events:view");

  return (
    <PageLayout
      title="Audit Log"
      subtitle="Privileged actions across Datarango, newest first. Entries can't be edited or deleted."
    >
      {canView ? (
        <AuditLog />
      ) : (
        <Notice
          title="You can't read the audit log"
          body="This needs the audit:events:view permission."
        />
      )}
    </PageLayout>
  );
}

const AuditLog = () => {
  const canSeeOrgs = useStaffPermission("orgs:organizations:view");
  const list = useServerList({
    searchPlaceholder: "Search what happened",
    dateLabel: "When",
    filters: [
      {
        key: "category",
        label: "Category",
        type: "select",
        options: AUDIT_CATEGORIES.map((c) => ({ value: c, label: auditCategoryLabel[c] })),
      },
    ],
  });
  const category: AuditCategory | "" = (list.values.category as AuditCategory | undefined) ?? "";
  // Cursors of the pages already passed, so "Newer" can step back. The log
  // pages by time, newest first; it has no other order.
  const [cursors, setCursors] = useState<string[]>([]);
  const before = cursors.at(-1);
  const filters = { category, q: list.params.q, from: list.params.from, to: list.params.to };
  const { data, isLoading } = useAuditLog({ ...filters, before, take: PAGE });
  const entries = data?.entries ?? [];
  const { exportList, exporting } = useListExport();

  const columns = createColumns<AuditEntry>({
    columns: [
      {
        accessorKey: "occurredAt",
        header: "When",
        cell: ({ row }) => (
          <span className="text-muted-foreground text-xs whitespace-nowrap">
            {new Date(row.original.occurredAt).toLocaleString()}
          </span>
        ),
      },
      {
        accessorKey: "category",
        header: "Category",
        cell: ({ row }) => (
          <Badge appearance="outline" tone="neutral">
            {auditCategoryLabel[row.original.category] ?? row.original.category}
          </Badge>
        ),
      },
      {
        accessorKey: "summary",
        header: "What happened",
        cell: ({ row }) => (
          <div className="min-w-72">
            <p className="text-foreground text-sm">{row.original.summary}</p>
            <p className="text-muted-foreground font-mono text-xs">{row.original.action}</p>
          </div>
        ),
      },
      {
        id: "where",
        header: "Where",
        cell: ({ row }) =>
          !row.original.orgId ? (
            <span className="text-muted-foreground text-xs">Platform</span>
          ) : canSeeOrgs ? (
            <Link href={`/organizations/${row.original.orgId}`} className="text-xs hover:underline">
              Organization
            </Link>
          ) : (
            <span className="text-muted-foreground text-xs">Organization</span>
          ),
      },
    ],
  });

  const {
    toolbar,
    filters: filterDefs,
    filterValues,
    onFilter,
    onClearFilters,
    onSearch,
  } = list.table;

  return (
    <div className="space-y-4">
      {isLoading ? (
        <Skeleton skeleton="table" rows={8} columns={4} />
      ) : (
        <DataTable
          columns={columns}
          data={entries}
          total={entries.length}
          pageSize={PAGE}
          onPageChange={() => undefined}
          toolbar={{ ...toolbar, export: true }}
          filters={filterDefs}
          filterValues={filterValues}
          onFilter={(next) => {
            onFilter(next);
            setCursors([]);
          }}
          onClearFilters={() => {
            onClearFilters();
            setCursors([]);
          }}
          onSearch={(q) => {
            onSearch(q);
            setCursors([]);
          }}
          onExport={() => exportList(AUDIT_PATH, auditParams(filters), "audit-log")}
          exporting={exporting}
          empty={{
            icon: ScrollText,
            title: "Nothing recorded",
            description: before
              ? "There's nothing older."
              : "Privileged actions appear here as they happen.",
          }}
        />
      )}

      <div className="flex justify-end gap-2">
        <Button
          size="sm"
          variant="outline"
          disabled={cursors.length === 0}
          onClick={() => setCursors((c) => c.slice(0, -1))}
        >
          Newer
        </Button>
        <Button
          size="sm"
          variant="outline"
          disabled={entries.length < PAGE}
          onClick={() => setCursors((c) => [...c, entries.at(-1)!.occurredAt])}
        >
          Older
        </Button>
      </div>
    </div>
  );
};
