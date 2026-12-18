"use client";

import { useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";

import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DifficultySelect,
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Textarea,
  type Difficulty,
} from "@datarango/ui";

import { useCourseOwnerOrgs, useCreateCourse, useCreateOrgCourse } from "../hooks/catalog";

const PERSONAL = "personal";

/** Lowercases, strips punctuation and collapses runs of spaces into hyphens. */
const slugify = (value: string) =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .slice(0, 120);

/**
 * New course. When the author can make courses for an organization, they
 * choose the owner: themselves (reviewed, then public) or that organization
 * (published straight to its members, never public).
 */
export const CreateCourseDialog = ({
  trigger,
  defaultOpen = false,
  defaultOrgId,
  orgOnly = false,
}: {
  trigger?: ReactNode;
  defaultOpen?: boolean;
  defaultOrgId?: string;
  /** Console: the course always belongs to `defaultOrgId`; no personal option. */
  orgOnly?: boolean;
} = {}) => {
  const t = useTranslations("courseBuilder.createCourse");
  const router = useRouter();
  const create = useCreateCourse();
  const createForOrg = useCreateOrgCourse();
  const orgs = useCourseOwnerOrgs();

  const [open, setOpen] = useState(defaultOpen);
  const [owner, setOwner] = useState(defaultOrgId ?? PERSONAL);
  // The requested org may not be one the author can make courses for.
  const ownerValid = owner === PERSONAL || orgs.some((o) => o.id === owner);
  const effectiveOwner = orgOnly && defaultOrgId ? defaultOrgId : ownerValid ? owner : PERSONAL;
  const ownerOrg = orgs.find((o) => o.id === effectiveOwner);
  const [title, setTitle] = useState("");
  const [summary, setSummary] = useState("");
  const [difficulty, setDifficulty] = useState<Difficulty>("beginner");
  // Tracked separately so a creator who edits the slug isn't fighting the
  // title-derived default on every keystroke.
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [imageUrl, setImageUrl] = useState("");

  const effectiveSlug = slugTouched ? slug : slugify(title);
  const canSubmit = title.trim().length > 0 && effectiveSlug.length > 0;

  const reset = () => {
    setTitle("");
    setSummary("");
    setDifficulty("beginner");
    setSlug("");
    setSlugTouched(false);
    setImageUrl("");
    setOwner(PERSONAL);
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;

    const done = {
      onSuccess: (course: { id: string }) => {
        setOpen(false);
        reset();
        router.push(`/courses/${course.id}`);
      },
    };
    const base = {
      slug: effectiveSlug,
      title: title.trim(),
      summary: summary.trim(),
      difficulty,
      ...(imageUrl.trim() ? { imageUrl: imageUrl.trim() } : {}),
    };

    if (orgOnly && defaultOrgId) createForOrg.mutate({ ...base, orgId: defaultOrgId }, done);
    else if (ownerOrg) createForOrg.mutate({ ...base, orgId: ownerOrg.id }, done);
    else create.mutate({ ...base, prices: [], creatorRevenueShareBps: 0 }, done);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) reset();
      }}
    >
      <DialogTrigger asChild>{trigger ?? <Button>{t("new")}</Button>}</DialogTrigger>
      <DialogContent>
        <form onSubmit={submit}>
          <DialogHeader>
            <DialogTitle>{t("title")}</DialogTitle>
            <DialogDescription>{t("description")}</DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            {!orgOnly && orgs.length > 0 && (
              <div className="space-y-1.5">
                <Label htmlFor="course-owner">{t("owner")}</Label>
                <Select value={effectiveOwner} onValueChange={setOwner}>
                  <SelectTrigger id="course-owner" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={PERSONAL}>{t("everyone")}</SelectItem>
                    {orgs.map((o) => (
                      <SelectItem key={o.id} value={o.id}>
                        {t("membersOnly", { org: o.name })}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-muted-foreground text-xs">
                  {ownerOrg ? t("orgHint", { org: ownerOrg.name }) : t("everyoneHint")}
                </p>
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="course-title">{t("courseTitle")}</Label>
              <Input
                id="course-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={t("titlePlaceholder")}
                autoFocus
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="course-slug">{t("slug")}</Label>
              <Input
                id="course-slug"
                value={effectiveSlug}
                onChange={(e) => {
                  setSlugTouched(true);
                  setSlug(slugify(e.target.value));
                }}
                placeholder="introduction-to-machine-learning"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="course-summary">{t("summary")}</Label>
              <Textarea
                id="course-summary"
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                placeholder={t("summaryPlaceholder")}
                rows={3}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="course-difficulty">{t("difficulty")}</Label>
              <DifficultySelect
                id="course-difficulty"
                value={difficulty}
                onChange={setDifficulty}
              />
              <p className="text-muted-foreground text-xs">{t("difficultyHint")}</p>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="course-image-url">{t("cover")}</Label>
              <Input
                id="course-image-url"
                type="url"
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="https://…"
              />
              <p className="text-muted-foreground text-xs">{t("coverHint")}</p>
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
              {t("cancel")}
            </Button>
            <Button
              type="submit"
              disabled={!canSubmit || create.isPending || createForOrg.isPending}
            >
              {create.isPending || createForOrg.isPending ? t("creating") : t("create")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
