"use client";

import { Lock, MoreHorizontal, Trophy } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";

import { useActiveOrg, usePermission } from "@datarango/auth";
import {
  Badge,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  ListToolbar,
  PageLayout,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@datarango/ui";

import { Notice, Permission, formatDate, matches } from "@/components/console-ui";
import {
  HIGHER_IS_BETTER,
  METRIC_LABEL,
  useCloseCompetition,
  useMyCompetitions,
  useOpenCompetition,
  useOrgDiscoverable,
  type Competition,
} from "@/hooks/arena";

type Row = Competition & { yours: boolean };

/**
 * The org's competitions as one table: the ones you run (which you can open
 * and close) and the others this org can see. Private means the database only
 * shows it to this org's members.
 */
export default function CompetitionsPage() {
  const { activeOrgId } = useActiveOrg();
  const canManage = usePermission("org.competitions.manage");

  const { data: mine, isLoading } = useMyCompetitions();
  const { data: visible } = useOrgDiscoverable();

  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<string[]>([]);
  const [scope, setScope] = useState<string[]>([]);
  const [closing, setClosing] = useState<Competition | null>(null);

  const rows: Row[] = useMemo(() => {
    const own = (mine?.competitions ?? []).map((c) => ({ ...c, yours: true }));
    const ids = new Set(own.map((c) => c.id));
    const others = (visible?.competitions ?? [])
      .filter((c) => !ids.has(c.id))
      .map((c) => ({ ...c, yours: false }));
    return [...own, ...others];
  }, [mine, visible]);

  if (!activeOrgId) {
    return (
      <PageLayout title="Competitions" subtitle="Pick an organization to see its competitions.">
        <Notice title="No organization selected" body="Switch to an organization first." />
      </PageLayout>
    );
  }

  const shown = rows.filter(
    (c) =>
      matches(search, c.title, c.summary) &&
      (status.length === 0 || status.includes(c.status)) &&
      (scope.length === 0 ||
        scope.includes(c.orgId ? "private" : "public") ||
        (scope.includes("yours") && c.yours)),
  );

  return (
    <PageLayout
      title="Competitions"
      subtitle="Private competitions for your members, on any published dataset."
      actions={
        canManage
          ? [
              <Button key="new" asChild>
                <Link href="/competitions/new">New competition</Link>
              </Button>,
            ]
          : []
      }
    >
      {!canManage && (
        <p className="text-muted-foreground text-sm">
          You can enter these but not run one. Running competitions needs{" "}
          <Permission name="org.competitions.manage" />.
        </p>
      )}

      <ListToolbar
        search={{ value: search, onChange: setSearch, placeholder: "Search competitions…" }}
        filters={[
          {
            key: "status",
            label: "Status",
            options: [
              { value: "draft", label: "Draft" },
              { value: "open", label: "Open" },
              { value: "closed", label: "Closed" },
            ],
            value: status,
            multiple: true,
            onChange: setStatus,
          },
          {
            key: "scope",
            label: "Visibility",
            options: [
              { value: "private", label: "Private to this org" },
              { value: "public", label: "Public" },
              { value: "yours", label: "Run by you" },
            ],
            value: scope,
            multiple: true,
            onChange: setScope,
          },
        ]}
        onClearAll={() => {
          setSearch("");
          setStatus([]);
          setScope([]);
        }}
      />

      {isLoading ? (
        <Skeleton skeleton="table" rows={5} columns={5} />
      ) : shown.length === 0 ? (
        <Notice
          icon={<Trophy className="text-muted-foreground mx-auto size-8" strokeWidth={1.5} />}
          title={rows.length === 0 ? "No competitions yet" : "No competitions match"}
          body={
            rows.length === 0
              ? "Create one to challenge your members on a dataset."
              : "Try a different search or clear the filters."
          }
          action={
            rows.length === 0 && canManage ? (
              <Button asChild>
                <Link href="/competitions/new">New competition</Link>
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="border-hairline bg-card overflow-x-auto rounded-xs border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="min-w-64">Competition</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Scoring</TableHead>
                <TableHead>Ends</TableHead>
                <TableHead>Visibility</TableHead>
                <TableHead>
                  <span className="sr-only">Actions</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {shown.map((c) => (
                <CompetitionRow key={c.id} competition={c} onClose={() => setClosing(c)} />
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {closing && <CloseDialog competition={closing} onDone={() => setClosing(null)} />}
    </PageLayout>
  );
}

const StatusBadge = ({ status }: { status: Competition["status"] }) =>
  status === "open" ? (
    <Badge appearance="soft" tone="success">
      Open
    </Badge>
  ) : status === "closed" ? (
    <Badge appearance="outline" tone="neutral">
      Closed
    </Badge>
  ) : (
    <Badge appearance="soft" tone="neutral">
      Draft
    </Badge>
  );

const CompetitionRow = ({ competition: c, onClose }: { competition: Row; onClose: () => void }) => {
  const open = useOpenCompetition(c.id);
  const endsInFuture = !!c.endsAt && new Date(c.endsAt) > new Date();
  const canOpen = c.status === "draft" && endsInFuture;

  return (
    <TableRow>
      <TableCell>
        <p className="text-ink font-medium">{c.title}</p>
        {c.summary && (
          <p className="text-muted-foreground mt-0.5 line-clamp-1 max-w-md text-xs">{c.summary}</p>
        )}
      </TableCell>
      <TableCell>
        <StatusBadge status={c.status} />
      </TableCell>
      <TableCell className="text-xs whitespace-nowrap">
        <span className="text-ink">{METRIC_LABEL[c.metric]}</span>
        <span className="text-muted-foreground block">
          {HIGHER_IS_BETTER[c.metric] ? "Higher is better" : "Lower is better"}
        </span>
      </TableCell>
      <TableCell className="text-muted-foreground whitespace-nowrap">
        {c.endsAt ? formatDate(c.endsAt) : "Not set"}
      </TableCell>
      <TableCell className="text-xs whitespace-nowrap">
        <span className="text-ink flex items-center gap-1.5">
          {c.orgId ? <Lock className="size-3.5" /> : <Trophy className="size-3.5" />}
          {c.orgId ? "Private" : "Public"}
        </span>
        <span className="text-muted-foreground">
          {c.yours ? "Run by you" : "Run by another member"}
        </span>
      </TableCell>
      <TableCell className="text-right">
        {c.yours && c.status !== "closed" && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button size="icon-sm" variant="ghost" aria-label={`Actions for ${c.title}`}>
                <MoreHorizontal className="size-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              {c.status === "draft" && (
                <DropdownMenuItem
                  disabled={!canOpen || open.isPending}
                  onSelect={() => open.mutate()}
                >
                  {canOpen ? "Open to entries" : "Open (needs a future end date)"}
                </DropdownMenuItem>
              )}
              {c.status === "open" && (
                <DropdownMenuItem variant="destructive" onSelect={onClose}>
                  Close Competition
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </TableCell>
    </TableRow>
  );
};

/** Closing is final: there's no reopen, and the leaderboard becomes the record. */
const CloseDialog = ({ competition, onDone }: { competition: Competition; onDone: () => void }) => {
  const close = useCloseCompetition(competition.id);
  return (
    <Dialog open onOpenChange={(o) => !o && onDone()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Close {competition.title}?</DialogTitle>
          <DialogDescription>
            Entries stop and the leaderboard becomes final. A closed competition can&apos;t reopen.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="ghost" onClick={onDone}>
            Keep it open
          </Button>
          <Button
            variant="destructive"
            disabled={close.isPending}
            onClick={() => close.mutate(undefined, { onSuccess: onDone })}
          >
            {close.isPending ? "Closing…" : "Close competition"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
