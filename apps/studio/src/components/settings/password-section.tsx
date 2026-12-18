"use client";

import { Eye, EyeOff } from "lucide-react";
import { useState } from "react";

import { Button, Input, Label, Skeleton } from "@datarango/ui";

import { useAccountProfile, useChangePassword, useSetPassword } from "@/hooks/account";

const MIN = 8;

/**
 * Change a password you know (current + new + confirm), or set a first one
 * on an account that has none. Changing it signs out your other devices.
 */
export const PasswordSection = () => {
  const { data: profile, isLoading } = useAccountProfile();
  const change = useChangePassword();
  const setFirst = useSetPassword();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");

  if (isLoading || !profile) return <Skeleton skeleton="list" rows={3} />;

  const hasPassword = profile.hasPassword;
  const mismatch = confirm.length > 0 && confirm !== next;
  const tooShort = next.length > 0 && next.length < MIN;
  const pending = change.isPending || setFirst.isPending;
  const valid =
    next.length >= MIN && next === confirm && (!hasPassword || current.length > 0) && !pending;

  const clear = () => {
    setCurrent("");
    setNext("");
    setConfirm("");
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (hasPassword) {
      change.mutate({ currentPassword: current, newPassword: next }, { onSuccess: clear });
    } else {
      setFirst.mutate({ password: next }, { onSuccess: clear });
    }
  };

  return (
    <form onSubmit={submit} className="border-hairline bg-card space-y-5 rounded-xs border p-6">
      <div className="space-y-1">
        <h2 className="font-heading text-ink text-lg">
          {hasPassword ? "Change password" : "Set a password"}
        </h2>
        <p className="text-muted-foreground text-sm">
          {hasPassword
            ? "Your other devices are signed out when you change it."
            : "You signed in with an emailed code or another provider. Add a password to sign in with your email too."}
        </p>
      </div>

      {hasPassword && (
        <PasswordField
          id="pw-current"
          label="Current password"
          value={current}
          onChange={setCurrent}
          autoComplete="current-password"
        />
      )}
      <PasswordField
        id="pw-new"
        label="New password"
        value={next}
        onChange={setNext}
        autoComplete="new-password"
        error={tooShort ? `At least ${MIN} characters.` : undefined}
      />
      <PasswordField
        id="pw-confirm"
        label="Confirm new password"
        value={confirm}
        onChange={setConfirm}
        autoComplete="new-password"
        error={mismatch ? "The passwords don't match." : undefined}
      />

      <div className="flex gap-2">
        <Button type="submit" disabled={!valid}>
          {pending ? "Saving…" : hasPassword ? "Update password" : "Set password"}
        </Button>
        <Button
          type="button"
          variant="ghost"
          disabled={pending || (!current && !next && !confirm)}
          onClick={clear}
        >
          Cancel
        </Button>
      </div>
    </form>
  );
};

const PasswordField = ({
  id,
  label,
  value,
  onChange,
  autoComplete,
  error,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete: string;
  error?: string;
}) => {
  const [shown, setShown] = useState(false);
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <div className="relative">
        <Input
          id={id}
          type={shown ? "text" : "password"}
          className="pr-10"
          value={value}
          autoComplete={autoComplete}
          aria-invalid={!!error}
          onChange={(e) => onChange(e.target.value)}
        />
        <button
          type="button"
          onClick={() => setShown((s) => !s)}
          aria-label={shown ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
          className="text-muted-foreground hover:text-ink absolute top-1/2 right-3 -translate-y-1/2"
        >
          {shown ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
        </button>
      </div>
      {error && <p className="text-danger text-xs">{error}</p>}
    </div>
  );
};
