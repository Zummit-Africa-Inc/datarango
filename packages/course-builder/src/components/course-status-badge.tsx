"use client";

import { useTranslations } from "next-intl";

import { Badge } from "@datarango/ui";

import type { CourseStatus } from "../hooks/catalog";

const VARIANT: Record<CourseStatus, "outline" | "warning" | "success" | "ghost"> = {
  draft: "outline",
  review: "warning",
  published: "success",
  archived: "ghost",
};

export const CourseStatusBadge = ({ status }: { status: CourseStatus }) => {
  const t = useTranslations("courseBuilder.status");
  return <Badge variant={VARIANT[status]}>{t(status)}</Badge>;
};
