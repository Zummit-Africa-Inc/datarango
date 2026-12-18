"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";

import {
  Button,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from "@datarango/ui";

import { useMediaFolders } from "./api";

const NONE = "__none__";
const NEW = "__new__";

/**
 * A folder: one of the library's folders, no folder, or a new one named
 * here (it's created with its first file). Empty means no folder.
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
  const { data, isLoading } = useMediaFolders();
  const folders = data ?? [];
  const known = (name: string) =>
    folders.some((f) => f.name.toLowerCase() === name.trim().toLowerCase());

  // Typing a new name, or arriving with a folder the library doesn't have yet.
  const [creating, setCreating] = useState(false);
  useEffect(() => {
    if (!isLoading && value.trim() && !known(value)) setCreating(true);
    // Only when the folders arrive: typing a new name must not flip modes.
  }, [isLoading]);

  if (creating) {
    return (
      <div className="flex items-center gap-2">
        <Input
          id={id}
          autoFocus
          value={value}
          maxLength={80}
          placeholder={t("newPlaceholder")}
          onChange={(event) => onChange(event.target.value.replace(/[/\\]/g, ""))}
        />
        {folders.length > 0 && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              setCreating(false);
              onChange("");
            }}
          >
            {t("pickExisting")}
          </Button>
        )}
      </div>
    );
  }

  // The stored spelling, so "covers" picks "Covers".
  const selected = value.trim()
    ? (folders.find((f) => f.name.toLowerCase() === value.trim().toLowerCase())?.name ?? NONE)
    : NONE;

  return (
    <Select
      value={selected}
      onValueChange={(next) => {
        if (next === NEW) {
          setCreating(true);
          onChange("");
        } else {
          onChange(next === NONE ? "" : next);
        }
      }}
    >
      <SelectTrigger id={id} className="w-full">
        <SelectValue placeholder={t("placeholder")} />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={NONE}>{t("placeholder")}</SelectItem>
        {folders.map((folder) => (
          <SelectItem key={folder.name} value={folder.name}>
            {t("option", { name: folder.name, count: folder.count })}
          </SelectItem>
        ))}
        <SelectSeparator />
        <SelectItem value={NEW}>{t("new")}</SelectItem>
      </SelectContent>
    </Select>
  );
};
