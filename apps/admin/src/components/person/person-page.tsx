"use client";

import {
  BarChart3,
  BookOpen,
  Building2,
  CalendarDays,
  Clock,
  Coins,
  CreditCard,
  Github,
  Globe,
  GraduationCap,
  KeyRound,
  LayoutDashboard,
  Linkedin,
  Mail,
  MapPin,
  Phone,
  Shield,
  Twitter,
  UserRound,
  Wallet,
  Youtube,
  type LucideIcon,
} from "lucide-react";
import type { ReactNode } from "react";

import { useStaffPermission } from "@datarango/auth";
import {
  Badge,
  Button,
  DetailTabs,
  openTab,
  ProgressRing,
  Skeleton,
  UserAvatar,
  type DetailTab,
} from "@datarango/ui";

import { DetailPage } from "@/components/detail-ui";
import { Notice, formatDate, formatRelative } from "@/components/people-ui";
import {
  CreatorCoursesTab,
  CreatorOverview,
  CreatorPageTab,
  EarningsTab,
} from "@/components/person/creator-tabs";
import {
  AccountTab,
  LearnerOverview,
  LearningTab,
  MembershipsTab,
  ModerationTab,
  RunsTab,
  TokensTab,
} from "@/components/person/person-tabs";
import { UserHoldNotice } from "@/components/user-actions";
import { UserPayments } from "@/components/user-billing";
import { accountState, orgsRunBy, usePlatformUser, type PlatformUser } from "@/hooks/people";
import {
  enrolmentProgress,
  useCreatorDetail,
  usePersonLearning,
  type CreatorDetail,
} from "@/hooks/person-detail";

const PARENT = {
  learner: { label: "Learners", href: "/learners" },
  creator: { label: "Creators", href: "/creators" },
  org_admin: { label: "Organization admins", href: "/org-admins" },
} as const;

/**
 * One person, seen as a learner, an organization admin or a creator. Each has
 * its own header and first tabs; what every account shares (billing, tokens,
 * moderation, sign-in) is the same on all three. Anything the viewer has no
 * permission for is left out.
 */
export const PersonPage = ({ userId, kind }: { userId: string; kind: keyof typeof PARENT }) => {
  const canSeeUsers = useStaffPermission("users:accounts:view");
  const canSeeCreators = useStaffPermission("creator:courses:view");
  const isCreator = kind === "creator";
  const { data: user, isLoading, error } = usePlatformUser(canSeeUsers ? userId : "");
  const creatorQuery = useCreatorDetail(userId, isCreator && canSeeCreators);
  const creator = creatorQuery.data;
  const name = creator?.profile?.displayName || user?.displayName;

  const body = () => {
    if (!canSeeUsers && !(isCreator && canSeeCreators)) {
      return (
        <Notice
          title={`You can't see ${PARENT[kind].label.toLowerCase()}`}
          body={`This needs the ${isCreator ? "creator:courses:view" : "users:accounts:view"} permission.`}
        />
      );
    }
    if ((canSeeUsers && isLoading) || creatorQuery.isLoading) return <Skeleton skeleton="page" />;
    if (!user && !creator) {
      return (
        <Notice
          title="Person not found"
          body={error?.message ?? "The account may have been removed."}
        />
      );
    }
    return (
      <>
        {isCreator ? (
          <CreatorHeader user={user} creator={creator} />
        ) : (
          user && <ProfileHeader user={user} kind={kind} />
        )}
        {user && <UserHoldNotice user={user} />}
        <PersonTabs
          userId={userId}
          kind={kind}
          user={user}
          creator={creator}
          creatorFailed={isCreator && canSeeCreators && !creator}
          name={name ?? "this person"}
        />
      </>
    );
  };

  return (
    <DetailPage parent={PARENT[kind]} name={name}>
      {body()}
    </DetailPage>
  );
};

const PersonTabs = ({
  userId,
  kind,
  user,
  creator,
  creatorFailed,
  name,
}: {
  userId: string;
  kind: keyof typeof PARENT;
  user?: PlatformUser;
  creator?: CreatorDetail;
  creatorFailed: boolean;
  name: string;
}) => {
  const canSeeBilling = useStaffPermission("billing:people:view");
  const canSeeWallet = useStaffPermission("rewards:flags:view");
  const canSeeShare = useStaffPermission("rewards:rules:view");
  const canPayCreators = useStaffPermission("creator:payouts:pay");
  const erased = !!user?.deletedAt;

  const own: DetailTab[] =
    kind === "creator"
      ? [
          {
            value: "overview",
            label: "Overview",
            icon: LayoutDashboard,
            hidden: !creator && !creatorFailed,
            content: creator ? (
              <CreatorOverview creator={creator} />
            ) : (
              <Notice
                title="Their creator page didn't load"
                body="The learning service may need updating. The other tabs still work."
              />
            ),
          },
          {
            value: "courses",
            label: "Courses",
            icon: BookOpen,
            count: creator?.courses.length,
            hidden: !creator,
            content: creator && <CreatorCoursesTab creator={creator} />,
          },
          {
            value: "earnings",
            label: "Earnings",
            icon: BarChart3,
            hidden: !canSeeShare && !canPayCreators,
            content: <EarningsTab creatorId={userId} name={name} />,
          },
          {
            value: "page",
            label: "Creator page",
            icon: Globe,
            hidden: !creator,
            content: creator && <CreatorPageTab creator={creator} />,
          },
        ]
      : kind === "org_admin"
        ? [
            {
              value: "organization",
              label: user && orgsRunBy(user).length > 1 ? "Organizations" : "Organization",
              icon: Building2,
              hidden: !user,
              content: user && <RunsTab user={user} />,
            },
          ]
        : [
            {
              value: "overview",
              label: "Overview",
              icon: LayoutDashboard,
              hidden: !user,
              content: user && <LearnerOverview user={user} onOpen={openTab} />,
            },
          ];

  return (
    <DetailTabs
      tabs={[
        ...own,
        {
          value: "learning",
          label: "Learning",
          icon: GraduationCap,
          hidden: !user || erased,
          content: <LearningTab userId={userId} />,
        },
        {
          value: "billing",
          label: "Billing",
          icon: CreditCard,
          hidden: !canSeeBilling,
          content: <UserPayments userId={userId} name={name} />,
        },
        {
          value: "tokens",
          label: "Tokens",
          icon: Coins,
          hidden: !canSeeWallet || erased,
          content: <TokensTab userId={userId} name={name} />,
        },
        {
          value: "memberships",
          label: "Memberships",
          icon: kind === "org_admin" ? UserRound : Building2,
          count: user?.orgs.length,
          hidden: !user || (kind === "creator" && user.orgs.length === 0),
          content: user && <MembershipsTab user={user} />,
        },
        {
          value: "moderation",
          label: "Moderation",
          icon: Shield,
          alert: !!user?.deactivatedAt || !!user?.deletionScheduledFor,
          hidden: !user,
          content: user && <ModerationTab user={user} />,
        },
        {
          value: "account",
          label: "Account",
          icon: KeyRound,
          hidden: !user,
          content: user && <AccountTab user={user} />,
        },
      ]}
    />
  );
};

/* --------------------------------- headers -------------------------------- */

const StateBadges = ({ user }: { user: PlatformUser }) => {
  const state = accountState(user);
  return (
    <>
      <Badge tone={state === "Active" ? "success" : "danger"}>{state}</Badge>
      {!user.emailVerified && <Badge tone="warning">Email not verified</Badge>}
      {user.profile?.student?.status === "active" && <Badge tone="primary">Student</Badge>}
    </>
  );
};

const Fact = ({
  icon: Icon,
  label,
  children,
}: {
  icon: LucideIcon;
  label: string;
  children: ReactNode;
}) => (
  <div className="flex min-w-0 items-start gap-3">
    <span className="bg-muted text-muted-foreground grid size-9 shrink-0 place-items-center rounded-xs">
      <Icon aria-hidden="true" className="size-4" />
    </span>
    <div className="min-w-0">
      <dt className="text-muted-foreground text-xs">{label}</dt>
      <dd className="text-foreground text-sm break-words">{children || "Not given"}</dd>
    </div>
  </div>
);

/** The coloured identity card with three figures, and how to reach them beside it. */
const ProfileHeader = ({ user, kind }: { user: PlatformUser; kind: "learner" | "org_admin" }) => {
  const { data: learning } = usePersonLearning(user.userId, !user.deletedAt);
  const enrolments = learning?.enrolments ?? [];
  const progress = enrolments.length
    ? enrolments.reduce((n, e) => n + enrolmentProgress(e), 0) / enrolments.length
    : 0;
  const runs = orgsRunBy(user);
  const count = (n: number) => (learning ? n.toLocaleString() : "—");
  const stats =
    kind === "learner"
      ? [
          { label: "Courses", value: count(enrolments.length) },
          { label: "Completed", value: count(enrolments.filter((e) => e.completedAt).length) },
          { label: "Certificates", value: count(learning?.certificates.length ?? 0) },
        ]
      : [
          { label: "Runs", value: runs.length },
          { label: "Belongs to", value: user.orgs.filter((o) => o.active).length },
          { label: "Courses", value: count(enrolments.length) },
        ];
  const avatar = (
    <UserAvatar
      name={user.displayName}
      src={user.avatarUrl}
      className="size-20 after:hidden [&_[data-slot=avatar-fallback]]:text-xl"
    />
  );

  return (
    <header className="grid gap-6 lg:grid-cols-[minmax(20rem,2fr)_3fr]">
      <div className="bg-primary text-primary-foreground flex flex-col justify-between gap-6 rounded-xs p-5">
        <div className="flex items-start gap-4">
          <span className="bg-card inline-flex shrink-0 rounded-full p-1">
            {kind === "learner" ? (
              <ProgressRing
                value={progress}
                size={96}
                thickness={5}
                label={`Average course progress: ${Math.round(progress)}%`}
              >
                {avatar}
              </ProgressRing>
            ) : (
              avatar
            )}
          </span>
          <div className="min-w-0 flex-1 pt-1">
            <h1 className="font-display text-primary-foreground text-2xl leading-tight font-semibold tracking-tight break-words">
              {user.displayName}
            </h1>
            <p className="mt-1 text-sm break-words opacity-90">
              {kind === "org_admin"
                ? runs.length
                  ? runs
                      .map((o) => `${o.role === "owner" ? "Owner" : "Admin"} of ${o.name}`)
                      .join(", ")
                  : "No longer runs an organization"
                : user.orgs.some((o) => o.active)
                  ? `Learns with ${user.orgs
                      .filter((o) => o.active)
                      .map((o) => o.name)
                      .join(", ")}`
                  : "Learns on their own"}
            </p>
            {kind === "learner" && learning && enrolments.length > 0 && (
              <p className="mt-1 text-xs opacity-90">
                {Math.round(progress)}% through their courses on average
              </p>
            )}
          </div>
        </div>
        <dl className="grid grid-cols-3 gap-px border-t border-current/25 pt-4">
          {stats.map((s) => (
            <div key={s.label} className="flex flex-col-reverse">
              <dt className="text-xs opacity-90">{s.label}</dt>
              <dd className="font-display text-2xl font-semibold tabular-nums">{s.value}</dd>
            </div>
          ))}
        </dl>
      </div>
      <div className="border-border bg-card flex flex-col justify-between gap-5 rounded-xs border p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            <StateBadges user={user} />
          </div>
          <HeaderActions user={user} />
        </div>
        <dl className="grid gap-4 sm:grid-cols-2">
          <Fact icon={Mail} label="Email">
            {user.email}
          </Fact>
          <Fact icon={Phone} label="Phone">
            {user.profile?.phone}
          </Fact>
          <Fact icon={MapPin} label="Location">
            {user.profile?.location}
          </Fact>
          <Fact icon={CalendarDays} label="Joined">
            {formatDate(user.createdAt)}
          </Fact>
          <Fact icon={Clock} label="Last sign-in">
            {formatRelative(user.lastSignInAt)}
          </Fact>
          <Fact icon={KeyRound} label="Two-factor">
            {user.mfaEnabled ? "On" : "Off"}
          </Fact>
        </dl>
      </div>
    </header>
  );
};

/** Straight to the tabs where staff act on the account. */
const HeaderActions = ({ user }: { user: PlatformUser }) => {
  const canManage = useStaffPermission("users:accounts:manage");
  const canDelete = useStaffPermission("users:accounts:delete");
  if (user.deletedAt || !(canManage || canDelete)) return null;
  return (
    <Button size="sm" variant="outline" onClick={() => openTab("moderation")}>
      <Shield /> Manage access
    </Button>
  );
};

/** A creator's header: who they are to their audience, and where else to find them. */
const CreatorHeader = ({ user, creator }: { user?: PlatformUser; creator?: CreatorDetail }) => {
  const p = creator?.profile;
  const name = p?.displayName || user?.displayName || "Creator";
  const location = p?.location || user?.profile?.location;
  const links: { icon: LucideIcon; label: string; href: string | null | undefined }[] = [
    { icon: Globe, label: "Website", href: p?.websiteUrl },
    { icon: Twitter, label: "X", href: p?.twitterUrl },
    { icon: Linkedin, label: "LinkedIn", href: p?.linkedInUrl },
    { icon: Github, label: "GitHub", href: p?.githubUrl },
    { icon: Youtube, label: "YouTube", href: p?.youtubeUrl },
  ];
  const shown = links.filter((l) => l.href);

  return (
    <header className="border-border bg-card space-y-4 rounded-xs border p-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 flex-1 basis-80 items-center gap-4">
          <UserAvatar
            name={name}
            src={p?.avatarUrl ?? user?.avatarUrl}
            className="size-20 [&_[data-slot=avatar-fallback]]:text-xl"
          />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-foreground text-2xl font-semibold tracking-tight break-words">
                {name}
              </h1>
              {user && <StateBadges user={user} />}
            </div>
            {p?.headline && <p className="text-foreground mt-0.5 text-sm">{p.headline}</p>}
            <p className="text-muted-foreground mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs">
              {user && (
                <span className="inline-flex items-center gap-1.5">
                  <Mail aria-hidden="true" className="size-3.5" /> {user.email}
                </span>
              )}
              {location && (
                <span className="inline-flex items-center gap-1.5">
                  <MapPin aria-hidden="true" className="size-3.5" /> {location}
                </span>
              )}
              {(p?.createdAt ?? user?.createdAt) && (
                <span className="inline-flex items-center gap-1.5">
                  <CalendarDays aria-hidden="true" className="size-3.5" />
                  {p ? "Creator since" : "Joined"} {formatDate(p?.createdAt ?? user?.createdAt)}
                </span>
              )}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <EarningsButton />
          {user && <HeaderActions user={user} />}
        </div>
      </div>
      {p?.bio && (
        <p className="text-muted-foreground line-clamp-3 max-w-4xl text-sm whitespace-pre-line">
          {p.bio}
        </p>
      )}
      {shown.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {shown.map(({ icon: Icon, label, href }) => (
            <li key={label}>
              <a
                href={href ?? undefined}
                target="_blank"
                rel="noopener noreferrer"
                className="border-border text-foreground hover:bg-muted inline-flex h-8 items-center gap-2 rounded-xs border px-3 text-xs font-medium transition-colors"
              >
                <Icon aria-hidden="true" className="size-3.5" /> {label}
              </a>
            </li>
          ))}
        </ul>
      )}
    </header>
  );
};

const EarningsButton = () => {
  const canSeeShare = useStaffPermission("rewards:rules:view");
  const canPay = useStaffPermission("creator:payouts:pay");
  return canSeeShare || canPay ? (
    <Button size="sm" variant="outline" onClick={() => openTab("earnings")}>
      <Wallet /> Earnings
    </Button>
  ) : null;
};
