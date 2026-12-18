"use client";

import { MediaLibrary } from "@datarango/media";

import { PlatformScope } from "@/components/platform-scope";

/** One library every staff member shares: Datarango's own covers, videos and files. */
export default function MediaPage() {
  return (
    <PlatformScope>
      <MediaLibrary />
    </PlatformScope>
  );
}
