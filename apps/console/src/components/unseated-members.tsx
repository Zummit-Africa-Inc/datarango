"use client";

import { useTranslations } from "next-intl";

import { usePermission } from "@datarango/auth";
import { Button } from "@datarango/ui";

import { useFormatBeforeVat } from "@/components/console-ui";
import { useAssignSeats, type SeatLedger } from "@/hooks/billing";
import { useSalesUrl } from "@/hooks/sales-url";
import { memberLabel, useOrgMembers } from "@/hooks/orgs";
import { unseatedMembers } from "@/lib/seats";

/** Most people the service seats at once. */
const MAX_AT_ONCE = 50;
const SHOWN = 10;

/**
 * Members with no seat, who don't have the plan's access. Shown only when
 * there are some; a free seat can be given to one or to everyone.
 */
export const UnseatedMembers = ({
  orgId,
  seats,
  canManage,
}: {
  orgId: string | null;
  seats: SeatLedger;
  canManage: boolean;
}) => {
  const t = useTranslations("console.billing.unseated");
  const tp = useTranslations("console.billing.people");
  const beforeVat = useFormatBeforeVat();
  const salesUrl = useSalesUrl();
  const canViewMembers = usePermission("org.members.view");
  const { data: members } = useOrgMembers(canViewMembers ? orgId : null);
  const assign = useAssignSeats();
  // A plan that isn't sold by the seat has no seats to be without.
  if (!members || seats.minSeats === 0) return null;

  const unseated = unseatedMembers(members, seats.holdings);
  if (unseated.length === 0) return null;

  const missing = unseated.length - seats.available;
  // Billed by member: everyone can be added at once, at the prorated price.
  const byMember = seats.billedByMember === true;
  const overLimit =
    byMember && seats.maxSeats != null && seats.consumed + unseated.length > seats.maxSeats;
  const cost = Math.max(0, missing) * (seats.nextMemberMinor ?? 0);
  return (
    <section className="border-border bg-card rounded-xs border p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-foreground text-sm font-medium">
            {t("title", { count: unseated.length })}
          </h2>
          <p className="text-muted-foreground mt-1 text-xs">
            {overLimit
              ? tp.rich("overLimit", {
                  max: seats.maxSeats ?? 0,
                  link: (chunks) => (
                    <a
                      className="text-foreground underline underline-offset-2"
                      href={salesUrl}
                      rel="noreferrer"
                      target="_blank"
                    >
                      {chunks}
                    </a>
                  ),
                })
              : byMember && missing > 0
                ? tp("chargeNote")
                : missing > 0
                  ? t("notEnough", { count: missing })
                  : t("enough", { count: seats.available })}
          </p>
        </div>
        {canManage && byMember && missing > 0 && !overLimit && !seats.awaiting && (
          <Button
            disabled={assign.isPending}
            onClick={() => assign.mutate({ userIds: unseated.map((m) => m.userId) })}
            size="sm"
          >
            {tp("chargeAll", { amount: beforeVat(cost, seats.currency, seats.vatPercent) })}
          </Button>
        )}
        {canManage && missing <= 0 && unseated.length > 1 && unseated.length <= MAX_AT_ONCE && (
          <Button
            disabled={assign.isPending}
            onClick={() => assign.mutate({ userIds: unseated.map((m) => m.userId) })}
            size="sm"
          >
            {t("giveAll")}
          </Button>
        )}
      </div>
      <ul className="divide-border mt-3 divide-y text-sm">
        {unseated.slice(0, SHOWN).map((member) => (
          <li className="flex items-center justify-between gap-3 py-2" key={member.userId}>
            <span className="text-foreground truncate">{memberLabel(member)}</span>
            {canManage && seats.available > 0 && (
              <Button
                aria-label={t("giveTo", { name: memberLabel(member) })}
                disabled={assign.isPending}
                onClick={() => assign.mutate({ userIds: [member.userId] })}
                size="sm"
                variant="outline"
              >
                {t("give")}
              </Button>
            )}
          </li>
        ))}
      </ul>
      {unseated.length > SHOWN && (
        <p className="text-muted-foreground mt-2 text-xs">
          {t("more", { count: unseated.length - SHOWN })}
        </p>
      )}
    </section>
  );
};
