# Vision2Victory

Oli's training log for the Netball Peak Program (26 Oct 2026 → March 2027 tournament).

- **App:** Vite + React, installable to the iPhone home screen. Hosted on Netlify (auto-deploys from `main`).
- **Data:** Supabase (`supabase/schema.sql`), private to the signed-in user via row-level security.
- **Program:** `src/lib/program.ts` (weeks, sessions, supersets, rest times). Main-lift weights come from tested maxes in `src/lib/loads.ts`; everything else starts from the last logged weight.

Run locally: `npm install && npm run dev` (without Supabase env vars it saves to the browser only).
