# KeywordCluster setup

## 1. Supabase environment

Create `.env.local` from `.env.example` and replace the placeholder:

```env
NEXT_PUBLIC_SUPABASE_URL=https://ecsuwfpttiufpwgwzbge.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your_actual_publishable_key
NEXT_PUBLIC_SITE_URL=http://localhost:3000
```

Find the key in Supabase under **Project Settings → API Keys**. Use the publishable/anon key only. Never use the database password or `service_role` key in this app.

## 2. Database and RLS

Open the Supabase SQL editor and run:

`supabase/migrations/001_initial_schema.sql`

This creates user profiles and project storage, enables Row Level Security, and restricts every record to its owning authenticated user.

## 3. Authentication URLs

In **Authentication → URL Configuration**:

- During local development, set Site URL to `http://localhost:3000`.
- Add `http://localhost:3000/auth/callback` as a redirect URL.
- After deployment, add `https://YOUR-NETLIFY-DOMAIN/auth/callback` and update the Site URL.

Email confirmation can stay enabled. Password resets return through `/auth/callback`.

## 4. Run locally

```bash
npm install
npm run dev
```

Visit `http://localhost:3000`.

## 5. Netlify

Connect the GitHub repository in Netlify. The included `netlify.toml` uses Node 22 and runs the production Next.js build. Add both Supabase environment variables in **Site configuration → Environment variables** before deploying.

No paid API is required. Live keyword suggestions use a conservative, cached server-side Google Autocomplete integration and may be unavailable due to provider policy, throttling, or network restrictions. CSV import remains available and the app never fabricates SEO metrics.

For Netlify, set `NEXT_PUBLIC_SITE_URL` to your final HTTPS site origin, such as `https://your-site.netlify.app`, without a path or trailing callback route. Add that same origin and its `/auth/callback` URL to Supabase Authentication URL Configuration.

See `SECURITY.md` for application controls and the intentionally deferred Next.js 15 dependency advisory.
