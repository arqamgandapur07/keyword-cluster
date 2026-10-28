# KeywordCluster

KeywordCluster is a Next.js SEO research workspace for collecting up to 500 genuine keyword suggestions, organizing them with provisional intent-based clustering, and saving editable content plans.

Research runs in bounded, incremental Google Autocomplete batches. “Multi-Country Research” balances requests across the eight supported country settings; it is not complete worldwide coverage. Autocomplete does not provide search volume, keyword difficulty, CPC, competition, or SERP-overlap data, so the application never fabricates those metrics or labels its clusters as SERP-verified.

## Local setup

1. Copy `.env.example` to `.env.local`.
2. Add your Supabase publishable key.
3. Run `supabase/migrations/001_initial_schema.sql` in the Supabase SQL editor.
4. Run `npm install`, then `npm run dev`.

See `SETUP.md` for Supabase authentication and Netlify configuration.

Live explorer data is sourced from Google Autocomplete. Search volume, CPC, keyword difficulty, competition, and SERP-overlap data are never fabricated.
