"use client";

import { useParams } from "next/navigation";

import { PersonPage } from "@/components/person/person-page";

/** One learner: courses, billing, tokens and everything staff can do about the account. */
export default function LearnerPage() {
  const { userId } = useParams<{ userId: string }>();
  return <PersonPage key={userId} userId={userId} kind="learner" />;
}
