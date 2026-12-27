import {
  BadgeCheck,
  Banknote,
  BarChart3,
  Bell,
  BookOpen,
  Briefcase,
  Building2,
  ClipboardCheck,
  Coins,
  Compass,
  CreditCard,
  Database,
  FileQuestion,
  Flag,
  GraduationCap,
  Images,
  KeyRound,
  Layers,
  LayoutDashboard,
  Library,
  ListChecks,
  LockKeyhole,
  MailWarning,
  Medal,
  Megaphone,
  MessagesSquare,
  NotebookPen,
  PenTool,
  ScrollText,
  Settings,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trophy,
  User,
  UserCog,
  Users,
  Wallet,
  type LucideIcon,
  Heart,
  Award,
  NotebookText,
} from "lucide-react";

export interface NavItem {
  label: string;
  /** Parents navigate nowhere themselves; their `href` only scopes active-state matching. */
  href: string;
  icon?: LucideIcon;
  /**
   * Permission required to see the item: an org permission (see `@datarango/auth`
   * `ORG_PERMISSIONS`), or in the admin app a staff permission.
   */
  permission?: string;
  /**
   * Feature flag that must be on for the signed-in person to see the item
   * (`FLAGS` in `@datarango/api`). Hidden while the flags load.
   */
  flag?: string;
  disabled?: boolean;
  /** Extra words the command palette matches on. */
  keywords?: string[];
  /**
   * Things waiting on whoever sees this item (e.g. courses to review). Shown as
   * a count; a parent shows its children's total while it's closed.
   */
  badge?: number;
  children?: NavItem[];
}

export interface NavGroup {
  /** Overline above the group; omit for an unlabelled group. */
  label?: string;
  items: NavItem[];
}

/** Learner app (web `/dashboard`), §9. */
export const LEARNER_NAV: NavGroup[] = [
  {
    items: [
      { label: "Home", href: "/dashboard", icon: LayoutDashboard },
      {
        label: "Learn",
        href: "/dashboard/learn",
        icon: GraduationCap,
        children: [
          {
            label: "My Courses",
            href: "/dashboard/my-courses",
            icon: BookOpen,
            keywords: ["enrolled", "progress"],
          },
          {
            label: "Favorites",
            href: "/dashboard/favorites",
            icon: Heart,
            keywords: ["saved", "wishlist"],
          },
          { label: "Certificates", href: "/dashboard/certificates", icon: Award },
        ],
      },
      {
        label: "Practice",
        href: "/dashboard/practise",
        icon: NotebookPen,
        children: [
          {
            label: "Notebooks",
            href: "/dashboard/notebooks",
            icon: NotebookText,
            keywords: ["jupyter", "python"],
          },
          { label: "Quizzes", href: "/dashboard/quizzes", icon: FileQuestion },
          { label: "Datasets", href: "/dashboard/datasets", icon: Database },
        ],
      },
      {
        label: "Explore",
        href: "/dashboard/courses",
        icon: Compass,
        keywords: ["catalogue", "courses", "browse"],
      },
      { label: "Competitions", href: "/dashboard/competitions", icon: Trophy },
      {
        label: "Leaderboard",
        href: "/dashboard/leaderboard",
        icon: Medal,
        keywords: ["ranking", "xp"],
      },
      {
        label: "Rewards",
        href: "/dashboard/rewards",
        icon: Coins,
        children: [
          {
            label: "Tokens",
            href: "/dashboard/wallet",
            icon: Wallet,
            keywords: ["wallet", "balance"],
          },
          {
            label: "Badges",
            href: "/dashboard/achievements",
            icon: BadgeCheck,
            keywords: ["achievements"],
          },
        ],
      },
      {
        label: "Notifications",
        href: "/dashboard/notifications",
        icon: Bell,
      },
    ],
  },
  {
    items: [{ label: "Settings", href: "/dashboard/settings", icon: Settings }],
  },
];

/** Creator studio, §9. */
export const CREATOR_NAV: NavGroup[] = [
  {
    items: [
      {
        label: "Dashboard",
        href: "/dashboard",
        icon: LayoutDashboard,
        keywords: ["analytics", "earnings", "stats"],
      },
      {
        label: "Content",
        href: "/content",
        icon: Layers,
        children: [
          { label: "Courses", href: "/courses", icon: BookOpen },
          { label: "Quizzes", href: "/quizzes", icon: FileQuestion },
          { label: "Media Library", href: "/media", icon: Images, keywords: ["video", "upload"] },
          { label: "Review Status", href: "/review", icon: ListChecks, keywords: ["moderation"] },
        ],
      },
      {
        label: "Competitions",
        href: "/competitions",
        icon: Trophy,
        keywords: ["arena", "challenges", "prizes"],
      },
      { label: "Grading", href: "/grading", icon: ClipboardCheck, keywords: ["submissions"] },
      {
        label: "Proctoring",
        href: "/proctoring",
        icon: ShieldCheck,
        flag: "proctoring.exams",
        keywords: ["appeals", "violations", "review"],
      },
      {
        label: "Earnings",
        href: "/earnings",
        icon: Banknote,
        keywords: ["withdraw", "payout", "bank", "money", "sales"],
      },
      {
        label: "Wallet",
        href: "/wallet",
        icon: Coins,
        keywords: ["tokens", "buy tokens", "prizes"],
      },
      {
        label: "Discussions",
        href: "/discussions",
        icon: MessagesSquare,
        flag: "forum.course-discussions",
        keywords: ["forum", "threads", "moderation"],
      },
      {
        label: "Settings",
        href: "/settings",
        icon: Settings,
        keywords: ["profile", "followers", "economy", "moderation", "password", "block"],
      },
    ],
  },
];

/** Org admin console (B2B), §9. */
export const ORG_NAV: NavGroup[] = [
  {
    items: [
      { label: "Dashboard", href: "/overview", icon: LayoutDashboard },
      {
        label: "People",
        href: "/people",
        icon: Users,
        children: [
          { label: "Members", href: "/members", icon: Users, permission: "org.members.view" },
          { label: "Roles", href: "/roles", icon: KeyRound, permission: "org.roles.manage" },
          {
            label: "Access Policies",
            href: "/policies",
            icon: ShieldCheck,
            permission: "org.roles.manage",
          },
        ],
      },
      {
        label: "Learning",
        href: "/learning",
        icon: BookOpen,
        children: [
          { label: "Courses", href: "/courses", icon: BookOpen, permission: "org.courses.manage" },
          {
            label: "Quizzes",
            href: "/quizzes",
            icon: FileQuestion,
            permission: "org.courses.manage",
            keywords: ["exercises", "assessment"],
          },
          {
            label: "Media Library",
            href: "/media",
            icon: Images,
            permission: "org.courses.manage",
            keywords: ["video", "upload", "images"],
          },
          {
            label: "Assignments",
            href: "/assignments",
            icon: ListChecks,
            permission: "org.courses.assign",
          },
          {
            label: "Competitions",
            href: "/competitions",
            icon: Trophy,
            permission: "org.competitions.manage",
          },
          {
            label: "Grading",
            href: "/grading",
            icon: ClipboardCheck,
            permission: "org.grading.grade",
          },
          {
            label: "Proctoring",
            href: "/proctoring",
            icon: ShieldCheck,
            permission: "org.grading.grade",
            flag: "proctoring.exams",
            keywords: ["appeals", "violations"],
          },
          {
            label: "Discussions",
            href: "/discussions",
            icon: MessagesSquare,
            permission: "org.courses.manage",
            flag: "forum.course-discussions",
            keywords: ["forum", "moderation"],
          },
        ],
      },
      {
        label: "Reports",
        href: "/progress",
        icon: BarChart3,
        permission: "org.reports.view",
        keywords: ["progress"],
      },
      {
        label: "Ask AI",
        href: "/insights",
        icon: Sparkles,
        permission: "org.reports.view",
        flag: "ai.copilots",
        keywords: ["ai", "copilot", "questions", "analytics", "insights"],
      },
      {
        label: "Billing",
        href: "/billing",
        icon: CreditCard,
        permission: "org.billing.view",
        keywords: ["seats", "invoices", "usage"],
      },
      {
        label: "Token Wallet",
        href: "/wallet",
        icon: Coins,
        permission: "org.billing.view",
        keywords: ["tokens", "prizes", "buy tokens", "statement"],
      },
      {
        label: "Settings",
        href: "/org-settings",
        icon: Settings,
        children: [
          {
            label: "Organization",
            href: "/settings",
            icon: Building2,
            permission: "org.settings.manage",
            keywords: ["sso", "domains", "branding", "policy", "security", "notifications"],
          },
          {
            label: "AI Providers",
            href: "/ai",
            icon: Sparkles,
            permission: "org.settings.manage",
            keywords: ["byok", "keys", "ai", "claude", "gemini", "openai", "azure openai"],
          },
        ],
      },
    ],
  },
];

/** Platform admin, §9. */
export const ADMIN_NAV: NavGroup[] = [
  {
    items: [
      { label: "Overview", href: "/overview", icon: LayoutDashboard },
      {
        label: "Ask AI",
        href: "/ask",
        icon: Sparkles,
        keywords: ["ai", "copilot", "questions", "flags", "review queue"],
      },
      {
        // Each kind of person has its own list: people who learn, people who
        // run an organization, people who publish courses, and our own staff.
        label: "People",
        href: "/people",
        icon: Users,
        keywords: ["users", "accounts"],
        children: [
          {
            label: "Learners",
            href: "/learners",
            icon: GraduationCap,
            keywords: ["users", "students", "accounts"],
            permission: "users:accounts:view",
          },
          {
            label: "Organization Admins",
            href: "/org-admins",
            icon: Briefcase,
            keywords: ["owners", "organization admins"],
            permission: "users:accounts:view",
          },
          {
            label: "Creators",
            href: "/creators",
            icon: PenTool,
            keywords: ["authors", "instructors"],
            permission: "creator:courses:view",
          },
          {
            label: "Staff",
            href: "/staff",
            icon: UserCog,
            keywords: ["admins", "team", "invite"],
            permission: "staff:accounts:view",
          },
        ],
      },
      {
        label: "Organizations",
        href: "/organizations",
        icon: Building2,
        permission: "orgs:organizations:view",
      },
      {
        label: "Content",
        href: "/content",
        icon: Layers,
        keywords: ["catalogue", "moderation"],
        children: [
          {
            label: "Moderation Queue",
            href: "/review",
            icon: ShieldCheck,
            keywords: ["review"],
            permission: "creator:courses:approve",
          },
          {
            label: "Courses",
            href: "/courses",
            icon: Library,
            keywords: ["catalogue", "content"],
            permission: "learning:courses:view",
          },
          {
            label: "Quizzes",
            href: "/quizzes",
            icon: FileQuestion,
            keywords: ["assessment", "exercise"],
            permission: "learning:courses:view",
          },
          {
            // One library all staff share, owned by the platform: covers, lesson videos.
            label: "Media Library",
            href: "/media",
            icon: Images,
            keywords: ["video", "upload", "images"],
          },
          {
            label: "Discussions",
            href: "/discussions",
            icon: MessagesSquare,
            keywords: ["forum", "moderation", "threads"],
            permission: "learning:discussions:view",
          },
        ],
      },
      {
        label: "Arena",
        href: "/arena",
        icon: Trophy,
        keywords: ["datasets", "competitions", "prizes"],
        children: [
          {
            label: "Datasets",
            href: "/datasets",
            icon: Database,
            keywords: ["arena", "data"],
            permission: "arena:datasets:view",
          },
          {
            label: "Competitions",
            href: "/competitions",
            icon: Trophy,
            keywords: ["arena", "challenges"],
            permission: "arena:competitions:view",
          },
          {
            label: "Prize Approvals",
            href: "/prize-approvals",
            icon: BadgeCheck,
            keywords: ["arena", "cash", "prize money", "review"],
            permission: "arena:prizes:approve",
          },
          {
            label: "Prize Payouts",
            href: "/prize-payouts",
            icon: Banknote,
            keywords: ["arena", "cash", "prize money", "winners", "pay"],
            permission: "arena:prizes:payout",
          },
        ],
      },
      {
        label: "Economy",
        href: "/economy",
        icon: Coins,
        keywords: ["tokens", "payments", "billing", "rewards"],
        children: [
          {
            label: "Billing Operations",
            href: "/billing",
            icon: Wallet,
            keywords: ["payments"],
            permission: "billing:organization:view",
          },
          {
            label: "Creator Payouts",
            href: "/creator-payouts",
            icon: Banknote,
            keywords: ["withdrawals", "earnings", "bank", "transfer", "pay"],
            permission: "creator:payouts:pay",
          },
          {
            label: "Reward Rules",
            href: "/rewards",
            icon: Coins,
            keywords: ["tokens", "economy"],
            permission: "rewards:rules:view",
          },
          {
            label: "Flagged Wallets",
            href: "/rewards/flags",
            icon: ShieldAlert,
            keywords: ["tokens", "abuse", "clawback", "velocity", "farming"],
            permission: "rewards:flags:view",
          },
          {
            label: "Platform AI Spend",
            href: "/ai-spend",
            icon: Sparkles,
            keywords: ["ai", "embeddings", "openai", "cost", "tokens"],
            permission: "ai:organizations:view",
          },
        ],
      },
      {
        label: "System",
        href: "/system",
        icon: Shield,
        children: [
          {
            label: "Broadcasts",
            href: "/broadcasts",
            icon: Megaphone,
            keywords: ["announce", "email", "push", "message"],
            permission: "notifications:broadcasts:view",
          },
          {
            label: "Notifications",
            href: "/notifications",
            icon: MailWarning,
            permission: "notifications:deliveries:view",
          },
          {
            label: "Security",
            href: "/security",
            icon: ShieldAlert,
            keywords: ["sessions", "sign-up", "domains"],
            permission: "security:platform:view",
          },
          {
            label: "Audit Log",
            href: "/audit",
            icon: ScrollText,
            permission: "audit:events:view",
          },
          {
            label: "Feature Flags",
            href: "/flags",
            icon: Flag,
            permission: "flags:features:view",
          },
          {
            label: "Roles & Permissions",
            href: "/roles",
            icon: KeyRound,
            keywords: ["permissions"],
            permission: "staff:roles:view",
          },
        ],
      },
      {
        // Each staff member's own settings: no permission needed.
        label: "Settings",
        href: "/settings",
        icon: Settings,
        keywords: ["account", "profile", "me"],
        children: [
          { label: "Profile", href: "/settings/profile", icon: User },
          { label: "Sign-in & Sessions", href: "/settings/security", icon: LockKeyhole },
          { label: "Notifications", href: "/settings/notifications", icon: Bell },
        ],
      },
    ],
  },
];

/**
 * Drops items the user may not see, and parents left with no children.
 *
 * @param nav - A nav tree.
 * @param can - Permission check; items without a `permission` always pass.
 * @returns The filtered tree.
 * @example filterNav(ORG_NAV, (p) => hasPermission(membership, p), isFlagOn)
 */
export const filterNav = (
  nav: NavGroup[],
  can: (permission: string) => boolean,
  /** Whether a feature flag is on; items with a `flag` are dropped when it is not. */
  flagOn: (flag: string) => boolean = () => true,
): NavGroup[] => {
  const keep = (item: NavItem): NavItem | null => {
    if (item.permission && !can(item.permission)) return null;
    if (item.flag && !flagOn(item.flag)) return null;
    if (!item.children) return item;
    const children = item.children.map(keep).filter((c): c is NavItem => c !== null);
    return children.length ? { ...item, children } : null;
  };
  return nav
    .map((group) => ({
      ...group,
      items: group.items.map(keep).filter((i): i is NavItem => i !== null),
    }))
    .filter((group) => group.items.length > 0);
};

/** Every navigable leaf, with its parent's label (for palette hints and breadcrumbs). */
export const flattenNav = (nav: NavGroup[]): (NavItem & { parent?: string })[] =>
  nav.flatMap((group) =>
    group.items.flatMap((item) =>
      item.children ? item.children.map((child) => ({ ...child, parent: item.label })) : [item],
    ),
  );

/**
 * The href of the leaf that owns `pathname`: the longest leaf href equal to it or
 * a parent path of it, so `/dashboard/courses/42` lights up "My courses" not "Home".
 */
export const findActiveHref = (nav: NavGroup[], pathname: string): string | null => {
  let best: string | null = null;
  for (const { href } of flattenNav(nav)) {
    const matches = pathname === href || pathname.startsWith(`${href}/`);
    if (matches && (!best || href.length > best.length)) best = href;
  }
  return best;
};

/** Puts counts on nav items by href (children included). Items not in `counts` keep none. */
export const withNavBadges = (nav: NavGroup[], counts: Record<string, number>): NavGroup[] => {
  const mark = (item: NavItem): NavItem => {
    const children = item.children?.map(mark);
    const own = counts[item.href];
    return { ...item, children, badge: own && own > 0 ? own : undefined };
  };
  return nav.map((group) => ({ ...group, items: group.items.map(mark) }));
};
