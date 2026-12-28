import { create } from "zustand";
import { persist } from "zustand/middleware";

/**
 * Cookie consent: which optional categories a visitor allowed, and when they
 * decided. Strictly necessary cookies (sign-in, security, language, theme)
 * need no consent and are not a choice here.
 *
 * - `embeds`: videos, audio and slides from third parties (YouTube, Vimeo…),
 *   which may set their own cookies. Gate them with `EmbedConsent`.
 * - `analytics`: Google Analytics, in the web app only. Anything that measures
 *   visitors must check `useConsent("analytics")` before loading, and the
 *   cookie policy must list it before it ships.
 */
export type ConsentCategory = "embeds" | "analytics";

export interface CookiePreference {
  essential: true;
  embeds: boolean;
  analytics: boolean;
}

interface CookiePreferenceState {
  preferences: CookiePreference;
  /** ISO time of the visitor's last choice; null until they make one (the banner shows). */
  decidedAt: string | null;
  /** The categories they have been asked about. One offered later is asked about on its own. */
  asked: ConsentCategory[];
  /** The settings dialog, opened from the banner or the footer link. Not persisted. */
  settingsOpen: boolean;
  /** Records a choice: the categories given change, the rest stay as they were. */
  decide: (choice: Partial<Omit<CookiePreference, "essential">>) => void;
  openSettings: () => void;
  closeSettings: () => void;
}

const NOTHING_OPTIONAL: CookiePreference = { essential: true, embeds: false, analytics: false };

/**
 * Bump when the categories change in a way that needs asking again. A new
 * category doesn't: `asked` brings the banner back for that one.
 */
const CONSENT_VERSION = 3;

type StoredConsent = Pick<CookiePreferenceState, "preferences" | "decidedAt" | "asked">;

/** Version 2 only ever asked about embeds. Older shapes predate real consent: ask again. */
export const migrateConsent = (stored: unknown, version: number): StoredConsent => {
  const old = stored as Partial<StoredConsent> | undefined;
  if (version === 2 && old?.decidedAt && old.preferences) {
    return {
      preferences: { ...NOTHING_OPTIONAL, embeds: old.preferences.embeds === true },
      decidedAt: old.decidedAt,
      asked: ["embeds"],
    };
  }
  return { preferences: NOTHING_OPTIONAL, decidedAt: null, asked: [] };
};

export const useCookiePreferences = create<CookiePreferenceState>()(
  persist(
    (set) => ({
      preferences: NOTHING_OPTIONAL,
      decidedAt: null,
      asked: [],
      settingsOpen: false,
      decide: (choice) =>
        set((state) => ({
          preferences: { ...state.preferences, ...choice, essential: true },
          decidedAt: new Date().toISOString(),
          asked: [...new Set([...state.asked, ...(Object.keys(choice) as ConsentCategory[])])],
        })),
      openSettings: () => set({ settingsOpen: true }),
      closeSettings: () => set({ settingsOpen: false }),
    }),
    {
      name: "cookie-preferences",
      version: CONSENT_VERSION,
      migrate: migrateConsent,
      partialize: (state) => ({
        preferences: state.preferences,
        decidedAt: state.decidedAt,
        asked: state.asked,
      }),
    },
  ),
);

/** Whether the visitor allowed a category. False on the server and before they choose. */
export const useConsent = (category: ConsentCategory) =>
  useCookiePreferences((state) => state.decidedAt !== null && state.preferences[category]);

/** The browser's Global Privacy Control signal, which we treat as "no" to everything optional. */
export const globalPrivacyControl = () =>
  typeof navigator !== "undefined" &&
  (navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl === true;
