"use client";

import { ShieldAlert } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";

import { useStaffPermission } from "@datarango/auth";
import {
  Badge,
  Button,
  DataTable,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  HoldToConfirmButton,
  Input,
  PageLayout,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Skeleton,
  Textarea,
  createColumns,
  type Column,
} from "@datarango/ui";

import { Field } from "@/components/form";
import { Notice, formatDate } from "@/components/people-ui";
import { usePlatformUsers } from "@/hooks/people";
import {
  FLAG_KIND_LABEL,
  useClawback,
  useDismissFlag,
  useStaffUserWallet,
  useWalletFlags,
  type FlagFilter,
  type FlagStatus,
  type WalletFlag,
} from "@/hooks/rewards";

const PAGE_SIZE = 25;

const FILTERS: { value: FlagFilter; label: string }[] = [
  { value: "open", label: "Open" },
  { value: "clawedback", label: "Clawed back" },
  { value: "dismissed", label: "Dismissed" },
  { value: "all", label: "All" },
];

const STATUS: Record<FlagStatus, { label: string; tone: "danger" | "neutral" | "success" }> = {
  open: { label: "Open", tone: "danger" },
  dismissed: { label: "Dismissed", tone: "neutral" },
  clawedBack: { label: "Clawed back", tone: "success" },
};

/**
 * Wallets whose earning looked unusual: the velocity limit refused a reward,
 * or rewards came in a burst. Staff look at the person's statement, then
 * dismiss the flag or take tokens back (never more than the balance).
 */
export default function WalletFlagsPage() {
  const canView = useStaffPermission("rewards:flags:view");

  return (
    <PageLayout
      title="Flagged Wallets"
      subtitle="People whose token earning hit the velocity limit or came in a burst."
    >
      {canView ? (
        <Flags />
      ) : (
        <Notice
          title="You can't see flagged wallets"
          body="This needs the rewards:flags:view permission."
        />
      )}
    </PageLayout>
  );
}

const Flags = () => {
  const canSeeUsers = useStaffPermission("users:accounts:view");
  const [status, setStatus] = useState<FlagFilter>("open");
  const [page, setPage] = useState(1);
  const [reviewing, setReviewing] = useState<WalletFlag | null>(null);
  const { data, isLoading } = useWalletFlags(status, page, PAGE_SIZE);
  const items = data?.items ?? [];

  const userIds = [...new Set(items.map((f) => f.userId))];
  const { data: users } = usePlatformUsers({
    ids: userIds,
    pageSize: 100,
    enabled: canSeeUsers && userIds.length > 0,
  });
  const names = useMemo(() => new Map(users?.items.map((u) => [u.userId, u.displayName])), [users]);

  const columns = useMemo(
    () =>
      createColumns<WalletFlag>({
        columns: [
          {
            id: "person",
            header: "Person",
            cell: ({ row: { original: f } }) =>
              canSeeUsers ? (
                <Link
                  href={`/users/${f.userId}`}
                  className="block min-w-40 text-sm hover:underline"
                >
                  {names.get(f.userId) ?? short(f.userId)}
                </Link>
              ) : (
                <span className="font-mono text-xs">{short(f.userId)}</span>
              ),
          },
          {
            id: "kind",
            header: "Why",
            cell: ({ row: { original: f } }) => (
              <div className="min-w-56">
                <span className="text-foreground block text-sm">{FLAG_KIND_LABEL[f.kind]}</span>
                <span className="text-muted-foreground block text-xs">{f.detail}</span>
              </div>
            ),
          },
          {
            id: "raised",
            header: "Raised",
            cell: ({ row: { original: f } }) => (
              <span className="text-muted-foreground text-xs">{formatDate(f.createdAt)}</span>
            ),
          },
          {
            id: "status",
            header: "Status",
            cell: ({ row: { original: f } }) => (
              <div className="min-w-32">
                <Badge appearance="soft" tone={STATUS[f.status].tone}>
                  {STATUS[f.status].label}
                </Badge>
                {f.resolution && (
                  <span className="text-muted-foreground mt-1 block truncate text-xs">
                    {f.resolution}
                  </span>
                )}
              </div>
            ),
          },
          {
            id: "actions",
            header: "",
            cell: ({ row: { original: f } }) => (
              <Button size="sm" variant="outline" onClick={() => setReviewing(f)}>
                Review
              </Button>
            ),
          },
        ] satisfies Column<WalletFlag>[],
      }),
    [canSeeUsers, names],
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <Select
          value={status}
          onValueChange={(v) => {
            setStatus(v as FlagFilter);
            setPage(1);
          }}
        >
          <SelectTrigger className="w-44" aria-label="Status">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {FILTERS.map((f) => (
              <SelectItem key={f.value} value={f.value}>
                {f.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {isLoading ? (
        <Skeleton skeleton="table" />
      ) : items.length === 0 ? (
        <div className="border-border bg-card rounded-xs border px-6 py-16 text-center">
          <ShieldAlert className="text-muted-foreground mx-auto size-8" strokeWidth={1.5} />
          <p className="font-display text-foreground mt-3 text-lg">No flagged wallets</p>
          <p className="text-muted-foreground mt-1 text-sm">
            {status === "open" ? "Nothing needs a look right now." : "Nothing matches this filter."}
          </p>
        </div>
      ) : (
        <DataTable
          columns={columns}
          data={items}
          total={data?.total ?? 0}
          pageSize={PAGE_SIZE}
          page={page}
          onPageChange={setPage}
          showPageSizeChange={false}
        />
      )}

      {reviewing && (
        <ReviewDialog
          flag={reviewing}
          name={names.get(reviewing.userId) ?? short(reviewing.userId)}
          onClose={() => setReviewing(null)}
        />
      )}
    </div>
  );
};

/** The person's wallet, and the two things staff can do about a flag. */
const ReviewDialog = ({
  flag,
  name,
  onClose,
}: {
  flag: WalletFlag;
  name: string;
  onClose: () => void;
}) => {
  const canAct = useStaffPermission("rewards:tokens:clawback");
  const { data: wallet, isLoading } = useStaffUserWallet(flag.userId);
  const dismiss = useDismissFlag();
  const clawback = useClawback();
  const [mode, setMode] = useState<"view" | "dismiss" | "clawback">("view");
  const [note, setNote] = useState("");
  const [amount, setAmount] = useState("");
  const tokens = Number.parseInt(amount, 10);
  const open = flag.status === "open";

  const rewardsToday = (wallet?.entries ?? []).filter(
    (e) => e.kind === "reward" && e.createdAt.slice(0, 10) === flag.createdAt.slice(0, 10),
  );

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{name}</DialogTitle>
          <DialogDescription>
            {FLAG_KIND_LABEL[flag.kind]}: {flag.detail}
          </DialogDescription>
        </DialogHeader>

        {isLoading || !wallet ? (
          <Skeleton skeleton="widget" />
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-3 text-sm">
              <Stat label="Balance" value={wallet.balance.toLocaleString()} />
              <Stat label="Rewards that day" value={String(rewardsToday.length)} />
              <Stat
                label="Earned that day"
                value={rewardsToday.reduce((s, e) => s + e.amount, 0).toLocaleString()}
              />
            </div>

            <div className="border-border max-h-64 overflow-y-auto rounded-xs border">
              <table className="w-full text-xs">
                <thead className="bg-muted/40 text-muted-foreground sticky top-0 text-left">
                  <tr>
                    <th className="px-3 py-2 font-medium">When</th>
                    <th className="px-3 py-2 font-medium">What</th>
                    <th className="px-3 py-2 text-right font-medium">Tokens</th>
                  </tr>
                </thead>
                <tbody>
                  {wallet.entries.map((e) => (
                    <tr key={e.id} className="border-border border-t">
                      <td className="text-muted-foreground px-3 py-1.5 whitespace-nowrap">
                        {new Date(e.createdAt).toLocaleString()}
                      </td>
                      <td className="text-foreground px-3 py-1.5">{e.memo || e.kind}</td>
                      <td className="mono-data px-3 py-1.5 text-right">
                        {e.amount > 0 ? `+${e.amount}` : e.amount}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {wallet.clawbacks.length > 0 && (
              <div className="space-y-1">
                <p className="text-foreground text-xs font-medium">Earlier clawbacks</p>
                {wallet.clawbacks.map((c) => (
                  <p key={c.id} className="text-muted-foreground text-xs">
                    {formatDate(c.createdAt)}: took {c.taken} of {c.requested}
                    {c.shortfall > 0 ? ` (${c.shortfall} short)` : ""}. {c.reason}
                  </p>
                ))}
              </div>
            )}

            {mode === "dismiss" && (
              <Field label="Why is this fine?" htmlFor="flag-note">
                <Textarea
                  id="flag-note"
                  rows={2}
                  maxLength={500}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="For example: a study group finishing a course together"
                />
              </Field>
            )}

            {mode === "clawback" && (
              <div className="grid gap-3 sm:grid-cols-[9rem_1fr]">
                <Field label="Tokens" htmlFor="claw-amount">
                  <Input
                    id="claw-amount"
                    type="number"
                    inputMode="numeric"
                    min={1}
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                  />
                </Field>
                <Field label="Reason (on their statement)" htmlFor="claw-reason">
                  <Input
                    id="claw-reason"
                    maxLength={500}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="For example: rewards from a farmed quiz"
                  />
                </Field>
                <p className="text-muted-foreground text-xs sm:col-span-2">
                  Never more than their balance ({wallet.balance.toLocaleString()}). Anything above
                  it is recorded as a shortfall, not taken.
                </p>
              </div>
            )}
          </div>
        )}

        <DialogFooter>
          {mode === "view" ? (
            <>
              <Button variant="ghost" onClick={onClose}>
                Close
              </Button>
              {canAct && open && (
                <>
                  <Button variant="outline" onClick={() => setMode("dismiss")}>
                    Dismiss
                  </Button>
                  <Button
                    variant="destructive"
                    onClick={() => setMode("clawback")}
                    disabled={!wallet}
                  >
                    Take tokens back
                  </Button>
                </>
              )}
            </>
          ) : (
            <>
              <Button
                variant="ghost"
                onClick={() => {
                  setMode("view");
                  setNote("");
                  setAmount("");
                }}
              >
                Back
              </Button>
              {mode === "dismiss" ? (
                <Button
                  disabled={!note.trim() || dismiss.isPending}
                  onClick={() =>
                    dismiss.mutate({ flagId: flag.id, note: note.trim() }, { onSuccess: onClose })
                  }
                >
                  Dismiss flag
                </Button>
              ) : (
                <HoldToConfirmButton
                  disabled={!note.trim() || !(tokens > 0)}
                  pending={clawback.isPending}
                  onConfirm={() =>
                    clawback.mutate(
                      { userId: flag.userId, amount: tokens, reason: note.trim(), flagId: flag.id },
                      { onSuccess: onClose },
                    )
                  }
                >
                  Hold to take back {tokens > 0 ? Math.min(tokens, wallet?.balance ?? 0) : ""}{" "}
                  tokens
                </HoldToConfirmButton>
              )}
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

const Stat = ({ label, value }: { label: string; value: string }) => (
  <div className="border-border rounded-xs border px-3 py-2">
    <p className="text-muted-foreground text-xs">{label}</p>
    <p className="mono-data text-foreground text-base">{value}</p>
  </div>
);

const short = (id: string) => `${id.slice(0, 8)}…`;
