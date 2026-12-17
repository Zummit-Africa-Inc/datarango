"use client";

import { useState } from "react";

import {
  Badge,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Textarea,
  formatInvoiceNumber,
} from "@datarango/ui";

import { Field } from "@/components/form";
import {
  usePlatformOrg,
  useSendInvoice,
  type OrgInvoice,
  type OrgInvoiceStatus,
} from "@/hooks/operations";

const STATUS: Record<
  OrgInvoiceStatus,
  { label: string; tone: "success" | "danger" | "warning" | "neutral" }
> = {
  open: { label: "Awaiting payment", tone: "warning" },
  paid: { label: "Paid", tone: "success" },
  uncollectible: { label: "Overdue", tone: "danger" },
  void: { label: "Void", tone: "neutral" },
  noCharge: { label: "Nothing to pay", tone: "neutral" },
};

export const InvoiceStatusBadge = ({ status }: { status: OrgInvoiceStatus }) => {
  const s = STATUS[status] ?? { label: status, tone: "neutral" as const };
  return <Badge tone={s.tone}>{s.label}</Badge>;
};

/** Most addresses one send goes to; economy refuses more. */
const MAX_RECIPIENTS = 10;

const splitAddresses = (text: string) =>
  text
    .split(/[\s,;]+/)
    .map((a) => a.trim())
    .filter(Boolean);

/**
 * Emails an organisation one of its invoices. Starts with the org's billing
 * email, or its owners when none is set; staff can change the list. Each send
 * is a new email and a line in the org's billing history.
 */
export const SendInvoiceDialog = ({
  orgId,
  invoice,
  onClose,
}: {
  orgId: string;
  invoice: OrgInvoice;
  onClose: () => void;
}) => {
  const { data: org, isLoading } = usePlatformOrg(orgId);
  const send = useSendInvoice();
  const [edited, setEdited] = useState<string | null>(null);
  const [note, setNote] = useState("");

  const suggested = (() => {
    if (!org) return "";
    if (org.org.profile.billingEmail) return org.org.profile.billingEmail;
    return org.members
      .filter((m) => m.role.toLowerCase() === "owner" && !m.deactivatedAt && m.email)
      .map((m) => m.email)
      .join(", ");
  })();

  const text = edited ?? suggested;
  const recipients = splitAddresses(text);
  const tooMany = recipients.length > MAX_RECIPIENTS;
  const number = formatInvoiceNumber(invoice.number);

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Send invoice {number}</DialogTitle>
          <DialogDescription>
            Each address gets an email with the amount, the due date and a link to the invoice in
            their console.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <Field
            label="Send to"
            htmlFor="invoice-recipients"
            hint={
              tooMany
                ? `At most ${MAX_RECIPIENTS} addresses.`
                : org && !org.org.profile.billingEmail
                  ? "This organization has no billing email, so its owners are filled in."
                  : "Separate addresses with commas."
            }
          >
            <Input
              id="invoice-recipients"
              value={text}
              disabled={isLoading}
              placeholder="billing@example.com"
              onChange={(e) => setEdited(e.target.value)}
            />
          </Field>
          <Field label="Note (optional)" htmlFor="invoice-note" hint="Shown above the invoice.">
            <Textarea
              id="invoice-note"
              rows={3}
              maxLength={1000}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </Field>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            disabled={recipients.length === 0 || tooMany || send.isPending}
            onClick={() =>
              send.mutate(
                {
                  orgId,
                  invoiceId: invoice.id,
                  recipients,
                  note: note.trim() || undefined,
                  orgName: org?.org.name,
                },
                { onSuccess: onClose },
              )
            }
          >
            {send.isPending ? "Sending…" : "Send invoice"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
