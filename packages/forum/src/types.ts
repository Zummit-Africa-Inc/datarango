/** Mirrors of the learning service's discussion views (camelCase JSON). */

export interface PersonRef {
  id: string;
  name: string;
  isCourseAuthor: boolean;
}

export interface TagCount {
  tag: string;
  count: number;
}

export type Visibility = "visible" | "hidden" | "removed" | "deleted";

export interface ModerationView {
  visibility: Visibility;
  reason: string | null;
  by: string | null;
  at: string | null;
  staffLocked: boolean;
}

export type ModeratorRole = "creator" | "organization" | "staff";

export interface Viewer {
  courseId: string;
  courseTitle: string;
  courseAuthor: PersonRef;
  canRead: boolean;
  canPost: boolean;
  canModerate: boolean;
  moderatorRole: ModeratorRole | null;
  restriction: "kicked" | "banned" | null;
  restrictedUntil: string | null;
}

export interface ThreadSummary {
  id: string;
  title: string;
  excerpt: string | null;
  tags: string[];
  lessonId: string | null;
  author: PersonRef;
  pinned: boolean;
  locked: boolean;
  replyCount: number;
  lastActivityAt: string;
  createdAt: string;
  following: boolean;
  mine: boolean;
  moderation: ModerationView | null;
}

export interface Thread {
  id: string;
  courseId: string;
  title: string;
  body: string | null;
  tags: string[];
  lessonId: string | null;
  author: PersonRef;
  pinned: boolean;
  locked: boolean;
  replyCount: number;
  followerCount: number;
  following: boolean;
  mine: boolean;
  createdAt: string;
  editedAt: string | null;
  moderation: ModerationView | null;
}

export interface Post {
  id: string;
  threadId: string;
  body: string | null;
  author: PersonRef;
  replyingTo: { id: string; author: PersonRef; excerpt: string | null } | null;
  mine: boolean;
  createdAt: string;
  editedAt: string | null;
  moderation: ModerationView | null;
}

export interface ThreadList {
  viewer: Viewer;
  threads: ThreadSummary[];
  tags: TagCount[];
  total: number;
  page: number;
  pageSize: number;
}

export interface ThreadDetail {
  viewer: Viewer;
  thread: Thread;
  posts: Post[];
  totalPosts: number;
  page: number;
  pageSize: number;
}

export interface Sanction {
  id: string;
  userId: string;
  userName: string | null;
  kind: "kick" | "ban";
  until: string | null;
  reason: string;
  imposedBy: string;
  createdAt: string;
  active: boolean;
  liftedAt: string | null;
  liftedBy: string | null;
  liftReason: string | null;
  staffLocked: boolean;
}

export interface Follower {
  userId: string;
  name: string;
  threads: number;
  since: string;
}

export interface ModerationLogEntry {
  id: string;
  courseId: string;
  courseTitle: string | null;
  targetType: string;
  targetId: string;
  targetUserId: string;
  targetUserName: string | null;
  action: string;
  reason: string | null;
  actorRole: ModeratorRole;
  override: boolean;
  createdAt: string;
}

export interface CourseForumSummary {
  courseId: string;
  courseTitle: string;
  threads: number;
  replies: number;
  followers: number;
  participants: number;
  needsAttention: number;
  activeRestrictions: number;
  lastActivityAt: string | null;
}

export interface RecentThread {
  id: string;
  courseId: string;
  courseTitle: string;
  title: string;
  author: PersonRef;
  replyCount: number;
  lastActivityAt: string;
  visibility: Visibility;
  pinned: boolean;
  locked: boolean;
}

export type DashboardScope = "creator" | "org" | "staff";

export interface Dashboard {
  scope: DashboardScope;
  threads: number;
  replies: number;
  followers: number;
  activeRestrictions: number;
  needsAttention: number;
  courses: CourseForumSummary[];
  recentThreads: RecentThread[];
  recentActions: ModerationLogEntry[];
}

export type ModerateAction =
  "hide" | "unhide" | "remove" | "restore" | "pin" | "unpin" | "lock" | "unlock";

/** Actions that take something away: the server requires a reason, and so does the UI. */
export const NEGATIVE_ACTIONS = new Set(["hide", "remove", "lock", "kick", "ban"]);

export const REASON_MIN = 10;
export const REASON_MAX = 500;
