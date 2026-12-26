"use client";

import { useTranslations } from "next-intl";

import { useApi } from "@datarango/api";

/** Your student verification, as accounts' `/auth/student` reports it. */
export interface StudentStatus {
  /**
   * `expired`: the completion date has passed. `lapsed`: the yearly check
   * went unanswered. Both can start again.
   */
  status: "none" | "pending" | "active" | "expired" | "lapsed";
  schoolEmail: string | null;
  /** `yyyy-MM-dd`. */
  expectedCompletionOn: string | null;
  verifiedAt: string | null;
  codeSent: { maskedEmail: string; expiresInSeconds: number; resendInSeconds: number } | null;
  /** Whether the completion date can still be moved later (once). */
  canExtend: boolean;
  /** Set while the yearly check is open: confirm the school email by then. */
  reverifyBy: string | null;
}

const STUDENT = ["student-status"];

export const useStudentStatus = () =>
  useApi.query<StudentStatus>(STUDENT, "/auth/student", { orgScoped: false });

/** Emails a code to the school address. Calling it again sends a new one. */
export const useStartStudent = () =>
  useApi.mutation<{ schoolEmail: string; expectedCompletionOn: string }, StudentStatus>(
    "/auth/student/start",
    { invalidates: [STUDENT] },
  );

export const useConfirmStudent = () => {
  const t = useTranslations("settings.student");
  return useApi.mutation<{ code: string }, StudentStatus>("/auth/student/confirm", {
    invalidates: [STUDENT],
    toast: { success: t("verifiedToast") },
  });
};

/** The yearly check: a code to the school address already on file. */
export const useSendStudentCheck = () =>
  useApi.mutation<void, StudentStatus>("/auth/student/reverify");

export const useConfirmStudentCheck = () => {
  const t = useTranslations("settings.student");
  return useApi.mutation<{ code: string }, StudentStatus>("/auth/student/reverify/confirm", {
    invalidates: [STUDENT],
    toast: { success: t("verifiedToast") },
  });
};

export const useExtendStudent = () => {
  const t = useTranslations("settings.student");
  return useApi.mutation<{ expectedCompletionOn: string }, StudentStatus>("/auth/student/extend", {
    invalidates: [STUDENT],
    toast: { success: t("extendedToast") },
  });
};

export const useWithdrawStudent = () => {
  const t = useTranslations("settings.student");
  return useApi.mutation<void, StudentStatus>("/auth/student", {
    method: "DELETE",
    invalidates: [STUDENT],
    toast: { success: t("withdrawnToast") },
  });
};
