# KeywordCluster

KeywordCluster is a Next.js SEO research workspace for collecting genuine keyword suggestions, organizing them by search intent, and saving content plans.

## Local setup

1. Copy `.env.example` to `.env.local`.
2. Add your Supabase publishable key.
3. Run `supabase/migrations/001_initial_schema.sql` in the Supabase SQL editor.
4. Run `npm install`, then `npm run dev`.

See `SETUP.md` for Supabase authentication and Netlify configuration.

Live explorer data is sourced from Google Autocomplete. Search volume, CPC, keyword difficulty, competition, and SERP-overlap data are never fabricated.
