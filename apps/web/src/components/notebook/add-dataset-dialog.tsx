"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Check, Database, Info, Loader2 } from "lucide-react";
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  Input,
  Skeleton,
} from "@datarango/ui";

import { DatasetHelpSheet } from "@/components/notebook/dataset-help-sheet";
import { useDiscoverDatasets } from "@/hooks/arena";
import { useMountDataset, type DatasetMount } from "@/hooks/notebook";

/**
 * Picks a published dataset and copies it into the running notebook. The
 * result line shows where it landed and a line of Python to read it, since
 * "it's in a folder somewhere" is the part people get stuck on.
 */
export const AddDatasetButton = ({ sessionId }: { sessionId: string }) => {
  const t = useTranslations("notebooks.datasets");
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>
        <Database className="size-3.5" />
        {t("add")}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{t("title")}</DialogTitle>
            <DialogDescription>{t("description")}</DialogDescription>
          </DialogHeader>
          {open && <DatasetPicker sessionId={sessionId} />}
        </DialogContent>
      </Dialog>
    </>
  );
};

const DatasetPicker = ({ sessionId }: { sessionId: string }) => {
  const t = useTranslations("notebooks.datasets");
  const [search, setSearch] = useState("");
  const { data, isLoading } = useDiscoverDatasets({ search, pageSize: 8 });
  const mount = useMountDataset(sessionId);
  const [mounted, setMounted] = useState<DatasetMount | null>(null);
  const busyId = mount.isPending ? mount.variables?.datasetId : undefined;
  const datasets = data?.datasets ?? [];

  return (
    <div className="space-y-3">
      <Input
        type="search"
        value={search}
        placeholder={t("search")}
        aria-label={t("search")}
        onChange={(e) => setSearch(e.target.value)}
      />

      {mounted && (
        <div role="status" className="border-border bg-muted/40 rounded-xs border p-3 text-sm">
          <p className="text-foreground flex items-center gap-1.5 font-medium">
            <Check className="text-success size-4" />
            {t("added", { title: mounted.title, version: mounted.version })}
          </p>
          <p className="text-muted-foreground mt-1">
            {t("where", { path: mounted.path, files: mounted.files })}
          </p>
          <code className="bg-card mt-2 block overflow-x-auto rounded-xs px-2 py-1 font-mono text-xs">
            {`import os; os.listdir("${mounted.path}")`}
          </code>
          <DatasetHelpSheet>
            <Button variant="link" size="sm" className="mt-2">
              <Info />
              {t("help.open")}
            </Button>
          </DatasetHelpSheet>
          {mounted.linksSkipped > 0 && (
            <p className="text-muted-foreground mt-2">
              {t("linksSkipped", { count: mounted.linksSkipped })}
            </p>
          )}
        </div>
      )}

      {isLoading ? (
        <Skeleton skeleton="list" />
      ) : datasets.length === 0 ? (
        <p className="text-muted-foreground py-6 text-center text-sm">{t("none")}</p>
      ) : (
        <ul className="divide-border border-border max-h-80 divide-y overflow-y-auto rounded-xs border">
          {datasets.map((dataset) => (
            <li key={dataset.id} className="flex items-center gap-3 px-3 py-2.5">
              <div className="min-w-0 flex-1">
                <p className="text-foreground truncate text-sm font-medium">{dataset.title}</p>
                <p className="text-muted-foreground truncate text-xs">{dataset.summary}</p>
              </div>
              <Button
                size="sm"
                variant="outline"
                disabled={mount.isPending}
                onClick={() =>
                  mount.mutate(
                    { datasetId: dataset.id },
                    { onSuccess: (result) => setMounted(result) },
                  )
                }
              >
                {busyId === dataset.id ? (
                  <>
                    <Loader2 className="size-3.5 animate-spin" />
                    {t("adding")}
                  </>
                ) : (
                  t("addOne")
                )}
              </Button>
            </li>
          ))}
        </ul>
      )}
      {mount.isPending && <p className="text-muted-foreground text-xs">{t("slow")}</p>}
    </div>
  );
};
