/**
 * When a notebook tab should say it is still in use, and when to warn that it
 * is about to be closed. The service closes a session that goes without a
 * heartbeat for its idle time.
 */

/** The most often a tab beats, and how often it looks whether it should. */
export const BEAT_MS = 60_000;

/** How long before the session is closed the learner is asked if they are there. */
export const WARN_MS = 120_000;

/**
 * An open tab alone is not use: that kept a forgotten notebook's memory for two
 * hours. Someone acting is, and so is running code nobody is watching. While
 * waiting for a kernel, the open tab is what holds the place in line.
 */
export const shouldBeat = (tab: {
  waiting: boolean;
  busy: boolean;
  lastActive: number;
  lastBeat: number;
}) => tab.waiting || tab.busy || tab.lastActive > tab.lastBeat;

/** Minutes to show in the warning, or null when it is not time for one. */
export const idleMinutesLeft = (closesAt: number | null, now: number): number | null =>
  closesAt === null || closesAt - now > WARN_MS
    ? null
    : Math.max(1, Math.ceil((closesAt - now) / 60_000));
