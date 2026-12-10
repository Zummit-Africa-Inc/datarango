"use client";

import { ArrowLeft, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { useStaffPermission } from "@datarango/auth";
import {
  Button,
  Checkbox,
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
  PageLayout,
  RadioGroup,
  RadioGroupItem,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Textarea,
} from "@datarango/ui";

import { Field, FormActions, FormSection } from "@/components/form";
import { Notice, SearchBox, useDebounced } from "@/components/people-ui";
import {
  AUDIENCE_LABEL,
  BROADCAST_CATEGORIES,
  PRIORITY_LABEL,
  defaultPriority,
  usePreviewBroadcast,
  useSendBroadcast,
  type BroadcastAudience,
  type BroadcastInput,
  type NotificationPriority,
} from "@/hooks/broadcasts";
import { usePlatformOrgs } from "@/hooks/operations";
import { usePlatformUsers } from "@/hooks/people";

const AUDIENCES = Object.keys(AUDIENCE_LABEL) as BroadcastAudience[];
const PRIORITIES = Object.keys(PRIORITY_LABEL) as NotificationPriority[];
const MAX_TITLE = 120;
const MAX_BODY = 2000;

type Picked = { id: string; label: string };

const isSafeLink = (link: string) =>
  (link.startsWith("/") && !link.startsWith("//")) || /^https:\/\/\S+$/.test(link);

/**
 * Compose a broadcast. Sending first counts who it reaches, then asks to
 * confirm: a broadcast to everyone can't be recalled once it's going out.
 */
export default function NewBroadcastPage() {
  const router = useRouter();
  const canSend = useStaffPermission("notifications:broadcasts:send");
  const preview = usePreviewBroadcast();
  const send = useSendBroadcast();

  const [audience, setAudience] = useState<BroadcastAudience>("all");
  const [orgs, setOrgs] = useState<Picked[]>([]);
  const [people, setPeople] = useState<Picked[]>([]);
  const [email, setEmail] = useState(false);
  const [inApp, setInApp] = useState(true);
  const [push, setPush] = useState(false);
  const [category, setCategory] = useState("system");
  const [priority, setPriority] = useState<NotificationPriority>("high");
  const [priorityTouched, setPriorityTouched] = useState(false);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [link, setLink] = useState("");
  const [confirming, setConfirming] = useState<number | null>(null);

  if (!canSend) {
    return (
      <PageLayout title="New broadcast">
        <Notice
          title="You can't send broadcasts"
          body="This needs the notifications:broadcasts:send permission."
        />
      </PageLayout>
    );
  }

  const needsOrgs = audience === "org_members" || audience === "org_admins";
  const linkValid = !link.trim() || isSafeLink(link.trim());
  const valid =
    (email || inApp || push) &&
    title.trim().length > 0 &&
    title.length <= MAX_TITLE &&
    body.trim().length > 0 &&
    body.length <= MAX_BODY &&
    linkValid &&
    (audience !== "org_members" || orgs.length > 0) &&
    (audience !== "users" || people.length > 0);

  const target = {
    audience,
    orgIds: needsOrgs && orgs.length > 0 ? orgs.map((o) => o.id) : undefined,
    userIds: audience === "users" ? people.map((p) => p.id) : undefined,
  };

  const input: BroadcastInput = {
    ...target,
    email,
    inApp,
    push,
    category,
    priority,
    title: title.trim(),
    body: body.trim(),
    link: link.trim() || undefined,
  };

  return (
    <PageLayout
      title="New broadcast"
      subtitle="One message to many users. It can't be recalled once it's sent."
      actions={[
        <Button key="back" asChild variant="ghost">
          <Link href="/broadcasts">
            <ArrowLeft />
            All broadcasts
          </Link>
        </Button>,
      ]}
    >
      <FormSection title="Who gets it" cols={1}>
        <RadioGroup
          value={audience}
          onValueChange={(v) => setAudience(v as BroadcastAudience)}
          className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3"
        >
          {AUDIENCES.map((a) => (
            <Label
              key={a}
              htmlFor={`aud-${a}`}
              className="border-hairline flex cursor-pointer items-center gap-2 rounded-xs border p-3 font-normal"
            >
              <RadioGroupItem id={`aud-${a}`} value={a} />
              {AUDIENCE_LABEL[a]}
            </Label>
          ))}
        </RadioGroup>
        {needsOrgs && (
          <OrgPicker
            picked={orgs}
            onChange={setOrgs}
            hint={
              audience === "org_admins"
                ? "Leave empty for the admins of every organization."
                : "Everyone active in these organizations."
            }
          />
        )}
        {audience === "users" && <PeoplePicker picked={people} onChange={setPeople} />}
      </FormSection>

      <FormSection title="How it's delivered" cols={3}>
        <Field
          label="Channels"
          hint="People who turned a channel off for this category won't get it there, unless the category can't be muted."
        >
          <div className="flex flex-wrap gap-4 pt-1">
            {(
              [
                ["Email", email, setEmail],
                ["In-app", inApp, setInApp],
                ["Push", push, setPush],
              ] as const
            ).map(([label, on, set]) => (
              <Label key={label} className="flex items-center gap-2 font-normal">
                <Checkbox checked={on} onCheckedChange={(c) => set(c === true)} />
                {label}
              </Label>
            ))}
          </div>
        </Field>
        <Field label="Category">
          <Select
            value={category}
            onValueChange={(v) => {
              setCategory(v);
              if (!priorityTouched) setPriority(defaultPriority(v));
            }}
          >
            <SelectTrigger className="w-full" aria-label="Category">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {BROADCAST_CATEGORIES.map((c) => (
                <SelectItem key={c.value} value={c.value}>
                  {c.label}
                  {c.mandatory ? " · can't be muted" : ""}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <Field label="Priority" hint="High and urgent stand out in the inbox and alert on phones.">
          <Select
            value={priority}
            onValueChange={(v) => {
              setPriority(v as NotificationPriority);
              setPriorityTouched(true);
            }}
          >
            <SelectTrigger className="w-full" aria-label="Priority">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {PRIORITIES.map((p) => (
                <SelectItem key={p} value={p}>
                  {PRIORITY_LABEL[p]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
      </FormSection>

      <FormSection title="Message">
        <Field label="Title" htmlFor="b-title" hint={`${title.length}/${MAX_TITLE}`}>
          <Input
            id="b-title"
            value={title}
            maxLength={MAX_TITLE}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Scheduled maintenance on Sunday"
          />
        </Field>
        <Field
          label="Link (optional)"
          htmlFor="b-link"
          hint={
            linkValid
              ? "A Datarango page like /dashboard/courses, or an https address."
              : "Use a page starting with / or an https address."
          }
        >
          <Input
            id="b-link"
            value={link}
            onChange={(e) => setLink(e.target.value)}
            placeholder="/dashboard/courses"
          />
        </Field>
        <Field label="Message" htmlFor="b-body" span="full" hint={`${body.length}/${MAX_BODY}`}>
          <Textarea
            id="b-body"
            className="min-h-36"
            value={body}
            maxLength={MAX_BODY}
            onChange={(e) => setBody(e.target.value)}
          />
        </Field>
      </FormSection>

      <FormActions>
        <Button
          disabled={!valid || preview.isPending}
          onClick={() => preview.mutate(target, { onSuccess: (r) => setConfirming(r.recipients) })}
        >
          {preview.isPending ? "Counting…" : "Review and send"}
        </Button>
      </FormActions>

      {confirming !== null && (
        <Dialog open onOpenChange={(o) => !o && setConfirming(null)}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>
                Send to {confirming.toLocaleString("en-US")}{" "}
                {confirming === 1 ? "person" : "people"}?
              </DialogTitle>
              <DialogDescription>
                &ldquo;{title.trim()}&rdquo; goes out by{" "}
                {[email && "email", inApp && "in-app", push && "push"].filter(Boolean).join(", ")}.
                It can&apos;t be recalled.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <DialogClose asChild>
                <Button variant="ghost">Keep editing</Button>
              </DialogClose>
              <Button
                disabled={send.isPending || confirming === 0}
                onClick={() => send.mutate(input, { onSuccess: () => router.push("/broadcasts") })}
              >
                {send.isPending ? "Sending…" : "Send broadcast"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </PageLayout>
  );
}

const Chips = ({ picked, onRemove }: { picked: Picked[]; onRemove: (id: string) => void }) =>
  picked.length === 0 ? null : (
    <ul className="flex flex-wrap gap-2">
      {picked.map((p) => (
        <li
          key={p.id}
          className="bg-muted text-ink inline-flex items-center gap-1 rounded-full py-1 pr-1 pl-3 text-xs"
        >
          {p.label}
          <button
            type="button"
            aria-label={`Remove ${p.label}`}
            className="hover:bg-background rounded-full p-0.5"
            onClick={() => onRemove(p.id)}
          >
            <X className="size-3" />
          </button>
        </li>
      ))}
    </ul>
  );

const OrgPicker = ({
  picked,
  onChange,
  hint,
}: {
  picked: Picked[];
  onChange: (next: Picked[]) => void;
  hint: string;
}) => {
  const [query, setQuery] = useState("");
  const q = useDebounced(query);
  const { data } = usePlatformOrgs({ query: q, pageSize: 8, enabled: q.length > 0 });
  const ids = new Set(picked.map((p) => p.id));
  return (
    <div className="space-y-2">
      <p className="text-muted-foreground text-xs">{hint}</p>
      <SearchBox
        value={query}
        onChange={setQuery}
        label="Find organizations"
        placeholder="Find an organization…"
      />
      {q && (
        <ul className="border-hairline divide-hairline max-w-sm divide-y rounded-xs border">
          {(data?.items ?? []).map((o) => (
            <li key={o.id}>
              <button
                type="button"
                disabled={ids.has(o.id)}
                className="hover:bg-muted w-full px-3 py-2 text-left text-sm disabled:opacity-50"
                onClick={() => onChange([...picked, { id: o.id, label: o.name }])}
              >
                {o.name}
                <span className="text-muted-foreground ml-2 text-xs">{o.memberCount} members</span>
              </button>
            </li>
          ))}
          {data && data.items.length === 0 && (
            <li className="text-muted-foreground px-3 py-2 text-sm">No organizations match.</li>
          )}
        </ul>
      )}
      <Chips picked={picked} onRemove={(id) => onChange(picked.filter((p) => p.id !== id))} />
    </div>
  );
};

const PeoplePicker = ({
  picked,
  onChange,
}: {
  picked: Picked[];
  onChange: (next: Picked[]) => void;
}) => {
  const [query, setQuery] = useState("");
  const q = useDebounced(query);
  const { data } = usePlatformUsers({ query: q, pageSize: 8, enabled: q.length > 0 });
  const ids = new Set(picked.map((p) => p.id));
  return (
    <div className="space-y-2">
      <p className="text-muted-foreground text-xs">Up to 500 people. Use a group for more.</p>
      <SearchBox
        value={query}
        onChange={setQuery}
        label="Find people"
        placeholder="Name or email…"
      />
      {q && (
        <ul className="border-hairline divide-hairline max-w-sm divide-y rounded-xs border">
          {(data?.items ?? []).map((u) => (
            <li key={u.userId}>
              <button
                type="button"
                disabled={ids.has(u.userId) || picked.length >= 500}
                className="hover:bg-muted w-full px-3 py-2 text-left text-sm disabled:opacity-50"
                onClick={() =>
                  onChange([...picked, { id: u.userId, label: u.displayName || u.email }])
                }
              >
                {u.displayName || u.email}
                <span className="text-muted-foreground block text-xs">{u.email}</span>
              </button>
            </li>
          ))}
          {data && data.items.length === 0 && (
            <li className="text-muted-foreground px-3 py-2 text-sm">Nobody matches.</li>
          )}
        </ul>
      )}
      <Chips picked={picked} onRemove={(id) => onChange(picked.filter((p) => p.id !== id))} />
    </div>
  );
};
