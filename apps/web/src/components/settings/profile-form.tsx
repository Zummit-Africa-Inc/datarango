"use client";

import { useTranslations } from "next-intl";
import { Mail, MapPin, Phone } from "lucide-react";
import { useEffect, useState } from "react";

import { useSessionStore } from "@datarango/auth";
import { ImageField } from "@datarango/media";
import { Button, Input, Label, Skeleton, Textarea } from "@datarango/ui";

import { useAccountProfile, useUpdateProfile, type ProfileEdit } from "@/hooks/account";

const BIO_MAX = 500;

const EMPTY: ProfileEdit = { displayName: "", phone: null, location: null, bio: null };

/** Name, phone, location and bio. Email is shown here but changed nowhere yet. */
export const ProfileForm = () => {
  const t = useTranslations("settings");
  const { data: profile, isLoading } = useAccountProfile();
  const save = useUpdateProfile();
  const [draft, setDraft] = useState<ProfileEdit>(EMPTY);

  const fromProfile = (p: NonNullable<typeof profile>): ProfileEdit => ({
    displayName: p.displayName,
    phone: p.phone,
    location: p.location,
    bio: p.bio,
  });
  const reset = () => profile && setDraft(fromProfile(profile));

  // Start from the saved profile, and again after each save.
  useEffect(() => {
    if (profile) setDraft(fromProfile(profile));
  }, [profile]);

  if (isLoading || !profile) return <Skeleton skeleton="page" />;

  const set = (field: keyof ProfileEdit) => (e: { target: { value: string } }) =>
    setDraft((d) => ({ ...d, [field]: e.target.value }));
  const bio = draft.bio ?? "";
  const dirty =
    draft.displayName !== profile.displayName ||
    (draft.phone ?? "") !== (profile.phone ?? "") ||
    (draft.location ?? "") !== (profile.location ?? "") ||
    bio !== (profile.bio ?? "");
  const valid = draft.displayName.trim().length > 0 && bio.length <= BIO_MAX;

  // The photo saves on its own, as soon as it's chosen, with the saved details.
  const savePhoto = (url: string | null) =>
    save.mutate(
      { ...fromProfile(profile), avatarUrl: url ?? "" },
      {
        onSuccess: (saved) =>
          useSessionStore.setState((s) => ({
            user: s.user ? { ...s.user, avatarUrl: saved.avatarUrl ?? undefined } : s.user,
          })),
      },
    );

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    save.mutate(draft, {
      // The header and menus read the name from the session.
      onSuccess: (saved) =>
        useSessionStore.setState((s) => ({
          user: s.user ? { ...s.user, name: saved.displayName } : s.user,
        })),
    });
  };

  return (
    <form onSubmit={submit} className="border-border bg-card space-y-5 rounded-xs border p-6">
      <div className="space-y-1">
        <h2 className="font-display text-foreground text-lg">{t("profile.title")}</h2>
        <p className="text-muted-foreground text-sm">{t("profile.body")}</p>
      </div>

      <div className="space-y-1.5">
        <Label>{t("profile.photo")}</Label>
        <ImageField
          label={t("profile.photo")}
          shape="round"
          folder={t("profile.photoFolder")}
          value={profile.avatarUrl}
          disabled={save.isPending}
          onChange={savePhoto}
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="p-name">{t("profile.name")}</Label>
        <Input
          id="p-name"
          value={draft.displayName}
          onChange={set("displayName")}
          maxLength={120}
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="p-email">{t("profile.email")}</Label>
        <IconInput icon={Mail}>
          <Input id="p-email" value={profile.email} disabled className="ps-9" />
        </IconInput>
        <p className="text-muted-foreground text-xs">
          {profile.emailVerified ? t("profile.emailVerified") : t("profile.emailUnverified")}
        </p>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="p-phone">{t("profile.phone")}</Label>
          <IconInput icon={Phone}>
            <Input
              id="p-phone"
              type="tel"
              className="ps-9"
              placeholder="+234 800 000 0000"
              value={draft.phone ?? ""}
              onChange={set("phone")}
              maxLength={32}
            />
          </IconInput>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="p-location">{t("profile.location")}</Label>
          <IconInput icon={MapPin}>
            <Input
              id="p-location"
              className="ps-9"
              placeholder={t("profile.locationPlaceholder")}
              value={draft.location ?? ""}
              onChange={set("location")}
              maxLength={120}
            />
          </IconInput>
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="p-bio">{t("profile.bio")}</Label>
        <Textarea
          id="p-bio"
          className="min-h-24"
          placeholder={t("profile.bioPlaceholder")}
          value={bio}
          onChange={set("bio")}
        />
        <p className={`text-xs ${bio.length > BIO_MAX ? "text-danger" : "text-muted-foreground"}`}>
          {t("profile.remaining", { count: BIO_MAX - bio.length })}
        </p>
      </div>

      <div className="flex gap-2">
        <Button type="submit" disabled={!dirty || !valid || save.isPending}>
          {save.isPending ? t("saving") : t("saveChanges")}
        </Button>
        <Button type="button" variant="ghost" disabled={!dirty || save.isPending} onClick={reset}>
          {t("cancel")}
        </Button>
      </div>
    </form>
  );
};

const IconInput = ({
  icon: Icon,
  children,
}: {
  icon: React.ComponentType<{ className?: string }>;
  children: React.ReactNode;
}) => (
  <div className="relative">
    <Icon className="text-muted-foreground pointer-events-none absolute inset-s-3 top-1/2 size-4 -translate-y-1/2" />
    {children}
  </div>
);
