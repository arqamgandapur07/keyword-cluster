# Security notes

## Application controls

- Password-reset links are built only from `NEXT_PUBLIC_SITE_URL`, which must be an HTTPS origin in production. Client-submitted origins are ignored.
- Keyword research requires an authenticated Supabase user and is limited to 24 bounded batch requests per user per 15 minutes on each server instance. Each batch makes at most 10 upstream requests with concurrency limited to three, a 4.5-second timeout, individual-query caching, and explicit partial-failure reporting.
- Keyword request bodies are limited to 2 KB, cache entries are bounded, upstream calls have timeouts, and concurrency is limited.
- Project create/update requests are limited to 512 KB and validated for expected fields, types, string lengths, UUIDs, a 500-keyword maximum, content-plan metadata, group counts, and total grouped keywords.
- Supabase Row Level Security remains the final ownership boundary for stored projects.

The in-memory research limiter is a best-effort server-instance control. A durable, distributed rate limiter should replace it if the product grows beyond free-tier usage or faces coordinated abuse.

## Remaining dependency advisories

As of October 21, 2026, the application uses Next.js 16.4.2. Its bundled PostCSS is patched, and `npm audit --omit=dev` reports zero production vulnerabilities.

The full development-tree audit reports two moderate and seven high findings in the Tailwind CSS 3 and Next.js ESLint toolchains. npm's suggested resolutions require major Tailwind changes or an incompatible ESLint configuration downgrade. These packages process trusted project source during local development and builds; they are not shipped as application runtime dependencies and do not accept website-user input. Upgrade the build tooling separately after testing the Tailwind 4 migration and updated lint dependencies.
