"use client";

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
import { Author, Body, Composer, ModerationNote, ReasonDialog, ago } from "./forum-ui";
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

const FILTERS: { value: FilterValue; label: string }[] = [
  { value: "all", label: "All" },
  { value: "following", label: "Following" },
  { value: "mine", label: "Mine" },
  { value: "unanswered", label: "Unanswered" },
];

const ForumHome = ({
  courseId,
  onOpen,
  moderatorTools,
}: {
  courseId: string;
  onOpen: (id: string) => void;
  moderatorTools: boolean;
}) => {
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
        title="Discussion is for enrolled learners"
        hint="Enroll in this course to read and join the discussion."
      />
    );
  }
  if (!data) {
    return (
      <EmptyState
        icon={MessagesSquare}
        title="The discussion couldn't be loaded"
        hint="Try again shortly."
      />
    );
  }

  const { viewer } = data;
  const filters: { value: FilterValue; label: string }[] = viewer.canModerate
    ? [...FILTERS, { value: "hidden", label: "Hidden" }]
    : FILTERS;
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
            aria-label="Search discussions"
            placeholder="Search discussions"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </form>
        <Button
          variant="outline"
          size="sm"
          onClick={() => setSort(sort === "active" ? "new" : "active")}
        >
          {sort === "active" ? "Recent activity" : "Newest"}
        </Button>
        {viewer.canPost && (
          <Button size="sm" onClick={() => setComposing(true)}>
            <Plus />
            New thread
          </Button>
        )}
      </div>

      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter threads">
        {filters.map((f) => (
          <Button
            key={f.value}
            size="xs"
            variant={filter === f.value ? "soft" : "ghost"}
            aria-pressed={filter === f.value}
            onClick={() => {
              setFilter(f.value);
              setPage(1);
            }}
          >
            {f.label}
          </Button>
        ))}
      </div>

      {data.tags.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-foreground-subtle text-xs">Tags</span>
          {data.tags.map((t) => (
            <button
              key={t.tag}
              type="button"
              aria-pressed={tag === t.tag}
              onClick={() => {
                setTag(tag === t.tag ? undefined : t.tag);
                setPage(1);
              }}
            >
              <Badge
                tone={tag === t.tag ? "primary" : "neutral"}
                appearance={tag === t.tag ? "solid" : "soft"}
              >
                #{t.tag} · {t.count}
              </Badge>
            </button>
          ))}
        </div>
      )}

      {data.threads.length === 0 ? (
        <EmptyState
          variant="inline"
          icon={MessagesSquare}
          title={unfiltered ? "No threads yet" : "Nothing matches"}
          hint={
            unfiltered && viewer.canPost
              ? "Ask a question or start a conversation about the course."
              : undefined
          }
        />
      ) : (
        <ul className="divide-border border-border divide-y rounded-md border">
          {data.threads.map((t) => (
            <ThreadRow key={t.id} thread={t} onOpen={() => onOpen(t.id)} />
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
          { value: "threads", label: "Threads" },
          { value: "restrictions", label: "Restrictions" },
          { value: "followers", label: "Followers" },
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
  labels = ["Previous", "Next"],
}: {
  page: number;
  pages: number;
  onPage: (page: number) => void;
  labels?: [string, string];
}) =>
  pages > 1 ? (
    <div className="flex items-center justify-between text-sm">
      <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => onPage(page - 1)}>
        {labels[0]}
      </Button>
      <span className="text-foreground-muted">
        Page {page} of {pages}
      </span>
      <Button variant="outline" size="sm" disabled={page >= pages} onClick={() => onPage(page + 1)}>
        {labels[1]}
      </Button>
    </div>
  ) : null;

const Restriction = ({ viewer }: { viewer: Viewer }) => {
  if (!viewer.restriction) return null;
  return (
    <div className="border-warning/40 bg-warning-soft text-warning flex items-start gap-2 rounded-md border px-3 py-2 text-sm">
      <ShieldAlert className="mt-0.5 size-4 shrink-0" />
      <p>
        {viewer.restriction === "banned" || !viewer.restrictedUntil
          ? "You've been banned from posting in this discussion. You can still read it."
          : `You can't post in this discussion until ${new Date(viewer.restrictedUntil).toLocaleString("en-US")}.`}
      </p>
    </div>
  );
};

const ThreadRow = ({ thread, onOpen }: { thread: ThreadSummary; onOpen: () => void }) => (
  <li>
    <button
      type="button"
      onClick={onOpen}
      className="hover:bg-muted/50 block w-full px-4 py-3 text-left"
    >
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-foreground flex items-center gap-1.5 font-medium">
            {thread.pinned && (
              <Pin aria-label="Pinned" className="text-primary size-3.5 shrink-0" />
            )}
            {thread.locked && (
              <Lock aria-label="Locked" className="text-foreground-subtle size-3.5 shrink-0" />
            )}
            {thread.moderation && thread.moderation.visibility !== "visible" && (
              <EyeOff aria-label="Hidden" className="text-warning size-3.5 shrink-0" />
            )}
            <span className="truncate">{thread.title}</span>
          </p>
          {thread.excerpt && (
            <p className="text-foreground-muted mt-0.5 line-clamp-1 text-sm">{thread.excerpt}</p>
          )}
          <p className="text-foreground-subtle mt-1 flex flex-wrap items-center gap-x-2 text-xs">
            <span>{thread.author.name}</span>
            <span>· active {ago(thread.lastActivityAt)}</span>
            {thread.tags.map((t) => (
              <span key={t}>#{t}</span>
            ))}
            {thread.following && <span>· following</span>}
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
          <DialogTitle>New thread</DialogTitle>
          <DialogDescription>
            Everyone on the course can read it. You&apos;ll be notified of replies.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="thread-title">Title</Label>
            <Input
              id="thread-title"
              maxLength={150}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="What's it about?"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="thread-body">Message</Label>
            <Composer
              id="thread-body"
              courseId={courseId}
              value={body}
              onChange={setBody}
              rows={6}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="thread-tags">Tags (optional, up to 5)</Label>
            <Input
              id="thread-tags"
              value={tags}
              onChange={(e) => setTags(e.target.value)}
              placeholder="question, module-2"
            />
          </div>
        </div>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline">Cancel</Button>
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
            {create.isPending ? "Posting…" : "Post thread"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

// ── Thread ───────────────────────────────────────────────────────────────────

const ThreadPage = ({ threadId, onBack }: { threadId: string; onBack: () => void }) => {
  const [page, setPage] = useState(1);
  const { data, isLoading, error } = useThread(threadId, page);
  const [replyTo, setReplyTo] = useState<Post | null>(null);

  const back = (
    <Button variant="ghost" size="sm" onClick={onBack}>
      <ArrowLeft />
      All threads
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
          title={missing ? "This thread isn't available" : "The thread couldn't be loaded"}
          hint={missing ? "It may have been hidden or removed." : "Try again shortly."}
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

      <section aria-label="Replies" className="space-y-3">
        <h3 className="text-foreground text-sm font-semibold">
          {data.totalPosts} {data.totalPosts === 1 ? "reply" : "replies"}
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
        <Pager page={page} pages={pages} onPage={setPage} labels={["Earlier", "Later"]} />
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
            {thread.pinned && <Pin aria-label="Pinned" className="text-primary size-4 shrink-0" />}
            {thread.locked && (
              <Lock aria-label="Locked" className="text-foreground-subtle size-4 shrink-0" />
            )}
            {thread.title}
          </h2>
          <p className="text-foreground-subtle text-xs">
            <Author person={thread.author} /> · {ago(thread.createdAt)}
            {thread.editedAt && " · edited"}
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
                Unfollow
              </Button>
            ) : (
              <Button
                variant="outline"
                size="sm"
                disabled={follow.isPending}
                onClick={() => follow.mutate()}
              >
                <Bell />
                Follow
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
          {thread.tags.map((t) => (
            <Badge key={t} tone="neutral">
              #{t}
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
        {thread.followerCount} following
      </p>
      {showFollowers && (
        <ThreadFollowersDialog threadId={thread.id} onClose={() => setShowFollowers(false)} />
      )}
    </article>
  );
};

const EditThread = ({ thread, onDone }: { thread: Thread; onDone: () => void }) => {
  const [title, setTitle] = useState(thread.title);
  const [body, setBody] = useState(thread.body ?? "");
  const [tags, setTags] = useState(thread.tags.join(", "));
  const edit = useEditThread(thread.id);
  return (
    <div className="space-y-3">
      <Input
        aria-label="Title"
        value={title}
        maxLength={150}
        onChange={(e) => setTitle(e.target.value)}
      />
      <Composer courseId={thread.courseId} value={body} onChange={setBody} rows={5} />
      <Input aria-label="Tags" value={tags} onChange={(e) => setTags(e.target.value)} />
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
          Save
        </Button>
        <Button size="sm" variant="ghost" onClick={onDone}>
          Cancel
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
          {post.editedAt && " · edited"}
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
          Replying to {post.replyingTo.author.name}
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
              Save
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setEditing(false)}>
              Cancel
            </Button>
          </div>
        </div>
      ) : post.body ? (
        <Body text={post.body} />
      ) : (
        <p className="text-foreground-subtle text-sm italic">
          {post.moderation?.visibility === "deleted"
            ? "Deleted by its author."
            : "Removed by a moderator."}
        </p>
      )}
      {viewer.canPost && !thread.locked && !gone && !editing && (
        <Button variant="ghost" size="xs" onClick={onReply}>
          Reply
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
  const [body, setBody] = useState("");
  const reply = useReply(thread.id);

  if (thread.locked) {
    return (
      <p className="text-foreground-muted flex items-center gap-2 text-sm">
        <Lock className="size-4" /> This thread is locked. No new replies.
      </p>
    );
  }
  if (!viewer.canPost) return <Restriction viewer={viewer} />;

  return (
    <div className="border-border space-y-2 rounded-md border p-4">
      {replyTo && (
        <p className="text-foreground-muted flex items-center justify-between text-xs">
          Replying to {replyTo.author.name}
          <Button variant="ghost" size="xs" onClick={onClearReplyTo}>
            Cancel
          </Button>
        </p>
      )}
      <Composer
        courseId={thread.courseId}
        value={body}
        onChange={setBody}
        placeholder="Write a reply"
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
          {reply.isPending ? "Posting…" : "Reply"}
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

const ACTION_COPY: Record<ModerateAction, { label: string; title: string; description: string }> = {
  hide: {
    label: "Hide",
    title: "Hide this?",
    description: "Only moderators and the author will see it. The author is told why.",
  },
  unhide: {
    label: "Unhide",
    title: "Show this again?",
    description: "Everyone on the course will see it again.",
  },
  remove: {
    label: "Remove",
    title: "Remove this?",
    description: "Its text is taken down for everyone but moderators. The author is told why.",
  },
  restore: { label: "Restore", title: "Restore this?", description: "Its text is shown again." },
  pin: {
    label: "Pin",
    title: "Pin this thread?",
    description: "It stays at the top of the list.",
  },
  unpin: {
    label: "Unpin",
    title: "Unpin this thread?",
    description: "It goes back to its place in the list.",
  },
  lock: {
    label: "Lock",
    title: "Lock this thread?",
    description: "Nobody can reply until it's unlocked. The author is told why.",
  },
  unlock: { label: "Unlock", title: "Unlock this thread?", description: "Replies are open again." },
};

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
          <Button variant="ghost" size="icon-sm" aria-label={`Actions for this ${kind}`}>
            <MoreHorizontal />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {editable && <DropdownMenuItem onSelect={onEdit}>Edit</DropdownMenuItem>}
          {deletable && (
            <DropdownMenuItem onSelect={() => setPending({ kind: "delete" })}>
              Delete
            </DropdownMenuItem>
          )}
          {onFollowers && <DropdownMenuItem onSelect={onFollowers}>Followers</DropdownMenuItem>}
          {actions.length > 0 && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuLabel>Moderate</DropdownMenuLabel>
              {actions.map((a) => (
                <DropdownMenuItem
                  key={a}
                  onSelect={() => setPending({ kind: "moderate", action: a })}
                >
                  {ACTION_COPY[a].label}
                </DropdownMenuItem>
              ))}
            </>
          )}
          {sanctionable && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuLabel>{author.name}</DropdownMenuLabel>
              <DropdownMenuItem onSelect={() => setPending({ kind: "sanction", sanction: "kick" })}>
                Suspend from posting…
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => setPending({ kind: "sanction", sanction: "ban" })}>
                Ban from discussion…
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      {pending?.kind === "moderate" && (
        <ReasonDialog
          open
          onOpenChange={(o) => !o && close()}
          title={ACTION_COPY[pending.action].title}
          description={ACTION_COPY[pending.action].description}
          confirmLabel={ACTION_COPY[pending.action].label}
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
          title={pending.sanction === "kick" ? `Suspend ${author.name}?` : `Ban ${author.name}?`}
          description={
            pending.sanction === "kick"
              ? "They can still read the discussion but can't post until the suspension ends. They're told why."
              : "They can still read the discussion but can't post until the ban is lifted. They're told why."
          }
          confirmLabel={pending.sanction === "kick" ? "Suspend" : "Ban"}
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
              <Label>For</Label>
              <div className="flex gap-1.5" role="group" aria-label="Suspension length">
                {[1, 7, 30].map((d) => (
                  <Button
                    key={d}
                    size="sm"
                    variant={days === d ? "soft" : "outline"}
                    aria-pressed={days === d}
                    onClick={() => setDays(d)}
                  >
                    {d} {d === 1 ? "day" : "days"}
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
              <DialogTitle>Delete your {kind}?</DialogTitle>
              <DialogDescription>
                {kind === "thread"
                  ? "Its text is taken down. Replies stay so the conversation still makes sense."
                  : "Its text is taken down for everyone."}
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <DialogClose asChild>
                <Button variant="outline">Cancel</Button>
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
                Delete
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
        title="No restrictions"
        hint="Suspensions and bans are made from a post's menu and appear here."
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
                {s.userName ?? "Learner"}
                <Badge tone={s.active ? "danger" : "neutral"} size="sm">
                  {s.kind === "ban" ? "Banned" : "Suspended"}
                  {!s.active && " · ended"}
                </Badge>
              </p>
              <p className="text-foreground-muted">{s.reason}</p>
              <p className="text-foreground-subtle text-xs">
                By {s.imposedBy} · {ago(s.createdAt)}
                {s.until && s.active && ` · until ${new Date(s.until).toLocaleDateString("en-US")}`}
                {s.liftedAt &&
                  ` · lifted by ${s.liftedBy ?? "a moderator"}${s.liftReason ? `: ${s.liftReason}` : ""}`}
                {s.staffLocked && " · staff decision"}
              </p>
            </div>
            {s.active && (!s.staffLocked || staff) && (
              <Button size="sm" variant="outline" onClick={() => setLifting(s.id)}>
                Lift
              </Button>
            )}
          </li>
        ))}
      </ul>
      {lifting && (
        <ReasonDialog
          open
          onOpenChange={(o) => !o && setLifting(null)}
          title="Lift this restriction?"
          description="They can post again straight away."
          confirmLabel="Lift"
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
  const { data, isLoading } = useCourseFollowers(courseId, true);
  if (isLoading) return <Skeleton skeleton="list" />;
  if (!data || data.length === 0) {
    return <EmptyState variant="inline" icon={Users} title="Nobody follows a thread yet" />;
  }
  return (
    <ul className="divide-border border-border divide-y rounded-md border">
      {data.map((f) => (
        <li key={f.userId} className="flex items-center justify-between px-4 py-2.5 text-sm">
          <span className="text-foreground font-medium">{f.name}</span>
          <span className="text-foreground-subtle text-xs">
            {f.threads} {f.threads === 1 ? "thread" : "threads"} · since {ago(f.since)}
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
  const { data } = useThreadFollowers(threadId, true);
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Following this thread</DialogTitle>
          <DialogDescription>They&apos;re notified of every new reply.</DialogDescription>
        </DialogHeader>
        <ul className="max-h-80 space-y-1 overflow-y-auto text-sm">
          {(data ?? []).map((f) => (
            <li key={f.userId} className="flex justify-between">
              <span className="text-foreground">{f.name}</span>
              <span className="text-foreground-subtle text-xs">since {ago(f.since)}</span>
            </li>
          ))}
          {data?.length === 0 && <li className="text-foreground-muted">Nobody yet.</li>}
        </ul>
      </DialogContent>
    </Dialog>
  );
};
