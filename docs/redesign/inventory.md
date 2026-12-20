# Redesign inventory

Source of truth for the redesign is `DESIGN-HANDOFF.md` (workspace root). This file maps what exists today to the surfaces in §7 and records progress per phase.

## Apps

| App            | Port | Audience                                             | Shell                                            |
| -------------- | ---- | ---------------------------------------------------- | ------------------------------------------------ |
| `apps/web`     | 4000 | Marketing site + learner app (`/dashboard/*`) + auth | Marketing nav/footer; learner sidebar + `Header` |
| `apps/studio`  | 4002 | Creators                                             | Sidebar + `Header`                               |
| `apps/console` | 4001 | Org admins (B2B)                                     | Sidebar + `Header`                               |
| `apps/admin`   | 4003 | Platform admins                                      | Sidebar + `Header`                               |

## Shared packages

| Package             | Role in the redesign                                                                                                                                                                                                                                                                                                                             |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `packages/ui`       | **Single home for tokens** (`src/styles/tokens.css`), fonts (`src/fonts.ts`), theme (`ThemeProvider`, `ThemeToggle`, `ThemeSelect`), accents (`src/config/accents.ts`), shape kit (`shapes.tsx`) and every primitive (`components/ui`, `components/shared`). Radix (`radix-ui`), next-themes, Recharts, dnd-kit, TanStack Table already present. |
| `packages/notebook` | Notebook editor, cells, outputs, `CodeEditor` (CodeMirror). §5 Code / Notebook cell.                                                                                                                                                                                                                                                             |
| `packages/auth`     | Session + OIDC flow; the per-user-type sign-in pages build on it.                                                                                                                                                                                                                                                                                |
| `packages/api`      | Gateway client (TanStack Query).                                                                                                                                                                                                                                                                                                                 |
| `packages/realtime` | Live updates.                                                                                                                                                                                                                                                                                                                                    |
| `packages/config`   | Shared TS/ESLint config.                                                                                                                                                                                                                                                                                                                         |

Tailwind is **v4** in every app (`@theme` in `tokens.css`, `@source` per app `globals.css`). No upgrade needed.

No Storybook exists; §3's "both themes side by side" preview is the web route `/design-system` (noindex). Any element with `.light` or `.dark` scopes a theme to its subtree; next-themes puts `theme-light` (not `light`) on `<html>` so this works.

## Routes → surfaces (§7)

### web — marketing (§7.1)

| Route                                                | Surface                                        |
| ---------------------------------------------------- | ---------------------------------------------- |
| `/`                                                  | 7.1 Marketing home                             |
| `/courses`, `/quizzes`, `/datasets`, `/competitions` | 7.1 Category explorer / 7.3 catalogue (public) |
| `/pricing`                                           | 7.1 Pricing                                    |
| `/for-teams`, `/for-creators`                        | 7.1 Audience landing                           |
| `/about`, `/blog`, `/careers`, `/contact`            | 7.1 Content pages                              |
| `/privacy-policy`, `/terms-of-use`                   | 7.1 Legal                                      |
| `/verify/[serial]`                                   | 7.7 Certificates (public verification)         |

### web — auth (§7.7 Auth & onboarding)

| Route                                                                     | Surface                                                                         |
| ------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| `/signin`                                                                 | Auth split screen — **learner** sign-in (studio, console, admin have their own) |
| `/signup`, `/verify-email`, `/forgot-password`, `/reset-password`, `/mfa` | Auth split screen                                                               |

### web — learner app (`/dashboard`)

| Route                                                     | Surface                                                       |
| --------------------------------------------------------- | ------------------------------------------------------------- |
| `/dashboard`                                              | 7.2 Learner dashboard                                         |
| `/dashboard/courses`                                      | 7.3 My courses (tabs All · In progress · Saved · Completed)   |
| `/dashboard/courses/[id]`                                 | 7.5 Course detail (not enrolled) / 7.4 course view (enrolled) |
| `/dashboard/courses/[id]/lessons/[lessonId]`              | 7.4 Course view (player + curriculum rail)                    |
| `/dashboard/courses/[id]/modules/[moduleId]/exercise`     | 7.4 Module-end exercise                                       |
| `/dashboard/quizzes`, `/dashboard/quizzes/[id]`           | 7.7 Quizzes (list + taking UI)                                |
| `/dashboard/notebooks`, `/dashboard/notebooks/[id]`       | 7.7 Notebooks (list + workspace)                              |
| `/dashboard/competitions`, `/dashboard/competitions/[id]` | 7.7 Competitions                                              |
| `/dashboard/datasets`, `/dashboard/datasets/[id]`         | 7.7 Datasets (list, §8)                                       |
| `/dashboard/wallet`                                       | 7.7 Tokens/economy                                            |
| `/dashboard/certificates`                                 | 7.7 Certificates                                              |
| `/dashboard/achievements`, `/dashboard/achievements/[id]` | 7.7 Badges                                                    |
| `/dashboard/search`                                       | §5 Command palette / search results                           |
| `/dashboard/settings`                                     | 7.7 Settings (Appearance added in Phase 1)                    |

### studio (creator)

| Route                              | Surface                                   |
| ---------------------------------- | ----------------------------------------- |
| `/` → `/courses`                   | Creator overview (§9 "Overview")          |
| `/courses`                         | §8 Creator: my content                    |
| `/courses/[courseId]`              | 7.6 Course builder (full-screen, stepped) |
| `/quizzes`, `/quizzes/[quizId]`    | 7.7 Quiz list + builder                   |
| `/media`                           | §9 Media library                          |
| `/grading`, `/grading/[attemptId]` | Grading queue (DataTable)                 |
| `/review`                          | Content review                            |

### console (org admin, B2B)

| Route                              | Surface                        |
| ---------------------------------- | ------------------------------ |
| `/` → `/overview`                  | 7.7 Org admin dashboard        |
| `/members`, `/roles`               | People ▸ Members / roles       |
| `/assignments`                     | Learning ▸ Assignments         |
| `/progress`                        | Reports ▸ Progress             |
| `/competitions`                    | Org competitions               |
| `/grading`, `/grading/[attemptId]` | Grading queue                  |
| `/billing`                         | Billing ▸ Seats · Invoices     |
| `/ai`                              | Settings ▸ AI providers (BYOK) |
| `/settings`                        | Settings ▸ Organization · SSO  |

### admin (platform)

| Route                                | Surface                        |
| ------------------------------------ | ------------------------------ |
| `/` → `/overview`                    | Platform overview              |
| `/users`                             | Users                          |
| `/organizations`                     | Organisations                  |
| `/review`                            | Content ▸ Moderation queue     |
| `/rewards`                           | Economy ▸ Tokens · Redemptions |
| `/billing`                           | Payments                       |
| `/notifications`, `/audit`, `/flags` | System                         |

### Per-user-type sign-in (requested 2026-11-20)

Built in Phase 6 on the §7.7 split-screen auth layout: learner (web `/signin`: sign-up, social), creator (studio `/signin`), org (console `/signin`: SSO / email-domain first), admin (admin `/signin`: staff only, no sign-up or social, MFA). Needs accounts to pick the login URL from `client_id` (`IdentityModule.cs`, `OrgSsoLogin.cs`). Plan in `CHECKLIST.md`.

## Shared components today (`packages/ui`)

`components/ui`: accordion, avatar, badge, button, button-group, card, chart, checkbox, combobox, command, dialog, dropdown-menu, hover-card, input, input-group, label, popover, radio-group, select, separator, sheet, sonner, switch, table, textarea, toggle, toggle-group.

`components/shared`: async-select, bread-crumb, calendar, company-switcher, context-switcher, data-table, date-picker, header, illustration (**remove in Phase 7**), kanban, loader, logo, markdown, multi-select, otp-input, page-layout, pagination, phone-input, scroll-area, sidebar, skeleton, sso-login, statistics, stepper, tab-list, tab-panel, text-editor, tree, widget, **shapes** (new), **theme** (new).

Illustrations in use: `packages/ui/src/assets/illustrations`, used by `apps/web/src/components/marketing/{sections,for-teams,for-creators}.tsx`.

## Token migration (Phase 1)

New semantic tokens per §2.5 live in `tokens.css`. The v1.1 names are kept as **aliases** onto them so every screen reskins at once and works in dark mode; they are deleted in Phase 7.

| v1.1 utility                                             | Now resolves to                                                                                                                                  | Uses at Phase 1 |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ | --------------- |
| `text-ink`                                               | `--foreground`                                                                                                                                   | ~240            |
| `bg-ink`, `bg-ink-elevated`, `text-on-ink*`              | **renamed** to `bg-band`, `bg-band-elevated`, `text-on-band*` (dark band surfaces; `ink` also meant text colour, which cannot work in dark mode) | ~60             |
| `border-hairline`, `hairline-strong`                     | `--border`, `--border-strong`                                                                                                                    | ~260            |
| `bg-canvas`, `surface-strong`, `muted-soft`, `text-body` | `background-subtle`, `muted`, `foreground-subtle`, `foreground`                                                                                  | ~35             |
| `primary-50…950`                                         | ember steps (old 500 = new 700)                                                                                                                  | ~125            |
| `font-heading`, `mono-data`, `font-code`                 | Space Grotesk / Space Mono                                                                                                                       | ~160            |
| `rounded-xs`                                             | 8px (was 2px)                                                                                                                                    | ~335            |
| `success`, `warning`, `error`, `info` (+ `-soft`)        | emerald / amber / red / sky pairs                                                                                                                | ~390            |
| petrol `secondary-*` scale                               | **removed** (no component used it)                                                                                                               | 0               |

Purged in Phase 7 (see the phase log): the aliases above no longer exist.

## Screenshots

`redesign-shots/` at the workspace root (not in git), captured by a Playwright script against the compose stack:

- `baseline/light/…`: 56 screens before any change.
- `phase-1/{light,dark}/…`: after Phase 1.
- `phase-2/design-system-page-{light,dark}.png`: the primitives preview.
- `phase-8/{light,dark}/<app>/…`: the Phase 8 QA pass, 103 routes per theme; `phase-8/sheets/` puts each route's light and dark captures side by side (the signed-in ones were taken while the compose backend was up).

## Phase log

- **Phase 1 (Foundation)** — inventory, tokens, fonts (Space Grotesk / Geist / Space Mono via `@datarango/ui/fonts`; Geist and Space Grotesk load as variable fonts — listing weights for them breaks parallel Turbopack builds), theming (next-themes, toggle in app header + marketing nav, Settings → Appearance), accent config, shape kit, logo dark variant.
- **Phase 2 (Primitives)**: Button (primary / secondary / ghost / soft / danger / link, sm–lg + icon, `shape="pill"`, `ButtonArrow`), Badge (`tone` × solid / soft / outline, v1.1 `variant` mapped), `Count`, Card (`interactive`), StatCard + `Delta` + `Sparkline`, ProgressRing / ProgressBar / SteppedProgress, `UserAvatar` / `AvatarStack` (initials on a hashed accent), Tabs (underline / pill), Tooltip, EmptyState, PropertyList, `BarChart` wrapper, solid status tokens; raw greys and old primary steps in `packages/ui` moved to tokens; token focus ring on inputs. Fixed on the way: Radix checked states (`data-checked:` never matched), skeleton blocks sliding with their shimmer. Still to restyle with their screens: Sidebar and switchers (Phase 3), DataTable (Phase 4), Cover / Price (Phase 5), notebook cell (Phase 6).
- **Phase 3 (Shell)**: `AppShell` in `@datarango/ui` replaces `Sidebar`, `Header`, `ContextSwitcher` and `CompanySwitcher` in all four apps. Sidebar 256px / 72px rail (remembered per browser), sheet on mobile, collapsible parents auto-open on an active child, rail flyouts, arrow-key navigation, quick search, primary action (studio: New course), `OrgSwitcher` + `UserCard` footer (theme, settings, sign out; learner org-view toggle). Top bar: sentence-case breadcrumbs labelled from the nav config, or a greeting on home pages; palette trigger; actions (learner: token balance, notifications); theme toggle; avatar menu on mobile. Command palette on Ctrl/⌘ K and `/`: nav destinations, free-text search (learner → `/dashboard/search`). Typed nav trees per role in `config/nav.ts` (`LEARNER_NAV`, `CREATOR_NAV`, `ORG_NAV`, `ADMIN_NAV`), console filtered by org permission via `filterNav`. Fixed: console layout called hooks after an early return (the "This page couldn't load" overview crash).
- **Phase 4 (Lists)**: `useListParams` (typed URL state: `listParam.string/number/oneOf/manyOf`; any change but `page` resets to page 1) and `ListToolbar` (debounced search, `/` focuses it ahead of the palette, filter popovers with removable chips and Clear all, sort select, grid/list toggle, actions slot, "Filters (n)" bottom sheet below `md`). `Pagination` restyled ("1–20 of 134 courses", previous/next, optional page size). Wired into studio courses (status) and web courses, quizzes, competitions, datasets (search + page).
  - **Gap, backend:** the §8 filter and sort matrix (category, level, price, rating, sort orders…) needs gateway and service query support. Today the list endpoints accept only `search`, `status`, `page` and `pageSize`, so the toolbar exposes only those. Filtering client-side on one page of results would mislead, so it isn't done.
- **Phase 5 (Catalogue media)**: `CatalogueThumbnail` (4:3) and `CatalogueCover` (3:1, optional overlapping icon tile) with generated fallbacks seeded by id (accent → category → hash; `DotGrid`, one corner shape, icon tile) that also replace broken image URLs. `Price` (free / included / paid, with compare-at and token lines) on `formatMoney` (Intl, minor units) and `parsePrices` / `pricingFromPrices`. `next/og` route `/og/course/{id}` (`?variant=cover` for 1800×600). Web catalogue cards and studio course rows use them. Contract gaps are listed in `contract-gaps.md`.
- **Phase 6a (Learner dashboard, §7.2)**: time-of-day greeting; streak and level chips (`/economy/progress`); Continue learning hero (most recent in-progress course, next unfinished lesson from the tree and progress, progress ring, Resume); stat cards from standing and certificates; Also in progress; Upcoming (open competitions by closing date); Recommended (shared `CourseCard`); recent quiz attempts; right rail on ≥xl with leaderboard and recent badges. No weekly activity chart and no hours stat: there's no activity series (contract-gaps.md).
- **Phase 6b (Catalogue, §7.3)**: shared `CourseCatalogue` with All · In progress · Completed tabs (with counts), grid/list toggle, page size (12/24/48), all in the URL. `/dashboard/courses` (Explore) opens on All and `/dashboard/my-courses` (Learn ▸ My courses) on In progress. Enrolled items show "Not started", a progress ring or "Completed". The list view uses 120px thumbnails. `PageLayout` restyled (display font, token colours, optional count badge). Not built: Saved tab (no bookmarks), card meta row and category chips (contract-gaps.md).
- **Phase 6c (Course detail, §7.5 + §7.4 rail)**: cover with an overlapping icon tile (capped at 288px tall), title, summary, meta row (modules, lessons, exercises, updated); Overview · Curriculum · Resources · Discussion tabs; sticky rail. Not enrolled: a purchase card. Free → "Start for free". A token price → "Unlock for N tokens" behind a confirmation showing the balance (`/economy/wallet/redemptions`). A money price alone → the price, with a note that checkout isn't available yet. The old "Enrol — free" button showed on paid courses too and failed on the server. Enrolled: Study progress card (SteppedProgress, an encouraging line, up-next lesson, Continue or Start or Open, plus View certificate when done). More courses row. `useResumeLesson` extracted from Overview.
- **Phase 6d (Course view, §7.4)**: lesson page as two columns. Main: back link to the course, "Module · Lesson x of y" kicker, H1, player in a rounded frame (Mux themed with the primary colour), reading or quiz body, completion footer (unchanged logic). Rail (sticky, scrolls on its own): study progress (SteppedProgress) and a Curriculum list with module headers. The current module opens automatically (before, every module started closed). The current row is filled primary with a pause glyph, finished rows show ticks, and exercise rows are marked Required until passed. framer-motion is no longer used here. Lesson durations aren't in the contract.
- **Phase 6e (Course builder, §7.6)**: studio `/courses/[id]` moved to a `(builder)` route group in focus mode (no app shell). Header has close, course title, current step, save indicator, status, Back and Continue. A segmented progress bar doubles as step navigation; the step is kept in the URL as `?step=`. Steps: Overview (cover with upload shortcut, inline title and summary, description editor), Curriculum (sortable modules with a missing-exercise warning), Pricing & access (token price plus a card preview using the learner card's price source), Media (cover upload with card and header previews), Review & submit (a required/recommended checklist with Fix links, then Submit or Withdraw). Autosave is real: every edit is a server mutation, and the indicator reads the TanStack mutation cache. Not built: the learning-path builder (no learning-path contract), money pricing (no checkout), the edit-structure flow for a published course (no new-version endpoint).
- **Phase 6f (Sign-in per user type, §7.7)**: `AuthSplitLayout` (form column with logo and theme toggle; accent panel with shapes on ≥lg, `band` for admin; optional `photo` and `testimonial`) and `SignInForm` (password, inline two-factor step with recovery code, org SSO offered by email domain or asked email-first, social slot, `resolveSignInReturn`) in `@datarango/ui`. Pages: web `/signin` (learner: social, sign-up), studio `/signin` (creator), console `/signin` (email first, SSO before password), admin `/signin` (staff only: no sign-up, social or SSO). Every web auth page (sign-up, reset, verify, MFA) is on the split layout. accounts picks the page from `client_id` (datarango-accounts `SignInPages`), and org SSO started on studio/console/admin finishes there. Fixed on the way: the BFF callback followed `//host` after login, and web's sign-in/MFA pages followed any absolute `returnTo` (both open redirects). `NEXT_PUBLIC_WEB_URL` added (Dockerfile, CI) for the links back to web. Not done: real photos and testimonials (none licensed yet, contract-gaps.md); admin MFA is not enforced by the server.
- **Phase 6g (Competitions, §7.7 + §8)**: list with Status (Live / Upcoming / Ended) and Eligibility (Open to everyone / My organisation) filters, Ending soon / Newest / Prize sort, grid/list toggle and page size, all in the URL; cards show a phase badge (Live pulses), prize, participant count, a deadline countdown that updates every minute, and the metric. Detail: cover with icon tile, phase and organisation badges, meta row; Leaderboard · Your submissions · Rules tabs (medals for the top three, avatars, your row highlighted); sticky rail with the clock, prize, Join or a CSV drop zone with today's usage, and the dataset link. Backend: arena `discover_competitions` gained `status`, `eligibility`, `sort` and a per-card `participantCount` (declared `app.count_comps` widening, datarango-arena #7; gateway forwards the params, datarango-gateway #11). The dashboard's Upcoming widget now asks for live competitions by deadline instead of sorting one page client-side. Not built: participants avatar stack, category / prize type / team size filters, participants sort (contract-gaps.md).
- **Phase 6h (Marketing home, §7.1)**: people-first and led by value propositions. Nav with pill Sign up / ghost Log in; centred hero with a live course-count pill (signed-out catalogue, datarango-gateway #12), one-colour two-line headline, pill CTA and five staggered photo cards framed in accent colours; a proof strip of the four USPs; four alternating photo + copy rows (real code, graded proof, competitions, earn while you learn), each with a product card over the photo; teams section with a photo; pricing plans; final CTA. Photos are free Unsplash stock (`public/assets/marketing/CREDITS.md`), set in `content/marketing.ts` so real learner photos can replace them. Instructors and testimonials render only from real entries; the invented testimonials and stat numbers are gone. No course grid on the home page (product owner: sell the value, not the catalogue).
- **Phase 6i (Marketing inner pages and nav)**: every marketing page is photo-led on the new tokens. Shared `PageHero` (split hero, one-colour headline, accent-framed photo with an optional product card) and `PhotoFrame`/`Eyebrow`; `ProductPage` drives Courses, Quizzes, Datasets and Competitions (hero, point tiles, photo story row, join band). For teams and For creators rebuilt around photos, feature tiles, numbered steps and an accent billing/earnings band; the invented creator stats and revenue mock are gone. About gets a photo collage and accent value tiles; Contact and Pricing get photo heroes; legal, blog, careers and verify moved to the new tokens. The looping video component and its clips were removed. The Explore dropdown is grouped (Learn: Courses, Quizzes; Practise: Datasets, Competitions) with accent icon tiles, descriptions, a featured "New to data?" photo card and a footer row; the mobile menu uses the same groups.
- **Phase 7 (Purge)**: the v1.1 names are gone. A codemod renamed them in 158 files (`text-ink` → `text-foreground`, `border-hairline` → `border-border`, `font-heading` → `font-display`, `font-code` → `font-mono`, `text-error` → `text-danger`, `bg-canvas` → `bg-background-subtle`, `primary-500` → `primary`), raw palette steps moved to status and accent tokens (grading and quiz verdicts, wallet amounts, table action and status styles), and the alias block plus the `--legacy-primary-*` scale were deleted from `tokens.css` (organization branding no longer writes it). Illustrations were already removed. Lint guard: `packages/config/eslint/design-tokens.mjs` (in the shared base) fails on a raw palette step, a removed name or a gradient class in any string. Kept on purpose: `dark:` in shadcn primitives, `prose-invert`, the logo and theme toggles and the auth panel overlays; the brand `ember-*` scale; the `secondary-*` brand scale used by organization branding.
- **Phase 8 (QA, everything but staff sign-in)**: production builds of all four apps from the branch, run beside the compose stack and reached through Chromium host mapping so the OIDC redirects still matched; learner, creator and organization owner signed in with seed accounts. Light and dark screenshots of 103 routes (web marketing, auth and `/design-system`; the web learner app; studio; console; admin sign-in) in `redesign-shots/phase-8/{light,dark}/<app>/`, viewed side by side; axe on every route in both themes; a keyboard pass (marketing nav and Explore menu, language menu, every sign-in form, app shell tab order, sidebar arrows, command palette on Ctrl K and `/`, user menu, theme toggle, the invite dialog, row actions and filter popovers); Lighthouse on the marketing home and the learner dashboard.
  - **Checked, no regressions from Phase 7:** no missing text or border colors, lost fills, leftover gradients or multi-color headings; grading and quiz verdicts, wallet amounts, status badges and row actions keep their colors in both themes; the #152 badge art reads in both themes.
  - **Fixed:** `--foreground-muted` light moved to `#716a65` (4.4:1 on `--muted` before); `text-foreground-subtle` on real text (overlines, sidebar group labels, breadcrumbs, "Soon", empty property values, stepper labels, palette hints, `kbd`) moved to `text-foreground-muted`, so `subtle` is left to placeholders and decoration; table heads use `text-primary-soft-foreground`, which stays readable under any organization brand color; the auth panel heading is `text-on-band` on the band (it was dark on dark in light theme); the command palette's hidden title moved inside the dialog, so the dialog is named and the text no longer sits outside any landmark on every page; search buttons, the expanded user card and the language button keep their visible text in their names (WCAG 2.5.3); the overview greeting is the page's `h1`; the loader line is a status, not an `h6`; the dashboard bar chart and chart surfaces left the tab order or got a focus ring; clickable table rows are rows (focusable, Enter or Space opens them) instead of `role="button"` around their own buttons; actions columns and row action buttons are named ("Row actions", all seven languages); cover art with controls inside is a group, not an image; focus rings on the marketing Explore and language buttons; underlined inline link on Pricing; the radio list in console's new assignment, the unread dot, the QR code, an empty table header and tab `aria-controls` pointing at missing panels; `opacity-85` body text on accent tiles; "Colour", "enrol" and a two-color heading on `/design-system`.
  - **Left (listed, not fixed):** heading levels skip on For teams, For creators, the learner catalogue cards, course detail ("What you'll learn") and the builder's Access and completion card; web has no `not-found` page, so 404s use the bare Next.js one (no `main`, no nav); the learner leaderboard's scrolling `main` isn't focusable; pie sectors in console and studio charts are tab stops without a visible ring; `/design-system` repeats the Breadcrumb landmark (it renders the gallery twice). Signed-out pages POST `/api/auth/refresh` on load and log a 401, and signed-in learner pages fire each API call once without a token (401) before the refresh, which costs Best practices points and doubles requests. Lighthouse (local production build): home 84 performance on mobile, 100 on desktop, accessibility 100, SEO 100, best practices 96; learner dashboard 69 / 96, accessibility 100. No cheap performance win was safe in this pass.
  - **Not covered:** admin past its sign-in page (staff sign-in not attempted); learner quiz detail, notebook session and achievement detail (no seed data reachable), learner quizzes list (the gateway timed out, so it stayed on skeletons); studio grading attempt, competition detail and proctoring session, console course detail, grading attempt and policy detail (no rows to open); mobile and tablet widths; a screen reader pass.

## Known issues found while capturing (not caused by the redesign)

- ~~console `/overview` shows "This page couldn't load"~~: hooks after an early return in the console layout; fixed in Phase 3.
- studio sidebar renders a second brand row ("datarango Studio") whose logo was invisible on the dark sidebar; visible in dark theme. Gone with the Phase 3 sidebar.
- Marketing sections below the fold reveal on scroll, so full-page captures can show them blank.
