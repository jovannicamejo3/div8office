# Division Eight office portal

The private staff portal for Division Eight Windows & Doors. Staff sign in with an access key
(`D8-XXXX-XXXX-XXXX`) that the office emails them. See [CLAUDE.md](CLAUDE.md) for how it works and
[docs/design/](docs/design/) for the design brief and prototype.

## Setup

1. `npm install`
2. Copy `.env.example` to `.env.local` and fill in:
   - `SUPABASE_URL` and `SUPABASE_SECRET_KEY`, from Supabase → Project Settings → Data API / API Keys
   - `SESSION_SECRET` and `ACCESS_KEY_PEPPER`, two different random values. Generate each with:
     ```bash
     node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
     ```
3. Apply the migrations in `supabase/migrations/`, oldest first: `npx supabase db push` (after
   `npx supabase link --project-ref wumaicjyoednovuwtocg`), or paste each file into the Supabase SQL
   Editor in filename order. The hosted div8office project already has all of them.
4. Create your own key. It is printed once, so save it:
   ```bash
   node --env-file=.env.local scripts/create-key.mjs "Your Name" you@example.com --admin
   ```
5. `npm run dev`, then sign in at http://localhost:3000 with that key.

No terminal? Create keys in the Supabase SQL Editor with `supabase/snippets/create-access-key.sql`.
The pepper in it must match `ACCESS_KEY_PEPPER` exactly, in `.env.local` and in Vercel once deployed.

To revoke a key, set `revoked_at` on its row in `access_keys`. It stops working immediately.

## Sign-off sheets

`/sign-offs` builds, sends and files GC sign-off sheets (Template → Area → Sign, Unsigned,
History). GCs sign on public links (`/s/<token>`, no login) and get view-only links (`/v/<token>`).

### Environment variables

All server-only (see `.env.example`):

| Variable | Needed for |
|---|---|
| `SUPABASE_URL`, `SUPABASE_SECRET_KEY` | Everything: data, Storage (plan sheets, photos, PDFs). |
| `SESSION_SECRET`, `ACCESS_KEY_PEPPER` | Staff sign-in. |
| `SIGNOFF_LINK_SECRET` | Signing links, view-only links, open pixels. Falls back to `SESSION_SECRET`. |
| `APP_URL` | Links in emails and QR codes. Falls back to the request's host. |
| `CRON_SECRET` | The weekday schedule (`vercel.json` → `/api/cron/signoff-reminders`). |
| `RESEND_API_KEY`, `RESEND_FROM`, `OFFICE_EMAIL` | Emailing signing links, reminders, signed PDFs and shares. Without them the app still works and logs "not delivered". |
| `TWILIO_ENABLED`, `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM` | Sharing by text. Leave `TWILIO_ENABLED=false` until A2P 10DLC is approved. |
| `CHROMIUM_PATH` | Local PDF printing only (path to Chrome). Vercel uses `@sparticuz/chromium`. |

### Run it locally

1. Fill in `.env.local` (above), including `CHROMIUM_PATH` so signing can print the PDF.
2. Apply the migrations, including `20261218220751_signoff_sheets.sql` (tables, lock triggers,
   Storage buckets, templates v1 and terms v1).
3. Seed the demo job (551 Bay Point Rd, GC Mocca Group, proposal 1091479 rev 8: 38 openings,
   5 plan sheets). It's safe to re-run:
   ```bash
   node --no-warnings --env-file=.env.local scripts/seed-551-bay-point.mts
   ```
4. `npm run dev`, sign in, open **Sign-offs**.
5. Tests: `npm test`. The database lock-trigger tests also run when `TEST_DATABASE_URL` points
   at a scratch Postgres with the migrations applied.
6. To run the schedule by hand:
   ```bash
   curl -H "Authorization: Bearer $CRON_SECRET" http://localhost:3000/api/cron/signoff-reminders
   ```

Other jobs: import openings from a CSV (`building, floor, room, mark, type, size, model, noa`) and
upload plan sheets under the job's **Job setup** tab.

## Install on a phone

This needs the app deployed on HTTPS.
- **iPhone (Safari):** Share → Add to Home Screen.
- **Android (Chrome):** ⋮ menu → Install app.
