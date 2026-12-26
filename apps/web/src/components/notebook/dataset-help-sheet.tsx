"use client";

import { useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Check, Copy } from "lucide-react";
import {
  Button,
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@datarango/ui";

/**
 * The steps, in the order a learner runs them. The code works for any dataset:
 * the second step prints full paths, so nobody has to know the folder or file
 * name before the third.
 */
const STEPS = [
  { key: "add" },
  { key: "find", code: `import glob\n\nglob.glob("datasets/**/*.*", recursive=True)` },
  {
    key: "load",
    code: `import pandas as pd\n\ndf = pd.read_csv("datasets/folder/file.csv")\ndf.head()`,
  },
  { key: "check", code: `df.info()\ndf.describe()` },
  {
    key: "plot",
    code: `import matplotlib.pyplot as plt\n\ndf.hist(figsize=(9, 6))\nplt.show()`,
  },
] as const;

const PROBLEMS = ["noOutput", "notFound", "notDefined", "readOnly"] as const;

/** How to get from "Add dataset" to a first chart. `children` is the button that opens it. */
export const DatasetHelpSheet = ({ children }: { children: ReactNode }) => {
  const t = useTranslations("notebooks.datasets.help");
  const code = (chunks: ReactNode) => (
    <code dir="ltr" className="bg-muted text-foreground rounded-xs px-1 font-mono text-xs">
      {chunks}
    </code>
  );

  return (
    <Sheet>
      <SheetTrigger asChild>{children}</SheetTrigger>
      <SheetContent
        showCloseButton
        className="gap-0 data-[side=right]:w-full data-[side=right]:sm:max-w-lg"
      >
        {/* pr, not pe: the close button stays on the right in RTL too. */}
        <SheetHeader className="border-border border-b pr-12">
          <SheetTitle>{t("title")}</SheetTitle>
          <SheetDescription>{t("description")}</SheetDescription>
        </SheetHeader>
        <div className="min-h-0 flex-1 space-y-8 overflow-y-auto p-4">
          <ol className="space-y-6">
            {STEPS.map((step, i) => (
              <li key={step.key} className="flex gap-3">
                <span className="bg-muted text-foreground flex size-6 shrink-0 items-center justify-center rounded-full font-mono text-xs">
                  {i + 1}
                </span>
                <div className="min-w-0 flex-1 space-y-2">
                  <h3 className="text-foreground font-medium">{t(`steps.${step.key}.title`)}</h3>
                  <p className="text-muted-foreground">
                    {t.rich(`steps.${step.key}.body`, { c: code })}
                  </p>
                  {"code" in step && <Snippet code={step.code} />}
                </div>
              </li>
            ))}
          </ol>
          <section className="space-y-3">
            <h3 className="text-foreground font-medium">{t("problemsTitle")}</h3>
            <dl className="space-y-3">
              {PROBLEMS.map((key) => (
                <div key={key}>
                  <dt className="text-foreground">
                    {t.rich(`problems.${key}.title`, { c: code })}
                  </dt>
                  <dd className="text-muted-foreground mt-0.5">
                    {t.rich(`problems.${key}.body`, { c: code })}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        </div>
      </SheetContent>
    </Sheet>
  );
};

const Snippet = ({ code }: { code: string }) => {
  const t = useTranslations("notebooks.datasets.help");
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked: the code is still there to select by hand.
    }
  };

  return (
    <div dir="ltr" className="border-border bg-muted/40 rounded-xs border">
      <pre className="overflow-x-auto p-3 font-mono text-xs">{code}</pre>
      <div className="border-border flex justify-end border-t p-1">
        <Button size="xs" variant="ghost" onClick={() => void copy()}>
          {copied ? <Check /> : <Copy />}
          {copied ? t("copied") : t("copy")}
        </Button>
      </div>
    </div>
  );
};
