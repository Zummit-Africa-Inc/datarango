"use client";

import { useId } from "react";
import { useTranslations } from "next-intl";

import { Input } from "@datarango/ui";

import { useMediaFolders } from "./api";

/**
 * A folder name: pick an existing one from the suggestions or type a new one
 * (it's created with its first file). Empty means no folder.
 */
export const FolderInput = ({
  value,
  onChange,
  id,
}: {
  value: string;
  onChange: (value: string) => void;
  id?: string;
}) => {
  const t = useTranslations("media.folders");
  const listId = useId();
  const { data } = useMediaFolders();

  return (
    <>
      <Input
        id={id}
        list={listId}
        value={value}
        maxLength={80}
        placeholder={t("placeholder")}
        onChange={(event) => onChange(event.target.value.replace(/[/\\]/g, ""))}
      />
      <datalist id={listId}>
        {(data ?? []).map((folder) => (
          <option key={folder.name} value={folder.name} />
        ))}
      </datalist>
    </>
  );
};
