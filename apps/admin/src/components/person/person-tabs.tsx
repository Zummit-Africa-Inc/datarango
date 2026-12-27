"use client";

import {
  Award,
  Building2,
  Coins,
  Flag,
  GraduationCap,
  KeyRound,
  ListChecks,
  ShieldCheck,
  Trophy,
  Undo2,
  UserRound,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { useStaffPermission } from "@datarango/auth";
import {
  Badge,
  Button,
  Input,
  PagedList,
  ProgressBar,
  PropertyList,
  Skeleton,
  SubTabs,
} from "@datarango/ui";

import { InfoCard, Muted, StatStrip, formatDateTime, humanize } from "@/components/detail-ui";
import { Field } from "@/components/form";
import { OrgOverview, OrgStateBadge } from "@/components/org-overview";
import { formatDate, formatRelative } from "@/components/people-ui";
import {
  AttemptTable,
  CertificateTable,
  EnrolmentTable,
  MembershipTable,
  PersonCompetitionTable,
  WalletTable,
} from "@/components/person/person-tables";
import { ReasonDialog } from "@/components/reason-dialog";
import { UserActions, UserHistory } from "@/components/user-actions";
import { formatMoney, usePlatformOrg } from "@/hooks/operations";
import {
  orgsRunBy,
  signInMethods,
  type PlatformUser,
  type PlatformUserProfile,
} from "@/hooks/people";
import { usePersonBilling } from "@/hooks/person-billing";
import {
  enrolmentProgress,
  usePersonAttempts,
  usePersonCompetitions,
  usePersonLearning,
} from "@/hooks/person-detail";
import { FLAG_KIND_LABEL, useClawback, useStaffUserWallet } from "@/hooks/rewards";

const LoadFailed = ({ what, onRetry }: { what: string; onRetry: () => void }) => (
  <div className="flex flex-wrap items-center gap-3 text-sm">
    <span className="text-muted-foreground">{what} didn&apos;t load.</span>
    <Button size="sm" variant="outline" onClick={onRetry}>
      Try again
    </Button>
  </div>
);

/* -------------------------------- overview -------------------------------- */

/** A learner at a glance; each card opens the tab with the rest. */
export const LearnerOverview = ({
  user,
  onOpen,
}: {
  user: PlatformUser;
  onOpen: (tab: string, view?: string) => void;
}) => {
  const canSeeBilling = useStaffPermission("billing:people:view");
  const canSeeWallet = useStaffPermission("rewards:flags:view");
  const learning = usePersonLearning(user.userId);
  const attempts = usePersonAttempts(user.userId);
  const { data: billing } = usePersonBilling(user.userId, canSeeBilling);
  const { data: wallet } = useStaffUserWallet(canSeeWallet ? user.userId : null);

  const enrolments = learning.data?.enrolments ?? [];
  const certificates = learning.data?.certificates ?? [];
  const graded = (attempts.data?.attempts ?? []).filter(
    (a) => a.status === "graded" && !a.invalidated,
  );
  const average = graded.length
    ? Math.round(graded.reduce((n, a) => n + a.scorePercent, 0) / graded.length)
    : null;
  const plan = billing?.subscription;

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <InfoCard
        title="Courses"
        icon={GraduationCap}
        onOpen={() => onOpen("learning")}
        className="lg:col-span-2"
      >
        {learning.isLoading ? (
          <Skeleton skeleton="list" rows={3} />
        ) : !learning.data ? (
          <LoadFailed what="Their courses" onRetry={() => void learning.refetch()} />
        ) : enrolments.length === 0 ? (
          <Muted>Not enrolled in any course.</Muted>
        ) : (
          <ul className="divide-border divide-y">
            {enrolments.slice(0, 5).map((e) => (
              <li
                key={`${e.courseId}-${e.startedAt}`}
                className="grid gap-x-6 gap-y-1 py-3 text-sm sm:grid-cols-[1fr_12rem] sm:items-center"
              >
                <div className="min-w-0">
                  <p className="text-foreground truncate font-medium">
                    {e.title ?? "Deleted course"}
                  </p>
                  <p className="text-muted-foreground text-xs">
                    {e.completedAt
                      ? `Completed ${formatDate(e.completedAt)}`
                      : `Last active ${formatRelative(e.lastActivityAt).toLowerCase()}`}
                  </p>
                </div>
                <ProgressBar
                  size="sm"
                  showValue
                  value={enrolmentProgress(e)}
                  label={`Progress in ${e.title ?? "the course"}`}
                />
              </li>
            ))}
          </ul>
        )}
      </InfoCard>

      <InfoCard title="Certificates" icon={Award} onOpen={() => onOpen("learning", "certificates")}>
        {certificates.length ? (
          <ul className="divide-border divide-y text-sm">
            {certificates.slice(0, 4).map((c) => (
              <li key={c.serial} className="py-2.5">
                <p className="text-foreground truncate font-medium">{c.courseTitle}</p>
                <p className="text-muted-foreground text-xs">{formatDate(c.issuedAt)}</p>
              </li>
            ))}
          </ul>
        ) : (
          <Muted>None yet.</Muted>
        )}
      </InfoCard>

      <InfoCard title="Quizzes" icon={ListChecks} onOpen={() => onOpen("learning", "quizzes")}>
        <PropertyList
          items={[
            { label: "Taken", value: (attempts.data?.total ?? 0).toLocaleString() },
            { label: "Average score", value: average === null ? "—" : `${average}%` },
            {
              label: "Passed",
              value: graded.length
                ? `${graded.filter((a) => a.passed).length} of ${graded.length}`
                : "—",
            },
          ]}
        />
      </InfoCard>

      {(canSeeBilling || canSeeWallet) && (
        <InfoCard
          title="Plan and tokens"
          icon={Coins}
          onOpen={() => onOpen(canSeeBilling ? "billing" : "tokens")}
        >
          <PropertyList
            items={[
              ...(canSeeBilling
                ? [
                    { label: "Plan", value: billing ? (plan?.planName ?? "No paid plan") : "—" },
                    ...(plan
                      ? [
                          {
                            label: "Price",
                            value: `${formatMoney(plan.unitAmountMinor, plan.currency)}, ${plan.interval}`,
                          },
                        ]
                      : []),
                  ]
                : []),
              ...(canSeeWallet
                ? [{ label: "Tokens", value: wallet ? wallet.balance.toLocaleString() : "—" }]
                : []),
            ]}
          />
        </InfoCard>
      )}

      <AccountSummary user={user} onOpen={() => onOpen("account")} />
    </div>
  );
};

export const AccountSummary = ({ user, onOpen }: { user: PlatformUser; onOpen: () => void }) => (
  <InfoCard title="Account" icon={KeyRound} onOpen={onOpen}>
    <PropertyList
      items={[
        { label: "Signs in with", value: signInMethods(user) },
        { label: "Two-factor", value: user.mfaEnabled ? "On" : "Off" },
        { label: "Last sign-in", value: formatRelative(user.lastSignInAt) },
      ]}
    />
  </InfoCard>
);

/* -------------------------------- learning -------------------------------- */

export const LearningTab = ({ userId }: { userId: string }) => {
  const canSeeCourses = useStaffPermission("learning:courses:view");
  const canSeeCompetitions = useStaffPermission("arena:competitions:view");
  const learning = usePersonLearning(userId);
  const attempts = usePersonAttempts(userId);
  const competitions = usePersonCompetitions(userId);
  const total = attempts.data?.total ?? 0;
  const shown = attempts.data?.attempts.length ?? 0;
  const hidden = competitions.data?.hidden ?? 0;

  return (
    <SubTabs
      tabs={[
        {
          value: "courses",
          label: "Courses",
          icon: GraduationCap,
          count: learning.data?.enrolments.length,
          content: learning.isLoading ? (
            <Skeleton skeleton="table" rows={4} columns={5} />
          ) : learning.data ? (
            <EnrolmentTable enrolments={learning.data.enrolments} linkCourses={canSeeCourses} />
          ) : (
            <LoadFailed what="Their courses" onRetry={() => void learning.refetch()} />
          ),
        },
        {
          value: "certificates",
          label: "Certificates",
          icon: Award,
          count: learning.data?.certificates.length,
          content: learning.isLoading ? (
            <Skeleton skeleton="table" rows={3} columns={3} />
          ) : learning.data ? (
            <CertificateTable certificates={learning.data.certificates} />
          ) : (
            <LoadFailed what="Their certificates" onRetry={() => void learning.refetch()} />
          ),
        },
        {
          value: "quizzes",
          label: "Quizzes",
          icon: ListChecks,
          count: attempts.data?.total,
          content: attempts.isLoading ? (
            <Skeleton skeleton="table" rows={3} columns={4} />
          ) : attempts.data ? (
            <>
              {total > shown && <Muted>{`The latest ${shown} of ${total} attempts.`}</Muted>}
              <AttemptTable attempts={attempts.data.attempts} />
            </>
          ) : (
            <LoadFailed what="Their quizzes" onRetry={() => void attempts.refetch()} />
          ),
        },
        {
          value: "competitions",
          label: "Competitions",
          icon: Trophy,
          count: competitions.data?.competitions.length,
          content: competitions.isLoading ? (
            <Skeleton skeleton="table" rows={3} columns={5} />
          ) : competitions.data ? (
            <>
              {hidden > 0 && (
                <Muted>
                  {`${hidden} more ${hidden === 1 ? "is" : "are"} private to an organization and not shown.`}
                </Muted>
              )}
              <PersonCompetitionTable
                competitions={competitions.data.competitions}
                linkCompetitions={canSeeCompetitions}
              />
            </>
          ) : (
            <LoadFailed what="Their competitions" onRetry={() => void competitions.refetch()} />
          ),
        },
      ]}
    />
  );
};

/* --------------------------------- tokens --------------------------------- */

/** Their token wallet: what is in it, every movement, and a way to take some back. */
export const TokensTab = ({ userId, name }: { userId: string; name: string }) => {
  const canTake = useStaffPermission("rewards:tokens:clawback");
  const { data: wallet, isLoading, refetch } = useStaffUserWallet(userId);
  const clawback = useClawback();
  const [taking, setTaking] = useState(false);
  const [amount, setAmount] = useState("");

  if (isLoading) return <Skeleton skeleton="table" rows={4} columns={4} />;
  if (!wallet) return <LoadFailed what="Their wallet" onRetry={() => void refetch()} />;

  const tokens = Number(amount);
  const valid = Number.isInteger(tokens) && tokens > 0 && tokens <= wallet.balance;

  return (
    <>
      <StatStrip
        stats={[
          { label: "Tokens now", value: wallet.balance.toLocaleString() },
          { label: "Movements", value: wallet.totalEntries.toLocaleString() },
          {
            label: "Open flags",
            value: wallet.flags.filter((f) => f.status === "open").length,
          },
          { label: "Taken back by staff", value: wallet.clawbacks.length },
        ]}
      />
      <SubTabs
        tabs={[
          {
            value: "movements",
            label: "In and out",
            icon: Coins,
            count: wallet.totalEntries,
            content: (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <Muted>
                    {wallet.totalEntries > wallet.entries.length
                      ? `The latest ${wallet.entries.length} of ${wallet.totalEntries} movements.`
                      : "Every token they earned, bought or spent."}
                  </Muted>
                  {canTake && wallet.balance > 0 && (
                    <Button size="sm" variant="outline" onClick={() => setTaking(true)}>
                      Take back tokens
                    </Button>
                  )}
                </div>
                <WalletTable wallet={wallet} />
              </>
            ),
          },
          {
            value: "flags",
            label: "Flags",
            icon: Flag,
            count: wallet.flags.length,
            alert: wallet.flags.some((f) => f.status === "open"),
            content: (
              <InfoCard title="Flags" description="Token activity the system found unusual.">
                {wallet.flags.length ? (
                  <PagedList items={wallet.flags} itemKey={(f) => f.id}>
                    {(f) => (
                      <>
                        <p className="text-foreground flex flex-wrap items-center gap-2">
                          {FLAG_KIND_LABEL[f.kind]}
                          <Badge tone={f.status === "open" ? "warning" : "neutral"}>
                            {humanize(f.status)}
                          </Badge>
                        </p>
                        <p className="text-muted-foreground text-xs">
                          {formatDateTime(f.createdAt)}. {f.detail}
                          {f.resolution ? ` ${f.resolution}` : ""}
                        </p>
                      </>
                    )}
                  </PagedList>
                ) : (
                  <Muted>Nothing flagged.</Muted>
                )}
              </InfoCard>
            ),
          },
          {
            value: "taken",
            label: "Taken back",
            icon: Undo2,
            count: wallet.clawbacks.length,
            content: (
              <InfoCard title="Taken back by staff">
                {wallet.clawbacks.length ? (
                  <PagedList items={wallet.clawbacks} itemKey={(c) => c.id}>
                    {(c) => (
                      <>
                        <p className="text-foreground">
                          {c.taken.toLocaleString()} tokens
                          {c.shortfall > 0 && ` of ${c.requested.toLocaleString()} asked for`}
                        </p>
                        <p className="text-muted-foreground text-xs">
                          {formatDateTime(c.createdAt)}. {c.reason}
                        </p>
                      </>
                    )}
                  </PagedList>
                ) : (
                  <Muted>Nothing taken back.</Muted>
                )}
              </InfoCard>
            ),
          },
        ]}
      />
      {taking && (
        <ReasonDialog
          title={`Take tokens back from ${name}?`}
          description="For tokens they shouldn't have been given. This doesn't refund any money."
          confirmLabel="Hold to take back"
          destructive
          disabled={!valid}
          pending={clawback.isPending}
          onConfirm={(reason) =>
            clawback.mutate(
              { userId, amount: tokens, reason },
              {
                onSuccess: () => {
                  setTaking(false);
                  setAmount("");
                },
              },
            )
          }
          onClose={() => setTaking(false)}
        >
          <Field
            label="Tokens"
            htmlFor="take-tokens"
            hint={`They have ${wallet.balance.toLocaleString()}.`}
          >
            <Input
              id="take-tokens"
              type="number"
              min={1}
              max={wallet.balance}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          </Field>
        </ReasonDialog>
      )}
    </>
  );
};

/* ------------------------------ organizations ----------------------------- */

/** Every organization they run, opened up, with a link to the full page. */
export const RunsTab = ({ user }: { user: PlatformUser }) => {
  const runs = orgsRunBy(user);
  if (runs.length === 0) {
    return (
      <InfoCard title="Organization" icon={Building2}>
        <Muted>They don&apos;t run an organization now.</Muted>
      </InfoCard>
    );
  }
  return (
    <>
      {runs.map((o) => (
        <RunOrg key={o.orgId} orgId={o.orgId} name={o.name} role={o.role} />
      ))}
    </>
  );
};

const RunOrg = ({ orgId, name, role }: { orgId: string; name: string; role: string }) => {
  const canSeeOrgs = useStaffPermission("orgs:organizations:view");
  const { data, isLoading, refetch } = usePlatformOrg(orgId, canSeeOrgs);
  return (
    <section className="space-y-4" aria-label={name}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="font-display text-foreground text-lg font-semibold">{name}</h2>
          {data && <OrgStateBadge org={data.org} />}
          <Badge appearance="outline" tone="neutral">
            {humanize(role)}
          </Badge>
        </div>
        {canSeeOrgs && (
          <Button asChild size="sm" variant="outline">
            <Link href={`/organizations/${orgId}`}>Open organization</Link>
          </Button>
        )}
      </div>
      {!canSeeOrgs ? (
        <Muted>Seeing its details needs the orgs:organizations:view permission.</Muted>
      ) : isLoading ? (
        <Skeleton skeleton="list" rows={4} />
      ) : data ? (
        <OrgOverview org={data.org} pendingInvites={data.invites?.length} />
      ) : (
        <LoadFailed what="The organization" onRetry={() => void refetch()} />
      )}
    </section>
  );
};

export const MembershipsTab = ({ user }: { user: PlatformUser }) => {
  const canSeeOrgs = useStaffPermission("orgs:organizations:view");
  return (
    <InfoCard title="Memberships" icon={Building2}>
      <MembershipTable orgs={user.orgs} linkOrgs={canSeeOrgs} />
    </InfoCard>
  );
};

/* ------------------------- moderation and account ------------------------- */

export const ModerationTab = ({ user }: { user: PlatformUser }) => (
  <>
    <UserActions user={user} part="access" />
    <UserHistory user={user} />
  </>
);

type Student = NonNullable<PlatformUserProfile["student"]>;

const STUDENT_STATUS: Record<string, { label: string; tone: "success" | "warning" | "neutral" }> = {
  active: { label: "Verified", tone: "success" },
  pending: { label: "Not finished", tone: "warning" },
  withdrawn: { label: "Withdrawn", tone: "neutral" },
};

const StudentCard = ({ student }: { student: Student }) => {
  const status = STUDENT_STATUS[student.status];
  return (
    <InfoCard title="Student" icon={GraduationCap}>
      <PropertyList
        items={[
          {
            label: "Status",
            value: (
              <Badge tone={status?.tone ?? "neutral"}>
                {status?.label ?? humanize(student.status)}
              </Badge>
            ),
          },
          { label: "School email", value: student.schoolEmail },
          {
            label: "Finishes",
            value: `${formatDate(student.expectedCompletionOn)}${student.completionExtended ? " (extended once)" : ""}`,
          },
          { label: "Started", value: formatDate(student.startedAt) },
          { label: "Verified", value: student.verifiedAt && formatDate(student.verifiedAt) },
          {
            label: "Last confirmed",
            value: student.reconfirmedAt && formatDate(student.reconfirmedAt),
          },
          {
            label: "Confirm again by",
            value: student.reverifyBy && formatDate(student.reverifyBy),
          },
          ...(student.withdrawnAt
            ? [{ label: "Withdrawn", value: formatDate(student.withdrawnAt) }]
            : []),
        ]}
      />
    </InfoCard>
  );
};

export const AccountTab = ({ user }: { user: PlatformUser }) => {
  const p = user.profile;
  return (
    <>
      <UserActions user={user} part="help" />
      <div className="grid gap-6 lg:grid-cols-2">
        <InfoCard title="Profile" icon={UserRound}>
          <PropertyList
            items={[
              { label: "Name", value: user.displayName },
              { label: "Email", value: <span className="break-all">{user.email}</span> },
              { label: "Phone", value: p?.phone },
              { label: "Location", value: p?.location },
              {
                label: "About",
                value: p?.bio && <span className="py-2 whitespace-pre-line">{p.bio}</span>,
              },
            ]}
          />
        </InfoCard>
        <InfoCard title="Sign-in and security" icon={ShieldCheck}>
          <PropertyList
            items={[
              { label: "Signs in with", value: signInMethods(user) },
              { label: "Two-factor", value: user.mfaEnabled ? "On" : "Off" },
              {
                label: "Email verified",
                value: !user.emailVerified
                  ? "No"
                  : p?.emailVerifiedAt
                    ? formatDate(p.emailVerifiedAt)
                    : "Yes",
              },
              { label: "Last sign-in", value: formatDateTime(user.lastSignInAt) ?? "Never" },
              {
                label: "Signed out everywhere",
                value: formatDateTime(p?.sessionsRevokedAt) ?? "Never",
              },
              { label: "Joined", value: formatDate(user.createdAt) },
              {
                label: "Terms accepted",
                value:
                  p?.termsAcceptedAt &&
                  `${formatDate(p.termsAcceptedAt)}${p.termsVersion ? ` (version ${p.termsVersion})` : ""}`,
              },
            ]}
          />
        </InfoCard>
        {p?.student && <StudentCard student={p.student} />}
      </div>
    </>
  );
};
