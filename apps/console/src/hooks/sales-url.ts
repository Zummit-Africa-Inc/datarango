"use client";

import { useAppOrigin } from "@datarango/ui";

/** Where "Talk to sales" goes: the contact page on the public site. */
export const useSalesUrl = () => `${useAppOrigin("web")}/contact`;
