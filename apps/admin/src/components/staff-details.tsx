"use client";

import { useState } from "react";

import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
} from "@datarango/ui";

import { Field } from "@/components/form";
import { timeZones, useUpdateStaffAccount, type StaffAccount } from "@/hooks/people";

/** Datalist of IANA zones, shared by every time zone input on the page. */
export const TimeZoneOptions = ({ id }: { id: string }) => (
  <datalist id={id}>
    {timeZones().map((z) => (
      <option key={z} value={z} />
    ))}
  </datalist>
);

/**
 * A staff manager's edit of someone's details. The email field is only
 * editable for a Super admin; accounts refuses anyone else's change anyway.
 */
export const StaffDetailsDialog = ({
  account,
  canChangeEmail,
  onClose,
}: {
  account: StaffAccount;
  canChangeEmail: boolean;
  onClose: () => void;
}) => {
  const save = useUpdateStaffAccount();
  const [displayName, setDisplayName] = useState(account.displayName);
  const [jobTitle, setJobTitle] = useState(account.jobTitle ?? "");
  const [department, setDepartment] = useState(account.department ?? "");
  const [phone, setPhone] = useState(account.phone ?? "");
  const [timeZone, setTimeZone] = useState(account.timeZone ?? "");
  const [email, setEmail] = useState(account.email);
  const emailChanged = email.trim().toLowerCase() !== account.email.toLowerCase();
  const valid = displayName.trim().length > 0 && (!emailChanged || email.includes("@"));

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Details for {account.displayName}</DialogTitle>
          <DialogDescription>
            Name, phone and time zone are theirs to change too. Title and department are set here.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Name" htmlFor="staff-name">
            <Input
              id="staff-name"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
            />
          </Field>
          <Field
            label="Email"
            htmlFor="staff-email"
            hint={
              canChangeEmail
                ? "They're emailed at the old and new address. Their Trustaige sign-in stays linked."
                : "Only a Super admin can change an email."
            }
          >
            <Input
              id="staff-email"
              type="email"
              value={email}
              disabled={!canChangeEmail}
              onChange={(e) => setEmail(e.target.value)}
            />
          </Field>
          <Field label="Job title" htmlFor="staff-title">
            <Input
              id="staff-title"
              value={jobTitle}
              placeholder="e.g. Support lead"
              onChange={(e) => setJobTitle(e.target.value)}
            />
          </Field>
          <Field label="Department" htmlFor="staff-department">
            <Input
              id="staff-department"
              value={department}
              placeholder="e.g. Customer success"
              onChange={(e) => setDepartment(e.target.value)}
            />
          </Field>
          <Field label="Work phone" htmlFor="staff-phone">
            <Input
              id="staff-phone"
              type="tel"
              value={phone}
              placeholder="+234 800 000 0000"
              onChange={(e) => setPhone(e.target.value)}
            />
          </Field>
          <Field label="Time zone" htmlFor="staff-tz" hint="Shows colleagues their local time.">
            <Input
              id="staff-tz"
              list="staff-tz-options"
              value={timeZone}
              placeholder="Africa/Lagos"
              onChange={(e) => setTimeZone(e.target.value)}
            />
            <TimeZoneOptions id="staff-tz-options" />
          </Field>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            disabled={!valid || save.isPending}
            onClick={() =>
              save.mutate(
                {
                  accountId: account.id,
                  displayName: displayName.trim(),
                  jobTitle: jobTitle.trim() || null,
                  department: department.trim() || null,
                  phone: phone.trim() || null,
                  timeZone: timeZone.trim() || null,
                  email: canChangeEmail && emailChanged ? email.trim() : null,
                },
                { onSuccess: onClose },
              )
            }
          >
            Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
