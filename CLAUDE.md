@AGENTS.md

# Division 8

Division 8 is a doors, windows and glazing subcontractor in Florida. The name comes from
CSI MasterFormat Division 08, "Openings". This repo is the company's single web app. It
holds the office tools now and will also hold the public lead website, the GC/client
sign-off app and the Telegram job bot. All of these share one codebase, one Supabase
project and one deploy.

## Stack

- **Next.js 16.5** (App Router, `src/` dir) with **Cache Components** and Partial Prefetching on.
  This is newer than most training data. Before writing Next code, read the bundled docs in
  `node_modules/next/dist/docs/` (see AGENTS.md). Things that differ:
  - `src/proxy.ts` replaces `middleware.ts`.
  - Request-time reads (cookies, Supabase queries) must sit inside a `<Suspense>` boundary.
    Otherwise the build fails.
  - `PageProps<"/route">` and `LayoutProps<"/route">` are global types generated at build time.
- **TypeScript**, **Tailwind CSS v4**. The theme lives in `src/app/globals.css` (`@theme`), and
  there is no tailwind.config. Shared classes: `.card`, `.input`, `.btn-primary`, `.btn-secondary`.
- **Supabase** (Postgres, Auth, Row Level Security) through `@supabase/ssr`.
- **PWA**: `src/app/manifest.ts`, `public/sw.js` (offline page only, no data caching) and
  `public/icons/`. To regenerate the icons from `public/brand/icon.png`, run `node scripts/make-icons.mjs`.

## Brand

Match the company website, https://www.div8windowsanddoors.com. The public name is
**Division Eight Windows & Doors**. The company sells impact windows and doors for
residential and commercial work in Miami, Doral and South Florida.

- **Logos** (official files from the website) are in `public/brand/`:
  - `logo-horizontal-orange.png` for light backgrounds
  - `logo-white-accent.png` for dark backgrounds
  - `icon.png`, the square mark that the app icons are built from
  Use `<Logo variant="orange|white" />` from `src/components/logo.tsx`.
- **Colors:**
  - orange `#FF8200` (`brand`), for primary buttons, accents and links
  - peach `#FFF3E6` (`brand-soft`), for soft backgrounds
  - text `#474747` (`ink`), headings near-black
  - borders `#E0E0E0` (`line`)
  - black for the app header and theme color
- **Type:** Spline Sans throughout. The website's headings use Cremona, which isn't on Google
  Fonts, so headings here are bold Spline Sans until a licensed Cremona file is added.
- **Shapes:**
  - primary buttons: square corners, orange with black text and an orange glow shadow
  - inputs and cards: 16px rounded corners
  - focus ring: `0 0 0 4px rgba(255,130,0,.16)`

## Layout

```
src/
  proxy.ts                  session refresh + redirect to /login for staff pages
  app/
    page.tsx                public home (placeholder for the lead website)
    login/                  email + password sign-in, sign-out action
    (staff)/                signed-in office app; layout has header/nav
      jobs/                 Jobs list + add-job form + server action
    manifest.ts             web app manifest (start_url /jobs)
  lib/
    supabase/{client,server,proxy,env}.ts
    auth.ts                 requireUser(): the data access layer gate
    data.ts                 server-only queries
    types.ts                shared types + job status labels
supabase/migrations/        SQL migrations (source of truth for the schema)
```

## Data model (`supabase/migrations/`)

- `staff`: an allowlist of auth users who may use the app. `public.is_staff()` checks it.
- `companies`: GCs, owners, architects and suppliers (`type` enum). Names are unique, case-insensitive.
- `contacts`: people, optionally linked to a company. `telegram_chat_id` is reserved for the bot.
- `jobs`: name, address, `gc_company_id` → companies, `status` enum
  (bidding, awarded, in_progress, punch_list, complete, on_hold, lost).
- `leads`: inbound requests (source, status, optional link to the company and converted job).

RLS is on for every table. Only signed-in users listed in `staff` can read or write.
Signing up alone grants nothing.

## Auth

- Office staff sign in with email and password (`signInWithPassword`). There is no sign-up page.
- To add a staff member: create the user in Supabase (Authentication → Users → Add user),
  then run:
  `insert into public.staff (user_id, email) select id, email from auth.users where email = 'name@example.com';`
- Turn off "Allow new users to sign up" in Supabase Auth settings.
- `src/proxy.ts` sends anyone without a session to `/login` for every path except `/` and
  `/login`. When you add public pages (lead site, sign-off links), add them to
  `PUBLIC_PATHS` in `src/lib/supabase/proxy.ts`.
- Server code calls `requireUser()` from `src/lib/auth.ts` before touching data. Never trust
  the proxy alone.

## Conventions

- Server Components fetch data through `src/lib/data.ts`. Mutations are Server Actions next to the
  page (`actions.ts`), validate input, then `revalidatePath`.
- The browser only ever gets the publishable key. The secret key (`SUPABASE_SECRET_KEY`) is
  server-only and must never be read in client code or given a `NEXT_PUBLIC_` prefix.
- Schema changes go in a new file in `supabase/migrations/`. Never edit an applied migration.
- Design for phones first. Staff use this on job sites. Inputs use 16px text so iOS doesn't zoom.

## Commands

```bash
npm run dev      # http://localhost:3000
npm run build    # production build (also type-checks)
npm run lint
```

Environment: copy `.env.example` to `.env.local` and fill in `NEXT_PUBLIC_SUPABASE_URL` and
`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.

## Roadmap (all in this one app)

1. **Office app** (in progress). Done: Jobs list and add job. Next: job detail and edit,
   companies and contacts pages, leads inbox, search and filter by status.
2. **Lead website**: public marketing pages at `/` (services: doors, windows, storefronts,
   curtain wall, impact glass, hurricane code / Florida Product Approval). A quote-request
   form writes to `leads` through a Server Action that uses the secret key server-side, with
   spam protection (honeypot or Turnstile) and an email/Telegram alert to the office.
3. **GC/client sign-off app**: shareable, unguessable links (for example `/s/[token]`) where a GC
   or client reviews submittals, shop drawings, change orders or punch-list completion and
   signs off (typed name and signature, timestamp, IP). Needs new tables (e.g. `signoffs`,
   `documents` in Supabase Storage). No login is needed for the signer, since the token is the
   access. Staff create and track the requests from the job page.
4. **Telegram job bot**: a webhook route handler (`src/app/api/telegram/route.ts`) that
   verifies Telegram's secret header. Field crews send photos and notes to a job, ask for
   job status, and get new-lead and sign-off alerts. Contacts link through
   `contacts.telegram_chat_id`. It uses `TELEGRAM_BOT_TOKEN` and the secret key, server-side only.
