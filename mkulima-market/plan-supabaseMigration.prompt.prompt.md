# Plan: Migrate Mkulima Market to Supabase

## Summary

Consolidate the application onto one Supabase PostgreSQL database, remove SQLite and the ad hoc PostgreSQL compatibility adapter, and preserve the existing Express API and vanilla frontend. Deploy the same application to Vercel as the primary serverless target and Netlify as a second deployment, with identical environment variables and a shared Supabase database.

The existing local demo database and proposed UUID-based schema should not be used as sources of truth. A new integer-ID PostgreSQL schema should match the application's current API and frontend contracts; no frontend feature redesign is included unless a deployment change requires it.

## Recommended architecture

- **Database:** Supabase-hosted PostgreSQL via `pg` using `DATABASE_URL` or `SUPABASE_DB_URL`.
- **Application auth:** Keep the existing bcrypt sessions/JWT implementation; do not introduce Supabase Auth because it would require broad login/register/session changes.
- **Supabase storage:** Keep listing images in a PostgreSQL `BYTEA` column initially. This minimizes scope and avoids changing image APIs; move to Supabase Storage only as a separate future optimization.
- **Database initialization:** Replace runtime SQLite migrations with versioned SQL migrations in `supabase/migrations/`.
- **Runtime:** Keep Express and plain HTML/CSS/JS. Use one serverless adapter for Vercel and one catch-all function for Netlify.
- **Sessions:** Keep JWT/cookie authentication as the shared serverless-safe path; plan a Supabase or external shared session store only if true `express-session` state is needed later.
- **Search:** Replace SQLite FTS5 in the knowledge base with PostgreSQL `tsvector` full-text search and GIN indexes.

## Steps

### 1. Supabase and credential setup

1. Create a Supabase project and obtain the transaction-pooler PostgreSQL connection string (port `6543`) for serverless deployments.
2. Add deployment secrets outside git:
   - `DATABASE_URL` / `SUPABASE_DB_URL`
   - `SESSION_SECRET`
   - `JWT_SECRET`
   - `ADMIN_EMAIL`
   - `ADMIN_PASSWORD`
   - `GEMINI_API_KEY`
   - `GEMINI_MODEL`
   - optional rate-limit settings
3. Remove `SUPABASE_URL`, anon key, and service-role key from the application path unless a Supabase JS feature is intentionally added later.
4. Keep an empty production database: the implementation will not migrate the local SQLite file or copy personal data.

### 2. Replace database adapters

1. Rewrite `lib/db.js` as a PostgreSQL-only `pg.Pool` adapter.
2. Remove the SQLite fallback and `DB_PATH` behavior.
3. Require `DATABASE_URL` at startup in production and fail clearly when absent.
4. Translate insert operations so every insert that must return an ID uses `INSERT ... RETURNING id`.
5. Replace SQLite-specific upsert syntax:
   - `INSERT OR IGNORE` → PostgreSQL-safe `INSERT ... ON CONFLICT DO NOTHING`
   - `ON CONFLICT ... excluded` remains valid; normalize parameter names/behavior consistently
6. Replace SQLite date and time SQL across `server.js` and `lib/features.js` with PostgreSQL expressions (`CURRENT_DATE`, `CURRENT_TIMESTAMP`, `CURRENT_DATE - INTERVAL '7 days'`, `DATE(created_at)`, or application-prepared date strings).
7. Replace PostgreSQL `PRAGMA` and `ALTER TABLE` runtime checks with migration-driven schema initialization.

### 3. Add an authoritative migration

Create `supabase/migrations/` and a migration bootstrap script. The migration must cover:

- `users`, `listings`, `routes`
- `listing_images`, `listing_views`, `listing_votes`, `follows`, `ratings`
- `notifications`, `badge_requests`, `adverts`, `quote_requests`
- `kb_articles`
- all foreign keys, checks, unique constraints, indexes, and seed behavior

Use integer generated identities (`GENERATED ALWAYS AS IDENTITY` or `BIGSERINT`) to preserve existing API IDs and frontend assumptions. Translate `BLOB` to `BYTEA`. Add a GIN full-text index over `to_tsvector('english', coalesce(title,'') || ' ' || coalesce(body,'') || ' ' || coalesce(tags,''))`; use bilingual/fallback search that is suitable for English and Kiswahili rather than overclaiming language stemming support.

Do not use `docs/schema.sql` directly: it uses UUIDs and PostGIS types that do not match the live application contracts.

### 4. Refactor initialization and knowledge search

1. Remove `AUTOINCREMENT`, `PRAGMA`, WAL, and SQLite `ALTER TABLE` logic from `server.js`, `lib/features.js`, and `lib/kb.js`.
2. Make startup verify expected schema and run migrations only through an explicit migration command, not every serverless cold start.
3. Replace `CREATE VIRTUAL TABLE ... fts5`, triggers, `MATCH`, and `bm25()` with `tsvector` search and `ts_rank` in `lib/kb.js`.
4. Retain the existing article seed as an idempotent seed command; add it only when the article table is empty.

### 5. Vercel deployment

1. Correct `vercel.json` routing so `/api/*` and `/admin*` reach `api/index.js`, and static assets are served correctly.
2. Keep `api/index.js` as a single Express serverless wrapper, but make initialization once per warm instance and idempotent.
3. Ensure `server.js` does not listen or call `process.exit` in serverless mode.
4. Rework `api/health.js` to return actual database health and configured platform/database status rather than a hard-coded Supabase label.
5. Adjust `package.json` to remove `sqlite3`, add PostgreSQL migration scripts, and replace `vercel-build` with a real Vercel build or no-op as appropriate.
6. Verify static/PWA route handling, service-worker scope, CSP, and 404 behavior under Vercel rewrites.

### 6. Netlify deployment

1. Add `netlify.toml` with explicit static publishing and catch-all API redirects.
2. Add `netlify/functions/api.js` wrapping the exported Express app with `serverless-http`.
3. Redirect `/api/*` to the catch-all function while preserving route paths.
4. Redirect `/admin*` and the app shell/fallback routes to the same function or static host as intended.
5. Add a safe static build/publish directory containing only `index.html`, `admin.html`, `manifest.webmanifest`, `sw.js`, `css/`, `js/`, `partials/`, and `assets/`.
6. Never publish `.`; publishing the repository root would expose server and configuration files.

### 7. Tests and regression checks

1. Test against a disposable PostgreSQL database, preferably a separate Supabase project or local PostgreSQL container for CI; remove SQLite-specific test database setup.
2. Run migrations and seed in Playwright setup, then use `DB_PATH` nowhere.
3. Keep Playwright desktop/mobile coverage in `tests/e2e/`; fix or add assertions for PostgreSQL-only upsert/date/search behavior.
4. Run:
   - `npm install`
   - migration command
   - `npm test`
   - `npm run seed` against a throwaway database only
   - local Express health and login/listing/listing-image/API smoke tests
5. Add health checks that prove the Supabase connection (`SELECT 1`) and configured JWT/session secrets.
6. Review Vercel and Netlify previews for:
   - login persistence
   - listing CRUD and image upload
   - knowledge search
   - PWA install/update/offline shell
   - CSP and OSM tiles
   - no exposure of `.env`, source, database credentials, or `.db` files

## Relevant files

- `lib/db.js` — replace with PostgreSQL-only pool adapter.
- `server.js` — PostgreSQL startup, migrations, health, serverless listen behavior.
- `lib/features.js` — schema, upserts, dates, views/votes/follows/rating, bytea images.
- `lib/kb.js` — PostgreSQL full-text search and article CRUD.
- `lib/crud.js` — preserve API IDs and adapt any SQL assumptions.
- `lib/supabase.js` — either remove or turn into database configuration only; do not mix Supabase Auth unexpectedly.
- `docs/schema.sql` — replace or mark explicitly deprecated.
- `package.json` — remove SQLite dependency and define migration/build/test commands.
- `playwright.config.js` — migrate tests from SQLite to disposable PostgreSQL.
- `vercel.json`, `api/index.js`, `api/health.js` — Vercel routing and database health.
- `netlify.toml`, `netlify/functions/api.js` — Netlify static/function deployment.
- `.env.example`, `README.md` — documented Supabase and serverless setup; remove SQLite instructions.
- `render.yaml`, `Dockerfile`, `Procfile` — update or remove if no longer part of the chosen deployment strategy.

## Verification and release gates

1. No `sqlite3`, `mkulima.db`, `DB_PATH`, `PRAGMA`, FTS5, or `AUTOINCREMENT` remains in runtime code or deployment docs.
2. Supabase schema is migrated successfully from an empty database.
3. Playwright suite passes on disposable PostgreSQL on desktop and mobile.
4. Both platform preview deployments pass a shared smoke-test list.
5. Test-only/demo credentials are isolated and never treated as production accounts.
6. The final git diff contains no secrets, `.env` files, database files, or deployment credential output.

## Scope boundaries

- Included: database consolidation, serverless-safe database setup, Vercel and Netlify configuration, PWA-safe static delivery, PostgreSQL migration, and test suite adaptation.
- Excluded for now: moving images to Supabase Storage, migrating to Supabase Auth, implementing RLS for direct browser access, and changing marketplace features or UI behavior.
- Assumption: production uses the existing application auth model, with Supabase PostgreSQL as the database only.

## Decisions requested later

1. **Supabase pooler credentials:** use the transaction-pooler URL and keep the direct URL available for migrations.
2. **Test database:** a dedicated throwaway Supabase project or local PostgreSQL container. Supabase project separation is recommended over using production for tests.
3. **Demo data:** no demo seed in production unless you explicitly approve it; the current Playwright and local test environments can continue to receive disposable seeded data.
