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

## Install on a phone

This needs the app deployed on HTTPS.
- **iPhone (Safari):** Share → Add to Home Screen.
- **Android (Chrome):** ⋮ menu → Install app.
