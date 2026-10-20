# Security notes

## Application controls

- Password-reset links are built only from `NEXT_PUBLIC_SITE_URL`, which must be an HTTPS origin in production. Client-submitted origins are ignored.
- Keyword research requires an authenticated Supabase user and is limited to 10 research requests per user per 15 minutes on each server instance. A–Z expansion remains available within one research request.
- Keyword request bodies are limited to 2 KB, cache entries are bounded, upstream calls have timeouts, and concurrency is limited.
- Project create/update requests are limited to 512 KB and validated for expected fields, types, string lengths, UUIDs, keyword counts, group counts, and total grouped keywords.
- Supabase Row Level Security remains the final ownership boundary for stored projects.

The in-memory research limiter is a best-effort server-instance control. A durable, distributed rate limiter should replace it if the product grows beyond free-tier usage or faces coordinated abuse.

## Remaining dependency advisories

As of October 21, 2026, `npm audit --omit=dev` reports PostCSS advisories in the copy bundled inside Next.js 15.5.28. npm recommends a forced major upgrade to Next.js 16.4.2. This project intentionally remains on Next.js 15 for now to avoid an unplanned breaking framework upgrade.

Impact is reduced because application users do not submit CSS or source maps for server-side processing. The vulnerable dependency still remains in the production tree and should be removed through a planned Next.js 16 upgrade, followed by full authentication, middleware, API, build, and Netlify regression testing.
