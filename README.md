# Ruslan — Russian Learning Platform

A bilingual Russian learning platform for English-speaking university students. Includes A0 and initial A1 lessons, ten exercise types, offline progress, role-aware student/teacher/admin workspaces, formal assessment exports, and server-scored Cloudflare competitions.

## Run locally

```bash
npm install
npm run dev
```

Open http://localhost:3000. Without Supabase environment variables the app clearly uses browser-only accounts and localStorage. Progress persists after refresh on the same browser; it does not sync across devices.

## Production build

```bash
npm run check
npm run build
```

The static Next.js export is written to `out/`; `out/_worker.js` is the Cloudflare Pages advanced worker. `npm run dev:pages` runs the full Pages runtime locally (KV must be configured). `npm run deploy` builds and deploys with Wrangler when the connected Cloudflare account is available.

## Supabase

Copy `.env.example` values into the deployment environment, then apply `supabase/migrations/0001_initial.sql` and `0002_demo_class.sql` through the connected project. Never expose `SUPABASE_SERVICE_ROLE_KEY` to browser code. Local demo roles are an offline evaluation facility; cloud roles come only from `profiles` and are enforced by RLS.

## Content review

Official lessons are marked **AI-drafted — teacher review required**. No content is represented as teacher-approved. Browser speech is **Demo audio**, and speech recognition is a basic wording check, not professional pronunciation assessment.
