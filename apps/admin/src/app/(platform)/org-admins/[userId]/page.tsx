"use client";

import { useParams } from "next/navigation";

import { PersonPage } from "@/components/person/person-page";

/** Someone who runs an organization: the organization first, then their own account. */
export default function OrgAdminPage() {
  const { userId } = useParams<{ userId: string }>();
  return <PersonPage key={userId} userId={userId} kind="org_admin" />;
}
