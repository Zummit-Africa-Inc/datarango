"use client";

import { useParams } from "next/navigation";

import { PersonPage } from "@/components/person/person-page";

/** One creator: their public page, courses and earnings, and the account behind it. */
export default function CreatorPage() {
  const { userId } = useParams<{ userId: string }>();
  return <PersonPage key={userId} userId={userId} kind="creator" />;
}
