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
