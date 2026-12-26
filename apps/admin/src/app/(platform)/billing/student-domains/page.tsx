"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { useStaffPermission } from "@datarango/auth";
import {
  Button,
  ConfirmDestructive,
  Input,
  PageLayout,
  RadioGroup,
  RadioGroupItem,
  Label,
  Skeleton,
} from "@datarango/ui";

import { Field, FormSection } from "@/components/form";
import { Notice, formatDate } from "@/components/people-ui";
import {
  useAddStudentDomain,
  useRemoveStudentDomain,
  useStudentDomains,
  type StudentDomain,
  type StudentDomainList,
} from "@/hooks/operations";

/** The shortest institution name or reason the accounts service accepts. */
const NOTE_MIN = 3;

/**
 * The student discount's domain lists. A school address normally qualifies by
 * its ending (.edu, .edu.ng, .ac.uk and the like). The allow list adds
 * institutions whose domain does not look academic; the block list removes
 * domains that look academic but are not institutions. A block wins over both.
 */
export default function StudentDomainsPage() {
  const canView = useStaffPermission("billing:organization:view");
  const canManage = useStaffPermission("billing:plans:manage");

  return (
    <PageLayout
      title="Student domains"
      subtitle="Which school email domains can claim the student discount, beyond the usual academic endings."
    >
      <Link
        href="/billing"
        className="text-muted-foreground hover:text-foreground mb-4 inline-flex items-center gap-1 text-sm"
      >
        <ArrowLeft className="size-4" /> Billing operations
      </Link>
      {canView || canManage ? (
        <StudentDomainsView canManage={canManage} />
      ) : (
        <Notice
          title="You can't see the student domain lists"
          body="This needs billing:organization:view or billing:plans:manage."
        />
      )}
    </PageLayout>
  );
}

const StudentDomainsView = ({ canManage }: { canManage: boolean }) => {
  const { data, isLoading } = useStudentDomains();
  const domains = data?.domains ?? [];

  if (isLoading) return <Skeleton skeleton="table" rows={6} columns={4} />;

  return (
    <div className="space-y-6">
      {canManage && <AddDomainForm />}
      <DomainList
        title="Allowed institutions"
        description="Addresses at these domains qualify even though the domain does not look academic."
        empty="No institutions have been added."
        noteHeader="Institution"
        rows={domains.filter((d) => d.list === "allow")}
        canManage={canManage}
      />
      <DomainList
        title="Blocked domains"
        description="Addresses at these domains never qualify, whatever their ending. Students already verified on a blocked domain keep their discount."
        empty="No domains are blocked."
        noteHeader="Reason"
        rows={domains.filter((d) => d.list === "block")}
        canManage={canManage}
      />
    </div>
  );
};

const AddDomainForm = () => {
  const add = useAddStudentDomain();
  const [domain, setDomain] = useState("");
  const [list, setList] = useState<StudentDomainList>("allow");
  const [note, setNote] = useState("");
  const valid = domain.trim().includes(".") && note.trim().length >= NOTE_MIN;

  return (
    <FormSection
      title="Add a domain"
      description="A domain covers its subdomains too: miva.university also covers students.miva.university."
      cols={3}
    >
      <Field label="Domain" htmlFor="student-domain">
        <Input
          id="student-domain"
          placeholder="miva.university"
          autoCapitalize="none"
          spellCheck={false}
          value={domain}
          onChange={(e) => setDomain(e.target.value)}
        />
      </Field>
      <Field label="List">
        <RadioGroup
          value={list}
          onValueChange={(v) => setList(v as StudentDomainList)}
          className="flex gap-4 pt-2"
        >
          <span className="flex items-center gap-2">
            <RadioGroupItem id="student-domain-allow" value="allow" />
            <Label htmlFor="student-domain-allow">Allow</Label>
          </span>
          <span className="flex items-center gap-2">
            <RadioGroupItem id="student-domain-block" value="block" />
            <Label htmlFor="student-domain-block">Block</Label>
          </span>
        </RadioGroup>
      </Field>
      <Field label={list === "allow" ? "Institution name" : "Reason"} htmlFor="student-domain-note">
        <Input
          id="student-domain-note"
          value={note}
          maxLength={200}
          onChange={(e) => setNote(e.target.value)}
        />
      </Field>
      <div className="flex justify-end md:col-span-2 xl:col-span-3">
        <Button
          disabled={!valid || add.isPending}
          onClick={() =>
            add.mutate(
              { domain: domain.trim(), list, note: note.trim() },
              {
                onSuccess: () => {
                  setDomain("");
                  setNote("");
                },
              },
            )
          }
        >
          {list === "allow" ? "Allow this domain" : "Block this domain"}
        </Button>
      </div>
    </FormSection>
  );
};

const DomainList = ({
  title,
  description,
  empty,
  noteHeader,
  rows,
  canManage,
}: {
  title: string;
  description: string;
  empty: string;
  noteHeader: string;
  rows: StudentDomain[];
  canManage: boolean;
}) => {
  const remove = useRemoveStudentDomain();

  return (
    <section className="border-border bg-card rounded-xs border p-5">
      <h2 className="text-foreground text-sm font-medium">{title}</h2>
      <p className="text-muted-foreground mt-0.5 text-sm">{description}</p>
      {rows.length === 0 ? (
        <p className="text-muted-foreground mt-4 text-sm">{empty}</p>
      ) : (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-muted-foreground border-border border-b text-xs">
                <th className="py-2 text-start font-normal">Domain</th>
                <th className="py-2 text-start font-normal">{noteHeader}</th>
                <th className="py-2 text-start font-normal">Added</th>
                {canManage && <th className="py-2" />}
              </tr>
            </thead>
            <tbody>
              {rows.map((d) => (
                <tr key={d.id} className="border-border border-b last:border-0">
                  <td className="text-foreground py-2 font-mono">{d.domain}</td>
                  <td className="py-2">{d.note}</td>
                  <td className="text-muted-foreground py-2">
                    {formatDate(d.addedAt)}
                    {d.addedBy ? ` · ${d.addedBy}` : ""}
                  </td>
                  {canManage && (
                    <td className="py-2 text-end">
                      <ConfirmDestructive
                        title={`Remove ${d.domain}?`}
                        description="The domain goes back to the usual rule: it qualifies only if it has an academic ending."
                        confirmLabel="Hold to remove"
                        pending={remove.isPending}
                        onConfirm={() => remove.mutate({ id: d.id })}
                        trigger={
                          <Button size="sm" variant="ghost" disabled={remove.isPending}>
                            Remove
                          </Button>
                        }
                      />
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
};
