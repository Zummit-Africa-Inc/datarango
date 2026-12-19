"use client";

import { useTranslations } from "next-intl";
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

import { CopyButton, Field, useFormatDate, useRoleLabel } from "@/components/console-ui";
import { useInviteMember, type InviteInfo } from "@/hooks/orgs";

/**
 * Invite one person. After sending, the dialog shows the link (for sharing by
 * hand) and says whether we emailed it, which follows the org's notification
 * setting.
 */
export const InviteMemberDialog = ({ orgId, roles }: { orgId: string; roles: string[] }) => {
  const t = useTranslations("console.invite");
  const tc = useTranslations("console.common");
  const formatDate = useFormatDate();
  const roleLabel = useRoleLabel();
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
          {t("title")}
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        {sent ? (
          <>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <MailCheck className="text-success size-5" />
                {t("ready")}
              </DialogTitle>
              <DialogDescription>
                {sent.emailed
                  ? t("emailed", { email: sent.email })
                  : t("notEmailed", { email: sent.email })}
              </DialogDescription>
            </DialogHeader>
            {sent.acceptUrl && (
              <div className="space-y-2">
                <div className="border-border bg-muted/40 flex items-center gap-2 rounded-xs border p-2">
                  <span className="mono-data text-foreground min-w-0 flex-1 truncate text-xs">
                    {sent.acceptUrl}
                  </span>
                  <CopyButton value={sent.acceptUrl} label={t("copyLink")} />
                </div>
                <p className="text-muted-foreground text-xs">
                  {t("terms", {
                    role: roleLabel(sent.role),
                    date: formatDate(sent.expiresAt),
                    email: sent.email,
                  })}
                </p>
              </div>
            )}
            <DialogFooter>
              <Button variant="ghost" onClick={() => setSent(null)}>
                {t("another")}
              </Button>
              <Button onClick={() => close(false)}>{t("done")}</Button>
            </DialogFooter>
          </>
        ) : (
          <form onSubmit={submit} className="space-y-5">
            <DialogHeader>
              <DialogTitle>{t("title")}</DialogTitle>
              <DialogDescription>{t("description")}</DialogDescription>
            </DialogHeader>
            <div className="grid gap-4 sm:grid-cols-[1fr_11rem]">
              <Field label={t("email")} htmlFor="invite-email">
                <Input
                  id="invite-email"
                  type="email"
                  autoFocus
                  placeholder={t("emailPlaceholder")}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </Field>
              <Field label={t("role")} htmlFor="invite-role">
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
                {tc("cancel")}
              </Button>
              <Button type="submit" disabled={!valid || invite.isPending}>
                {invite.isPending ? t("sending") : t("send")}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
};
