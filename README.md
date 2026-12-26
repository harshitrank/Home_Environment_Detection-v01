# Habitat

Habitat is a local home environment monitoring project built around a static web frontend,
a Python Supabase backend, and an optional ESP32 sensor source.

## Project structure

```text
backend/
  src/
database/
docs/
frontend/
  web/
ml/
ppt/
```

## Run locally

No package installation or build step is required:

```sh
python3 backend/src/sensor_store.py
```

Open [http://127.0.0.1:5500](http://127.0.0.1:5500).

The backend serves the web application, exposes the `/api/*` endpoints, polls the configured
ESP32, and stores live sensor history and application state in Supabase PostgreSQL.

## Deploy to Vercel

The Vercel entrypoint is `api/index.py`. It adapts the existing HTTP handler to an ASGI
application and uses the same Supabase environment variables as local development. Configure
`DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` (or `SUPABASE_ANON_KEY`), and any
other values from `.env.example` in the Vercel project settings.

The ESP32 polling thread is intentionally started only by the local server. On Vercel, post
sensor readings to `/api/readings` from the device or run polling from a separate scheduled
worker; serverless function instances are not persistent processes.

## Supabase PostgreSQL

Copy `.env.example` to `.env` and replace the Supabase project URL, API keys, database password,
and hosted PostgreSQL connection URL.

Generate and apply the database migration:

```sh
python3 database/generate_supabase_migration.py
supabase login
supabase link --project-ref YOUR_PROJECT_REF
supabase db push
```


## Main pages

- Sign-in: `frontend/web/index.html`
- Home overview: `frontend/web/dashboard.html`
- Devices: `frontend/web/device-pairing.html`
- Analytics: `frontend/web/analytics.html`
- Schedules: `frontend/web/schedules.html`
- Suggestions: `frontend/web/suggestions.html`
- Wellness: `frontend/web/wellness.html`
- Settings: `frontend/web/settings.html`
- Administrator preview: `frontend/web/admin/`
