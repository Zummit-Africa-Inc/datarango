"use client";

import { BookOpen, CheckCircle2 } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";

import { useActiveOrg, usePermission, usePermissionSomewhere } from "@datarango/auth";
import {
  Badge,
  Button,
  Checkbox,
  ListToolbar,
  PageLayout,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Tabs,
  TabsList,
  TabsTrigger,
  cn,
} from "@datarango/ui";

import { useTabParam } from "@/hooks/use-tab-param";
import { OrgCoursePurchase } from "@/components/org-course-purchase";
import {
  BackButton,
  FormSection,
  Notice,
  Permission,
  Steps,
  matches,
  roleLabel,
} from "@/components/console-ui";
import { memberLabel, useOrgMembers, useOrgSettings, type OrgMember } from "@/hooks/orgs";
import {
  useAssignCourse,
  useDiscoverCourses,
  useOrgAssignments,
  useOrgCourses,
  type AssignResult,
  type Course,
} from "@/hooks/learning";

const STEPS = ["Course", "Members", "Review"];

const SOURCES = ["org", "catalogue"] as const;

/**
 * Assign a course in three steps: pick the course (the org's own or the
 * Datarango catalogue), pick members, then review and assign.
 */
export default function NewAssignmentPage() {
  const { activeOrgId } = useActiveOrg();
  const orgId = activeOrgId ?? "";
  const canAssign = usePermissionSomewhere("org.courses.assign");
  const canViewMembers = usePermission("org.members.view");
  const canSettings = usePermission("org.settings.manage");

  const [step, setStep] = useState(0);
  const [course, setCourse] = useState<Course | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [result, setResult] = useState<AssignResult | null>(null);

  const { data: settings } = useOrgSettings(canSettings ? activeOrgId : null);
  // Settings are readable only with settings.manage; others see both sources
  // and the server still checks the subscription for catalogue courses.
  const allowCatalogue = settings?.courses.allowPlatformCourses ?? true;

  const assign = useAssignCourse(orgId);
  const { data: members } = useOrgMembers(canViewMembers ? activeOrgId : null);
  const { data: assignmentData } = useOrgAssignments(activeOrgId, course?.id);

  const already = useMemo(
    () => new Set((assignmentData?.assignments ?? []).map((a) => a.userId)),
    [assignmentData],
  );

  if (!activeOrgId || !canAssign) {
    return (
      <PageLayout title="New assignment" subtitle="Put a course in front of your members.">
        <Notice
          title="You can't assign courses"
          body={
            <>
              Assigning needs <Permission name="org.courses.assign" />.
            </>
          }
        />
      </PageLayout>
    );
  }

  const chosen = (members ?? []).filter((m) => selected.has(m.userId));

  const submit = () => {
    if (!course || selected.size === 0) return;
    assign.mutate({ courseId: course.id, userIds: [...selected] }, { onSuccess: setResult });
  };

  if (result && course) {
    return (
      <PageLayout title="New assignment" subtitle="Put a course in front of your members.">
        <Notice
          icon={<CheckCircle2 className="text-success mx-auto size-8" strokeWidth={1.5} />}
          title={`${course.title} assigned`}
          body={
            <>
              {result.assigned.length} {result.assigned.length === 1 ? "member" : "members"}{" "}
              assigned
              {result.alreadyAssigned.length > 0 &&
                `, ${result.alreadyAssigned.length} already had it`}
              . It's on their dashboard now.
            </>
          }
          action={
            <div className="flex gap-2">
              <Button
                variant="outline"
                onClick={() => {
                  setResult(null);
                  setCourse(null);
                  setSelected(new Set());
                  setStep(0);
                }}
              >
                Assign another
              </Button>
              <Button asChild>
                <Link href="/assignments">View assignments</Link>
              </Button>
            </div>
          }
        />
      </PageLayout>
    );
  }

  return (
    <PageLayout
      title="New assignment"
      subtitle="Put a course in front of your members."
      actions={[<BackButton key="back" href="/assignments" label="All assignments" />]}
    >
      <Steps steps={STEPS} current={step} onGo={setStep} />

      {step === 0 && (
        <CourseStep
          orgId={activeOrgId}
          allowCatalogue={allowCatalogue}
          selected={course}
          onSelect={(c) => {
            setCourse(c);
            setSelected(new Set());
          }}
        />
      )}

      {step === 1 &&
        (canViewMembers ? (
          <MemberStep
            members={(members ?? []).filter((m) => m.active)}
            already={already}
            selected={selected}
            onChange={setSelected}
          />
        ) : (
          <Notice
            title="You can assign, but not list members"
            body={
              <>
                Picking people needs <Permission name="org.members.view" />.
              </>
            }
          />
        ))}

      {step === 2 && course && (
        <FormSection title="Review" description="Check this before assigning." cols={1}>
          <dl className="grid gap-4 text-sm sm:grid-cols-[10rem_1fr]">
            <dt className="text-muted-foreground">Course</dt>
            <dd className="text-ink">
              {course.title}
              {course.orgId && (
                <Badge className="ml-2" appearance="soft" tone="primary">
                  Your organization
                </Badge>
              )}
            </dd>
            <dt className="text-muted-foreground">Members</dt>
            <dd>
              <p className="text-ink">
                {chosen.length} {chosen.length === 1 ? "person" : "people"}
              </p>
              <p className="text-muted-foreground mt-1 text-xs">
                {chosen.slice(0, 12).map(memberLabel).join(", ")}
                {chosen.length > 12 && ` and ${chosen.length - 12} more`}
              </p>
            </dd>
            <dt className="text-muted-foreground">What happens</dt>
            <dd className="text-muted-foreground">
              Each member gets the course on their dashboard. Anyone who already has it is skipped,
              so assigning twice is safe.
            </dd>
          </dl>
        </FormSection>
      )}

      <div className="flex items-center justify-between gap-3">
        <Button variant="ghost" disabled={step === 0} onClick={() => setStep(step - 1)}>
          Back
        </Button>
        {step < 2 ? (
          <Button
            disabled={(step === 0 && !course) || (step === 1 && selected.size === 0)}
            onClick={() => setStep(step + 1)}
          >
            {step === 0 && course ? `Continue with ${course.title}` : "Continue"}
          </Button>
        ) : (
          <Button disabled={assign.isPending || selected.size === 0} onClick={submit}>
            {assign.isPending ? "Assigning…" : `Assign to ${selected.size}`}
          </Button>
        )}
      </div>
    </PageLayout>
  );
}

/* --------------------------------- course --------------------------------- */

const CourseStep = ({
  orgId,
  allowCatalogue,
  selected,
  onSelect,
}: {
  orgId: string;
  allowCatalogue: boolean;
  selected: Course | null;
  onSelect: (course: Course) => void;
}) => {
  const [source, setSource] = useTabParam(SOURCES, "org", "source");
  const [search, setSearch] = useState("");
  const own = useOrgCourses(source === "org" ? orgId : null, { search, status: "published" });
  const catalogue = useDiscoverCourses({ search, pageSize: 50 });
  const query = source === "org" ? own : catalogue;
  const courses = query.data?.courses ?? [];

  return (
    <FormSection
      title="Choose a course"
      description="Only published courses can be assigned."
      cols={1}
      action={
        allowCatalogue ? (
          <Tabs value={source} onValueChange={setSource}>
            <TabsList>
              <TabsTrigger value="org">Your organization</TabsTrigger>
              <TabsTrigger value="catalogue">Datarango catalogue</TabsTrigger>
            </TabsList>
          </Tabs>
        ) : undefined
      }
    >
      <ListToolbar
        search={{ value: search, onChange: setSearch, placeholder: "Search courses…" }}
      />
      {query.isLoading ? (
        <Skeleton skeleton="table" rows={4} columns={2} />
      ) : courses.length === 0 ? (
        <Notice
          icon={<BookOpen className="text-muted-foreground mx-auto size-8" strokeWidth={1.5} />}
          title="No courses here"
          body={
            source === "org" ? (
              <>
                Your organization hasn&apos;t published a course yet.{" "}
                <Link href="/courses" className="text-ink underline underline-offset-2">
                  Make one
                </Link>
                .
              </>
            ) : search ? (
              "Try a different search."
            ) : (
              "Nothing published in the catalogue yet."
            )
          }
        />
      ) : (
        <ul className="grid gap-2 md:grid-cols-2" role="radiogroup" aria-label="Course">
          {courses.map((course) => {
            const active = selected?.id === course.id;
            return (
              <li key={course.id}>
                <button
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => onSelect(course)}
                  className={cn(
                    "border-hairline hover:bg-muted/40 w-full rounded-xs border p-3 text-left transition-colors",
                    active && "border-primary bg-primary-soft/40",
                  )}
                >
                  <span className="text-ink block font-medium">{course.title}</span>
                  {course.summary && (
                    <span className="text-muted-foreground mt-0.5 line-clamp-2 block text-sm">
                      {course.summary}
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {source === "catalogue" && selected && !selected.orgId && (
        <OrgCoursePurchase courseId={selected.id} title={selected.title} />
      )}
    </FormSection>
  );
};

/* --------------------------------- members -------------------------------- */

const MemberStep = ({
  members,
  already,
  selected,
  onChange,
}: {
  members: OrgMember[];
  already: Set<string>;
  selected: Set<string>;
  onChange: (next: Set<string>) => void;
}) => {
  const [search, setSearch] = useState("");
  const [roles, setRoles] = useState<string[]>([]);
  const roleOptions = [...new Set(members.map((m) => m.role))]
    .sort()
    .map((r) => ({ value: r, label: roleLabel(r) }));

  const rows = members.filter(
    (m) =>
      matches(search, m.displayName, m.email) && (roles.length === 0 || roles.includes(m.role)),
  );
  const open = rows.filter((m) => !already.has(m.userId));
  const allChosen = open.length > 0 && open.every((m) => selected.has(m.userId));

  const toggle = (ids: string[], on: boolean) => {
    const next = new Set(selected);
    for (const id of ids) {
      if (on) next.add(id);
      else next.delete(id);
    }
    onChange(next);
  };

  return (
    <FormSection
      title="Choose members"
      description={`${selected.size} selected. People who already have this course are marked and skipped.`}
      cols={1}
    >
      <ListToolbar
        search={{ value: search, onChange: setSearch, placeholder: "Search name or email…" }}
        filters={[
          {
            key: "role",
            label: "Role",
            options: roleOptions,
            value: roles,
            multiple: true,
            onChange: setRoles,
          },
        ]}
      />
      {members.length === 0 ? (
        <Notice title="No active members" body="Invite people from Members first." />
      ) : (
        <div className="border-hairline max-h-[28rem] overflow-auto rounded-xs border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-10">
                  <Checkbox
                    aria-label="Select everyone shown"
                    checked={allChosen}
                    disabled={open.length === 0}
                    onCheckedChange={(on) =>
                      toggle(
                        open.map((m) => m.userId),
                        on === true,
                      )
                    }
                  />
                </TableHead>
                <TableHead>Member</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>
                  <span className="sr-only">Status</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((m) => {
                const has = already.has(m.userId);
                return (
                  <TableRow
                    key={m.userId}
                    className={has ? "opacity-60" : "cursor-pointer"}
                    onClick={() => !has && toggle([m.userId], !selected.has(m.userId))}
                  >
                    <TableCell onClick={(e) => e.stopPropagation()}>
                      <Checkbox
                        aria-label={`Select ${memberLabel(m)}`}
                        checked={has || selected.has(m.userId)}
                        disabled={has}
                        onCheckedChange={(on) => toggle([m.userId], on === true)}
                      />
                    </TableCell>
                    <TableCell>
                      <span className="text-ink block">{memberLabel(m)}</span>
                      {m.displayName && m.email && (
                        <span className="text-muted-foreground block text-xs">{m.email}</span>
                      )}
                    </TableCell>
                    <TableCell className="text-muted-foreground">{roleLabel(m.role)}</TableCell>
                    <TableCell className="text-right">
                      {has && (
                        <Badge appearance="outline" tone="neutral">
                          Already assigned
                        </Badge>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}
    </FormSection>
  );
};
