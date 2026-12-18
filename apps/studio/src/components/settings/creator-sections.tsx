"use client";

import { useEffect, useState } from "react";
import { Ban, Heart, UserMinus, UserPlus, Users, X } from "lucide-react";

import {
  Badge,
  Button,
  EmptyState,
  Input,
  Label,
  Pagination,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Skeleton,
  Switch,
  Textarea,
  cn,
} from "@datarango/ui";

import {
  useBlock,
  useBlocks,
  useCourseFavorites,
  useEconomySettings,
  useFollow,
  useModeration,
  useMyCreatorProfile,
  useMyFollowers,
  useMyFollowing,
  useRemoveFollower,
  useSaveCreatorProfile,
  useSaveEconomySettings,
  useSaveModeration,
  useUnblock,
  useUnfollow,
  type CommentAudience,
  type CreatorProfileInput,
  type PersonRow,
} from "@/hooks/creator";
import { useTokenRates } from "@/hooks/economy";

const Panel = ({
  title,
  hint,
  children,
  className,
}: {
  title: string;
  hint?: string;
  children: React.ReactNode;
  className?: string;
}) => (
  <section className={cn("border-border bg-card space-y-5 rounded-lg border p-5", className)}>
    <div>
      <h2 className="text-foreground text-base font-semibold">{title}</h2>
      {hint && <p className="text-foreground-muted mt-1 text-sm">{hint}</p>}
    </div>
    {children}
  </section>
);

const Field = ({
  id,
  label,
  hint,
  children,
  className,
}: {
  id?: string;
  label: string;
  hint?: string;
  children: React.ReactNode;
  className?: string;
}) => (
  <div className={cn("space-y-1.5", className)}>
    <Label htmlFor={id}>{label}</Label>
    {children}
    {hint && <p className="text-foreground-muted text-xs">{hint}</p>}
  </div>
);

const SwitchRow = ({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string;
  hint: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) => (
  <label className="border-border flex cursor-pointer items-start justify-between gap-4 rounded-md border px-4 py-3">
    <span>
      <span className="text-foreground block text-sm font-medium">{label}</span>
      <span className="text-foreground-muted block text-xs">{hint}</span>
    </span>
    <Switch checked={checked} onCheckedChange={onChange} />
  </label>
);

/* ------------------------------ public profile ------------------------------ */

const PROFILE_FIELDS: (keyof CreatorProfileInput)[] = [
  "displayName",
  "headline",
  "bio",
  "avatarUrl",
  "location",
  "websiteUrl",
  "twitterUrl",
  "linkedInUrl",
  "githubUrl",
  "youtubeUrl",
];

const LINKS: { key: keyof CreatorProfileInput; label: string; placeholder: string }[] = [
  { key: "websiteUrl", label: "Website", placeholder: "https://yoursite.com" },
  { key: "linkedInUrl", label: "LinkedIn", placeholder: "https://linkedin.com/in/…" },
  { key: "twitterUrl", label: "X (Twitter)", placeholder: "https://x.com/…" },
  { key: "githubUrl", label: "GitHub", placeholder: "https://github.com/…" },
  { key: "youtubeUrl", label: "YouTube", placeholder: "https://youtube.com/@…" },
];

/** What learners see on your creator page and beside your courses. */
export const PublicProfileForm = () => {
  const { data, isLoading } = useMyCreatorProfile();
  const save = useSaveCreatorProfile();
  const [draft, setDraft] = useState<Record<string, string>>({});

  const fromServer = () =>
    Object.fromEntries(
      PROFILE_FIELDS.map((k) => [
        k,
        (data?.profile?.[k as keyof typeof data.profile] as string | null) ?? "",
      ]),
    );

  useEffect(() => {
    if (!isLoading) setDraft(fromServer());
  }, [isLoading, data?.profile?.updatedAt]);

  if (isLoading) return <Skeleton skeleton="page" />;

  const original = fromServer();
  const dirty = PROFILE_FIELDS.some((k) => (draft[k] ?? "") !== (original[k] ?? ""));
  const badLink = [...LINKS.map((l) => l.key), "avatarUrl" as const].find(
    (k) => draft[k]?.trim() && !/^https?:\/\/\S+$/i.test(draft[k]!.trim()),
  );
  const set = (k: string) => (e: { target: { value: string } }) =>
    setDraft((d) => ({ ...d, [k]: e.target.value }));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!dirty || badLink) return;
    // Every field travels: an empty string clears it.
    save.mutate(Object.fromEntries(PROFILE_FIELDS.map((k) => [k, (draft[k] ?? "").trim()])));
  };

  return (
    <form onSubmit={submit}>
      <Panel
        title="Public creator profile"
        hint="Shown on your creator page, where learners follow you, and beside your courses."
      >
        <div className="grid gap-5 lg:grid-cols-2">
          <Field id="cp-name" label="Display name" hint="Leave blank to use your account name.">
            <Input
              id="cp-name"
              value={draft.displayName ?? ""}
              onChange={set("displayName")}
              maxLength={80}
            />
          </Field>
          <Field
            id="cp-headline"
            label="Headline"
            hint="One line, e.g. “Data scientist teaching practical ML”."
          >
            <Input
              id="cp-headline"
              value={draft.headline ?? ""}
              onChange={set("headline")}
              maxLength={140}
            />
          </Field>
          <Field id="cp-bio" label="Bio" className="lg:col-span-2">
            <Textarea
              id="cp-bio"
              rows={5}
              value={draft.bio ?? ""}
              onChange={set("bio")}
              maxLength={2000}
            />
          </Field>
          <Field id="cp-location" label="Location">
            <Input
              id="cp-location"
              value={draft.location ?? ""}
              onChange={set("location")}
              maxLength={120}
            />
          </Field>
          <Field id="cp-avatar" label="Photo link" hint="A square image works best.">
            <Input
              id="cp-avatar"
              placeholder="https://…"
              value={draft.avatarUrl ?? ""}
              onChange={set("avatarUrl")}
            />
          </Field>
          {LINKS.map((l) => (
            <Field key={l.key} id={`cp-${l.key}`} label={l.label}>
              <Input
                id={`cp-${l.key}`}
                placeholder={l.placeholder}
                value={draft[l.key] ?? ""}
                onChange={set(l.key)}
              />
            </Field>
          ))}
        </div>
        <div className="flex items-center justify-end gap-3">
          {badLink && <p className="text-destructive text-xs">Links need to start with https://</p>}
          <Button type="submit" disabled={!dirty || !!badLink || save.isPending}>
            {save.isPending ? "Saving…" : "Save profile"}
          </Button>
        </div>
      </Panel>
    </form>
  );
};

/* --------------------------------- audience --------------------------------- */

const since = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });

/** Followers and following, with follow back, remove and block. */
export const AudiencePanel = () => {
  const [tab, setTab] = useState<"followers" | "following">("followers");
  const [page, setPage] = useState(1);
  const followers = useMyFollowers(page);
  const following = useMyFollowing(page);
  const current = tab === "followers" ? followers : following;
  const follow = useFollow();
  const unfollow = useUnfollow();
  const remove = useRemoveFollower();
  const block = useBlock();
  const { data: favorites } = useCourseFavorites();

  const people = current.data?.people ?? [];
  const total = current.data?.total ?? 0;

  return (
    <div className="grid gap-6 xl:grid-cols-3">
      <Panel
        title="People"
        hint="Learners who follow you hear about your new courses. You can follow them back, remove them or block them."
        className="xl:col-span-2"
      >
        <div className="flex gap-1">
          {(["followers", "following"] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => {
                setTab(t);
                setPage(1);
              }}
              className={cn(
                "rounded-md px-3 py-1.5 text-sm capitalize transition-colors",
                tab === t
                  ? "bg-primary-soft text-primary font-medium"
                  : "text-foreground-muted hover:bg-muted",
              )}
            >
              {t} {t === "followers" && followers.data ? `(${followers.data.total})` : ""}
              {t === "following" && following.data ? `(${following.data.total})` : ""}
            </button>
          ))}
        </div>

        {current.isLoading ? (
          <Skeleton skeleton="list" />
        ) : people.length === 0 ? (
          <EmptyState
            icon={Users}
            title={tab === "followers" ? "No followers yet" : "You aren't following anyone"}
            hint={
              tab === "followers"
                ? "Learners can follow you from your courses and your creator page."
                : "Follow other creators from their pages."
            }
          />
        ) : (
          <ul className="border-border divide-border divide-y rounded-md border">
            {people.map((p) => (
              <PersonItem
                key={p.userId}
                person={p}
                mode={tab}
                busy={follow.isPending || unfollow.isPending || remove.isPending || block.isPending}
                onFollow={() => follow.mutate({ creatorId: p.userId })}
                onUnfollow={() => unfollow.mutate({ creatorId: p.userId })}
                onRemove={() => remove.mutate({ userId: p.userId })}
                onBlock={() => block.mutate({ userId: p.userId })}
              />
            ))}
          </ul>
        )}
        {total > 20 && (
          <Pagination page={page} pageSize={20} total={total} onPageChange={setPage} />
        )}
      </Panel>

      <Panel title="Favorited courses" hint="How many learners saved each of your courses.">
        {(favorites?.courses ?? []).length === 0 ? (
          <p className="text-foreground-muted text-sm">No favorites yet.</p>
        ) : (
          <ul className="space-y-3">
            {favorites!.courses.map((c) => (
              <li key={c.courseId} className="flex items-center gap-3 text-sm">
                <Heart className="text-foreground-muted size-4 shrink-0" />
                <span className="text-foreground min-w-0 flex-1 truncate">{c.title}</span>
                <span className="text-foreground font-medium tabular-nums">{c.count}</span>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
};

const PersonItem = ({
  person,
  mode,
  busy,
  onFollow,
  onUnfollow,
  onRemove,
  onBlock,
}: {
  person: PersonRow;
  mode: "followers" | "following";
  busy: boolean;
  onFollow: () => void;
  onUnfollow: () => void;
  onRemove: () => void;
  onBlock: () => void;
}) => (
  <li className="flex flex-wrap items-center gap-3 px-4 py-3">
    <span className="bg-muted text-foreground grid size-9 shrink-0 place-items-center rounded-full text-sm font-medium">
      {person.displayName.slice(0, 1).toUpperCase()}
    </span>
    <span className="min-w-0 flex-1">
      <span className="text-foreground flex items-center gap-2 text-sm font-medium">
        <span className="truncate">{person.displayName}</span>
        {person.isCreator && (
          <Badge tone="info" appearance="soft" size="sm">
            Creator
          </Badge>
        )}
        {mode === "followers" && person.followsBack && (
          <Badge tone="neutral" appearance="soft" size="sm">
            You follow
          </Badge>
        )}
      </span>
      <span className="text-foreground-muted block text-xs">Since {since(person.since)}</span>
    </span>
    {mode === "followers" ? (
      <>
        {person.isCreator &&
          (person.followsBack ? (
            <Button size="sm" variant="outline" disabled={busy} onClick={onUnfollow}>
              Unfollow
            </Button>
          ) : (
            <Button size="sm" variant="outline" disabled={busy} onClick={onFollow}>
              <UserPlus className="size-4" />
              Follow back
            </Button>
          ))}
        <Button size="sm" variant="ghost" disabled={busy} onClick={onRemove}>
          <UserMinus className="size-4" />
          Remove
        </Button>
        <Button size="sm" variant="ghost" disabled={busy} onClick={onBlock}>
          <Ban className="size-4" />
          Block
        </Button>
      </>
    ) : (
      <Button size="sm" variant="outline" disabled={busy} onClick={onUnfollow}>
        Unfollow
      </Button>
    )}
  </li>
);

/* --------------------------------- economy ---------------------------------- */

/** Defaults for new rewards and prices. Each quiz, exercise and course can still set its own. */
export const EconomySettingsForm = () => {
  const { data, isLoading } = useEconomySettings();
  const { data: rates } = useTokenRates();
  const save = useSaveEconomySettings();
  const [quiz, setQuiz] = useState("");
  const [exercise, setExercise] = useState("");
  const [maxAwards, setMaxAwards] = useState("1");
  const [currency, setCurrency] = useState("NGN");

  useEffect(() => {
    if (!data) return;
    setQuiz(String(data.defaultQuizReward));
    setExercise(String(data.defaultExerciseReward));
    setMaxAwards(String(data.defaultMaxAwardsPerUser));
    setCurrency(data.defaultCurrency);
  }, [data]);

  if (isLoading || !data) return <Skeleton skeleton="page" />;

  const whole = (v: string, min: number, max: number) =>
    Number.isInteger(Number(v)) && Number(v) >= min && Number(v) <= max && v.trim() !== "";
  const valid = whole(quiz, 0, 10000) && whole(exercise, 0, 10000) && whole(maxAwards, 1, 100);
  const dirty =
    Number(quiz) !== data.defaultQuizReward ||
    Number(exercise) !== data.defaultExerciseReward ||
    Number(maxAwards) !== data.defaultMaxAwardsPerUser ||
    currency !== data.defaultCurrency;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!valid || !dirty) return;
    save.mutate({
      defaultQuizReward: Number(quiz),
      defaultExerciseReward: Number(exercise),
      defaultMaxAwardsPerUser: Number(maxAwards),
      defaultCurrency: currency,
    });
  };

  const rate = rates?.rates;

  return (
    <form onSubmit={submit} className="grid gap-6 xl:grid-cols-3">
      <Panel
        title="Economy defaults"
        hint="Starting values when you set a reward or a price. Each quiz, exercise and course keeps its own setting."
        className="xl:col-span-2"
      >
        <div className="grid gap-5 md:grid-cols-2">
          <Field
            id="eco-quiz"
            label="Quiz reward (tokens)"
            hint="Paid when a learner passes a quiz."
          >
            <Input
              id="eco-quiz"
              type="number"
              min={0}
              value={quiz}
              onChange={(e) => setQuiz(e.target.value)}
            />
          </Field>
          <Field
            id="eco-exercise"
            label="Exercise reward (tokens)"
            hint="Paid when a learner passes a module's exercise."
          >
            <Input
              id="eco-exercise"
              type="number"
              min={0}
              value={exercise}
              onChange={(e) => setExercise(e.target.value)}
            />
          </Field>
          <Field
            id="eco-max"
            label="Times one learner can earn a reward"
            hint="1 stops a retaken quiz paying twice."
          >
            <Input
              id="eco-max"
              type="number"
              min={1}
              max={100}
              value={maxAwards}
              onChange={(e) => setMaxAwards(e.target.value)}
            />
          </Field>
          <Field id="eco-currency" label="Price courses in">
            <Select value={currency} onValueChange={setCurrency}>
              <SelectTrigger id="eco-currency" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="NGN">Naira (₦)</SelectItem>
                <SelectItem value="USD">US dollars ($)</SelectItem>
              </SelectContent>
            </Select>
          </Field>
        </div>
        <div className="flex justify-end">
          <Button type="submit" disabled={!valid || !dirty || save.isPending}>
            {save.isPending ? "Saving…" : "Save defaults"}
          </Button>
        </div>
      </Panel>

      <Panel title="How payment works">
        <ul className="text-foreground-muted space-y-3 text-sm">
          <li>
            A paid course has one cash price. Its token price is worked out for you
            {rate?.NGN ? ` at ₦${rate.NGN / 100}` : ""}
            {rate?.USD ? ` or $${(rate.USD / 100).toFixed(2)}` : ""} per token, rounded up.
          </li>
          <li>Learners and organizations can pay either way, and both unlock the course.</li>
          <li>Earnings on your dashboard are gross. Your revenue share is applied at payout.</li>
        </ul>
      </Panel>
    </form>
  );
};

/* -------------------------------- moderation -------------------------------- */

const AUDIENCES: { value: CommentAudience; label: string }[] = [
  { value: "everyone", label: "Anyone signed in" },
  { value: "enrolled", label: "Enrolled learners only" },
  { value: "off", label: "Nobody (comments off)" },
];

/** Who can comment and review, words to hold back, and blocked learners. */
export const ModerationPanel = () => {
  const { data, isLoading } = useModeration();
  const save = useSaveModeration();
  const { data: blocks } = useBlocks();
  const unblock = useUnblock();
  const [audience, setAudience] = useState<CommentAudience>("enrolled");
  const [reviews, setReviews] = useState(true);
  const [hold, setHold] = useState(false);
  const [words, setWords] = useState<string[]>([]);
  const [word, setWord] = useState("");

  useEffect(() => {
    if (!data) return;
    setAudience(data.commentAudience);
    setReviews(data.allowReviews);
    setHold(data.holdFirstComments);
    setWords(data.blockedWords);
  }, [data]);

  if (isLoading || !data) return <Skeleton skeleton="page" />;

  const dirty =
    audience !== data.commentAudience ||
    reviews !== data.allowReviews ||
    hold !== data.holdFirstComments ||
    words.join("\n") !== data.blockedWords.join("\n");

  const addWord = () => {
    const w = word.trim().toLowerCase();
    if (w && !words.includes(w)) setWords([...words, w]);
    setWord("");
  };

  return (
    <div className="grid gap-6 xl:grid-cols-3">
      <form
        className="xl:col-span-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (dirty)
            save.mutate({
              commentAudience: audience,
              allowReviews: reviews,
              holdFirstComments: hold,
              blockedWords: words,
            });
        }}
      >
        <Panel title="Comments and reviews" hint="Applies to all your courses.">
          <div className="grid gap-5 md:grid-cols-2">
            <Field id="mod-audience" label="Who can comment">
              <Select value={audience} onValueChange={(v) => setAudience(v as CommentAudience)}>
                <SelectTrigger id="mod-audience" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {AUDIENCES.map((a) => (
                    <SelectItem key={a.value} value={a.value}>
                      {a.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <div className="space-y-3">
              <SwitchRow
                label="Allow reviews"
                hint="Learners who finished a course can rate it."
                checked={reviews}
                onChange={setReviews}
              />
              <SwitchRow
                label="Hold first comments"
                hint="Someone's first comment waits for your approval."
                checked={hold}
                onChange={setHold}
              />
            </div>
            <Field
              id="mod-word"
              label="Blocked words"
              hint="Comments containing these are held for review."
              className="md:col-span-2"
            >
              <div className="flex gap-2">
                <Input
                  id="mod-word"
                  value={word}
                  maxLength={60}
                  onChange={(e) => setWord(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addWord();
                    }
                  }}
                />
                <Button type="button" variant="outline" onClick={addWord} disabled={!word.trim()}>
                  Add
                </Button>
              </div>
              {words.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-2">
                  {words.map((w) => (
                    <span
                      key={w}
                      className="bg-muted text-foreground inline-flex items-center gap-1 rounded-full py-0.5 pr-1 pl-2.5 text-xs"
                    >
                      {w}
                      <button
                        type="button"
                        aria-label={`Remove ${w}`}
                        onClick={() => setWords(words.filter((x) => x !== w))}
                        className="hover:bg-background rounded-full p-0.5"
                      >
                        <X className="size-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </Field>
          </div>
          <div className="flex justify-end">
            <Button type="submit" disabled={!dirty || save.isPending}>
              {save.isPending ? "Saving…" : "Save moderation"}
            </Button>
          </div>
        </Panel>
      </form>

      <Panel title="Blocked learners" hint="They can't follow you, comment or review.">
        {(blocks?.blocked ?? []).length === 0 ? (
          <p className="text-foreground-muted text-sm">
            Nobody is blocked. Block from the Audience tab.
          </p>
        ) : (
          <ul className="space-y-3">
            {blocks!.blocked.map((b) => (
              <li key={b.userId} className="flex items-center gap-3 text-sm">
                <span className="min-w-0 flex-1">
                  <span className="text-foreground block truncate">{b.displayName}</span>
                  <span className="text-foreground-muted block text-xs">
                    Since {since(b.since)}
                  </span>
                </span>
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={unblock.isPending}
                  onClick={() => unblock.mutate({ userId: b.userId })}
                >
                  Unblock
                </Button>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
};
