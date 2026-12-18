"use client";

import { useTranslations } from "next-intl";
import { useApi } from "@datarango/api";

/** Your own profile, as accounts' `/auth/profile` returns it. */
export interface AccountProfile {
  displayName: string;
  email: string;
  emailVerified: boolean;
  phone: string | null;
  location: string | null;
  bio: string | null;
  /** False for accounts created from an emailed code or a social sign-in. */
  hasPassword: boolean;
  /** Profile photo link, or null. */
  avatarUrl: string | null;
}

export type ProfileEdit = Pick<AccountProfile, "displayName" | "phone" | "location" | "bio"> & {
  /** Left out keeps the photo; "" removes it. */
  avatarUrl?: string;
};

const PROFILE = ["account-profile"];

export const useAccountProfile = () =>
  useApi.query<AccountProfile>(PROFILE, "/auth/profile", { orgScoped: false });

export const useUpdateProfile = () => {
  const t = useTranslations("settings");
  return useApi.mutation<ProfileEdit, AccountProfile>("/auth/profile", {
    method: "PUT",
    invalidates: [PROFILE],
    toast: { success: t("toast.profileSaved") },
  });
};

/** Changes a password you know; other devices are signed out. */
export const useChangePassword = () => {
  const t = useTranslations("settings");
  return useApi.mutation<{ currentPassword: string; newPassword: string }, unknown>(
    "/auth/password/change",
    { toast: { success: t("toast.passwordChanged") } },
  );
};

/** For accounts with no password yet. */
export const useSetPassword = () => {
  const t = useTranslations("settings");
  return useApi.mutation<{ password: string }, unknown>("/auth/password/set", {
    invalidates: [PROFILE],
    toast: { success: t("toast.passwordSet") },
  });
};

export const useSignOutOtherDevices = () => {
  const t = useTranslations("settings");
  return useApi.mutation<void, unknown>("/auth/sessions/sign-out-others", {
    toast: { success: t("toast.othersSignedOut") },
  });
};
