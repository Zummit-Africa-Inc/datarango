"use client";

import type { ReactNode } from "react";

import { ApiPathScope } from "@datarango/api";

/**
 * Datarango's own content: the course builder, quizzes and the shared media
 * library. Calls beneath go through /staff/platform, where the gateway serves
 * them as the platform owner (see datarango-gateway PlatformActing).
 */
export const PlatformScope = ({ children }: { children: ReactNode }) => (
  <ApiPathScope prefix="/staff/platform">{children}</ApiPathScope>
);
