"use client";

import { MailCheck, Plus } from "lucide-react";
import { useState } from "react";

import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@datarango/ui";

import { CopyButton, Field, formatDate, roleLabel } from "@/components/console-ui";
import { useInviteMember, type InviteInfo } from "@/hooks/orgs";

/**
 * Invite one person. After sending, the dialog shows the link (for sharing by
 * hand) and says whether we emailed it, which follows the org's notification
 * setting.
 */
export const InviteMemberDialog = ({ orgId, roles }: { orgId: string; roles: string[] }) => {
  const invite = useInviteMember(orgId);
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("member");
  const [sent, setSent] = useState<InviteInfo | null>(null);

  const options = roles.length ? roles : ["admin", "manager", "instructor", "member"];
  const valid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());

  const close = (next: boolean) => {
    setOpen(next);
    if (!next) {
      setEmail("");
      setRole("member");
      setSent(null);
      invite.reset();
    }
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!valid) return;
    invite.mutate({ email: email.trim(), role }, { onSuccess: setSent });
  };

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogTrigger asChild>
        <Button>
          <Plus className="size-4" />
          Invite member
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        {sent ? (
          <>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <MailCheck className="text-success size-5" />
                Invitation ready
              </DialogTitle>
              <DialogDescription>
                {sent.emailed
                  ? `We've emailed ${sent.email}. You can also share the link yourself.`
                  : `Invitation emails are off for this organization, so share this link with ${sent.email}.`}
              </DialogDescription>
            </DialogHeader>
            {sent.acceptUrl && (
              <div className="space-y-2">
                <div className="border-hairline bg-muted/40 flex items-center gap-2 rounded-xs border p-2">
                  <span className="mono-data text-ink min-w-0 flex-1 truncate text-xs">
                    {sent.acceptUrl}
                  </span>
                  <CopyButton value={sent.acceptUrl} label="Copy link" />
                </div>
                <p className="text-muted-foreground text-xs">
                  Joins as {roleLabel(sent.role)}. Works until {formatDate(sent.expiresAt)}, and
                  only for {sent.email}.
                </p>
              </div>
            )}
            <DialogFooter>
              <Button variant="ghost" onClick={() => setSent(null)}>
                Invite someone else
              </Button>
              <Button onClick={() => close(false)}>Done</Button>
            </DialogFooter>
          </>
        ) : (
          <form onSubmit={submit} className="space-y-5">
            <DialogHeader>
              <DialogTitle>Invite member</DialogTitle>
              <DialogDescription>
                They join when they open the link and sign in with this email address.
              </DialogDescription>
            </DialogHeader>
            <div className="grid gap-4 sm:grid-cols-[1fr_11rem]">
              <Field label="Email" htmlFor="invite-email">
                <Input
                  id="invite-email"
                  type="email"
                  autoFocus
                  placeholder="person@company.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </Field>
              <Field label="Role" htmlFor="invite-role">
                <Select value={role} onValueChange={setRole}>
                  <SelectTrigger id="invite-role" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {options.map((r) => (
                      <SelectItem key={r} value={r}>
                        {roleLabel(r)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            </div>
            <DialogFooter>
              <Button type="button" variant="ghost" onClick={() => close(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={!valid || invite.isPending}>
                {invite.isPending ? "Sending…" : "Send invitation"}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
};
