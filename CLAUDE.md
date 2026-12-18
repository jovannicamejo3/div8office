@AGENTS.md

# Division Eight office portal

Division Eight Windows & Doors is an impact windows and doors subcontractor in Miami and South
Florida. The name comes from CSI MasterFormat Division 08, "Openings". This repo is the company's
**private staff portal**. It is not a public website: every page is behind an access key emailed to
each staff member. The public marketing site is https://www.div8windowsanddoors.com.

The look and behaviour come from `docs/design/design-brief.md` and the working prototype
`docs/design/index.html`. Read both before changing the UI.

## Stack

- **Next.js 16.5** (App Router, `src/` dir) with **Cache Components** and Partial Prefetching on.
  This is newer than most training data. Before writing Next code, read the bundled docs in
  `node_modules/next/dist/docs/` (see AGENTS.md). Things that differ:
  - `src/proxy.ts` replaces `middleware.ts`. It runs on Node.js. Next strips its internal RSC
    headers from the proxy's request, so the proxy can't tell a page load from a background prefetch.
  - Request-time reads (cookies, Supabase queries) must sit inside a `<Suspense>` boundary.
    Otherwise the build fails. `dynamicParams` and `runtime` segment configs are not allowed.
  - `PageProps<"/route">` and `LayoutProps<"/route">` are global types generated at build time.
- **TypeScript**, **Tailwind CSS v4**. Tokens and component classes are in `src/app/globals.css`,
  and there is no tailwind.config.
- **Motion** (`motion/react`, Framer Motion's current package) drives the sign-in to dashboard
  transition, page enter (`src/app/(portal)/template.tsx`), the sidebar slide-in, the card shake and
  toasts. `<MotionConfig reducedMotion="user">` is set in the ambience provider.
- **Supabase** (Postgres) through `@supabase/supabase-js`, **server-side only**, with the secret key.
  There is no Supabase Auth and no browser Supabase client.
- **PWA**: `src/app/manifest.ts` (start_url `/`), `public/sw.js` (offline page only, no data
  caching) and `public/icons/` (built from `public/brand/icon.png` by `node scripts/make-icons.mjs`).

## Brand and design tokens

Match the public site, https://www.div8windowsanddoors.com. `prompt-home-v2.md` (repo root) is the
latest design request and overrides `docs/design/design-brief.md` where they differ.

- **Logos** (official files from the site) are in `public/brand/`:
  - `logo-mark-orange.png` + `logo-wordmark-white.png`: the site's `Logo_white-accent.png`
    split in two, because in the original the mark touches "DIVISION EIGHT". Used on dark.
  - `logo-horizontal-orange.png` for the light theme; `icon.png`, the square mark.
  `<Logo>` / `<ThemedLogo>` in `src/components/logo.tsx` pick the right one with CSS, so there is no flash.
- **Fonts:** **Cremona** for display headings: uppercase, thin, wide serif caps, via the
  `.font-display` class. It's self-hosted from `public/fonts/cremona-regular.ttf` (the site's
  own file; a commercial font by Chandra Vultype, so check the license covers this app) through
  `next/font/local`, with Marcellus/Georgia fallbacks. **Spline Sans** for body, labels and buttons.
- **Orange:** `#FF8200`, with black text on orange.
- **Background ("matte minimal"):** one fixed CSS layer (`<Backdrop>`, `.backdrop` in
  globals.css) with no canvas, no animation and no JavaScript:
  - solid `#0A0A0A` (the dark sections of the public site)
  - an orange glow `rgba(255,130,0,.11)` at the top right (50% × 45%)
  - a fainter one, `.05`, at the bottom left
  - an SVG `feTurbulence` film grain at 5% opacity
  Neutral charcoal and gray only, no blue or navy tints; orange is the only accent (red only for errors).
- **Text:** white for primary text, `#9A9A9A` for secondary.
- **Grounds:**
  - dark `#0A0A0A` is the default
  - light `#F6F6F8`, with gray text `#474747`
  The theme is a `.light` class on `<html>`, set before paint by an inline script in
  `src/app/layout.tsx`, saved in localStorage (`d8-theme`) and toggled from the profile menu. Use
  the Tailwind `light:` variant.
- **CSS variables:** `--bg --ink --mute --card --panel --line --field --field-line`, exposed as
  `bg-bg text-ink text-mute bg-panel border-line bg-field border-field-line`.
- **Buttons:** always use `<Button>` / `<ButtonLink>` (`src/components/button.tsx`). Square
  corners (radius 0), 0.15s transitions.
  - `primary`: solid `#FF8200`, black text, glow `0 18px 42px -22px rgba(255,130,0,.65)`; lifts 1px on hover, pushes down on press
  - `secondary`: transparent, 1px white border (dark in the light theme)
  - `ghost`: no border
- **Inputs and cards:**
  - inputs: radius 16px, hairline border, focus ring `0 0 0 4px rgba(255,130,0,.16)`
  - cards and panels (`.card`, `.glass`): `rgba(22,22,22,.72)`, 1px `rgba(255,255,255,.08)`
    border, radius 16px, `backdrop-filter: blur(16px)`
  - header bar: `rgba(10,10,10,.6)` with the same blur (`--header`)
- **Timing:** 0.15s for hovers, about 0.35s for bigger moves (the drawer, the segmented pill).

### Rules

- **Forms and tool screens stay high-contrast.** Fields are solid `--field`. Glass is near-opaque,
  and small menus (the profile dropdown) are solid `bg-panel`.
- **Respect `prefers-reduced-motion`.** CSS animations stop, Motion drops transforms (the drawer
  appears without sliding). The backdrop never animates.
- **The page ends at the footer.** `<body>` is the only height owner (`min-h-dvh` flex column);
  overscroll is off; the fixed backdrop layer is `contain: strict`. Don't add `100vh` sections.
- **Check every screen at 375px, 820px (iPad) and desktop width**, with no sideways scroll.

## Reusable components (`src/components/`)

| Component | What it is |
|---|---|
| `Button` / `ButtonLink` | The only buttons: `primary`, `secondary`, `ghost`; `size="sm"`; `arrow`, `icon`, `busy`. |
| `GlassCard` | Frosted card with a pointer-following glow; a `motion.div` (used for the sign-in card). |
| `KeyInput` | `D8` prefix + three 4-character boxes. Auto-advance, Backspace goes back, paste or type a whole key. |
| `SideMenu` | Three-line menu button + left drawer (see below). |
| `ProfileMenu` / `Avatar` | Avatar-with-initials button; menu with Account, Theme, Sign out. |
| `JobsCalendarPanel` | Home and `/jobs`: Calendar (week/month) or Jobs list; today in orange; jobs link to `/jobs/<id>`. |
| `Segmented` | Toggle with a sliding orange pill (tab semantics, arrow keys). |
| `StatusChip` | Job status chip: neutral, with orange for jobs on site (in progress, punch list). |
| `Backdrop` | The fixed "matte minimal" background layer (CSS only). |
| `AmbienceProvider` / `ThemeToggleButton` | Theme, toasts, the backdrop and Motion's reduced-motion setting. |
| `TopBar`, `SiteFooter`, `Logo`, `ThemedLogo`, `ToolGlyph`, `UiIcon` | Shell pieces and icons. |

### Menu drawer

- Opened by the three-line icon or `M`.
- About 360px wide (full width on phones), full height, dark frosted glass over a blurred scrim.
- Top: the logo, a close button and search (`/` focuses it).
- Then every page as a full-width button (at least 52px, radius 16), grouped Home / Field / Sales /
  Office. The current page is filled orange.
- Pinned at the bottom: a profile block with Account and Sign out.
- Keys: `M` toggles, `Esc` and a scrim click close it, arrow keys/Home/End move through the
  buttons, and `Enter` opens one. Focus returns to the menu icon, and the page behind is `inert`.

### Pages and tools

`src/lib/tools.ts` is the single list of pages. It drives the drawer, its search and the
placeholder routes. Pages without `ready: true` get a placeholder from
`src/app/(portal)/[tool]/page.tsx`. Account is `hiddenFromMenu`, because it's reached from the profile
block. To build a real tool, create `src/app/(portal)/<slug>/page.tsx` and set `ready: true`.

### Home screen

- **Greeting:** "Hello, {first name}" with today's date, in Miami time (`src/lib/dates.ts`).
- **Main area:** Needs attention + Quick actions (40%) and the Jobs / Calendar panel (60%). On
  phones they stack, with Jobs first.
- **Below:** Recent activity and Recent job photos.
- **No invented data.** A section whose tool doesn't exist yet shows "Coming soon" (sign-offs,
  punch lists, activity, photos). "New leads not contacted" is a real count of `leads` with status `new`.

## Layout

```
src/
  proxy.ts                    first gate: signed session cookie on every request
  app/
    layout.tsx                fonts (Spline Sans, Cremona), theme script, AmbienceProvider, noindex
    sign-in/                  key sign-in screen, server action, /sign-in/expired cookie reset
    (portal)/                 signed-in shell: TopBar (SideMenu + ProfileMenu), page transition
      page.tsx                home screen
      jobs/                   Jobs / Calendar + add-job form; jobs/[id] job page
      sign-offs/              sign-off sheets: job list; [jobId] builder, Unsigned, History, Job setup
      [tool]/page.tsx         placeholder page for each page that isn't built yet
      actions.ts              sign out
    s/[token], v/[token]      public GC signing page and view-only link (token is the access)
    api/signoffs/             open pixel (public), staff PDF redirect
    api/cron/signoff-reminders  weekday schedule (CRON_SECRET): reminders, deemed acceptance
    robots.ts, manifest.ts
  components/                 see the table above
  lib/
    auth/{keys,cookie,session}.ts   key hashing, signed cookie, requireSession() (cached per request)
    supabase/admin.ts         server-only Supabase client (secret key)
    tools.ts                  the single list of pages
    data.ts, types.ts, dates.ts     queries, types, calendar-date helpers
    signoffs/                 sign-off sheets: model, rules (pure, tested), business-days,
                              view (PaperModel), data, finalize (sign and lock), pdf, tokens,
                              links, messaging (Resend/Twilio), job-setup-csv
scripts/create-key.mjs        create a staff key (prints it once)
supabase/migrations/          SQL migrations (the source of truth for the schema)
supabase/snippets/            SQL for the Supabase SQL Editor (create an access key)
docs/design/                  design brief + prototype
```

## Access keys and sessions

- **Keys:**
  - Format `D8-XXXX-XXXX-XXXX`. `normalizeKey()` accepts any case, dashes or a missing prefix.
  - Only `HMAC-SHA256(ACCESS_KEY_PEPPER, "d8-key:" + 12 chars)` is stored, in `access_keys.key_hash`.
  - Create one with `node --env-file=.env.local scripts/create-key.mjs "Full Name" email@x.com [--admin]`.
  - Revoke one by setting `access_keys.revoked_at`.
- **Sign-in** (`src/app/sign-in/actions.ts`):
  - After 8 failed tries in 15 minutes, an IP is blocked (`sign_in_attempts`).
  - A wrong key gets a short delay and a shake.
  - A valid key creates a `portal_sessions` row and sets the `d8_session` cookie: httpOnly,
    sameSite=lax, secure in production, 60 days. The cookie is
    `<sessionId>.<expiresUnix>.<HMAC(SESSION_SECRET)>`.
- **Checking sessions:**
  - `src/proxy.ts` verifies the cookie's signature and expiry on every request without a database
    call. Pages redirect to `/sign-in?next=…`, and `/api/*` gets a 401.
  - Public prefixes (`PUBLIC_PREFIXES`): `/s/`, `/v/`, `/api/signoffs/open/`, `/api/cron/`. Those
    routes check their own token or `CRON_SECRET`.
  - It lets `/sign-in` through always; the sign-in page itself redirects people who are
    already signed in. Don't move that redirect into the proxy: it breaks Next's prefetch of the page.
  - **Every page, action and route that touches data must call `requireSession()`**
    (`src/lib/auth/session.ts`). It checks the session and key in Supabase, so a revoke takes
    effect at once. On failure it goes to `/sign-in/expired`, which clears the cookie.
    `(portal)/layout.tsx` also runs it in `SessionGuard`.
- **Business data:** after `requireSession()`, use `supabaseAdmin()` (`src/lib/supabase/admin.ts`).
  It bypasses RLS, so never import it into client code or call it before the session check.
- **Staying out of search engines:** the `robots` metadata says noindex, every response has
  `X-Robots-Tag: noindex, nofollow`, and `robots.txt` disallows everything.

## Data model (`supabase/migrations/`)

- `20261218011514_init.sql`: `companies`, `contacts`, `jobs`, `leads` (plus a `staff` table and
  `is_staff()` from the earlier Supabase Auth design, now unused). RLS is on.
- `20261218011531_access_keys.sql`: `access_keys`, `portal_sessions`, `sign_in_attempts`. RLS is
  on with no policies, so only the server's secret key can read them.
- `20261218024440_job_schedule.sql`: `jobs.start_date`, `end_date`, `crew` for the calendar.
  `getJobs()` works without it (`scheduleReady: false`, and the calendar shows "coming soon").
- `20261219000000_signoff_sheets.sql`: job setup (`buildings`, `floors`, `rooms`, `openings`,
  `plan_sheets`, `plan_sheet_rooms`), versioned `signoff_terms` and `signoff_templates`, `sheets`,
  `sheet_issues`, `sheet_marks`, `signatures`, `sign_links`, `sheet_events`, `sheet_shares`,
  `audit_log`, and the private Storage buckets `plan-sheets`, `signoff-photos`, `signoff-pdfs`.
- Schema changes go in a new migration file. Never edit an applied migration.

## Sign-off sheets

- **Rules live in `src/lib/signoffs/rules.ts` and `business-days.ts`** and are unit-tested
  (`tests/signoffs/`). An unchecked checklist item needs a linked issue with details, or signing is
  blocked (client and server). Deemed accepted = after the 5th business day (weekends and US
  federal holidays as observed skipped); reminders on business days 2 and 4.
- **Locking:** signing stores the signature, prints the PDF, stores it with its SHA-256, then sets
  `locked_at` in one update. Database triggers refuse any change to a locked sheet or its
  issues, marks and signatures. A fix is a new sheet (`supersedes_sheet_id`); a GC dispute starts
  a punch sheet (`source_sheet_id`).
- **One renderer:** `<SheetPaper>` (816px wide) is the builder preview, the GC page and the PDF
  (headless Chromium prints its HTML as one continuous page), so marks land in the same place.
- **Links:** tokens are `<uuid>.<HMAC(SIGNOFF_LINK_SECRET, purpose:id)>` for `sign`, `view` and
  `open`. Only SHA-256(token) is stored. Each public page and action re-checks the token.
- **Templates and terms are versioned rows.** To change wording, insert a new version and mark it
  current; old sheets keep the version they were made with. Terms v1 is marked DRAFT.

## Environment (`.env.local`, all server-only)

`SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `SESSION_SECRET` (32+ random characters) and
`ACCESS_KEY_PEPPER`. Changing the pepper invalidates every key; changing the session secret signs
everyone out. Sign-offs add `SIGNOFF_LINK_SECRET`, `APP_URL`, `CRON_SECRET`, Resend
(`RESEND_API_KEY`, `RESEND_FROM`, `OFFICE_EMAIL`), Twilio (`TWILIO_ENABLED` and its keys) and,
locally, `CHROMIUM_PATH`. See `.env.example` and the README.

## Commands

```bash
npm run dev      # http://localhost:3000
npm run build    # production build (also type-checks)
npm run lint
npm test         # vitest (tests/); set TEST_DATABASE_URL to also run the DB lock tests
```

## Supabase project and CLI

- Hosted project **div8office**, ref `wumaicjyoednovuwtocg`, URL `https://wumaicjyoednovuwtocg.supabase.co`.
- The Supabase CLI is a dev dependency (`npx supabase …`). `supabase/config.jsonc` (from
  `supabase init`) holds project settings; `supabase/migrations/` is the schema's source of truth.
- New schema changes: `npx supabase migration new <name>`, write the SQL, then apply to the hosted
  project only after the owner's OK (`npx supabase db push --dry-run`, then `--yes --remote`, or the
  Supabase MCP connector's `apply_migration` from a cloud session).
- Cloud (Claude Code on the web) sessions can't reach supabase.com or Postgres directly; there, use
  the Supabase MCP connector (`https://mcp.supabase.com/mcp?project_ref=wumaicjyoednovuwtocg`).
- The app doesn't use the publishable key, Supabase Auth or a browser client. That's on purpose:
  see "Access keys and sessions".

## Roadmap

1. **Shell** (done): key sign-in, sidebar, dashboard, placeholder tools. Jobs list and add job work.
2. **Admin page for keys:** create a key per person, email it with Resend (`RESEND_API_KEY`),
   list and revoke keys. Admin keys have `access_keys.is_admin`.
3. **Tools, one at a time:**
   - Sign-offs (done): `/sign-offs`, GC links at `/s/[token]` and `/v/[token]` (public prefixes in `src/proxy.ts`).
   - Daily logs, Job photos (Supabase Storage), Punch lists.
   - Leads, Estimate calculator, Site visits.
   - Job chats, Documents, ADP sign-off sheets, Account.
4. **Telegram job bot:** a webhook route (`src/app/api/telegram/route.ts`, exempted in the proxy
   and verified by Telegram's secret header). Field crews send photos and notes to a job and get
   alerts. Contacts link through `contacts.telegram_chat_id`.
