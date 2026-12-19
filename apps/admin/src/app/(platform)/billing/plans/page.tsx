"use client";

import { ArrowLeft, Tag } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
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
  Input,
  PageLayout,
  Skeleton,
  Textarea,
  createColumns,
  useClientPage,
  type Column,
} from "@datarango/ui";

import { ChangeHistory } from "@/components/change-history";
import { Field } from "@/components/form";
import { Notice, formatDate } from "@/components/people-ui";
import {
  formatMoney,
  toMinor,
  usePriceBook,
  useRepriceBand,
  type PriceBookBand,
  type PriceBookPlan,
} from "@/hooks/operations";

const AUDIENCE_LABEL = { business: "Organizations", consumer: "Individuals" } as const;

/**
 * The price book. Prices are never edited in place: repricing publishes a new
 * version under a new code and retires the old one from the same moment, so
 * everyone already subscribed keeps the price they agreed to.
 */
export default function PlansPage() {
  const canView = useStaffPermission("billing:organization:view");
  const canManage = useStaffPermission("billing:plans:manage");

  return (
    <PageLayout
      title="Plans and pricing"
      subtitle="What Datarango charges. New prices apply to new sales; existing subscribers keep theirs."
    >
      <Link
        href="/billing"
        className="text-muted-foreground hover:text-foreground mb-4 inline-flex items-center gap-1 text-sm"
      >
        <ArrowLeft className="size-4" /> Billing operations
      </Link>
      {canView || canManage ? (
        <PriceBookView canManage={canManage} />
      ) : (
        <Notice
          title="You can't see pricing"
          body="This needs billing:organization:view or billing:plans:manage."
        />
      )}
    </PageLayout>
  );
}

const planStatus = (p: PriceBookPlan) =>
  p.effectiveTo ? (
    <Badge tone="neutral">Replaced</Badge>
  ) : !p.enabled ? (
    <Badge tone="warning">Off sale</Badge>
  ) : p.onSale ? (
    <Badge tone="success">On sale</Badge>
  ) : (
    <Badge tone="neutral">Scheduled</Badge>
  );

const PriceBookView = ({ canManage }: { canManage: boolean }) => {
  const { data, isLoading } = usePriceBook();
  const [showRetired, setShowRetired] = useState(false);
  const [band, setBand] = useState<PriceBookBand | null>(null);
  const router = useRouter();

  const plans = useMemo(
    () => (data?.plans ?? []).filter((p) => showRetired || !p.effectiveTo),
    [data, showRetired],
  );
  const bands = useMemo(
    () => (data?.bands ?? []).filter((b) => showRetired || !b.effectiveTo),
    [data, showRetired],
  );
  const pagedPlans = useClientPage(plans);
  const pagedBands = useClientPage(bands);

  const planColumns = useMemo(
    () =>
      createColumns<PriceBookPlan>({
        columns: [
          {
            id: "plan",
            header: "Plan",
            cell: ({ row: { original: p } }) => (
              <div className="min-w-48">
                <span className="text-foreground block font-medium">{p.name}</span>
                <span className="text-muted-foreground block font-mono text-xs">{p.code}</span>
              </div>
            ),
          },
          {
            id: "for",
            header: "For",
            cell: ({ row: { original: p } }) => (
              <span className="text-sm">{AUDIENCE_LABEL[p.audience]}</span>
            ),
          },
          {
            id: "tier",
            header: "Tier",
            cell: ({ row: { original: p } }) => (
              <span className="text-sm capitalize">{p.tier}</span>
            ),
          },
          {
            id: "price",
            header: "Price",
            cell: ({ row: { original: p } }) => (
              <span className="text-sm">
                <span className="mono-data">{formatMoney(p.unitAmountMinor, p.currency)}</span>
                <span className="text-muted-foreground">
                  {p.kind === "perSeat" ? " /seat" : ""} /{p.interval === "yearly" ? "yr" : "mo"}
                </span>
              </span>
            ),
          },
          {
            id: "subscribers",
            header: "Subscribers",
            cell: ({ row: { original: p } }) => <span className="mono-data">{p.subscribers}</span>,
          },
          { id: "status", header: "Status", cell: ({ row: { original: p } }) => planStatus(p) },
          {
            id: "from",
            header: "From",
            cell: ({ row: { original: p } }) => (
              <span className="text-muted-foreground text-xs">{formatDate(p.effectiveFrom)}</span>
            ),
          },
          {
            id: "until",
            header: "Until",
            cell: ({ row: { original: p } }) => (
              <span className="text-muted-foreground text-xs">
                {p.effectiveTo ? formatDate(p.effectiveTo) : "—"}
              </span>
            ),
          },
        ] satisfies Column<PriceBookPlan>[],
        onRowClick: (row) => router.push(`/billing/plans/${row.original.code}`),
      }),
    [router],
  );

  const bandColumns = useMemo(
    () =>
      createColumns<PriceBookBand>({
        columns: [
          {
            id: "band",
            header: "Band",
            cell: ({ row: { original: b } }) => (
              <span className="font-mono text-sm">
                {b.code} · {b.currency}
              </span>
            ),
          },
          {
            id: "seats",
            header: "Seats",
            cell: ({ row: { original: b } }) => (
              <span className="mono-data text-sm">
                {b.minSeats.toLocaleString()}
                {b.maxSeats ? ` – ${b.maxSeats.toLocaleString()}` : "+"}
              </span>
            ),
          },
          {
            id: "price",
            header: "Price / seat / month",
            cell: ({ row: { original: b } }) => (
              <span className="mono-data text-sm">
                {b.unitAmountMinor !== null
                  ? formatMoney(b.unitAmountMinor, b.currency)
                  : "Quoted by sales"}
              </span>
            ),
          },
          {
            id: "floor",
            header: "Lowest quote",
            cell: ({ row: { original: b } }) => (
              <span className="mono-data text-muted-foreground text-sm">
                {b.floorAmountMinor !== null ? formatMoney(b.floorAmountMinor, b.currency) : "—"}
              </span>
            ),
          },
          {
            id: "from",
            header: "From",
            cell: ({ row: { original: b } }) => (
              <span className="text-muted-foreground text-xs">{formatDate(b.effectiveFrom)}</span>
            ),
          },
          {
            id: "status",
            header: "Status",
            cell: ({ row: { original: b } }) =>
              b.effectiveTo ? (
                <Badge tone="neutral">Replaced</Badge>
              ) : (
                <Badge tone="success">Current</Badge>
              ),
          },
        ] satisfies Column<PriceBookBand>[],
        // A replaced band is history; only the current one can be repriced.
        actions: canManage
          ? (b) => [
              { label: "Reprice", icon: Tag, hidden: !!b.effectiveTo, onClick: () => setBand(b) },
            ]
          : undefined,
      }),
    [canManage],
  );

  if (isLoading) return <Skeleton skeleton="page" />;
  if (!data) return <Notice title="Couldn't load the price book" body="Try again." />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button size="sm" variant="outline" onClick={() => setShowRetired((v) => !v)}>
          {showRetired ? "Hide replaced prices" : "Show replaced prices"}
        </Button>
        {canManage && (
          <Button asChild size="sm">
            <Link href="/billing/plans/new">New plan</Link>
          </Button>
        )}
      </div>

      <section className="border-border bg-card overflow-x-auto rounded-xs border">
        <h2 className="text-foreground px-4 pt-4 text-sm font-medium">Plans</h2>
        <div className="p-4 pt-3">
          <DataTable columns={planColumns} data={pagedPlans.rows} {...pagedPlans.table} />
        </div>
      </section>

      <section className="border-border bg-card overflow-x-auto rounded-xs border">
        <div className="px-4 pt-4">
          <h2 className="text-foreground text-sm font-medium">Enterprise seat bands</h2>
          <p className="text-muted-foreground text-sm">
            Per-seat monthly prices by organization size. A band with no price is quoted by sales.
          </p>
        </div>
        <div className="p-4 pt-3">
          <DataTable columns={bandColumns} data={pagedBands.rows} {...pagedBands.table} />
        </div>
      </section>

      <section className="border-border bg-card overflow-x-auto rounded-xs border">
        <h2 className="text-foreground px-4 pt-4 text-sm font-medium">Price changes</h2>
        {data.history.length === 0 ? (
          <p className="text-muted-foreground px-4 pt-1 pb-4 text-sm">
            No changes since prices became editable here.
          </p>
        ) : (
          <div className="p-4 pt-3">
            <ChangeHistory
              entries={data.history.map((h) => ({
                id: h.id,
                at: h.createdAt,
                summary: h.action,
                reason: h.reason,
              }))}
            />
          </div>
        )}
      </section>

      {band && <BandDialog band={band} onClose={() => setBand(null)} />}
    </div>
  );
};

const BandDialog = ({ band, onClose }: { band: PriceBookBand; onClose: () => void }) => {
  const reprice = useRepriceBand();
  const [quoted, setQuoted] = useState(band.unitAmountMinor === null);
  const [price, setPrice] = useState(
    band.unitAmountMinor !== null ? String(band.unitAmountMinor / 100) : "",
  );
  const [floor, setFloor] = useState(
    band.floorAmountMinor !== null ? String(band.floorAmountMinor / 100) : "",
  );
  const [reason, setReason] = useState("");
  const unit = quoted ? null : toMinor(price);
  const floorMinor = floor.trim() ? toMinor(floor) : null;
  const valid = (quoted || (unit !== null && unit > 0)) && reason.trim().length >= 3;

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            Reprice {band.code} ({band.currency})
          </DialogTitle>
          <DialogDescription>
            The new price applies to new enterprise sales from now. Organizations already in this
            band keep their price until renewal.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={`Price per seat (${band.currency})`} htmlFor="band-price">
            <Input
              id="band-price"
              inputMode="decimal"
              disabled={quoted}
              value={price}
              onChange={(e) => setPrice(e.target.value.replace(/[^\d.]/g, ""))}
            />
          </Field>
          <Field label="Lowest quote (optional)" htmlFor="band-floor">
            <Input
              id="band-floor"
              inputMode="decimal"
              value={floor}
              onChange={(e) => setFloor(e.target.value.replace(/[^\d.]/g, ""))}
            />
          </Field>
          <label className="flex items-center gap-2 text-sm sm:col-span-2">
            <input type="checkbox" checked={quoted} onChange={(e) => setQuoted(e.target.checked)} />
            Quoted by sales (no list price)
          </label>
          <Field label="Reason" htmlFor="band-reason" span="full">
            <Textarea
              id="band-reason"
              rows={2}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </Field>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            disabled={!valid || reprice.isPending}
            onClick={() =>
              reprice.mutate(
                {
                  bandId: band.id,
                  unitAmountMinor: unit,
                  floorAmountMinor: floorMinor,
                  reason: reason.trim(),
                },
                { onSuccess: onClose },
              )
            }
          >
            Publish new price
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
