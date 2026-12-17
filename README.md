# Division 8

The web app for Division 8, a Florida doors, windows and glazing subcontractor.
It is an office app for jobs, companies, contacts and leads, and phones can install it as an app.
See [CLAUDE.md](CLAUDE.md) for the architecture and the roadmap.

## Setup

1. `npm install`
2. Copy `.env.example` to `.env.local` and fill in your Supabase URL and publishable key.
3. In the Supabase SQL Editor, run `supabase/migrations/20261217000000_init.sql`
   (or `supabase db push` with the Supabase CLI).
4. In Supabase → Authentication → Users, add a user with a password, then add them to the staff list:

   ```sql
   insert into public.staff (user_id, email)
   select id, email from auth.users where email = 'you@example.com';
   ```

5. In Authentication → Sign In / Providers, turn off **Allow new users to sign up**.
6. `npm run dev`, then open http://localhost:3000/login.

## Install on a phone

The app needs to be served over HTTPS for this (any deploy, such as Vercel).
- **iPhone (Safari):** Share → Add to Home Screen.
- **Android (Chrome):** ⋮ menu → Install app.
