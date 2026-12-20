"use client";

import { useTranslations } from "next-intl";
import React, { useState } from "react";

import { useInterval } from "../../hooks";
import { cn } from "../../lib";
import { Logo } from "./logo";

interface Props {
  className?: string;
}

export const Loader = ({ className }: Props) => {
  const t = useTranslations("loader");
  const verbs = t("verbs").split("|");
  const [verb, setVerb] = useState(0);

  useInterval(() => {
    setVerb((v) => (v + 1) % verbs.length);
  }, 2500);

  return (
    <div
      className={cn(
        "bg-background-subtle fixed top-0 left-0 z-50! grid h-screen w-screen place-items-center",
        className,
      )}
    >
      <div className="text-center">
        <Logo />
        <p className="font-display text-foreground text-xl" role="status">
          {t("verbLine", { verb: verbs[verb % verbs.length] ?? "" })}
        </p>
      </div>
    </div>
  );
};
