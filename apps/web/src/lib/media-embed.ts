/**
 * The embed helpers live in @datarango/ui, shared with the admin app's
 * course page; re-exported here so lesson pages keep one import.
 */
export { embedUrl, slidesEmbedUrl } from "@datarango/ui";

/** "1h 05m", "12m 30s", "45s". */
export const formatDuration = (seconds: number | null | undefined) => {
  if (!seconds || seconds <= 0) return "—";
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  if (h > 0) return `${h}h ${String(m).padStart(2, "0")}m`;
  if (m > 0) return s > 0 ? `${m}m ${String(s).padStart(2, "0")}s` : `${m}m`;
  return `${s}s`;
};
