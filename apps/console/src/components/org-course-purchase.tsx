"use client";

import { CheckCircle2, CreditCard } from "lucide-react";
import { useState } from "react";

import { usePermission } from "@datarango/auth";
import {
  Button,
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  toast,
} from "@datarango/ui";

import { Permission } from "@/components/console-ui";
import { formatMoney } from "@/hooks/billing";
import {
  useBuyCourseForOrg,
  useCatalogueCoursePrice,
  useOrgCoursePurchases,
} from "@/hooks/course-purchases";

/**
 * Shown under a selected catalogue course that has a price: whether the org
 * already owns it, and a way to buy it once for everyone it assigns it to.
 * A subscription that covers the catalogue makes this unnecessary; the
 * server decides at assignment either way.
 */
export const OrgCoursePurchase = ({ courseId, title }: { courseId: string; title: string }) => {
  const canView = usePermission("org.billing.view");
  const canBuy = usePermission("org.billing.manage");
  const { data: priceData } = useCatalogueCoursePrice(courseId);
  const { data: purchases } = useOrgCoursePurchases(canView);
  const buy = useBuyCourseForOrg();
  const [open, setOpen] = useState(false);
  const [redirecting, setRedirecting] = useState(false);

  const price = priceData?.price;
  if (!price?.enabled || !price.amountMinor || !price.currency) return null;

  const owned = (purchases?.purchases ?? []).some(
    (p) => p.courseId === courseId && (p.status === "granted" || p.status === "paid"),
  );
  const amount = formatMoney(price.amountMinor, price.currency);

  return (
    <div className="border-hairline bg-muted/30 flex flex-wrap items-center gap-3 rounded-xs border p-4">
      {owned ? (
        <>
          <CheckCircle2 className="text-success size-5 shrink-0" />
          <p className="text-ink text-sm">Your organization owns this course.</p>
        </>
      ) : (
        <>
          <CreditCard className="text-muted-foreground size-5 shrink-0" />
          <div className="min-w-0 flex-1 text-sm">
            <p className="text-ink font-medium">Paid course · {amount}</p>
            <p className="text-muted-foreground">
              Covered if your plan includes the catalogue. Otherwise, buy it once for your
              organization and assign it to anyone.
            </p>
          </div>
          {canBuy ? (
            <Button onClick={() => setOpen(true)}>Buy for {amount}</Button>
          ) : (
            <p className="text-muted-foreground text-xs">
              Buying needs <Permission name="org.billing.manage" />.
            </p>
          )}
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Buy {title} for your organization?</DialogTitle>
                <DialogDescription>
                  {amount} is charged to your organization&apos;s billing. Afterwards you can assign
                  the course to any member.
                </DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <DialogClose asChild>
                  <Button variant="outline">Cancel</Button>
                </DialogClose>
                <Button
                  disabled={buy.isPending || redirecting}
                  onClick={() =>
                    buy.mutate(
                      { courseId, forOrganization: true },
                      {
                        onSuccess: (result) => {
                          if (result.checkoutUrl) {
                            setRedirecting(true);
                            window.location.assign(result.checkoutUrl);
                            return;
                          }
                          toast.success("Course bought. You can assign it to members now.");
                          setOpen(false);
                        },
                      },
                    )
                  }
                >
                  {redirecting
                    ? "Opening the payment page…"
                    : buy.isPending
                      ? "Paying…"
                      : `Pay ${amount}`}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </>
      )}
    </div>
  );
};
