"use client";

import { useFormatter, useTranslations } from "next-intl";
import {
  ArrowLeft,
  Bell,
  BellOff,
  EyeOff,
  Lock,
  MessageSquare,
  MessagesSquare,
  MoreHorizontal,
  Pin,
  Plus,
  ShieldAlert,
  Users,
} from "lucide-react";
import { useState } from "react";

import {
  Badge,
  Button,
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  EmptyState,
  Input,
  Label,
  Skeleton,
  TabList,
  TabPanel,
  cn,
} from "@datarango/ui";

import {
  useCourseFollowers,
  useCreateThread,
  useDeleteOwn,
  useEditPost,
  useEditThread,
  useFollow,
  useLiftSanction,
  useModerate,
  useReply,
  useSanction,
  useSanctions,
  useThread,
  useThreadFollowers,
  useThreads,
  useUnfollow,
  type ThreadQuery,
} from "./hooks";
import { Author, Body, Composer, ModerationNote, ReasonDialog, useAgo } from "./forum-ui";
import {
  NEGATIVE_ACTIONS,
  type ModerateAction,
  type PersonRef,
  type Post,
  type Thread,
  type ThreadSummary,
  type Viewer,
} from "./types";

export interface CourseForumProps {
  courseId: string;
  /** Controlled open thread (e.g. from `?thread=`); falls back to local state. */
  threadId?: string | null;
  onThreadChange?: (threadId: string | null) => void;
  /** Show the moderator tabs (restrictions, followers) when allowed. Default true. */
  moderatorTools?: boolean;
}

/**
 * One course's discussion: the thread list and, once one is picked, the thread.
 * The same component serves learners, the course's author, an organization's
 * admins and staff: the server says what the viewer may do and the controls
 * follow that.
 */
export const CourseForum = ({
  courseId,
  threadId,
  onThreadChange,
  moderatorTools = true,
}: CourseForumProps) => {
  const [localThread, setLocalThread] = useState<string | null>(null);
  const open = threadId !== undefined ? threadId : localThread;
  const setOpen = (id: string | null) => {
    if (threadId === undefined) setLocalThread(id);
    onThreadChange?.(id);
  };

  if (open) return <ThreadPage threadId={open} onBack={() => setOpen(null)} />;
  return <ForumHome courseId={courseId} onOpen={setOpen} moderatorTools={moderatorTools} />;
};

type FilterValue = NonNullable<ThreadQuery["filter"]> | "all";

const FILTERS: FilterValue[] = ["all", "following", "mine", "unanswered"];

const ForumHome = ({
  courseId,
  onOpen,
  moderatorTools,
}: {
  courseId: string;
  onOpen: (id: string) => void;
  moderatorTools: boolean;
}) => {
  const t = useTranslations("forum");
  const [filter, setFilter] = useState<FilterValue>("all");
  const [tag, setTag] = useState<string | undefined>();
  const [search, setSearch] = useState("");
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<"active" | "new">("active");
  const [page, setPage] = useState(1);
  const [composing, setComposing] = useState(false);
  const [tab, setTab] = useState("threads");

  const { data, isLoading, error } = useThreads(courseId, {
    filter: filter === "all" ? undefined : filter,
    tag,
    q: q || undefined,
    sort,
    page,
  });

  if (isLoading && !data) return <Skeleton skeleton="list" />;
  if (error?.status === 403) {
    return (
      <EmptyState
        icon={MessagesSquare}
        title={t("enrolledOnlyTitle")}
        hint={t("enrolledOnlyHint")}
      />
    );
  }
  if (!data) {
    return <EmptyState icon={MessagesSquare} title={t("loadFailed")} hint={t("tryAgainShortly")} />;
  }

  const { viewer } = data;
  const filters: FilterValue[] = viewer.canModerate ? [...FILTERS, "hidden"] : FILTERS;
  const pages = Math.max(1, Math.ceil(data.total / data.pageSize));
  const unfiltered = filter === "all" && !tag && !q;

  const list = (
    <div className="space-y-4">
      <Restriction viewer={viewer} />

      <div className="flex flex-wrap items-center gap-2">
        <form
          className="min-w-48 flex-1"
          onSubmit={(e) => {
            e.preventDefault();
            setQ(search.trim());
            setPage(1);
          }}
        >
          <Input
            type="search"
            aria-label={t("search")}
            placeholder={t("search")}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </form>
        <Button
          variant="outline"
          size="sm"
          onClick={() => setSort(sort === "active" ? "new" : "active")}
        >
          {sort === "active" ? t("sortActive") : t("sortNew")}
        </Button>
        {viewer.canPost && (
          <Button size="sm" onClick={() => setComposing(true)}>
            <Plus />
            {t("newThread")}
          </Button>
        )}
      </div>

      <div className="flex flex-wrap gap-1.5" role="group" aria-label={t("filterThreads")}>
        {filters.map((f) => (
          <Button
            key={f}
            size="xs"
            variant={filter === f ? "soft" : "ghost"}
            aria-pressed={filter === f}
            onClick={() => {
              setFilter(f);
              setPage(1);
            }}
          >
            {t(`filters.${f}`)}
          </Button>
        ))}
      </div>

      {data.tags.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-foreground-subtle text-xs">{t("tags")}</span>
          {data.tags.map((tg) => (
            <button
              key={tg.tag}
              type="button"
              aria-pressed={tag === tg.tag}
              onClick={() => {
                setTag(tag === tg.tag ? undefined : tg.tag);
                setPage(1);
              }}
            >
              <Badge
                tone={tag === tg.tag ? "primary" : "neutral"}
                appearance={tag === tg.tag ? "solid" : "soft"}
              >
                #{tg.tag} · {tg.count}
              </Badge>
            </button>
          ))}
        </div>
      )}

      {data.threads.length === 0 ? (
        <EmptyState
          variant="inline"
          icon={MessagesSquare}
          title={unfiltered ? t("noThreads") : t("nothingMatches")}
          hint={unfiltered && viewer.canPost ? t("noThreadsHint") : undefined}
        />
      ) : (
        <ul className="divide-border border-border divide-y rounded-md border">
          {data.threads.map((th) => (
            <ThreadRow key={th.id} thread={th} onOpen={() => onOpen(th.id)} />
          ))}
        </ul>
      )}

      <Pager page={page} pages={pages} onPage={setPage} />

      <NewThreadDialog
        courseId={courseId}
        open={composing}
        onOpenChange={setComposing}
        onCreated={onOpen}
      />
    </div>
  );

  if (!viewer.canModerate || !moderatorTools) return list;

  return (
    <div>
      <TabList
        activeTab={tab}
        onTabChange={setTab}
        tabs={[
          { value: "threads", label: t("tabs.threads") },
          { value: "restrictions", label: t("tabs.restrictions") },
          { value: "followers", label: t("tabs.followers") },
        ]}
      />
      <TabPanel selected={tab} value="threads" className="pt-4" animated={false}>
        {list}
      </TabPanel>
      <TabPanel selected={tab} value="restrictions" className="pt-4" animated={false}>
        <Restrictions courseId={courseId} viewer={viewer} />
      </TabPanel>
      <TabPanel selected={tab} value="followers" className="pt-4" animated={false}>
        <CourseFollowers courseId={courseId} />
      </TabPanel>
    </div>
  );
};

const Pager = ({
  page,
  pages,
  onPage,
  labels,
}: {
  page: number;
  pages: number;
  onPage: (page: number) => void;
  labels?: [string, string];
}) => {
  const t = useTranslations("forum");
  const [previous, next] = labels ?? [t("previous"), t("next")];
  return pages > 1 ? (
    <div className="flex items-center justify-between text-sm">
      <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => onPage(page - 1)}>
        {previous}
      </Button>
      <span className="text-foreground-muted">{t("page", { page, pages })}</span>
      <Button variant="outline" size="sm" disabled={page >= pages} onClick={() => onPage(page + 1)}>
        {next}
      </Button>
    </div>
  ) : null;
};

const Restriction = ({ viewer }: { viewer: Viewer }) => {
  const t = useTranslations("forum");
  const format = useFormatter();
  if (!viewer.restriction) return null;
  return (
    <div className="border-warning/40 bg-warning-soft text-warning flex items-start gap-2 rounded-md border px-3 py-2 text-sm">
      <ShieldAlert className="mt-0.5 size-4 shrink-0" />
      <p>
        {viewer.restriction === "banned" || !viewer.restrictedUntil
          ? t("banned")
          : t("suspendedUntil", {
              until: format.dateTime(new Date(viewer.restrictedUntil), {
                dateStyle: "medium",
                timeStyle: "short",
              }),
            })}
      </p>
    </div>
  );
};

const ThreadRow = ({ thread, onOpen }: { thread: ThreadSummary; onOpen: () => void }) => {
  const t = useTranslations("forum");
  const ago = useAgo();
  return (
    <li>
      <button
        type="button"
        onClick={onOpen}
        className="hover:bg-muted/50 block w-full px-4 py-3 text-start"
      >
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-foreground flex items-center gap-1.5 font-medium">
              {thread.pinned && (
                <Pin aria-label={t("pinned")} className="text-primary size-3.5 shrink-0" />
              )}
              {thread.locked && (
                <Lock
                  aria-label={t("locked")}
                  className="text-foreground-subtle size-3.5 shrink-0"
                />
              )}
              {thread.moderation && thread.moderation.visibility !== "visible" && (
                <EyeOff aria-label={t("hidden")} className="text-warning size-3.5 shrink-0" />
              )}
              <span className="truncate">{thread.title}</span>
            </p>
            {thread.excerpt && (
              <p className="text-foreground-muted mt-0.5 line-clamp-1 text-sm">{thread.excerpt}</p>
            )}
            <p className="text-foreground-subtle mt-1 flex flex-wrap items-center gap-x-2 text-xs">
              <span>{thread.author.name}</span>
              <span>· {t("active", { when: ago(thread.lastActivityAt) })}</span>
              {thread.tags.map((tg) => (
                <span key={tg}>#{tg}</span>
              ))}
              {thread.following && <span>· {t("followingTag")}</span>}
            </p>
          </div>
          <span className="text-foreground-muted flex shrink-0 items-center gap-1 text-sm">
            <MessageSquare className="size-4" />
            {thread.replyCount}
          </span>
        </div>
      </button>
    </li>
  );
};

const parseTags = (text: string) =>
  text
    .split(/[\s,]+/)
    .map((t) => t.replace(/^#/, "").trim().toLowerCase())
    .filter(Boolean)
    .slice(0, 5);

const NewThreadDialog = ({
  courseId,
  open,
  onOpenChange,
  onCreated,
}: {
  courseId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: (threadId: string) => void;
}) => {
  const t = useTranslations("forum");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [tags, setTags] = useState("");
  const create = useCreateThread(courseId);
  const reset = () => {
    setTitle("");
    setBody("");
    setTags("");
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) reset();
        onOpenChange(next);
      }}
    >
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{t("newThread")}</DialogTitle>
          <DialogDescription>{t("newThreadDescription")}</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="thread-title">{t("title")}</Label>
            <Input
              id="thread-title"
              maxLength={150}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={t("titlePlaceholder")}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="thread-body">{t("message")}</Label>
            <Composer
              id="thread-body"
              courseId={courseId}
              value={body}
              onChange={setBody}
              rows={6}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="thread-tags">{t("tagsLabel", { max: 5 })}</Label>
            <Input
              id="thread-tags"
              value={tags}
              onChange={(e) => setTags(e.target.value)}
              placeholder={t("tagsPlaceholder")}
            />
          </div>
        </div>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline">{t("cancel")}</Button>
          </DialogClose>
          <Button
            disabled={create.isPending || title.trim().length < 3 || !body.trim()}
            onClick={() =>
              create.mutate(
                { title: title.trim(), body: body.trim(), tags: parseTags(tags) },
                {
                  onSuccess: (detail) => {
                    reset();
                    onOpenChange(false);
                    onCreated(detail.thread.id);
                  },
                },
              )
            }
          >
            {create.isPending ? t("posting") : t("postThread")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

// ── Thread ───────────────────────────────────────────────────────────────────

const ThreadPage = ({ threadId, onBack }: { threadId: string; onBack: () => void }) => {
  const t = useTranslations("forum");
  const [page, setPage] = useState(1);
  const { data, isLoading, error } = useThread(threadId, page);
  const [replyTo, setReplyTo] = useState<Post | null>(null);

  const back = (
    <Button variant="ghost" size="sm" onClick={onBack}>
      <ArrowLeft className="rtl:rotate-180" />
      {t("allThreads")}
    </Button>
  );

  if (isLoading && !data) return <Skeleton skeleton="list" />;
  if (!data) {
    const missing = error?.status === 404;
    return (
      <div className="space-y-4">
        {back}
        <EmptyState
          icon={MessagesSquare}
          title={missing ? t("threadMissing") : t("threadLoadFailed")}
          hint={missing ? t("threadMissingHint") : t("tryAgainShortly")}
        />
      </div>
    );
  }

  const { viewer, thread, posts } = data;
  const pages = Math.max(1, Math.ceil(data.totalPosts / data.pageSize));

  return (
    <div className="space-y-5">
      {back}
      <ThreadHead thread={thread} viewer={viewer} onDeleted={onBack} />

      <section aria-label={t("replies")} className="space-y-3">
        <h3 className="text-foreground text-sm font-semibold">
          {t("replyCount", { count: data.totalPosts })}
        </h3>
        {posts.map((post) => (
          <PostCard
            key={post.id}
            post={post}
            viewer={viewer}
            thread={thread}
            onReply={() => setReplyTo(post)}
          />
        ))}
        <Pager page={page} pages={pages} onPage={setPage} labels={[t("earlier"), t("later")]} />
      </section>

      <ReplyBox
        thread={thread}
        viewer={viewer}
        replyTo={replyTo}
        onClearReplyTo={() => setReplyTo(null)}
      />
    </div>
  );
};

const ThreadHead = ({
  thread,
  viewer,
  onDeleted,
}: {
  thread: Thread;
  viewer: Viewer;
  onDeleted: () => void;
}) => {
  const t = useTranslations("forum");
  const ago = useAgo();
  const follow = useFollow(thread.id);
  const unfollow = useUnfollow(thread.id);
  const [editing, setEditing] = useState(false);
  const [showFollowers, setShowFollowers] = useState(false);
  // Staff watch from the admin dashboard; everyone else on the course can follow.
  const canFollow = viewer.canRead && viewer.moderatorRole !== "staff";

  return (
    <article className="border-border bg-card space-y-3 rounded-md border p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <h2 className="font-display text-foreground flex items-center gap-2 text-xl font-semibold">
            {thread.pinned && (
              <Pin aria-label={t("pinned")} className="text-primary size-4 shrink-0" />
            )}
            {thread.locked && (
              <Lock aria-label={t("locked")} className="text-foreground-subtle size-4 shrink-0" />
            )}
            {thread.title}
          </h2>
          <p className="text-foreground-subtle text-xs">
            <Author person={thread.author} /> · {ago(thread.createdAt)}
            {thread.editedAt && ` · ${t("edited")}`}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {canFollow &&
            (thread.following ? (
              <Button
                variant="outline"
                size="sm"
                disabled={unfollow.isPending}
                onClick={() => unfollow.mutate()}
              >
                <BellOff />
                {t("unfollow")}
              </Button>
            ) : (
              <Button
                variant="outline"
                size="sm"
                disabled={follow.isPending}
                onClick={() => follow.mutate()}
              >
                <Bell />
                {t("follow")}
              </Button>
            ))}
          <ItemMenu
            kind="thread"
            id={thread.id}
            mine={thread.mine}
            viewer={viewer}
            visibility={thread.moderation?.visibility ?? "visible"}
            staffLocked={thread.moderation?.staffLocked ?? false}
            pinned={thread.pinned}
            locked={thread.locked}
            author={thread.author}
            courseId={thread.courseId}
            onEdit={() => setEditing(true)}
            onDeleted={onDeleted}
            onFollowers={viewer.canModerate ? () => setShowFollowers(true) : undefined}
          />
        </div>
      </div>
      {thread.tags.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {thread.tags.map((tg) => (
            <Badge key={tg} tone="neutral">
              #{tg}
            </Badge>
          ))}
        </div>
      )}
      {thread.moderation && <ModerationNote moderation={thread.moderation} />}
      {editing ? (
        <EditThread thread={thread} onDone={() => setEditing(false)} />
      ) : (
        thread.body && <Body text={thread.body} />
      )}
      <p className="text-foreground-subtle flex items-center gap-1 text-xs">
        <Users className="size-3.5" />
        {t("followerCount", { count: thread.followerCount })}
      </p>
      {showFollowers && (
        <ThreadFollowersDialog threadId={thread.id} onClose={() => setShowFollowers(false)} />
      )}
    </article>
  );
};

const EditThread = ({ thread, onDone }: { thread: Thread; onDone: () => void }) => {
  const t = useTranslations("forum");
  const [title, setTitle] = useState(thread.title);
  const [body, setBody] = useState(thread.body ?? "");
  const [tags, setTags] = useState(thread.tags.join(", "));
  const edit = useEditThread(thread.id);
  return (
    <div className="space-y-3">
      <Input
        aria-label={t("title")}
        value={title}
        maxLength={150}
        onChange={(e) => setTitle(e.target.value)}
      />
      <Composer courseId={thread.courseId} value={body} onChange={setBody} rows={5} />
      <Input aria-label={t("tags")} value={tags} onChange={(e) => setTags(e.target.value)} />
      <div className="flex gap-2">
        <Button
          size="sm"
          disabled={edit.isPending || title.trim().length < 3 || !body.trim()}
          onClick={() =>
            edit.mutate(
              { title: title.trim(), body: body.trim(), tags: parseTags(tags) },
              { onSuccess: onDone },
            )
          }
        >
          {t("save")}
        </Button>
        <Button size="sm" variant="ghost" onClick={onDone}>
          {t("cancel")}
        </Button>
      </div>
    </div>
  );
};

const PostCard = ({
  post,
  viewer,
  thread,
  onReply,
}: {
  post: Post;
  viewer: Viewer;
  thread: Thread;
  onReply: () => void;
}) => {
  const t = useTranslations("forum");
  const ago = useAgo();
  const [editing, setEditing] = useState(false);
  const [body, setBody] = useState(post.body ?? "");
  const edit = useEditPost();
  const gone = !!post.moderation && post.moderation.visibility !== "visible";

  return (
    <article
      id={`post-${post.id}`}
      className={cn("border-border space-y-2 rounded-md border p-4", gone && "bg-muted/40")}
    >
      <div className="flex items-start justify-between gap-3">
        <p className="text-foreground-subtle text-xs">
          <Author person={post.author} /> · {ago(post.createdAt)}
          {post.editedAt && ` · ${t("edited")}`}
        </p>
        <ItemMenu
          kind="post"
          id={post.id}
          mine={post.mine}
          viewer={viewer}
          visibility={post.moderation?.visibility ?? "visible"}
          staffLocked={post.moderation?.staffLocked ?? false}
          author={post.author}
          courseId={thread.courseId}
          onEdit={() => setEditing(true)}
        />
      </div>
      {post.replyingTo && (
        <a
          href={`#post-${post.replyingTo.id}`}
          className="border-border text-foreground-muted block border-l-2 pl-2 text-xs"
        >
          {t("replyingTo", { name: post.replyingTo.author.name })}
          {post.replyingTo.excerpt && `: ${post.replyingTo.excerpt}`}
        </a>
      )}
      {post.moderation && <ModerationNote moderation={post.moderation} />}
      {editing ? (
        <div className="space-y-2">
          <Composer courseId={thread.courseId} value={body} onChange={setBody} rows={3} />
          <div className="flex gap-2">
            <Button
              size="sm"
              disabled={edit.isPending || !body.trim()}
              onClick={() =>
                edit.mutate(
                  { postId: post.id, body: body.trim() },
                  { onSuccess: () => setEditing(false) },
                )
              }
            >
              {t("save")}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setEditing(false)}>
              {t("cancel")}
            </Button>
          </div>
        </div>
      ) : post.body ? (
        <Body text={post.body} />
      ) : (
        <p className="text-foreground-subtle text-sm italic">
          {post.moderation?.visibility === "deleted"
            ? t("deletedByAuthor")
            : t("removedByModerator")}
        </p>
      )}
      {viewer.canPost && !thread.locked && !gone && !editing && (
        <Button variant="ghost" size="xs" onClick={onReply}>
          {t("reply")}
        </Button>
      )}
    </article>
  );
};

const ReplyBox = ({
  thread,
  viewer,
  replyTo,
  onClearReplyTo,
}: {
  thread: Thread;
  viewer: Viewer;
  replyTo: Post | null;
  onClearReplyTo: () => void;
}) => {
  const t = useTranslations("forum");
  const [body, setBody] = useState("");
  const reply = useReply(thread.id);

  if (thread.locked) {
    return (
      <p className="text-foreground-muted flex items-center gap-2 text-sm">
        <Lock className="size-4" /> {t("threadLocked")}
      </p>
    );
  }
  if (!viewer.canPost) return <Restriction viewer={viewer} />;

  return (
    <div className="border-border space-y-2 rounded-md border p-4">
      {replyTo && (
        <p className="text-foreground-muted flex items-center justify-between text-xs">
          {t("replyingTo", { name: replyTo.author.name })}
          <Button variant="ghost" size="xs" onClick={onClearReplyTo}>
            {t("cancel")}
          </Button>
        </p>
      )}
      <Composer
        courseId={thread.courseId}
        value={body}
        onChange={setBody}
        placeholder={t("replyPlaceholder")}
        rows={3}
      />
      <div className="flex justify-end">
        <Button
          size="sm"
          disabled={reply.isPending || !body.trim()}
          onClick={() =>
            reply.mutate(
              { body: body.trim(), parentPostId: replyTo?.id },
              {
                onSuccess: () => {
                  setBody("");
                  onClearReplyTo();
                },
              },
            )
          }
        >
          {reply.isPending ? t("posting") : t("reply")}
        </Button>
      </div>
    </div>
  );
};

// ── Actions ──────────────────────────────────────────────────────────────────

type Pending =
  | { kind: "moderate"; action: ModerateAction }
  | { kind: "sanction"; sanction: "kick" | "ban" }
  | { kind: "delete" };

const ItemMenu = ({
  kind,
  id,
  mine,
  viewer,
  visibility,
  staffLocked,
  pinned,
  locked,
  author,
  courseId,
  onEdit,
  onDeleted,
  onFollowers,
}: {
  kind: "thread" | "post";
  id: string;
  mine: boolean;
  viewer: Viewer;
  visibility: string;
  staffLocked: boolean;
  pinned?: boolean;
  locked?: boolean;
  author: PersonRef;
  courseId: string;
  onEdit: () => void;
  onDeleted?: () => void;
  onFollowers?: () => void;
}) => {
  const t = useTranslations("forum");
  const [pending, setPending] = useState<Pending | null>(null);
  const [days, setDays] = useState(7);
  const moderate = useModerate();
  const sanction = useSanction(courseId);
  const remove = useDeleteOwn();

  const staff = viewer.moderatorRole === "staff";
  // Staff decisions are final from the course side; the server enforces it too.
  const canModerate = viewer.canModerate && (!staffLocked || staff);
  const editable = mine && visibility === "visible" && viewer.canPost;
  const deletable = mine && visibility !== "deleted";
  // The course's author answers to staff only.
  const sanctionable = viewer.canModerate && !mine && (!author.isCourseAuthor || staff);

  const actions: ModerateAction[] = [];
  if (canModerate) {
    if (visibility === "visible") actions.push("hide", "remove");
    if (visibility === "hidden") actions.push("unhide", "remove");
    if (visibility === "removed") actions.push("restore");
    if (kind === "thread") {
      actions.push(pinned ? "unpin" : "pin");
      actions.push(locked ? "unlock" : "lock");
    }
  }

  if (!editable && !deletable && actions.length === 0 && !onFollowers && !sanctionable) {
    return null;
  }

  const close = () => setPending(null);
  // Staff reversing a course decision is an override: they say why, like any negative step.
  const reasonRequired = (action: string) => NEGATIVE_ACTIONS.has(action) || staff;

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={kind === "thread" ? t("threadActions") : t("postActions")}
          >
            <MoreHorizontal />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {editable && <DropdownMenuItem onSelect={onEdit}>{t("edit")}</DropdownMenuItem>}
          {deletable && (
            <DropdownMenuItem onSelect={() => setPending({ kind: "delete" })}>
              {t("delete")}
            </DropdownMenuItem>
          )}
          {onFollowers && (
            <DropdownMenuItem onSelect={onFollowers}>{t("tabs.followers")}</DropdownMenuItem>
          )}
          {actions.length > 0 && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuLabel>{t("moderate")}</DropdownMenuLabel>
              {actions.map((a) => (
                <DropdownMenuItem
                  key={a}
                  onSelect={() => setPending({ kind: "moderate", action: a })}
                >
                  {t(`actions.${a}.label`)}
                </DropdownMenuItem>
              ))}
            </>
          )}
          {sanctionable && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuLabel>{author.name}</DropdownMenuLabel>
              <DropdownMenuItem onSelect={() => setPending({ kind: "sanction", sanction: "kick" })}>
                {t("suspendMenu")}
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => setPending({ kind: "sanction", sanction: "ban" })}>
                {t("banMenu")}
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      {pending?.kind === "moderate" && (
        <ReasonDialog
          open
          onOpenChange={(o) => !o && close()}
          title={t(`actions.${pending.action}.title`)}
          description={t(`actions.${pending.action}.description`)}
          confirmLabel={t(`actions.${pending.action}.label`)}
          reasonRequired={reasonRequired(pending.action)}
          destructive={NEGATIVE_ACTIONS.has(pending.action)}
          pending={moderate.isPending}
          onConfirm={(reason) =>
            moderate.mutate(
              {
                targetType: kind,
                targetId: id,
                action: pending.action,
                reason: reason || undefined,
              },
              { onSuccess: close },
            )
          }
        />
      )}

      {pending?.kind === "sanction" && (
        <ReasonDialog
          open
          onOpenChange={(o) => !o && close()}
          title={
            pending.sanction === "kick"
              ? t("suspendTitle", { name: author.name })
              : t("banTitle", { name: author.name })
          }
          description={pending.sanction === "kick" ? t("suspendDescription") : t("banDescription")}
          confirmLabel={pending.sanction === "kick" ? t("suspend") : t("ban")}
          reasonRequired
          destructive
          pending={sanction.isPending}
          onConfirm={(reason) =>
            sanction.mutate(
              {
                userId: author.id,
                kind: pending.sanction,
                days: pending.sanction === "kick" ? days : undefined,
                reason,
              },
              { onSuccess: close },
            )
          }
        >
          {pending.sanction === "kick" && (
            <div className="space-y-1.5">
              <Label>{t("for")}</Label>
              <div className="flex gap-1.5" role="group" aria-label={t("suspensionLength")}>
                {[1, 7, 30].map((d) => (
                  <Button
                    key={d}
                    size="sm"
                    variant={days === d ? "soft" : "outline"}
                    aria-pressed={days === d}
                    onClick={() => setDays(d)}
                  >
                    {t("days", { count: d })}
                  </Button>
                ))}
              </div>
            </div>
          )}
        </ReasonDialog>
      )}

      {pending?.kind === "delete" && (
        <Dialog open onOpenChange={(o) => !o && close()}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>
                {kind === "thread" ? t("deleteThreadTitle") : t("deletePostTitle")}
              </DialogTitle>
              <DialogDescription>
                {kind === "thread" ? t("deleteThreadDescription") : t("deletePostDescription")}
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <DialogClose asChild>
                <Button variant="outline">{t("cancel")}</Button>
              </DialogClose>
              <Button
                variant="destructive"
                disabled={remove.isPending}
                onClick={() =>
                  remove.mutate(
                    { type: kind, id },
                    {
                      onSuccess: () => {
                        close();
                        onDeleted?.();
                      },
                    },
                  )
                }
              >
                {t("delete")}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </>
  );
};

// ── Moderator panels ─────────────────────────────────────────────────────────

const Restrictions = ({ courseId, viewer }: { courseId: string; viewer: Viewer }) => {
  const t = useTranslations("forum");
  const format = useFormatter();
  const ago = useAgo();
  const { data, isLoading } = useSanctions(courseId, true);
  const lift = useLiftSanction();
  const [lifting, setLifting] = useState<string | null>(null);
  const staff = viewer.moderatorRole === "staff";

  if (isLoading) return <Skeleton skeleton="list" />;
  if (!data || data.length === 0) {
    return (
      <EmptyState
        variant="inline"
        icon={ShieldAlert}
        title={t("noRestrictions")}
        hint={t("noRestrictionsHint")}
      />
    );
  }

  return (
    <>
      <ul className="divide-border border-border divide-y rounded-md border">
        {data.map((s) => (
          <li key={s.id} className="flex items-start justify-between gap-3 px-4 py-3 text-sm">
            <div className="min-w-0 space-y-0.5">
              <p className="text-foreground flex items-center gap-2 font-medium">
                {s.userName ?? t("learner")}
                <Badge tone={s.active ? "danger" : "neutral"} size="sm">
                  {s.kind === "ban" ? t("bannedBadge") : t("suspendedBadge")}
                  {!s.active && ` · ${t("ended")}`}
                </Badge>
              </p>
              <p className="text-foreground-muted">{s.reason}</p>
              <p className="text-foreground-subtle text-xs">
                {t("imposedBy", { name: s.imposedBy })} · {ago(s.createdAt)}
                {s.until &&
                  s.active &&
                  ` · ${t("until", { date: format.dateTime(new Date(s.until), { dateStyle: "medium" }) })}`}
                {s.liftedAt &&
                  ` · ${t("liftedBy", { name: s.liftedBy ?? t("aModerator") })}${s.liftReason ? `: ${s.liftReason}` : ""}`}
                {s.staffLocked && ` · ${t("staffDecision")}`}
              </p>
            </div>
            {s.active && (!s.staffLocked || staff) && (
              <Button size="sm" variant="outline" onClick={() => setLifting(s.id)}>
                {t("lift")}
              </Button>
            )}
          </li>
        ))}
      </ul>
      {lifting && (
        <ReasonDialog
          open
          onOpenChange={(o) => !o && setLifting(null)}
          title={t("liftTitle")}
          description={t("liftDescription")}
          confirmLabel={t("lift")}
          reasonRequired={staff}
          pending={lift.isPending}
          onConfirm={(reason) =>
            lift.mutate(
              { sanctionId: lifting, reason: reason || undefined },
              { onSuccess: () => setLifting(null) },
            )
          }
        />
      )}
    </>
  );
};

const CourseFollowers = ({ courseId }: { courseId: string }) => {
  const t = useTranslations("forum");
  const ago = useAgo();
  const { data, isLoading } = useCourseFollowers(courseId, true);
  if (isLoading) return <Skeleton skeleton="list" />;
  if (!data || data.length === 0) {
    return <EmptyState variant="inline" icon={Users} title={t("noFollowers")} />;
  }
  return (
    <ul className="divide-border border-border divide-y rounded-md border">
      {data.map((f) => (
        <li key={f.userId} className="flex items-center justify-between px-4 py-2.5 text-sm">
          <span className="text-foreground font-medium">{f.name}</span>
          <span className="text-foreground-subtle text-xs">
            {t("threadCount", { count: f.threads })} · {t("since", { when: ago(f.since) })}
          </span>
        </li>
      ))}
    </ul>
  );
};

const ThreadFollowersDialog = ({
  threadId,
  onClose,
}: {
  threadId: string;
  onClose: () => void;
}) => {
  const t = useTranslations("forum");
  const ago = useAgo();
  const { data } = useThreadFollowers(threadId, true);
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("followersTitle")}</DialogTitle>
          <DialogDescription>{t("followersDescription")}</DialogDescription>
        </DialogHeader>
        <ul className="max-h-80 space-y-1 overflow-y-auto text-sm">
          {(data ?? []).map((f) => (
            <li key={f.userId} className="flex justify-between">
              <span className="text-foreground">{f.name}</span>
              <span className="text-foreground-subtle text-xs">
                {t("since", { when: ago(f.since) })}
              </span>
            </li>
          ))}
          {data?.length === 0 && <li className="text-foreground-muted">{t("nobodyYet")}</li>}
        </ul>
      </DialogContent>
    </Dialog>
  );
};
