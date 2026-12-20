"use client";

import { useTranslations } from "next-intl";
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
  TabList,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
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
  useRoleLabel,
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

const SOURCES = ["org", "catalogue"] as const;

/**
 * Assign a course in three steps: pick the course (the org's own or the
 * Datarango catalogue), pick members, then review and assign.
 */
export default function NewAssignmentPage() {
  const { activeOrgId } = useActiveOrg();
  const t = useTranslations("console.newAssignment");
  const tc = useTranslations("console.common");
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
      <PageLayout title={t("title")} subtitle={t("subtitle")}>
        <Notice
          title={t("cantAssign")}
          body={t.rich("needs", { p: () => <Permission name="org.courses.assign" /> })}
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
      <PageLayout title={t("title")} subtitle={t("subtitle")}>
        <Notice
          icon={<CheckCircle2 className="text-success mx-auto size-8" strokeWidth={1.5} />}
          title={t("doneTitle", { course: course.title })}
          body={t("doneBody", {
            count: result.assigned.length,
            already: result.alreadyAssigned.length,
          })}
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
                {t("another")}
              </Button>
              <Button asChild>
                <Link href="/assignments">{t("viewAll")}</Link>
              </Button>
            </div>
          }
        />
      </PageLayout>
    );
  }

  return (
    <PageLayout
      title={t("title")}
      subtitle={t("subtitle")}
      actions={[<BackButton key="back" href="/assignments" label={t("all")} />]}
    >
      <Steps
        steps={[t("steps.course"), t("steps.members"), t("steps.review")]}
        current={step}
        onGo={setStep}
      />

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
            title={t("cantList")}
            body={t.rich("listNeeds", { p: () => <Permission name="org.members.view" /> })}
          />
        ))}

      {step === 2 && course && (
        <FormSection title={t("steps.review")} description={t("reviewHint")} cols={1}>
          <dl className="grid gap-4 text-sm sm:grid-cols-[10rem_1fr]">
            <dt className="text-muted-foreground">{t("steps.course")}</dt>
            <dd className="text-foreground">
              {course.title}
              {course.orgId && (
                <Badge className="ms-2" appearance="soft" tone="primary">
                  {t("yourOrg")}
                </Badge>
              )}
            </dd>
            <dt className="text-muted-foreground">{t("steps.members")}</dt>
            <dd>
              <p className="text-foreground">{t("people", { count: chosen.length })}</p>
              <p className="text-muted-foreground mt-1 text-xs">
                {chosen.slice(0, 12).map(memberLabel).join(", ")}
                {chosen.length > 12 && ` ${t("andMore", { count: chosen.length - 12 })}`}
              </p>
            </dd>
            <dt className="text-muted-foreground">{t("whatHappens")}</dt>
            <dd className="text-muted-foreground">{t("whatHappensBody")}</dd>
          </dl>
        </FormSection>
      )}

      <div className="flex items-center justify-between gap-3">
        <Button variant="ghost" disabled={step === 0} onClick={() => setStep(step - 1)}>
          {tc("back")}
        </Button>
        {step < 2 ? (
          <Button
            disabled={(step === 0 && !course) || (step === 1 && selected.size === 0)}
            onClick={() => setStep(step + 1)}
          >
            {step === 0 && course ? t("continueWith", { course: course.title }) : tc("continue")}
          </Button>
        ) : (
          <Button disabled={assign.isPending || selected.size === 0} onClick={submit}>
            {assign.isPending ? t("assigning") : t("assignTo", { count: selected.size })}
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
  const t = useTranslations("console.newAssignment.course");
  const [source, setSource] = useTabParam(SOURCES, "org", "source");
  const [search, setSearch] = useState("");
  const own = useOrgCourses(source === "org" ? orgId : null, { search, status: "published" });
  const catalogue = useDiscoverCourses({ search, pageSize: 50 });
  const query = source === "org" ? own : catalogue;
  const courses = query.data?.courses ?? [];

  return (
    <FormSection
      title={t("title")}
      description={t("description")}
      cols={1}
      action={
        allowCatalogue ? (
          <div>
            <TabList
              activeTab={source}
              onTabChange={setSource}
              tabs={[
                { value: "org", label: t("org") },
                { value: "catalogue", label: t("catalog") },
              ]}
            />
          </div>
        ) : undefined
      }
    >
      <ListToolbar search={{ value: search, onChange: setSearch, placeholder: t("search") }} />
      {query.isLoading ? (
        <Skeleton skeleton="table" rows={4} columns={2} />
      ) : courses.length === 0 ? (
        <Notice
          icon={<BookOpen className="text-muted-foreground mx-auto size-8" strokeWidth={1.5} />}
          title={t("none")}
          body={
            source === "org"
              ? t.rich("noneOrg", {
                  link: (chunks) => (
                    <Link href="/courses" className="text-foreground underline underline-offset-2">
                      {chunks}
                    </Link>
                  ),
                })
              : search
                ? t("noMatch")
                : t("noneCatalog")
          }
        />
      ) : (
        <ul className="grid gap-2 md:grid-cols-2" role="radiogroup" aria-label={t("label")}>
          {courses.map((course) => {
            const active = selected?.id === course.id;
            return (
              <li key={course.id} role="presentation">
                <button
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => onSelect(course)}
                  className={cn(
                    "border-border hover:bg-muted/40 w-full rounded-xs border p-3 text-start transition-colors",
                    active && "border-primary bg-primary-soft/40",
                  )}
                >
                  <span className="text-foreground block font-medium">{course.title}</span>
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
  const t = useTranslations("console.newAssignment.members");
  const roleLabel = useRoleLabel();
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
      title={t("title")}
      description={t("description", { count: selected.size })}
      cols={1}
    >
      <ListToolbar
        search={{ value: search, onChange: setSearch, placeholder: t("search") }}
        filters={[
          {
            key: "role",
            label: t("role"),
            options: roleOptions,
            value: roles,
            multiple: true,
            onChange: setRoles,
          },
        ]}
      />
      {members.length === 0 ? (
        <Notice title={t("none")} body={t("noneHint")} />
      ) : (
        <div className="border-border max-h-112 overflow-auto rounded-xs border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-10">
                  <Checkbox
                    aria-label={t("selectAll")}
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
                <TableHead>{t("member")}</TableHead>
                <TableHead>{t("role")}</TableHead>
                <TableHead>
                  <span className="sr-only">{t("status")}</span>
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
                        aria-label={t("select", { name: memberLabel(m) })}
                        checked={has || selected.has(m.userId)}
                        disabled={has}
                        onCheckedChange={(on) => toggle([m.userId], on === true)}
                      />
                    </TableCell>
                    <TableCell>
                      <span className="text-foreground block">{memberLabel(m)}</span>
                      {m.displayName && m.email && (
                        <span className="text-muted-foreground block text-xs">{m.email}</span>
                      )}
                    </TableCell>
                    <TableCell className="text-muted-foreground">{roleLabel(m.role)}</TableCell>
                    <TableCell className="text-end">
                      {has && (
                        <Badge appearance="outline" tone="neutral">
                          {t("already")}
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
