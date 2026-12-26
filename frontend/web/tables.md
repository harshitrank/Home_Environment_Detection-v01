# Habitat database tables and SQL queries

This document defines a proposed **SQLite** database for Habitat. The static front-end preview does not connect to the database or an API. Use the local initializer to create an empty SQLite database from the CSV schemas. SQL examples below use SQLite syntax and parameter placeholders such as `?`.

Enable foreign-key checks on every database connection before using the schema:

```sql
PRAGMA foreign_keys = ON;
```

## Data model

```text
users ──< home_members >── homes ──< rooms ──< devices ──< sensor_readings
  │                           │          │          ├──< schedules
  │                           │          ├──< actuators
  ├──< user_preferences       │          │          └──< alerts
  ├──< saved_suggestions >── suggestions │
  ├──< wellness_checkins      └──────────┴──< activity_events
  └──< activity_events
```

A user may belong to multiple homes. Each home has rooms; each device belongs to a room. Readings are timestamped records from devices. Timestamps are stored as UTC text and converted to the home's timezone for display.

## Table catalog

| Table | Fields and purpose |
| --- | --- |
| `users` | `id`, `name`, `email`, `password_hash`, `created_at`, `updated_at`. Homeowner account and profile. Store only a strong password hash. |
| `homes` | `id`, `name`, `timezone`, `location_label`, `created_at`. A monitored home. |
| `home_members` | `home_id`, `user_id`, `role`, `joined_at`. Home/user membership and access role. |
| `rooms` | `id`, `home_id`, `name`, `room_type`, `created_at`. Examples: living room, bedroom, kitchen. |
| `devices` | `id`, `room_id`, `name`, `model`, `serial_number`, `status`, `battery_percent`, `last_seen_at`, `created_at`, `updated_at`. IoT sensor inventory. |
| `sensor_readings` | `id`, `device_id`, `recorded_at`, `aqi`, `pm1_ug_m3`, `pm25_ug_m3`, `pm10_ug_m3`, `temperature_c`, `humidity_rh`, `co2_ppm`, `voc_index`, `nox_index`, `smoke_adc`, `smoke_detected`, `noise_rms`, `noise_db_a`, `quality_flag`, `received_at`. One row per device sample; unsupported or unavailable measurements may be `NULL`. |
| `actuators` | `id`, `room_id`, `name`, `actuator_type`, `status`, `last_activated_at`, `created_at`, `updated_at`. Registers an output such as a buzzer. The ESP32 must operate urgent local alarms even when the database/network is unavailable. |
| `schedules` | `id`, `home_id`, `room_id`, `name`, `routine_type`, `enabled`, `condition_metric`, `condition_operator`, `threshold`, `action_type`, `action_config`, `days_of_week`, `local_time`, `timezone`, `created_at`, `updated_at`. Routine or reminder settings. JSON fields are text. |
| `alerts` | `id`, `home_id`, `device_id`, `reading_id`, `metric`, `severity`, `message`, `status`, `created_at`, `resolved_at`. Environmental or device alerts. |
| `user_preferences` | `user_id`, `preference_key`, `value`, `updated_at`. JSON preference values stored as text. |
| `suggestions` | `id`, `title`, `description`, `room_type`, `category`, `created_at`. Suggestion catalog. |
| `saved_suggestions` | `user_id`, `suggestion_id`, `saved_at`. User's saved ideas. |
| `wellness_checkins` | `id`, `user_id`, `home_id`, `mood`, `created_at`. Stores mood choice only; does not store chat text. |
| `activity_events` | `id`, `home_id`, `user_id`, `event_type`, `description`, `metadata`, `created_at`. Recent home activity. |

## Create tables (SQLite)

IDs are text UUID-like values generated as 32 lowercase hexadecimal characters. JSON objects and the days-of-week list use `TEXT`. SQLite stores date/time values as text; use ISO 8601 UTC strings such as `2026-12-08T10:30:00Z` for application timestamps.

```sql
CREATE TABLE users (
    id TEXT PRIMARY KEY NOT NULL DEFAULT (lower(hex(randomblob(16)))),
    name TEXT NOT NULL,
    email TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX users_email_lower_uq ON users (lower(email));

CREATE TABLE homes (
    id TEXT PRIMARY KEY NOT NULL DEFAULT (lower(hex(randomblob(16)))),
    name TEXT NOT NULL,
    timezone TEXT NOT NULL DEFAULT 'UTC',
    location_label TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE home_members (
    home_id TEXT NOT NULL REFERENCES homes(id) ON DELETE CASCADE,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role TEXT NOT NULL DEFAULT 'owner'
        CHECK (role IN ('owner', 'member', 'viewer')),
    joined_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (home_id, user_id)
);
CREATE INDEX home_members_user_idx ON home_members (user_id);

CREATE TABLE rooms (
    id TEXT PRIMARY KEY NOT NULL DEFAULT (lower(hex(randomblob(16)))),
    home_id TEXT NOT NULL REFERENCES homes(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    room_type TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (home_id, name)
);

CREATE TABLE devices (
    id TEXT PRIMARY KEY NOT NULL DEFAULT (lower(hex(randomblob(16)))),
    room_id TEXT NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    model TEXT,
    serial_number TEXT NOT NULL UNIQUE,
    status TEXT NOT NULL DEFAULT 'offline'
        CHECK (status IN ('online', 'offline', 'maintenance', 'unpaired')),
    battery_percent INTEGER CHECK (battery_percent BETWEEN 0 AND 100),
    last_seen_at TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX devices_room_idx ON devices (room_id);
CREATE INDEX devices_status_seen_idx ON devices (status, last_seen_at);

CREATE TABLE actuators (
    id TEXT PRIMARY KEY NOT NULL DEFAULT (lower(hex(randomblob(16)))),
    room_id TEXT NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    actuator_type TEXT NOT NULL CHECK (actuator_type IN ('buzzer', 'relay', 'other')),
    status TEXT NOT NULL DEFAULT 'ready' CHECK (status IN ('ready', 'active', 'offline', 'fault')),
    last_activated_at TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX actuators_room_idx ON actuators (room_id);

CREATE TABLE sensor_readings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    device_id TEXT NOT NULL REFERENCES devices(id) ON DELETE CASCADE,
    recorded_at TEXT NOT NULL,
    aqi REAL CHECK (aqi >= 0),
    pm1_ug_m3 REAL CHECK (pm1_ug_m3 >= 0),
    pm25_ug_m3 REAL CHECK (pm25_ug_m3 >= 0),
    pm10_ug_m3 REAL CHECK (pm10_ug_m3 >= 0),
    temperature_c REAL,
    humidity_rh REAL CHECK (humidity_rh BETWEEN 0 AND 100),
    co2_ppm INTEGER CHECK (co2_ppm >= 0),
    voc_index REAL CHECK (voc_index >= 0),
    nox_index REAL CHECK (nox_index >= 0),
    smoke_adc INTEGER CHECK (smoke_adc BETWEEN 0 AND 4095),
    smoke_detected INTEGER CHECK (smoke_detected IN (0, 1)),
    noise_rms REAL CHECK (noise_rms >= 0),
    noise_db_a REAL,
    quality_flag TEXT NOT NULL DEFAULT 'valid'
        CHECK (quality_flag IN ('valid', 'suspect', 'invalid')),
    received_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX readings_device_time_idx ON sensor_readings (device_id, recorded_at DESC);
CREATE INDEX readings_time_idx ON sensor_readings (recorded_at DESC);

CREATE TABLE schedules (
    id TEXT PRIMARY KEY NOT NULL DEFAULT (lower(hex(randomblob(16)))),
    home_id TEXT NOT NULL REFERENCES homes(id) ON DELETE CASCADE,
    room_id TEXT REFERENCES rooms(id) ON DELETE SET NULL,
    name TEXT NOT NULL,
    routine_type TEXT NOT NULL DEFAULT 'reminder',
    enabled INTEGER NOT NULL DEFAULT 1 CHECK (enabled IN (0, 1)),
    condition_metric TEXT,
    condition_operator TEXT CHECK (condition_operator IN ('>', '>=', '<', '<=', '=')),
    threshold REAL,
    action_type TEXT NOT NULL DEFAULT 'notify',
    action_config TEXT NOT NULL DEFAULT '{}',
    days_of_week TEXT NOT NULL DEFAULT '[0,1,2,3,4,5,6]',
    local_time TEXT,
    timezone TEXT NOT NULL DEFAULT 'UTC',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX schedules_home_enabled_idx ON schedules (home_id, enabled);

CREATE TABLE alerts (
    id TEXT PRIMARY KEY NOT NULL DEFAULT (lower(hex(randomblob(16)))),
    home_id TEXT NOT NULL REFERENCES homes(id) ON DELETE CASCADE,
    device_id TEXT REFERENCES devices(id) ON DELETE SET NULL,
    reading_id INTEGER REFERENCES sensor_readings(id) ON DELETE SET NULL,
    metric TEXT NOT NULL,
    severity TEXT NOT NULL CHECK (severity IN ('info', 'warning', 'critical')),
    message TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'open'
        CHECK (status IN ('open', 'acknowledged', 'resolved')),
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    resolved_at TEXT
);
CREATE INDEX alerts_home_status_time_idx ON alerts (home_id, status, created_at DESC);

CREATE TABLE user_preferences (
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    preference_key TEXT NOT NULL,
    value TEXT NOT NULL,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (user_id, preference_key)
);

CREATE TABLE suggestions (
    id TEXT PRIMARY KEY NOT NULL DEFAULT (lower(hex(randomblob(16)))),
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    room_type TEXT,
    category TEXT NOT NULL DEFAULT 'general',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE saved_suggestions (
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    suggestion_id TEXT NOT NULL REFERENCES suggestions(id) ON DELETE CASCADE,
    saved_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (user_id, suggestion_id)
);

CREATE TABLE wellness_checkins (
    id TEXT PRIMARY KEY NOT NULL DEFAULT (lower(hex(randomblob(16)))),
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    home_id TEXT REFERENCES homes(id) ON DELETE SET NULL,
    mood TEXT NOT NULL CHECK (mood IN ('Low', 'Tense', 'Okay', 'Good', 'Great')),
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX wellness_user_time_idx ON wellness_checkins (user_id, created_at DESC);

CREATE TABLE activity_events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    home_id TEXT REFERENCES homes(id) ON DELETE CASCADE,
    user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
    event_type TEXT NOT NULL,
    description TEXT NOT NULL,
    metadata TEXT NOT NULL DEFAULT '{}',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX activity_home_time_idx ON activity_events (home_id, created_at DESC);
```

## Field and storage notes

- Populate `aqi` only when the backend calculates it from pollutant measurements using a documented AQI standard. Store PM readings separately; SEN55 VOC/NOx indices are not AQI.
- Store temperature in Celsius and relative humidity as a percent; convert units for display using user preferences.
- `smoke_adc` is a raw ADC count for an MQ-2 prototype, not smoke concentration. `smoke_detected` is a calibrated firmware threshold result; it is not a certified fire alarm signal.
- `noise_rms` is a relative digital microphone level. Fill `noise_db_a` only after calibrating the complete microphone and enclosure against a sound-level reference; raw I²S samples are not dBA.
- `actuators` records the buzzer hardware. Firmware should sound a configured local buzzer directly on the ESP32; do not wait for a network/database round trip for an urgent alert.
- Use hardware serial numbers for device identity. Do not use a room name as a device ID.
- `battery_percent` may be `NULL` for powered sensors without battery reporting. Unsupported measurement columns may also be `NULL`.
- Sample sensor readings are illustrative, not live records.
- SQLite has dynamic typing. The declared `TEXT`, `INTEGER`, and `REAL` types express the intended storage; application code should validate input.

## SQLite application queries

All examples use `?` placeholders. Bind values through the database library; do not build SQL by concatenating user input. The backend must verify home membership and role permissions before returning or changing a home's records.

### Create account, home, and rooms

Generate the text IDs in the application (for example, UUIDs), hash the password on the server, and pass the generated IDs as parameters. Never store or compare plaintext passwords in SQL. Use one transaction:

```sql
BEGIN;

INSERT INTO users (id, name, email, password_hash)
VALUES (?, ?, lower(?), ?);

INSERT INTO homes (id, name, timezone) VALUES (?, ?, ?);

INSERT INTO home_members (home_id, user_id, role) VALUES (?, ?, 'owner');
INSERT INTO rooms (id, home_id, name, room_type) VALUES (?, ?, 'Living room', 'living_room');
INSERT INTO rooms (id, home_id, name, room_type) VALUES (?, ?, 'Bedroom', 'bedroom');
INSERT INTO rooms (id, home_id, name, room_type) VALUES (?, ?, 'Kitchen', 'kitchen');

COMMIT;
```

Bind the same generated user ID and home ID in the membership row and room rows. If any insert fails, roll back the transaction.

After successful password verification, list the user's homes:

```sql
SELECT h.id, h.name, h.timezone, hm.role
FROM homes h
JOIN home_members hm ON hm.home_id = h.id
WHERE hm.user_id = ?;
```

### Devices and sensor readings

```sql
-- Register/pair a device in a room.
INSERT INTO devices (id, room_id, name, model, serial_number, status)
VALUES (?, ?, ?, ?, ?, 'offline');

-- Register a buzzer in a room (one per room in the recommended build).
INSERT INTO actuators (id, room_id, name, actuator_type)
VALUES (?, ?, 'Room alert buzzer', 'buzzer');

-- List devices for a home.
SELECT d.id, d.name, d.model, d.serial_number, d.status,
       d.battery_percent, d.last_seen_at,
       r.name AS room_name
FROM devices d
JOIN rooms r ON r.id = d.room_id
WHERE r.home_id = ?
ORDER BY r.name, d.name;

-- Rename a device within a home.
UPDATE devices SET name = ?, updated_at = CURRENT_TIMESTAMP
WHERE id = ? AND room_id IN (SELECT id FROM rooms WHERE home_id = ?);

-- Store one validated reading by hardware serial number.
INSERT INTO sensor_readings (
    device_id, recorded_at, aqi, pm1_ug_m3, pm25_ug_m3, pm10_ug_m3,
    temperature_c, humidity_rh, co2_ppm, voc_index, nox_index,
    smoke_adc, smoke_detected, noise_rms, noise_db_a
)
SELECT id, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
FROM devices WHERE serial_number = ?;

-- Mark the reporting device online and refresh metadata.
UPDATE devices
SET status = 'online', last_seen_at = ?, updated_at = CURRENT_TIMESTAMP,
    battery_percent = COALESCE(?, battery_percent)
WHERE serial_number = ?;

-- Remove a device (its readings are deleted by the foreign-key cascade).
DELETE FROM devices
WHERE id = ? AND room_id IN (SELECT id FROM rooms WHERE home_id = ?);
```

### Dashboard and analytics

```sql
-- Latest reading per device in a home (SQLite 3.25+ window functions).
SELECT room_id, room_name, device_id, device_name, status, recorded_at,
       aqi, pm25_ug_m3, temperature_c, humidity_rh, co2_ppm,
       smoke_detected, noise_db_a
FROM (
    SELECT r.id AS room_id, r.name AS room_name,
           d.id AS device_id, d.name AS device_name, d.status,
           sr.recorded_at, sr.aqi, sr.pm25_ug_m3,
           sr.temperature_c, sr.humidity_rh, sr.co2_ppm,
           sr.smoke_detected, sr.noise_db_a,
           ROW_NUMBER() OVER (
               PARTITION BY d.id ORDER BY sr.recorded_at DESC
           ) AS row_num
    FROM rooms r
    JOIN devices d ON d.room_id = r.id
    LEFT JOIN sensor_readings sr ON sr.device_id = d.id
    WHERE r.home_id = ?
)
WHERE row_num = 1 OR recorded_at IS NULL
ORDER BY room_name, device_name;

-- AQI history for a room and time range (timestamps are ISO 8601 UTC text).
SELECT sr.recorded_at, sr.aqi
FROM sensor_readings sr
JOIN devices d ON d.id = sr.device_id
WHERE d.room_id = ? AND sr.recorded_at >= ? AND sr.recorded_at < ?
  AND sr.quality_flag = 'valid' AND sr.aqi IS NOT NULL
ORDER BY sr.recorded_at;

-- Room averages during a selected period.
SELECT r.name AS room_name, AVG(sr.aqi) AS avg_aqi,
       AVG(sr.temperature_c) AS avg_temperature_c,
       AVG(sr.humidity_rh) AS avg_humidity_rh,
       AVG(sr.co2_ppm) AS avg_co2_ppm
FROM rooms r
JOIN devices d ON d.room_id = r.id
JOIN sensor_readings sr ON sr.device_id = d.id
WHERE r.home_id = ? AND sr.recorded_at >= ? AND sr.recorded_at < ?
  AND sr.quality_flag = 'valid'
GROUP BY r.id, r.name ORDER BY r.name;

-- Latest room snapshot for CSV export.
SELECT r.name AS room, sr.aqi, sr.temperature_c, sr.humidity_rh,
       sr.co2_ppm, sr.recorded_at AS updated_at
FROM rooms r
JOIN devices d ON d.room_id = r.id
JOIN sensor_readings sr ON sr.device_id = d.id
WHERE r.home_id = ? AND sr.quality_flag = 'valid'
  AND sr.recorded_at = (
      SELECT MAX(sr2.recorded_at)
      FROM devices d2
      JOIN sensor_readings sr2 ON sr2.device_id = d2.id
      WHERE d2.room_id = r.id AND sr2.quality_flag = 'valid'
  )
ORDER BY r.name;
```

### Schedules and alerts

```sql
-- List routines for a home.
SELECT id, room_id, name, routine_type, enabled, condition_metric,
       condition_operator, threshold, action_type, action_config,
       days_of_week, local_time, timezone
FROM schedules WHERE home_id = ? ORDER BY created_at DESC;

-- Enable or pause a routine (SQLite stores booleans as 0/1).
UPDATE schedules SET enabled = ?, updated_at = CURRENT_TIMESTAMP
WHERE home_id = ? AND id = ?;

-- Add the sample CO2 ventilation reminder (notification only).
INSERT INTO schedules (
    id, home_id, room_id, name, routine_type, condition_metric,
    condition_operator, threshold, action_type, days_of_week,
    local_time, timezone
)
VALUES (?, ?, ?, 'Fresh air reset', 'threshold', 'co2_ppm', '>', 1000,
        'notify', '[0,1,2,3,4,5,6]', '18:30', ?);

-- List open alerts.
SELECT a.id, a.metric, a.severity, a.message, a.status, a.created_at,
       r.name AS room_name, d.name AS device_name
FROM alerts a
LEFT JOIN devices d ON d.id = a.device_id
LEFT JOIN rooms r ON r.id = d.room_id
WHERE a.home_id = ? AND a.status IN ('open', 'acknowledged')
ORDER BY a.created_at DESC;

-- Record a smoke, noise, humidity, CO2, or device-fault alert.
-- The local ESP32 buzzer should already react without waiting for this insert.
INSERT INTO alerts (id, home_id, device_id, reading_id, metric, severity, message)
VALUES (?, ?, ?, ?, ?, ?, ?);

-- Record the buzzer's reported state after local firmware activates it.
UPDATE actuators
SET status = 'active', last_activated_at = ?, updated_at = CURRENT_TIMESTAMP
WHERE id = ? AND actuator_type = 'buzzer';

-- Set the buzzer's reported state back to ready after the condition clears.
UPDATE actuators SET status = 'ready', updated_at = CURRENT_TIMESTAMP
WHERE id = ? AND actuator_type = 'buzzer';

-- Resolve an alert.
UPDATE alerts SET status = 'resolved', resolved_at = CURRENT_TIMESTAMP
WHERE home_id = ? AND id = ?;
```

### Preferences, suggestions, and check-ins

```sql
-- Save/update a preference. Example JSON value: '"C"' or 'true'.
INSERT INTO user_preferences (user_id, preference_key, value)
VALUES (?, ?, ?)
ON CONFLICT (user_id, preference_key)
DO UPDATE SET value = excluded.value, updated_at = CURRENT_TIMESTAMP;

SELECT preference_key, value FROM user_preferences WHERE user_id = ?;

-- Save or unsave a suggestion.
INSERT OR IGNORE INTO saved_suggestions (user_id, suggestion_id)
VALUES (?, ?);
DELETE FROM saved_suggestions WHERE user_id = ? AND suggestion_id = ?;

SELECT s.id, s.title, s.description, s.room_type, s.category, ss.saved_at
FROM saved_suggestions ss
JOIN suggestions s ON s.id = ss.suggestion_id
WHERE ss.user_id = ? ORDER BY ss.saved_at DESC;

-- Save a mood selection only; do not persist scripted chat text.
INSERT INTO wellness_checkins (id, user_id, home_id, mood)
VALUES (?, ?, ?, ?);
```

### Home activity

```sql
-- Recent activity for a home.
SELECT event_type, description, metadata, created_at
FROM activity_events WHERE home_id = ?
ORDER BY created_at DESC LIMIT 50;
```

## Security and implementation notes

- These queries are examples, not an API. Enforce authentication, home membership, role checks, input validation, and rate limiting in the backend.
- Use schema migration files for real deployments. Keep the SQLite database and any backups out of public web directories.
- Never place database credentials in front-end code. The current `app.js` only stores demo values in browser `localStorage` and does not provide real authentication.
- Sample sensor readings are not live records. Populate tables from authenticated users and trusted sensor messages.
