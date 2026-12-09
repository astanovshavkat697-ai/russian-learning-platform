# Architecture and delivery decisions

## Custom Next.js rather than adapting Lingo

The required domain has role-specific teacher workflows, formal assessments kept separate from practice, class-code enrollment, custom curriculum approval, and server-scored team competitions. A custom Next.js data model supports these directly; adapting a gamified consumer course would require replacing its progress, role, and assessment assumptions. The implementation also excludes XP, badges, and streaks by design.

## Cloudflare compatibility

Next.js uses `output: export`, so no Node server, Vercel functions, or unsupported server rendering is required. Static routes work on Cloudflare Pages. A Pages advanced worker (`out/_worker.js`) serves assets and competition endpoints. Competition state uses Cloudflare KV with a 24-hour TTL; it is ephemeral live-session state, not the academic system of record. PostgreSQL/Supabase remains the system for accounts, courses, progress, assignments, assessments, and results. Score validation and time-based points run only in the worker; correct answers are never sent with live questions.

## Security and roles

Supabase Auth identifies cloud users. `profiles.role` controls student, teacher, and admin access. RLS policies restrict ownership and class membership. Client route guards improve UX but are not treated as a security boundary. Offline accounts and roles are explicitly labelled browser-local evaluation data. Competitions use a random participant ID and a separate teacher control key; answers are validated once on the server.

## Student journey

Sign up or use local mode → join `RUS-101` → follow the sequential A0/A1 path → study vocabulary and grammar → complete exercises → review English explanations → track mastery and mistakes → revise → take formal assessments separately.

## Teacher and admin journey

Teacher creates a classroom and shares its code → creates private lessons and assignments → controls pace/revision → monitors practice and formal results → launches an individual/team competition → exports assessment results. Admin controls account access and reviews shared curriculum. Private teacher lessons need no approval.

## Testing plan

Strict TypeScript and production build; browser tests for sign-up, class join, all lessons and exercise types, refresh persistence, teacher class/assignment flows, assessment/export, admin approval, and mobile/desktop layouts. Competition API tests cover hidden answers, duplicate submission rejection, server-side correctness, score changes, synchronization, and completion. Live checks run against the deployed Pages URL.

## Risks and limits

Browser speech availability varies by browser and OS. Speech recognition is not professional pronunciation assessment. Offline data is browser-local. KV competitions expire after 24 hours and use polling rather than WebSockets. PDF/Excel exports contain only existing results. Curriculum remains AI-drafted until a Russian teacher reviews it.

## Initial implementation plan

Days 1–3 foundation/schema; 4–7 student curriculum and exercises; 8–9 teacher workflows; 10 assessments/admin; 11 competitions; 12 accessibility/mobile; 13 end-to-end QA; 14 live verification and handover.
