import type { LegalDoc } from "./types";

/**
 * Keep the tables in step with what the apps actually set: auth cookies come
 * from `@datarango/auth` (`authCookieNames`) and the accounts service, the
 * language cookie from `@datarango/ui/i18n`, and the browser-storage keys
 * from the persisted stores. Add a row whenever something new is stored.
 */
export const COOKIE_POLICY: LegalDoc = {
  updated: "2026-12-28",
  intro: `This policy explains the cookies and similar technologies Datarango uses, what each one is for, and how you can control them. Cookies are small files a website stores in your browser. We also use your browser's local storage and session storage, which work in a similar way, and a service worker for push notifications. We call all of these "cookies" below.`,
  sections: [
    {
      id: "categories",
      heading: "The kinds of cookies we use",
      blocks: [
        {
          list: [
            `Strictly necessary: needed to sign you in, keep your session secure, remember the choices you make (such as language, theme and your cookie settings) and run features you ask for. They are always on, because the service cannot work without them.`,
            `Embedded content: videos, audio and slides that course creators embed from other services, such as YouTube or Vimeo. Those services may set their own cookies. They load only after you allow them, either in cookie settings or by choosing to load a single item.`,
            `Analytics: on our website and learning app, Google Analytics shows us which pages people use and where they came from. It stays off, and nothing is sent to Google, until you allow it. We do not use advertising cookies, and we do not let Google use this information for ads.`,
          ],
        },
        `We honor the Global Privacy Control signal: if your browser sends it, optional cookies stay off unless you turn them on yourself.`,
      ],
    },
    {
      id: "list",
      heading: "Cookies we set",
      blocks: [
        {
          table: {
            head: ["Name", "Purpose", "Kind", "How long"],
            rows: [
              [
                "dr_web_refresh, dr_console_refresh, dr_studio_refresh, dr_admin_refresh",
                "Keeps you signed in to the app you are using. Not readable by page scripts.",
                "Strictly necessary cookie",
                "Up to 30 days, or until you sign out",
              ],
              [
                "dr_web_session, dr_console_session, dr_studio_session, dr_admin_session",
                "Tells the app that a sign-in session exists.",
                "Strictly necessary cookie",
                "Up to 30 days, or until you sign out",
              ],
              [
                "dr_*_pkce, dr_*_state",
                "Protects the sign-in handshake against forgery.",
                "Strictly necessary cookie",
                "10 minutes",
              ],
              [
                "dr_sso",
                "Your sign-in session with Datarango accounts, so you can move between our apps without signing in again.",
                "Strictly necessary cookie",
                "12 hours, extended while you are active",
              ],
              [
                "dr_external",
                "Carries a sign-in with Google, GitHub or your organization back to Datarango.",
                "Strictly necessary cookie",
                "10 minutes",
              ],
              [
                "dr_staff, dr_staff_external",
                "Sign-in for Datarango staff only.",
                "Strictly necessary cookie",
                "Session",
              ],
              ["NEXT_LOCALE", "The language you chose.", "Strictly necessary cookie", "1 year"],
              [
                "_ga, _ga_*",
                "Google Analytics: tells one visitor from another with a random number, and groups page views into visits.",
                "Analytics cookie, only if you allow it",
                "Up to 2 years, or until you turn analytics off",
              ],
            ],
          },
        },
      ],
    },
    {
      id: "storage",
      heading: "Browser storage we use",
      blocks: [
        {
          table: {
            head: ["Name", "Purpose", "Kind", "How long"],
            rows: [
              [
                "cookie-preferences",
                "Your cookie choices, so we do not ask again.",
                "Strictly necessary, local storage",
                "Until you clear it or change your choices",
              ],
              [
                "theme",
                "Light or dark theme.",
                "Strictly necessary, local storage",
                "Until you clear it",
              ],
              [
                "dr.auth.context",
                "Which organization you last worked in.",
                "Strictly necessary, local storage",
                "Until you clear it",
              ],
              [
                "dr.web.shell, datarango.sidebar.collapsed",
                "Layout preferences, such as a collapsed sidebar.",
                "Strictly necessary, local storage",
                "Until you clear it",
              ],
              [
                "dr-brand",
                "Your organization's brand colors in the console.",
                "Strictly necessary, local storage",
                "Until you clear it",
              ],
              [
                "Quiz drafts",
                "Answers you have typed into a quiz, so they survive a reload.",
                "Strictly necessary, local storage",
                "Until you submit the quiz",
              ],
              [
                "Push service worker",
                "Receives push notifications, only if you allow them.",
                "Strictly necessary, service worker",
                "Until you turn notifications off",
              ],
            ],
          },
        },
      ],
    },
    {
      id: "third-party",
      heading: "Cookies set by others",
      blocks: [
        `When you pay, you go to Paystack's checkout page; when you sign in with Google or GitHub, you go to their page. Those services set their own cookies under their own policies. Embedded content providers (YouTube, Vimeo, Loom, Wistia, SoundCloud, Spotify, Apple Podcasts, Google Slides, Canva) may set cookies once you load their content. We use YouTube's privacy-enhanced mode and ask Vimeo not to track you, but we do not control their cookies.`,
      ],
    },
    {
      id: "control",
      heading: "Changing your choices",
      blocks: [
        `You can change your choices at any time with the "Cookie settings" link at the bottom of every page. You can also block or delete cookies in your browser settings; if you block strictly necessary cookies, signing in and other features will not work.`,
        `Questions: see the contact details in our [Privacy Policy](/privacy-policy#contact).`,
      ],
    },
  ],
};
