"use client";

import { useApi } from "@datarango/api";
import MuxPlayer, { type MuxPlayerProps } from "@mux/mux-player-react";
import { useTranslations } from "next-intl";
import { AlertCircle, LoaderCircle } from "lucide-react";

import { cn } from "@datarango/ui";

/** `tokens` is null when the video isn't signed. */
interface Playback {
  playbackId: string;
  tokens: { playback: string; thumbnail: string; storyboard: string } | null;
  expiresAt: string | null;
}

/**
 * Plays an uploaded video or audio. The playback id alone plays nothing: the
 * gateway checks that this person may watch it, then hands out tokens that
 * expire.
 *
 * @param source - The gateway path that answers with them.
 */
export const SignedPlayer = ({
  source,
  className,
  ...player
}: { source: string } & Omit<
  MuxPlayerProps,
  "playbackId" | "tokens" | "streamType" | "onError"
>) => {
  const t = useTranslations("media.preview");
  // Kept for as long as it is on screen: a new token would reload the player.
  const { data, isError, refetch } = useApi.query<Playback>(["media-playback", source], source, {
    staleTime: Infinity,
    orgScoped: false,
  });

  if (!data) {
    return (
      <div
        className={cn(
          "flex min-h-24 flex-col items-center justify-center gap-2 p-6 text-center text-white",
          className,
        )}
      >
        {isError ? (
          <AlertCircle className="size-8" />
        ) : (
          <LoaderCircle className="size-8 animate-spin" />
        )}
        <p className="text-sm">{isError ? t("linkFailed") : t("preparing")}</p>
      </div>
    );
  }

  return (
    // No "save video as": there is no file behind it, only a stream.
    <div className="contents" onContextMenu={(event) => event.preventDefault()}>
      <MuxPlayer
        {...player}
        playbackId={data.playbackId}
        tokens={data.tokens ?? undefined}
        streamType="on-demand"
        className={className}
        // A tab left open past the expiry: fetch new tokens. Any other failure
        // is the player's own to show.
        onError={() => {
          if (data.expiresAt && Date.parse(data.expiresAt) < Date.now()) void refetch();
        }}
      />
    </div>
  );
};
