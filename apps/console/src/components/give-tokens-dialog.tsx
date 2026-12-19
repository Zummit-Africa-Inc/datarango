"use client";

import { useFormatter, useTranslations } from "next-intl";
import { Gift } from "lucide-react";
import { useState } from "react";

import { useActiveOrg, useUser } from "@datarango/auth";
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
  Textarea,
} from "@datarango/ui";

import { Field } from "@/components/console-ui";
import { memberLabel, useOrgMembers } from "@/hooks/orgs";
import { useGiveOrgTokens } from "@/hooks/wallet";

/**
 * Give tokens from the organization's wallet to one member, with a reason
 * that shows on both statements. Not a reward, so it doesn't count towards
 * the member's earning limits. Nobody can give tokens to themselves.
 */
export const GiveTokensDialog = ({ balance }: { balance: number }) => {
  const t = useTranslations("console.wallet.give");
  const tc = useTranslations("console.common");
  const format = useFormatter();
  const { activeOrgId } = useActiveOrg();
  const user = useUser();
  const [open, setOpen] = useState(false);
  const { data: members } = useOrgMembers(open ? activeOrgId : null);
  const give = useGiveOrgTokens();
  const [memberId, setMemberId] = useState("");
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");

  const eligible = (members ?? [])
    .filter((m) => m.active && !m.suspended && m.userId !== user?.id)
    .sort((a, b) => memberLabel(a).localeCompare(memberLabel(b)));
  const tokens = Number.parseInt(amount, 10);
  const valid =
    !!memberId && Number.isFinite(tokens) && tokens > 0 && tokens <= balance && !!reason.trim();

  const close = (next: boolean) => {
    setOpen(next);
    if (!next) {
      setMemberId("");
      setAmount("");
      setReason("");
      give.reset();
    }
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!valid) return;
    give.mutate(
      { userId: memberId, amount: tokens, reason: reason.trim() },
      { onSuccess: () => close(false) },
    );
  };

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogTrigger asChild>
        <Button variant="outline" disabled={balance <= 0}>
          <Gift className="size-4" />
          {t("action")}
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <form onSubmit={submit} className="space-y-5">
          <DialogHeader>
            <DialogTitle>{t("title")}</DialogTitle>
            <DialogDescription>
              {t("description", { balance: format.number(balance) })}
            </DialogDescription>
          </DialogHeader>
          <Field label={t("member")} htmlFor="gift-member">
            <Select value={memberId} onValueChange={setMemberId}>
              <SelectTrigger id="gift-member" className="w-full">
                <SelectValue placeholder={t("memberPlaceholder")} />
              </SelectTrigger>
              <SelectContent>
                {eligible.map((m) => (
                  <SelectItem key={m.userId} value={m.userId}>
                    {memberLabel(m)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field label={t("amount")} htmlFor="gift-amount">
            <Input
              id="gift-amount"
              type="number"
              inputMode="numeric"
              min={1}
              max={balance}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          </Field>
          <Field label={t("reason")} htmlFor="gift-reason">
            <Textarea
              id="gift-reason"
              rows={3}
              maxLength={500}
              placeholder={t("reasonPlaceholder")}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </Field>
          <p className="text-muted-foreground text-xs">{t("note")}</p>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => close(false)}>
              {tc("cancel")}
            </Button>
            <Button type="submit" disabled={!valid || give.isPending}>
              {give.isPending ? t("giving") : t("submit")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
