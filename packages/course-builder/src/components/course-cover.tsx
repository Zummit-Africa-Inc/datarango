"use client";

import { useTranslations } from "next-intl";

import { ImageField } from "@datarango/media";
import { Label } from "@datarango/ui";

import { useUpdateCourse } from "../hooks/catalog";

/**
 * Cover image editor for the course builder: upload an image or pick one from
 * the media library. Picking publishes just that image behind a permanent
 * link, which is what the catalogue card shows; the server still validates the
 * URL (`catalog.image_url_invalid`), and an empty value clears the cover.
 */
export const CourseCover = ({
  courseId,
  imageUrl,
  frozen,
}: {
  courseId: string;
  imageUrl: string | null;
  /** Published courses are frozen: the preview stays, the controls go. */
  frozen: boolean;
}) => {
  const t = useTranslations("courseBuilder.cover");
  const update = useUpdateCourse(courseId);

  return (
    <div className="border-hairline bg-card rounded-xs border p-4">
      <Label>{t("title")}</Label>
      <p className="text-muted-foreground mt-1 mb-3 text-xs">{t("hint")}</p>
      <ImageField
        label={t("label")}
        value={imageUrl}
        folder={t("folder")}
        disabled={frozen || update.isPending}
        // Absent leaves the cover alone, so clearing has to travel as "".
        onChange={(url) => update.mutate({ imageUrl: url ?? "" })}
      />
    </div>
  );
};
