# Habitat backend

The backend is a Python HTTP service backed exclusively by Supabase-hosted PostgreSQL.
The migration is in `supabase/migrations/`.

## Run

```sh
cd backend/src
python3 sensor_store.py
```

The service serves `frontend/web/` and stores sensor history and application state in Supabase.

## API

- `GET /api/latest`
- `GET /api/status`
- `GET /api/readings`
- `POST /api/config`
- `POST /api/readings`