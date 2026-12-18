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

- **Logos** (official files from div8windowsanddoors.com) are in `public/brand/`:
  - `logo-white-accent.png` for the dark theme
  - `logo-horizontal-orange.png` for the light theme
  - `icon.png`, the square mark
  `<ThemedLogo>` in `src/components/logo.tsx` picks the right one with CSS, so there is no flash.
- **Orange:** `#FF8200`. Buttons use the gradient `#FFA53D → #FF8200 → #E06E00`, with dark text `#1A0D00`.
- **Grounds:**
  - dark `#0A0C11` is the default
  - light `#F6F6F8`, with gray text `#474747`
  The theme is a `.light` class on `<html>`, set before paint by an inline script in
  `src/app/layout.tsx` and saved in localStorage (`d8-theme`). Use the Tailwind `light:` variant.
- **CSS variables:** `--bg --ink --mute --card --panel --line --field --field-line`, exposed as
  `bg-bg text-ink text-mute bg-panel border-line bg-field border-field-line`.
- **Type:** Spline Sans, 700 weight and -0.035em tracking for headlines. Cremona and Marcellus
  are not used.
- **Timing:** about 0.15s for hovers, 0.35–0.5s for bigger moves, ease `[0.2, 0.9, 0.2, 1]`.

### Rules

- **Forms and tool screens stay high-contrast.**
  - Glass is decoration only.
  - Fields (`.input`, KeyInput) are solid `--field`, with a `--field-line` border of at least 3:1.
  - Tool screens use the solid `.card` / `bg-panel`, never glass behind small text.
- **Respect `prefers-reduced-motion`.** CSS animations stop, Motion drops transforms, and the
  canvas draws one still frame with no lightning.
- **Mobile first.** Check every screen at 375px wide (no sideways scroll), then on an iPad.

## Reusable components (`src/components/`)

| Component | What it is |
|---|---|
| `GlassCard` | Frosted card (blur 16px, radius 22px, deep shadow, hairline ring, pointer glow). A `motion.div`. |
| `GlowButton` / `GlowLink` | Glossy orange gradient button. It lifts on hover and presses on click; `busy` shows a moving shine. |
| `KeyInput` | `D8` prefix + three 4-character boxes. Auto-advance, Backspace goes back, paste or type a whole key into any box. Submits a hidden field. |
| `SideMenu` | Menu button + slide-in panel with search, grouped numbered tiles and keyboard shortcuts (see below). |
| `ToolTiles` | The grouped, numbered tool tiles. Used by the menu and the dashboard. |
| `SkyBackground` | Glow, light rays, and a canvas of drifting dust, with an optional storm-rain mode and soft lightning. |
| `AmbienceProvider` / `AmbienceButtons` | Theme, storm, rain sound (Web Audio), toasts, and Motion settings. |
| `TopBar`, `SiteFooter`, `ThemedLogo`, `ToolGlyph`, `UiIcon` | Shell pieces and icons. |

### Side menu keys

- `M` toggles the menu.
- `/` opens it with search focused.
- `1`–`9` jump to that tool while the menu is open. Tools 10 and up can be typed into the search.
- `Enter` in search opens the first match.
- `Esc` closes the menu, and focus returns to the Menu button.
- The page behind the open menu is `inert`.

### Tools

Tools are listed in `src/lib/tools.ts`. Their order sets the numbers. Tools without `ready: true`
get a placeholder page from `src/app/(portal)/[tool]/page.tsx`. To build a real tool, create
`src/app/(portal)/<slug>/page.tsx` and set `ready: true`.

## Layout

```
src/
  proxy.ts                    first gate: signed session cookie on every request
  app/
    layout.tsx                fonts, theme script, AmbienceProvider (sky, toasts), noindex
    sign-in/                  key sign-in screen, server action, /sign-in/expired cookie reset
    (portal)/                 signed-in shell: TopBar + SideMenu, SessionGuard, page transition
      page.tsx                dashboard (greeting, office hours, tool launcher)
      jobs/                   Jobs list + add-job form
      [tool]/page.tsx         placeholder page for each tool that isn't built yet
      actions.ts              sign out
    robots.ts, manifest.ts
  components/                 see the table above
  lib/
    auth/{keys,cookie,session}.ts   key hashing, signed cookie, requireSession()
    supabase/admin.ts         server-only Supabase client (secret key)
    tools.ts                  the menu's tools, groups and numbers
    data.ts, types.ts         Jobs queries and types
scripts/create-key.mjs        create a staff key (prints it once)
supabase/migrations/          SQL migrations (the source of truth for the schema)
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

- `20261217000000_init.sql`: `companies`, `contacts`, `jobs`, `leads` (plus a `staff` table and
  `is_staff()` from the earlier Supabase Auth design, now unused). RLS is on.
- `20261218000000_access_keys.sql`: `access_keys`, `portal_sessions`, `sign_in_attempts`. RLS is
  on with no policies, so only the server's secret key can read them.
- Schema changes go in a new migration file. Never edit an applied migration.

## Environment (`.env.local`, all server-only)

`SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `SESSION_SECRET` (32+ random characters) and
`ACCESS_KEY_PEPPER`. Changing the pepper invalidates every key; changing the session secret signs
everyone out. See `.env.example`.

## Commands

```bash
npm run dev      # http://localhost:3000
npm run build    # production build (also type-checks)
npm run lint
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
   - Sign-offs: GC/client sign-off links at `/s/[token]`, which need their own public path in the proxy.
   - Daily logs, Job photos (Supabase Storage), Punch lists.
   - Leads, Estimate calculator, Site visits.
   - Job chats, Documents, ADP sign-off sheets, Office news, Account.
4. **Telegram job bot:** a webhook route (`src/app/api/telegram/route.ts`, exempted in the proxy
   and verified by Telegram's secret header). Field crews send photos and notes to a job and get
   alerts. Contacts link through `contacts.telegram_chat_id`.
