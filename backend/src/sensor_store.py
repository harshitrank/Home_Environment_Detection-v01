#!/usr/bin/env python3
"""Serve Habitat and store live sensor history in Supabase PostgreSQL."""

from datetime import datetime, timedelta, timezone
import csv
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import ipaddress
import json
import math
import secrets
from http.cookies import SimpleCookie
from pathlib import Path
import re
import threading
import time
import os
from urllib.parse import urlsplit
from urllib.request import Request, urlopen

try:
    import psycopg
except ImportError:
    psycopg = None


PROJECT_ROOT = Path(__file__).resolve().parents[2]
ROOT = PROJECT_ROOT / "frontend" / "web"
RETENTION = timedelta(days=3)
POLL_INTERVAL = 2.5
DEVICE_SERIAL = "ESP32-local"
DEFAULT_ESP32_ORIGIN = "http://172.20.10.3"
DB_LOCK = threading.Lock()
ADMIN_SESSIONS = {}
TABLES_DIR = ROOT / "tables"
IDENTIFIER = re.compile(r"[A-Za-z_][A-Za-z0-9_]*\Z")
REFERENCE = re.compile(r"references\s+([A-Za-z_][A-Za-z0-9_]*)\.([A-Za-z_][A-Za-z0-9_]*)", re.I)
SQL_TYPES = {
    "TEXT": "TEXT", "INTEGER": "INTEGER", "DATETIME": "TEXT",
    "TIME": "TEXT", "BOOLEAN": "INTEGER", "DECIMAL": "REAL",
}

def load_environment_file():
    env_path = PROJECT_ROOT / ".env"
    if not env_path.exists():
        return
    for line in env_path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        os.environ.setdefault(key.strip(), value.strip())

load_environment_file()
SUPABASE_DATABASE_URL = os.environ.get("DATABASE_URL") or os.environ.get("SUPABASE_DATABASE_URL")
SUPABASE_LAST_ERROR = None
ESP32_POLLING_ENABLED = True


def validate_origin(value):
    if not isinstance(value, str) or not value:
        raise ValueError("Enter the ESP32 base URL")
    parsed = urlsplit(value)
    if parsed.scheme != "http" or parsed.username or parsed.password or parsed.path not in ("", "/") or parsed.query or parsed.fragment:
        raise ValueError("Use an HTTP base URL such as http://172.20.10.3")
    host = parsed.hostname
    try:
        address = ipaddress.ip_address(host or "")
    except ValueError as error:
        raise ValueError("Use a private IPv4/IPv6 address for the ESP32") from error
    if not (address.is_private or address.is_loopback or address.is_link_local):
        raise ValueError("ESP32 address must be on a private local network")
    _ = parsed.port
    return f"http://{parsed.netloc}"


def validate_sensor_payload(data):
    if not isinstance(data, dict):
        raise ValueError("Expected a JSON object")
    dht_error = data.get("dhtErr")
    if dht_error is None:
        dht_error = data.get("temp") is None or data.get("hum") is None
    if not isinstance(dht_error, bool):
        raise ValueError("Invalid sensor flags")

    def number(key, integer=False, optional=False):
        value = data.get(key)
        if optional and value is None:
            return None
        if isinstance(value, bool) or not isinstance(value, (int, float)) or not math.isfinite(value):
            raise ValueError(f"Invalid {key}")
        if integer and int(value) != value:
            raise ValueError(f"Invalid {key}")
        return int(value) if integer else float(value)

    if not isinstance(data.get("flame"), bool):
        raise ValueError("Invalid sensor flags")
    values = (
        number("air", True), number("gas", True), number("noise", True),
        number("temp", optional=dht_error) if not dht_error else None,
        number("hum", optional=dht_error) if not dht_error else None,
    )
    if any(value < 0 or value > 4095 for value in values[:3]):
        raise ValueError("ADC readings must be between 0 and 4095")
    if not dht_error and (values[3] < -50 or values[3] > 100 or values[4] < 0 or values[4] > 100):
        raise ValueError("Temperature or humidity is outside the supported range")
    return values + (int(data["flame"]), int(dht_error))


def sync_reading_to_supabase(device_serial, recorded_at, values):
    global SUPABASE_LAST_ERROR
    if not SUPABASE_DATABASE_URL or psycopg is None:
        return
    try:
        with psycopg.connect(SUPABASE_DATABASE_URL, connect_timeout=5) as connection:
            with connection.cursor() as cursor:
                cursor.execute(
                    """
                    INSERT INTO sensor_readings
                      (device_serial_number, recorded_at, air_adc, gas_adc, noise_adc,
                       temperature_c, humidity_percent, flame_detected, dht_error)
                    VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s)
                    ON CONFLICT (device_serial_number, recorded_at) DO NOTHING
                    """,
                    (
                        device_serial,
                        recorded_at,
                        values[0],
                        values[1],
                        values[2],
                        values[3],
                        values[4],
                        bool(values[5]),
                        bool(values[6]),
                    ),
                )
        SUPABASE_LAST_ERROR = None
    except Exception as error:
        message = str(error)[:300] or error.__class__.__name__
        if message != SUPABASE_LAST_ERROR:
            print(f"Supabase sync error: {message}")
        SUPABASE_LAST_ERROR = message


def save_sensor_payload(data):
    values = validate_sensor_payload(data)
    now = datetime.now(timezone.utc)
    sync_reading_to_supabase(
        DEVICE_SERIAL,
        now.isoformat(timespec="microseconds"),
        values,
    )
    return True


def quote_identifier(value):
    if not IDENTIFIER.fullmatch(value):
        raise ValueError(f"Invalid identifier: {value!r}")
    return f'"{value}"'


def load_table_schemas():
    with (TABLES_DIR / "index.csv").open(newline="", encoding="utf-8") as file:
        tables = list(csv.DictReader(file))
    if not tables:
        raise ValueError("tables/index.csv has no table definitions")
    schemas = {}
    for item in tables:
        name = item["table_name"].strip()
        file_name = item["file_name"].strip()
        quote_identifier(name)
        if Path(file_name).name != file_name or not file_name.endswith(".csv"):
            raise ValueError(f"Invalid schema file name: {file_name!r}")
        with (TABLES_DIR / file_name).open(newline="", encoding="utf-8") as file:
            rows = list(csv.DictReader(file))
        if not rows or any(row["table_name"].strip() != name for row in rows):
            raise ValueError(f"Invalid or empty table schema: {file_name}")
        if name in schemas:
            raise ValueError(f"Duplicate table definition: {name}")
        schemas[name] = rows
    return schemas


def create_table_statement(table_name, rows):
    columns, primary_keys, constraints = [], [], []
    for row in rows:
        column_name = row["column_name"].strip()
        quote_identifier(column_name)
        data_type = row["data_type"].strip().upper()
        if data_type not in SQL_TYPES:
            raise ValueError(f"Unsupported type {data_type!r} in {table_name}")
        keys = {part.strip().upper() for part in row["key"].split(",")}
        definition = f"{quote_identifier(column_name)} {SQL_TYPES[data_type]}"
        if row["required"].strip().lower() == "yes":
            definition += " NOT NULL"
        elif row["required"].strip().lower() != "no":
            raise ValueError(f"Invalid required value for {table_name}.{column_name}")
        if "UNIQUE" in keys:
            definition += " UNIQUE"
        columns.append(definition)
        if "PK" in keys:
            primary_keys.append(column_name)
        if "FK" in keys:
            match = REFERENCE.search(row["description"])
            if not match:
                raise ValueError(f"Missing foreign key target for {table_name}.{column_name}")
            target_table, target_column = match.groups()
            constraints.append(
                f"FOREIGN KEY ({quote_identifier(column_name)}) "
                f"REFERENCES {quote_identifier(target_table)}({quote_identifier(target_column)})"
            )
    if primary_keys:
        constraints.append("PRIMARY KEY (" + ", ".join(map(quote_identifier, primary_keys)) + ")")
    definitions = columns + constraints
    return f"CREATE TABLE IF NOT EXISTS {quote_identifier(table_name)} (" + ", ".join(definitions) + ")"


def admin_session_cookie(headers):
    cookie = SimpleCookie()
    cookie.load(headers.get("Cookie", ""))
    morsel = cookie.get("habitat_admin")
    if morsel is None:
        return None
    return morsel.value


def verify_supabase_admin(email, password):
    supabase_url = os.environ.get("SUPABASE_URL")
    publishable_key = (
        os.environ.get("SUPABASE_PUBLISHABLE_KEY")
        or os.environ.get("SUPABASE_ANON_KEY")
    )
    if not supabase_url or not publishable_key:
        raise ValueError("Supabase authentication is not configured")
    request = Request(
        f"{supabase_url.rstrip('/')}/auth/v1/token?grant_type=password",
        data=json.dumps({"email": email, "password": password}).encode(),
        headers={
            "apikey": publishable_key,
            "Authorization": f"Bearer {publishable_key}",
            "Content-Type": "application/json",
        },
        method="POST",
    )
    try:
        with urlopen(request, timeout=10) as response:
            payload = json.loads(response.read())
    except Exception as error:
        raise ValueError("Invalid administrator credentials") from error
    user = payload.get("user") or {}
    app_metadata = user.get("app_metadata") or {}
    user_metadata = user.get("user_metadata") or {}
    role = app_metadata.get("role") or user_metadata.get("role")
    if role != "admin":
        raise ValueError("This account does not have administrator access")
    return user


def ensure_supabase_user_record(user_id, name, email):
    if not SUPABASE_DATABASE_URL or psycopg is None:
        raise ValueError("Supabase database is not configured")
    with psycopg.connect(
        SUPABASE_DATABASE_URL,
        connect_timeout=10,
        options="-c statement_timeout=30000",
    ) as connection:
        connection.execute(
            """
            INSERT INTO public.users
              (user_id, full_name, email, password_hash)
            VALUES (%s, %s, %s, %s)
            ON CONFLICT (user_id) DO UPDATE SET
              full_name=excluded.full_name,
              email=excluded.email
            """,
            (str(user_id), name or "Habitat User", email,
             "!stored-by-supabase-auth!"),
        )


def register_supabase_user(name, email, password):
    supabase_url = os.environ.get("SUPABASE_URL")
    publishable_key = (
        os.environ.get("SUPABASE_PUBLISHABLE_KEY")
        or os.environ.get("SUPABASE_ANON_KEY")
    )
    secret_key = (
        os.environ.get("SUPABASE_SECRET_KEY")
        or os.environ.get("SUPABASE_SERVICE_ROLE_KEY")
    )
    if not supabase_url or not publishable_key:
        raise ValueError("Supabase authentication is not configured")
    if not secret_key:
        raise ValueError("Supabase secret key is required for account creation")
    request = Request(
        f"{supabase_url.rstrip('/')}/auth/v1/admin/users",
        data=json.dumps({
            "email": email,
            "password": password,
            "email_confirm": True,
            "app_metadata": {"role": "user"},
            "user_metadata": {"full_name": name},
        }).encode(),
        headers={
            "apikey": secret_key,
            "Authorization": f"Bearer {secret_key}",
            "Content-Type": "application/json",
        },
        method="POST",
    )
    try:
        with urlopen(request, timeout=15) as response:
            payload = json.loads(response.read())
    except Exception as error:
        try:
            return login_supabase_user(email, password)
        except Exception:
            raise ValueError("Could not create this Supabase account") from error
    user = payload.get("user") or payload
    user_id = user.get("id")
    if not user_id:
        raise ValueError("Supabase did not return an account ID")
    ensure_supabase_user_record(user_id, name, email)
    return user


def login_supabase_user(email, password):
    supabase_url = os.environ.get("SUPABASE_URL")
    publishable_key = (
        os.environ.get("SUPABASE_PUBLISHABLE_KEY")
        or os.environ.get("SUPABASE_ANON_KEY")
    )
    if not supabase_url or not publishable_key:
        raise ValueError("Supabase authentication is not configured")
    request = Request(
        f"{supabase_url.rstrip('/')}/auth/v1/token?grant_type=password",
        data=json.dumps({"email": email, "password": password}).encode(),
        headers={
            "apikey": publishable_key,
            "Authorization": f"Bearer {publishable_key}",
            "Content-Type": "application/json",
        },
        method="POST",
    )
    try:
        with urlopen(request, timeout=15) as response:
            payload = json.loads(response.read())
    except Exception as error:
        raise ValueError("Invalid email or password") from error
    user = payload.get("user") or {}
    user_id = user.get("id")
    if not user_id:
        raise ValueError("Supabase login did not return an account")
    metadata = user.get("user_metadata") or {}
    name = metadata.get("full_name") or email
    ensure_supabase_user_record(user_id, name, email)
    return user


def get_admin_live_data():
    global SUPABASE_LAST_ERROR
    if SUPABASE_DATABASE_URL and psycopg is not None:
        try:
            with psycopg.connect(
                SUPABASE_DATABASE_URL,
                connect_timeout=5,
                options="-c statement_timeout=10000",
            ) as connection:
                registered_users = connection.execute(
                    "SELECT count(*) FROM public.users"
                ).fetchone()[0]
                devices_count = connection.execute(
                    "SELECT count(*) FROM public.devices"
                ).fetchone()[0]
                reading_count = connection.execute(
                    "SELECT count(*) FROM public.sensor_readings"
                ).fetchone()[0]
                try:
                    homes_count = connection.execute(
                        "SELECT count(*) FROM public.homes"
                    ).fetchone()[0]
                except Exception:
                    connection.rollback()
                    homes_count = 0
                latest = connection.execute(
                    """
                    SELECT recorded_at, temperature_c, humidity_percent, air_adc,
                           gas_adc, noise_adc, flame_detected, dht_error
                    FROM public.sensor_readings
                    ORDER BY recorded_at DESC
                    LIMIT 1
                    """
                ).fetchone()
                users = connection.execute(
                    """
                    SELECT user_id, full_name, email
                    FROM public.users
                    ORDER BY full_name
                    LIMIT 20
                    """
                ).fetchall()
                try:
                    devices = connection.execute(
                        """
                        SELECT d.serial_number, d.device_name, d.model, d.status,
                               r.name AS room_name
                        FROM public.devices d
                        LEFT JOIN public.rooms r ON r.room_id = d.room_id
                        ORDER BY d.serial_number
                        LIMIT 50
                        """
                    ).fetchall()
                except Exception:
                    connection.rollback()
                    devices = connection.execute(
                        """
                        SELECT serial_number, device_name, model, status, NULL
                        FROM public.devices
                        ORDER BY serial_number
                        LIMIT 50
                        """
                    ).fetchall()
                latest_payload = None
                if latest:
                    latest_payload = dict(zip(
                        ("recordedAt", "temperature", "humidity", "air", "gas", "noise", "flame", "dhtError"),
                        latest,
                    ))
                    if isinstance(latest_payload["recordedAt"], datetime):
                        latest_payload["recordedAt"] = latest_payload["recordedAt"].isoformat()
                return {
                    "source": "supabase",
                    "registeredUsers": registered_users,
                    "homes": homes_count,
                    "connectedDevices": devices_count,
                    "readingCount": reading_count,
                    "latest": latest_payload,
                    "users": [dict(zip(("id", "name", "email"), row)) for row in users],
                    "devices": [dict(zip(
                        ("serialNumber", "name", "model", "status", "room"),
                        row,
                    )) for row in devices],
                }
        except Exception as error:
            SUPABASE_LAST_ERROR = str(error)[:300]

    return {
        "source": "supabase",
        "error": SUPABASE_LAST_ERROR or "Supabase admin data unavailable",
        "registeredUsers": 0,
        "homes": 0,
        "connectedDevices": 0,
        "readingCount": 0,
        "latest": None,
        "users": [],
        "devices": [],
    }


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        self.send_header(
            "Content-Security-Policy",
            "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; "
            "img-src 'self' data:; connect-src 'self'; font-src 'self'; object-src 'none'; "
            "base-uri 'self'; frame-ancestors 'none'; form-action 'self'",
        )
        origin = self.headers.get("Origin", "")
        parsed_origin = urlsplit(origin)
        if parsed_origin.scheme in {"http", "https"} and parsed_origin.hostname in {"localhost", "127.0.0.1", "::1"}:
            self.send_header("Access-Control-Allow-Origin", origin)
            self.send_header("Vary", "Origin")
            self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
            self.send_header("Access-Control-Allow-Headers", "Content-Type")
        super().end_headers()

    def send_json(self, status, payload):
        encoded = json.dumps(payload, allow_nan=False).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(encoded)))
        self.end_headers()
        self.wfile.write(encoded)

    def do_GET(self):
        global SUPABASE_LAST_ERROR
        if self.path.split("?", 1)[0].startswith("/admin/") or self.path.split("?", 1)[0] == "/admin":
            token = admin_session_cookie(self.headers)
            if not token or token not in ADMIN_SESSIONS:
                self.send_response(302)
                self.send_header("Location", "/index.html")
                self.send_header("Cache-Control", "no-store")
                self.end_headers()
                return
        if self.path.split("?", 1)[0] == "/api/admin/live":
            token = admin_session_cookie(self.headers)
            if not token or token not in ADMIN_SESSIONS:
                return self.send_json(401, {"error": "Administrator login required"})
            return self.send_json(200, get_admin_live_data())
        if self.path.split("?", 1)[0] == "/api/app-state":
            try:
                if SUPABASE_DATABASE_URL and psycopg is not None:
                    with psycopg.connect(
                        SUPABASE_DATABASE_URL,
                        connect_timeout=5,
                        options="-c statement_timeout=10000",
                    ) as connection:
                        connection.execute(
                            """
                            CREATE TABLE IF NOT EXISTS public.app_state (
                              home_id TEXT NOT NULL,
                              key_name TEXT NOT NULL,
                              value_json JSONB NOT NULL,
                              updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
                              PRIMARY KEY (home_id, key_name)
                            )
                            """
                        )
                        rows = connection.execute(
                            """
                            SELECT key_name, value_json
                            FROM public.app_state
                            WHERE home_id = 'local-home'
                            """
                        ).fetchall()
                    return self.send_json(200, {
                        "source": "supabase",
                        "state": {row[0]: row[1] for row in rows},
                    })
            except Exception as error:
                SUPABASE_LAST_ERROR = str(error)[:300]
                return self.send_json(503, {"error": "Supabase app-state unavailable"})
            return self.send_json(503, {"error": "Supabase app-state is not configured"})
        if self.path.split("?", 1)[0] == "/api/suggestions/saved":
            user_id = self.headers.get("X-Habitat-User-Id", "local-owner").strip() or "local-owner"
            if not SUPABASE_DATABASE_URL or psycopg is None:
                return self.send_json(503, {"error": "Supabase suggestion storage is not configured"})
            try:
                with psycopg.connect(
                    SUPABASE_DATABASE_URL,
                    connect_timeout=5,
                    options="-c statement_timeout=10000",
                ) as connection:
                    connection.execute(
                        """
                        INSERT INTO public.suggestions
                          (suggestion_id, title, category, recommended_room, tag, description)
                        VALUES
                          ('snake-plant', 'Snake plant', 'Living', 'Living room', 'LOW MAINTENANCE', 'A resilient favorite that thrives in indirect light.'),
                          ('parlor-palm', 'Parlor palm', 'Bedroom', 'Bedroom', 'PET FRIENDLY', 'A gentle green plant that is happy in lower light.'),
                          ('golden-pothos', 'Golden pothos', 'Kitchen', 'Kitchen', 'BRIGHT SPOT', 'A trailing plant that brings a lively green accent.')
                        ON CONFLICT (suggestion_id) DO UPDATE SET
                          title=excluded.title,
                          category=excluded.category,
                          recommended_room=excluded.recommended_room,
                          tag=excluded.tag,
                          description=excluded.description
                        """
                    )
                    rows = connection.execute(
                        "SELECT suggestion_id FROM public.saved_suggestions WHERE user_id = %s",
                        (user_id,),
                    ).fetchall()
                return self.send_json(200, {"suggestionIds": [row[0] for row in rows]})
            except Exception as error:
                return self.send_json(503, {"error": str(error)[:300]})
        if self.path.split("?", 1)[0] == "/api/wellness/checkin":
            user_id = self.headers.get("X-Habitat-User-Id", "local-owner").strip() or "local-owner"
            if not SUPABASE_DATABASE_URL or psycopg is None:
                return self.send_json(503, {"error": "Supabase wellness storage is not configured"})
            try:
                with psycopg.connect(
                    SUPABASE_DATABASE_URL,
                    connect_timeout=5,
                    options="-c statement_timeout=10000",
                ) as connection:
                    row = connection.execute(
                        "SELECT mood FROM public.wellness_checkins WHERE user_id = %s",
                        (user_id,),
                    ).fetchone()
                return self.send_json(200, {"mood": row[0] if row else None})
            except Exception as error:
                return self.send_json(503, {"error": str(error)[:300]})
        if self.path.split("?", 1)[0] == "/api/schedules/live":
            if not SUPABASE_DATABASE_URL or psycopg is None:
                return self.send_json(503, {"error": "Supabase database is not configured"})
            try:
                with psycopg.connect(
                    SUPABASE_DATABASE_URL,
                    connect_timeout=5,
                    options="-c statement_timeout=10000",
                ) as connection:
                    row = connection.execute(
                        """
                        SELECT recorded_at, temperature_c, humidity_percent,
                               air_adc, gas_adc, noise_adc, flame_detected
                        FROM public.sensor_readings
                        ORDER BY recorded_at DESC
                        LIMIT 1
                        """
                    ).fetchone()
                recorded_at = row[0].isoformat() if row and hasattr(row[0], "isoformat") else (row[0] if row else None)
                payload = {
                    "recordedAt": recorded_at,
                    "temperature": row[1] if row else None,
                    "humidity": row[2] if row else None,
                    "air": row[3] if row else None,
                    "gas": row[4] if row else None,
                    "noise": row[5] if row else None,
                    "flame": bool(row[6]) if row else None,
                }
                return self.send_json(200, payload)
            except Exception as error:
                return self.send_json(503, {"error": str(error)[:300]})
        if self.path.split("?", 1)[0] == "/api/schedules":
            try:
                if SUPABASE_DATABASE_URL and psycopg is not None:
                    with psycopg.connect(
                        SUPABASE_DATABASE_URL,
                        connect_timeout=5,
                        options="-c statement_timeout=10000",
                    ) as connection:
                        rows = connection.execute(
                            """
                            SELECT schedule_id, name, category, description,
                                   recurrence, scheduled_time, enabled
                            FROM public.schedules
                            WHERE home_id = 'local-home'
                            ORDER BY scheduled_time NULLS LAST, name
                            """
                        ).fetchall()
                    schedules = []
                    for row in rows:
                        scheduled_time = row[5]
                        if hasattr(scheduled_time, "isoformat"):
                            scheduled_time = scheduled_time.isoformat(timespec="minutes")
                        schedules.append({
                            "id": row[0],
                            "name": row[1],
                            "category": row[2],
                            "description": row[3],
                            "recurrence": row[4],
                            "time": scheduled_time or "",
                            "enabled": bool(row[6]),
                        })
                    return self.send_json(200, {"schedules": schedules, "source": "supabase"})
            except Exception as error:
                SUPABASE_LAST_ERROR = str(error)[:300]
                return self.send_json(503, {"error": "Supabase schedules unavailable"})
            return self.send_json(503, {"error": "Supabase schedules are not configured"})
        if self.path == "/api/latest":
            if not SUPABASE_DATABASE_URL or psycopg is None:
                return self.send_json(503, {"error": "Supabase database is not configured"})
            try:
                with psycopg.connect(
                    SUPABASE_DATABASE_URL,
                    connect_timeout=5,
                    options="-c statement_timeout=10000",
                ) as connection:
                    row = connection.execute(
                        """
                        SELECT recorded_at, air_adc, gas_adc, noise_adc,
                               temperature_c, humidity_percent, flame_detected, dht_error
                        FROM public.sensor_readings
                        ORDER BY recorded_at DESC
                        LIMIT 1
                        """
                    ).fetchone()
            except Exception as error:
                return self.send_json(503, {"error": str(error)[:300]})
            if not row:
                return self.send_json(503, {"error": "Waiting for the first ESP32 reading"})
            recorded_at = row[0].isoformat() if hasattr(row[0], "isoformat") else str(row[0])
            return self.send_json(200, {
                "recordedAt": recorded_at,
                "air": row[1], "gas": row[2], "noise": row[3],
                "temp": row[4], "hum": row[5],
                "dhtErr": bool(row[7]), "flame": bool(row[6]),
                "airAlert": False, "gasAlert": False, "noiseAlert": False,
                "tempAlert": False, "humidityAlert": False, "anyAlert": False,
            })
        if self.path == "/api/status":
            source = {"enabled": ESP32_POLLING_ENABLED, "endpoint_url": os.environ.get("ESP32_ORIGIN", DEFAULT_ESP32_ORIGIN)}
            sample_count = 0
            latest_at = None
            if SUPABASE_DATABASE_URL and psycopg is not None:
                try:
                    with psycopg.connect(
                        SUPABASE_DATABASE_URL,
                        connect_timeout=5,
                        options="-c statement_timeout=10000",
                    ) as connection:
                        totals = connection.execute(
                            "SELECT COUNT(*), MAX(recorded_at) FROM public.sensor_readings"
                        ).fetchone()
                        sample_count = totals[0]
                        latest_at = totals[1].isoformat() if totals[1] and hasattr(totals[1], "isoformat") else totals[1]
                except Exception as error:
                    SUPABASE_LAST_ERROR = str(error)[:300]
            origin = os.environ.get("ESP32_ORIGIN", DEFAULT_ESP32_ORIGIN)
            return self.send_json(200, {
                "enabled": bool(source["enabled"]),
                "origin": origin,
                "lastPolledAt": latest_at,
                "lastError": SUPABASE_LAST_ERROR,
                "sampleCount": sample_count,
                "latestReadingAt": latest_at,
                "supabaseConfigured": bool(SUPABASE_DATABASE_URL),
                "supabaseLastError": SUPABASE_LAST_ERROR,
            })
        if self.path == "/api/readings":
            now = datetime.now(timezone.utc)
            cutoff = (now - RETENTION).isoformat(timespec="seconds")
            if not SUPABASE_DATABASE_URL or psycopg is None:
                return self.send_json(503, {"error": "Supabase database is not configured"})
            try:
                cutoff_value = datetime.fromisoformat(cutoff)
                with psycopg.connect(
                    SUPABASE_DATABASE_URL,
                    connect_timeout=5,
                    options="-c statement_timeout=10000",
                ) as connection:
                    total = connection.execute(
                        "SELECT COUNT(*) FROM public.sensor_readings WHERE recorded_at >= %s",
                        (cutoff_value,),
                    ).fetchone()[0]
                    rows = connection.execute(
                        """
                        SELECT device_serial_number, recorded_at, air_adc, gas_adc, noise_adc,
                               temperature_c, humidity_percent, flame_detected, dht_error
                        FROM public.sensor_readings
                        WHERE recorded_at >= %s
                        ORDER BY recorded_at ASC
                        LIMIT 2000
                        """,
                        (cutoff_value,),
                    ).fetchall()
                    recent = connection.execute(
                        """
                        SELECT device_serial_number, recorded_at, air_adc, gas_adc, noise_adc,
                               temperature_c, humidity_percent, flame_detected, dht_error
                        FROM public.sensor_readings
                        WHERE recorded_at >= %s
                        ORDER BY recorded_at DESC
                        LIMIT 20
                        """,
                        (cutoff_value,),
                    ).fetchall()
                columns = (
                    "device_serial_number", "recorded_at", "air_adc", "gas_adc",
                    "noise_adc", "temperature_c", "humidity_percent",
                    "flame_detected", "dht_error",
                )
                def serialize(rows):
                    output = []
                    for row in rows:
                        item = dict(zip(columns, row))
                        if hasattr(item["recorded_at"], "isoformat"):
                            item["recorded_at"] = item["recorded_at"].isoformat()
                        output.append(item)
                    return output
                return self.send_json(200, {
                    "retentionHours": 72,
                    "totalCount": total,
                    "readings": serialize(rows),
                    "recentReadings": serialize(recent),
                })
            except Exception as error:
                return self.send_json(503, {"error": str(error)[:300]})
        return super().do_GET()

    def do_OPTIONS(self):
        if self.path not in {"/api/readings", "/api/config", "/api/status", "/api/latest", "/api/admin/login", "/api/admin/logout", "/api/users/register", "/api/users/login", "/api/schedules", "/api/app-state", "/api/wellness/checkin", "/api/suggestions/saved"}:
            return self.send_json(404, {"error": "Not found"})
        self.send_response(204)
        self.end_headers()

    def do_POST(self):
        if self.path not in {"/api/readings", "/api/config", "/api/admin/login", "/api/admin/logout", "/api/users/register", "/api/users/login", "/api/schedules", "/api/app-state", "/api/wellness/checkin", "/api/suggestions/saved"}:
            return self.send_json(404, {"error": "Not found"})
        try:
            length = int(self.headers.get("Content-Length", "0"))
            if not 1 <= length <= 4096:
                raise ValueError("Invalid request size")
            data = json.loads(self.rfile.read(length))
            if not isinstance(data, dict):
                raise ValueError("Expected a JSON object")
            if self.path == "/api/suggestions/saved":
                suggestion_id = str(data.get("suggestionId") or "").strip()
                saved = bool(data.get("saved", False))
                user_id = str(data.get("userId") or "local-owner").strip() or "local-owner"
                if not suggestion_id:
                    raise ValueError("Suggestion ID is required")
                catalog = {
                    "snake-plant": ("Snake plant", "Living", "Living room", "LOW MAINTENANCE", "A resilient favorite that thrives in indirect light."),
                    "parlor-palm": ("Parlor palm", "Bedroom", "Bedroom", "PET FRIENDLY", "A gentle green plant that is happy in lower light."),
                    "golden-pothos": ("Golden pothos", "Kitchen", "Kitchen", "BRIGHT SPOT", "A trailing plant that brings a lively green accent."),
                }
                if suggestion_id not in catalog:
                    raise ValueError("Unknown suggestion")
                title, category, room, tag, description = catalog[suggestion_id]
                if user_id != "local-owner":
                    ensure_supabase_user_record(
                        user_id,
                        str(data.get("name") or "Habitat User"),
                        str(data.get("email") or f"{user_id}@habitat.invalid"),
                    )
                with psycopg.connect(
                    SUPABASE_DATABASE_URL,
                    connect_timeout=10,
                    options="-c statement_timeout=30000",
                ) as connection:
                    connection.execute(
                        """
                        INSERT INTO public.suggestions
                          (suggestion_id, title, category, recommended_room, tag, description)
                        VALUES (%s, %s, %s, %s, %s, %s)
                        ON CONFLICT (suggestion_id) DO UPDATE SET
                          title=excluded.title,
                          category=excluded.category,
                          recommended_room=excluded.recommended_room,
                          tag=excluded.tag,
                          description=excluded.description
                        """,
                        (suggestion_id, title, category, room, tag, description),
                    )
                    if saved:
                        connection.execute(
                            """
                            INSERT INTO public.saved_suggestions (user_id, suggestion_id)
                            VALUES (%s, %s)
                            ON CONFLICT (user_id, suggestion_id) DO NOTHING
                            """,
                            (user_id, suggestion_id),
                        )
                    else:
                        connection.execute(
                            "DELETE FROM public.saved_suggestions WHERE user_id = %s AND suggestion_id = %s",
                            (user_id, suggestion_id),
                        )
                return self.send_json(200, {"saved": saved, "suggestionId": suggestion_id})
            if self.path == "/api/wellness/checkin":
                mood = str(data.get("mood") or "").strip()
                user_id = str(data.get("userId") or "local-owner").strip() or "local-owner"
                if mood not in {"Low", "Tense", "Okay", "Good", "Great"}:
                    raise ValueError("Choose a valid mood")
                if user_id != "local-owner":
                    ensure_supabase_user_record(
                        user_id,
                        str(data.get("name") or "Habitat User"),
                        str(data.get("email") or f"{user_id}@habitat.invalid"),
                    )
                if not SUPABASE_DATABASE_URL or psycopg is None:
                    raise ValueError("Supabase wellness storage is not configured")
                with psycopg.connect(
                    SUPABASE_DATABASE_URL,
                    connect_timeout=10,
                    options="-c statement_timeout=30000",
                ) as connection:
                    connection.execute(
                        """
                        INSERT INTO public.wellness_checkins (user_id, mood)
                        VALUES (%s, %s)
                        ON CONFLICT (user_id) DO UPDATE SET mood=excluded.mood
                        """,
                        (user_id, mood),
                    )
                return self.send_json(200, {"saved": True, "mood": mood})
            if self.path == "/api/users/register":
                name = str(data.get("name") or "").strip()
                email = str(data.get("email") or "").strip().lower()
                password = str(data.get("password") or "")
                if not name or not email or len(password) < 6:
                    raise ValueError("Enter a name, email, and password of at least 6 characters")
                user = register_supabase_user(name, email, password)
                return self.send_json(201, {
                    "registered": True,
                    "email": email,
                    "userId": user.get("id"),
                })
            if self.path == "/api/users/login":
                email = str(data.get("email") or "").strip().lower()
                password = str(data.get("password") or "")
                if not email or not password:
                    raise ValueError("Enter your email and password")
                user = login_supabase_user(email, password)
                metadata = user.get("user_metadata") or {}
                return self.send_json(200, {
                    "authenticated": True,
                    "email": email,
                    "name": metadata.get("full_name") or "Habitat User",
                    "userId": user.get("id"),
                })
            if self.path == "/api/app-state":
                key_name = str(data.get("key") or "").strip()
                value = data.get("value")
                if not key_name:
                    raise ValueError("App-state key is required")
                encoded_value = json.dumps(value, ensure_ascii=False)
                if SUPABASE_DATABASE_URL and psycopg is not None:
                    try:
                        with psycopg.connect(
                            SUPABASE_DATABASE_URL,
                            connect_timeout=5,
                            options="-c statement_timeout=10000",
                        ) as connection:
                            connection.execute(
                                """
                                CREATE TABLE IF NOT EXISTS public.app_state (
                                  home_id TEXT NOT NULL,
                                  key_name TEXT NOT NULL,
                                  value_json JSONB NOT NULL,
                                  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
                                  PRIMARY KEY (home_id, key_name)
                                )
                                """,
                            )
                            connection.execute(
                                """
                                INSERT INTO public.app_state
                                  (home_id, key_name, value_json, updated_at)
                                VALUES ('local-home', %s, %s::jsonb, now())
                                ON CONFLICT (home_id, key_name) DO UPDATE SET
                                  value_json=excluded.value_json,
                                  updated_at=excluded.updated_at
                                """,
                                (key_name, encoded_value),
                            )
                    except Exception as error:
                        SUPABASE_LAST_ERROR = str(error)[:300]
                return self.send_json(200, {"saved": True, "key": key_name})
            if self.path == "/api/schedules":
                schedule_id = str(data.get("id") or "").strip()
                name = str(data.get("name") or "").strip()
                category = str(data.get("category") or "").strip()
                recurrence = str(data.get("recurrence") or "").strip()
                description = str(data.get("description") or "").strip()
                enabled = bool(data.get("enabled", True))
                time_text = str(data.get("time") or "").strip()
                if not schedule_id or not name or not category or not recurrence:
                    raise ValueError("Schedule ID, name, category, and recurrence are required")
                scheduled_time = None
                if time_text:
                    match = re.match(r"^(\d{1,2}):(\d{2})(?:\s*([AP]M))?$", time_text, re.I)
                    if match:
                        hour = int(match[1])
                        minute = int(match[2])
                        meridiem = (match[3] or "").upper()
                        if meridiem:
                            hour = hour % 12 + (12 if meridiem == "PM" else 0)
                        scheduled_time = f"{hour:02d}:{minute:02d}:00"

                if SUPABASE_DATABASE_URL and psycopg is not None:
                    try:
                        with psycopg.connect(
                            SUPABASE_DATABASE_URL,
                            connect_timeout=5,
                            options="-c statement_timeout=10000",
                        ) as connection:
                            connection.execute(
                                """
                                INSERT INTO public.schedules
                                  (schedule_id, home_id, name, category, description,
                                   recurrence, scheduled_time, enabled)
                                VALUES (%s, 'local-home', %s, %s, %s, %s, %s, %s)
                                ON CONFLICT(schedule_id) DO UPDATE SET
                                  name=excluded.name,
                                  category=excluded.category,
                                  description=excluded.description,
                                  recurrence=excluded.recurrence,
                                  scheduled_time=excluded.scheduled_time,
                                  enabled=excluded.enabled
                                """,
                                (schedule_id, name, category, description,
                                 recurrence, scheduled_time, enabled),
                            )
                    except Exception as error:
                        SUPABASE_LAST_ERROR = str(error)[:300]
                return self.send_json(200, {"saved": True, "id": schedule_id})
            if self.path == "/api/admin/logout":
                token = admin_session_cookie(self.headers)
                if token:
                    ADMIN_SESSIONS.pop(token, None)
                cookie = SimpleCookie()
                cookie["habitat_admin"] = ""
                cookie["habitat_admin"]["path"] = "/"
                cookie["habitat_admin"]["httponly"] = True
                cookie["habitat_admin"]["max-age"] = 0
                encoded = json.dumps({"loggedOut": True}).encode()
                self.send_response(200)
                self.send_header("Set-Cookie", cookie.output(header="").strip())
                self.send_header("Content-Type", "application/json; charset=utf-8")
                self.send_header("Content-Length", str(len(encoded)))
                self.end_headers()
                self.wfile.write(encoded)
                return
            if self.path == "/api/admin/login":
                email = str(data.get("email") or "").strip().lower()
                password = str(data.get("password") or "")
                user = verify_supabase_admin(email, password)
                token = secrets.token_urlsafe(32)
                ADMIN_SESSIONS[token] = user
                cookie = SimpleCookie()
                cookie["habitat_admin"] = token
                cookie["habitat_admin"]["path"] = "/"
                cookie["habitat_admin"]["httponly"] = True
                cookie["habitat_admin"]["samesite"] = "Lax"
                cookie["habitat_admin"]["max-age"] = 28800
                encoded = json.dumps({"authenticated": True, "email": email}).encode()
                self.send_response(200)
                self.send_header("Set-Cookie", cookie.output(header="").strip())
                self.send_header("Content-Type", "application/json; charset=utf-8")
                self.send_header("Content-Length", str(len(encoded)))
                self.end_headers()
                self.wfile.write(encoded)
                return
            if self.path == "/api/config":
                global ESP32_POLLING_ENABLED
                origin = data.get("origin", "")
                if not isinstance(origin, str):
                    raise ValueError("ESP32 origin must be text")
                enabled = bool(origin)
                ESP32_POLLING_ENABLED = enabled
                normalized = validate_origin(origin) if enabled else DEFAULT_ESP32_ORIGIN
                os.environ["ESP32_ORIGIN"] = normalized
                return self.send_json(200, {"configured": enabled, "origin": normalized})
            stored = save_sensor_payload(data)
            return self.send_json(201 if stored else 202, {"stored": stored})
        except (ValueError, TypeError, json.JSONDecodeError) as error:
            return self.send_json(400, {"error": str(error)})

    def log_message(self, fmt, *args):
        if self.path.startswith("/api/"):
            super().log_message(fmt, *args)


def poll_sensor_source():
    global SUPABASE_LAST_ERROR
    while True:
        started = time.monotonic()
        try:
            if ESP32_POLLING_ENABLED:
                endpoint = f"{validate_origin(os.environ.get('ESP32_ORIGIN', DEFAULT_ESP32_ORIGIN))}/data"
                with urlopen(endpoint, timeout=3) as response:
                    payload = json.loads(response.read())
                save_sensor_payload(payload)
        except Exception as error:
            message = str(error)[:300] or error.__class__.__name__
            if SUPABASE_LAST_ERROR != message:
                print(f"ESP32 polling error: {message}")
            SUPABASE_LAST_ERROR = message
        time.sleep(max(0, POLL_INTERVAL - (time.monotonic() - started)))


if __name__ == "__main__":
    threading.Thread(target=poll_sensor_source, daemon=True).start()
    server = ThreadingHTTPServer(("127.0.0.1", 5500), Handler)
    print(f"Habitat server: http://127.0.0.1:5500 (Supabase PostgreSQL)")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nHabitat server stopped.")
