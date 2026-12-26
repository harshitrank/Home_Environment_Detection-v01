#!/usr/bin/env python3
"""Create or update the Habitat administrator in Supabase Auth."""

import json
import os
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import Request, urlopen
import psycopg


PROJECT_ROOT = Path(__file__).resolve().parents[1]


def load_environment():
    env_path = PROJECT_ROOT / ".env"
    if not env_path.exists():
        return
    for line in env_path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        os.environ.setdefault(key.strip(), value.strip())


def request(method, url, secret_key, payload=None):
    body = json.dumps(payload).encode() if payload is not None else None
    http_request = Request(
        url,
        data=body,
        method=method,
        headers={
            "apikey": secret_key,
            "Authorization": f"Bearer {secret_key}",
            "Content-Type": "application/json",
        },
    )
    with urlopen(http_request, timeout=20) as response:
        data = response.read()
        return json.loads(data) if data else {}


def main():
    load_environment()
    supabase_url = os.environ.get("SUPABASE_URL")
    secret_key = os.environ.get("SUPABASE_SECRET_KEY") or os.environ.get("SUPABASE_SERVICE_ROLE_KEY")
    email = os.environ.get("ADMIN_EMAIL", "Admin@gmail.com").strip().lower()
    password = os.environ.get("ADMIN_PASSWORD", "Admin@123")
    if not supabase_url or not secret_key:
        raise SystemExit("SUPABASE_URL and SUPABASE_SECRET_KEY are required")

    base = supabase_url.rstrip("/")
    query = urlencode({"per_page": "200", "page": "1"})
    listing = request("GET", f"{base}/auth/v1/admin/users?{query}", secret_key)
    users = listing.get("users", listing if isinstance(listing, list) else [])
    existing = next(
        (user for user in users if str(user.get("email", "")).lower() == email),
        None,
    )
    payload = {
        "email": email,
        "password": password,
        "email_confirm": True,
        "app_metadata": {"role": "admin"},
        "user_metadata": {"full_name": "Habitat Administrator"},
    }
    if existing:
        request("PUT", f"{base}/auth/v1/admin/users/{existing['id']}", secret_key, payload)
        admin_id = existing["id"]
        print(f"Updated Supabase administrator: {email}")
    else:
        created = request("POST", f"{base}/auth/v1/admin/users", secret_key, payload)
        admin_id = created.get("id")
        print(f"Created Supabase administrator: {email}")
    if admin_id:
        database_url = os.environ.get("DATABASE_URL") or os.environ.get("SUPABASE_DATABASE_URL")
        if database_url:
            with psycopg.connect(database_url, connect_timeout=20) as connection:
                connection.execute(
                    """
                    INSERT INTO public.users
                      (user_id, full_name, email, password_hash)
                    VALUES (%s, %s, %s, %s)
                    ON CONFLICT (user_id) DO UPDATE SET
                      full_name=excluded.full_name,
                      email=excluded.email
                    """,
                    (admin_id, "Habitat Administrator", email,
                     "!stored-by-supabase-auth!"),
                )


if __name__ == "__main__":
    main()
