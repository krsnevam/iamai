# Frontier Path frontend

Next.js 16 (App Router). Every screen is a client component that talks to the FastAPI backend
through `/api/*`, which `next.config.ts` proxies to `FP_API_URL` (default `http://127.0.0.1:8000`).

See the README at the repository root for how to run the whole app.

- `app/` — routes. Each route has a small server `page.tsx` and a client `*View.tsx`.
- `components/` — shared UI: lab panel, tutor panel, starter projects, basic elements.
- `lib/` — API client (`useApi`), the learner profile context, shared types.
- `app/globals.css` — the whole design system: tokens, type scale, components.
