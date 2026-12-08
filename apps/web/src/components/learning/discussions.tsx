"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";

import { CourseForum } from "@datarango/forum";

/**
 * The course's discussion. The open thread lives in `?thread=` so a
 * notification can link straight to it and Back works.
 */
export const Discussions = ({ courseId }: { courseId: string }) => {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();

  return (
    <CourseForum
      courseId={courseId}
      threadId={params.get("thread")}
      onThreadChange={(id) => {
        const next = new URLSearchParams(params.toString());
        next.set("tab", "discussion");
        if (id) next.set("thread", id);
        else next.delete("thread");
        router.push(`${pathname}?${next.toString()}`, { scroll: false });
      }}
    />
  );
};
