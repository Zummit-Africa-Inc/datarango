"use client";

import { FLAGS, useFlag } from "@datarango/api";
import { useEffect, useState } from "react";
import { Ban, Heart, UserMinus, UserPlus, Users, X } from "lucide-react";

import { ImageField } from "@datarango/media";

import {
  Badge,
  Button,
  ConfirmDestructive,
  EmptyState,
  Input,
  Label,
  DataTable,
  PagedTable,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Skeleton,
  Switch,
  Textarea,
  cn,
  createColumns,
  type Column,
  SubTabList,
  useTabParam,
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
} from "@datarango/course-builder/hooks/creator";
import { useTokenRates } from "@datarango/course-builder/hooks/economy";

const AUDIENCE_TABS = ["followers", "following", "favorites"] as const;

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
          <Field
            id="cp-avatar"
            label="Photo"
            hint="Shown on your public page. A square image works best."
          >
            <ImageField
              label="Creator photo"
              shape="round"
              folder="Profile photos"
              value={draft.avatarUrl || null}
              onChange={(url) => setDraft((d) => ({ ...d, avatarUrl: url ?? "" }))}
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
  // The open list lives in the URL (?audience=), so a link or a reload lands on it.
  const [tab, setTab] = useTabParam(AUDIENCE_TABS, "followers", "audience");
  const [page, setPage] = useState(1);
  const followers = useMyFollowers(page);
  const following = useMyFollowing(page);
  const list = tab === "following" ? "following" : "followers";
  const current = list === "followers" ? followers : following;
  const follow = useFollow();
  const unfollow = useUnfollow();
  const remove = useRemoveFollower();
  const block = useBlock();
  const { data: favorites } = useCourseFavorites();
  // Removing and blocking are held to confirm before they're sent.
  const [confirming, setConfirming] = useState<{
    kind: "remove" | "block";
    person: PersonRow;
  } | null>(null);
  const confirmPending = confirming?.kind === "block" ? block.isPending : remove.isPending;
  const confirmAction = () => {
    if (!confirming) return;
    const done = { onSuccess: () => setConfirming(null) };
    if (confirming.kind === "block") block.mutate({ userId: confirming.person.userId }, done);
    else remove.mutate({ userId: confirming.person.userId }, done);
  };

  const people = current.data?.people ?? [];
  const total = current.data?.total ?? 0;

  return (
    <div className="space-y-5">
      <SubTabList
        activeTab={tab}
        onTabChange={(next) => {
          setTab(next);
          setPage(1);
        }}
        tabs={[
          { value: "followers", label: "Followers", icon: Users, count: followers.data?.total },
          {
            value: "following",
            label: "Following",
            icon: UserPlus,
            count: following.data?.total,
          },
          {
            value: "favorites",
            label: "Favorited courses",
            icon: Heart,
            count: favorites?.courses.length,
          },
        ]}
      />
      {tab === "favorites" ? (
        <Panel title="Favorited courses" hint="How many learners saved each of your courses.">
          <PagedTable
            columns={favoriteColumns}
            data={favorites?.courses ?? []}
            empty={{ icon: Heart, title: "No favorites yet." }}
          />
        </Panel>
      ) : (
        <Panel
          title={list === "followers" ? "Followers" : "Following"}
          hint="Learners who follow you hear about your new courses. You can follow them back, remove them or block them."
        >
          {current.isLoading ? (
            <Skeleton skeleton="table" rows={4} columns={2} />
          ) : people.length === 0 ? (
            <EmptyState
              icon={Users}
              title={list === "followers" ? "No followers yet" : "You aren't following anyone"}
              hint={
                list === "followers"
                  ? "Learners can follow you from your courses and your creator page."
                  : "Follow other creators from their pages."
              }
            />
          ) : (
            <DataTable
              columns={personColumns(list, {
                follow: (p) => follow.mutate({ creatorId: p.userId }),
                unfollow: (p) => unfollow.mutate({ creatorId: p.userId }),
                remove: (p) => setConfirming({ kind: "remove", person: p }),
                block: (p) => setConfirming({ kind: "block", person: p }),
              })}
              data={people}
              total={total}
              page={page}
              pageSize={20}
              onPageChange={setPage}
              showPageSizeChange={false}
            />
          )}
        </Panel>
      )}
      <ConfirmDestructive
        open={!!confirming}
        onOpenChange={(open) => !open && setConfirming(null)}
        title={
          confirming?.kind === "block"
            ? `Block ${confirming.person.displayName}?`
            : `Remove ${confirming?.person.displayName ?? ""} from your followers?`
        }
        description={
          confirming?.kind === "block"
            ? "They stop following you and can't follow you, comment or review. You can unblock them later."
            : "They stop following you and won't hear about your new courses. They can follow you again."
        }
        confirmLabel={confirming?.kind === "block" ? "Hold to block" : "Hold to remove"}
        pending={confirmPending}
        onConfirm={confirmAction}
      />
    </div>
  );
};

type PersonActions = Record<"follow" | "unfollow" | "remove" | "block", (p: PersonRow) => void>;

const personColumns = (mode: "followers" | "following", act: PersonActions) =>
  createColumns<PersonRow>({
    columns: [
      {
        id: "person",
        header: "Person",
        cell: ({ row }) => {
          const person = row.original;
          return (
            <div className="flex items-center gap-3">
              <span className="bg-muted text-foreground grid size-9 shrink-0 place-items-center rounded-full text-sm font-medium">
                {person.displayName.slice(0, 1).toUpperCase()}
              </span>
              <span className="text-foreground flex min-w-0 items-center gap-2 text-sm font-medium">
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
            </div>
          );
        },
      },
      {
        id: "since",
        header: "Since",
        cell: ({ row }) => (
          <span className="text-foreground-muted text-xs">{since(row.original.since)}</span>
        ),
      },
    ] satisfies Column<PersonRow>[],
    actions: (p) =>
      mode === "followers"
        ? [
            ...(p.isCreator
              ? p.followsBack
                ? [{ label: "Unfollow", icon: UserMinus, onClick: () => act.unfollow(p) }]
                : [{ label: "Follow back", icon: UserPlus, onClick: () => act.follow(p) }]
              : []),
            { label: "Remove", icon: UserMinus, onClick: () => act.remove(p) },
            { label: "Block", icon: Ban, variant: "destructive", onClick: () => act.block(p) },
          ]
        : [{ label: "Unfollow", icon: UserMinus, onClick: () => act.unfollow(p) }],
  });

type FavoriteCourse = { courseId: string; title: string; count: number };

const favoriteColumns = createColumns<FavoriteCourse>({
  columns: [
    {
      id: "course",
      header: "Course",
      cell: ({ row }) => <span className="text-foreground">{row.original.title}</span>,
    },
    {
      id: "count",
      header: "Favorites",
      cell: ({ row }) => <span className="font-medium tabular-nums">{row.original.count}</span>,
    },
  ] satisfies Column<FavoriteCourse>[],
});

/* --------------------------------- economy ---------------------------------- */

/** Defaults for new rewards and prices. Each quiz, exercise and course can still set its own. */
export const EconomySettingsForm = () => {
  const { data, isLoading } = useEconomySettings();
  const { data: rates } = useTokenRates();
  const save = useSaveEconomySettings();
  const sellsForTokens = useFlag(FLAGS.creatorTokenPricing);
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
            A paid course has one cash price.
            {sellsForTokens && (
              <>
                {" "}
                Its token price is worked out for you
                {rate?.NGN ? ` at ₦${rate.NGN / 100}` : ""}
                {rate?.USD ? ` or $${(rate.USD / 100).toFixed(2)}` : ""} per token, rounded up.
              </>
            )}
          </li>
          {sellsForTokens && (
            <li>Learners and organizations can pay either way, and both unlock the course.</li>
          )}
          <li>
            Sales on your dashboard are the full price. Your share of them is on the Earnings page,
            where you withdraw it.
          </li>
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
