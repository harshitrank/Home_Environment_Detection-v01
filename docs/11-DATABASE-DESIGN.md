# 11. Database Design

## 11.1 Database Overview

Habitat uses a relational data model to store users, homes, rooms, devices,
sensor sources, readings, preferences, schedules, activity, suggestions,
wellness check-ins, and application state. The current Supabase migration is the
authoritative PostgreSQL schema for the project.

The database supports two main responsibilities:

1. Store structured application data that must survive browser refreshes or
   service restarts.
2. Store timestamped environmental readings for recent analytics and history.

The current browser preview also contains local or sample interactions. Those
preview interactions should not be confused with durable, authenticated
database operations in a production deployment.

## 11.2 Database Architecture

```mermaid
flowchart TB
    Frontend[Habitat browser frontend]
    Backend[Python backend service]
    Driver[PostgreSQL driver]
    DB[(Supabase PostgreSQL)]
    Migration[Supabase migration]
    ESP32[ESP32 sensor gateway]

    Frontend <--> Backend
    Backend <--> Driver
    Driver <--> DB
    Migration --> DB
    Backend --> ESP32
    ESP32 --> Backend
```

## 11.3 Design Principles

- Use one clear primary key for each entity.
- Use foreign keys to preserve relationships between homes, rooms, devices,
  readings, and users.
- Use composite keys where the relationship itself identifies a record, such as
  a saved suggestion or a reading identified by device and timestamp.
- Store readings with timezone-aware timestamps.
- Keep unavailable sensor measurements nullable.
- Store passwords only as strong, one-way hashes in a production system.
- Keep application secrets outside the database schema and source repository.
- Validate values in the backend before inserting them.
- Separate operational state from raw sensor readings.

## 11.4 Entity-Relationship Diagram

```mermaid
erDiagram
    USERS ||--o{ HOMES : owns
    USERS ||--|| USER_PREFERENCES : has
    HOMES ||--o{ ROOMS : contains
    ROOMS ||--o{ DEVICES : hosts
    DEVICES ||--|| SENSOR_SOURCES : exposes
    DEVICES ||--o{ SENSOR_READINGS : produces
    HOMES ||--o{ SCHEDULES : defines
    ROOMS ||--o{ ACTIVITY_EVENTS : relates_to
    DEVICES ||--o{ ACTIVITY_EVENTS : generates
    USERS ||--o{ SAVED_SUGGESTIONS : saves
    SUGGESTIONS ||--o{ SAVED_SUGGESTIONS : is_saved_as
    USERS ||--|| WELLNESS_CHECKINS : records
    HOMES ||--o{ APP_STATE : stores

    USERS {
        text user_id PK
        text full_name
        text email UK
        text password_hash
    }
    HOMES {
        text home_id PK
        text owner_user_id FK
        text location_label
    }
    ROOMS {
        text room_id PK
        text home_id FK
        text name
    }
    USER_PREFERENCES {
        text user_id PK,FK
        boolean environmental_alerts
        boolean daily_summary
        boolean product_tips
        text temperature_unit
        text time_zone
    }
    DEVICES {
        text serial_number PK
        text room_id FK
        text device_name
        text model
        text status
        integer battery_percent
    }
    SENSOR_SOURCES {
        text device_serial_number PK,FK
        text endpoint_url
        boolean enabled
        timestamptz last_polled_at
        text last_error
    }
    SENSOR_READINGS {
        text device_serial_number PK,FK
        timestamptz recorded_at PK
        float air_quality_aqi
        float temperature_c
        float humidity_percent
        integer co2_ppm
        integer air_adc
        integer gas_adc
        integer noise_adc
        boolean flame_detected
        boolean dht_error
    }
    SCHEDULES {
        text schedule_id PK
        text home_id FK
        text name
        text category
        text description
        text recurrence
        time scheduled_time
        boolean enabled
    }
    ACTIVITY_EVENTS {
        text event_id PK
        text room_id FK
        text device_serial_number FK
        text title
        text description
        text status
        timestamptz occurred_at
    }
    SUGGESTIONS {
        text suggestion_id PK
        text title
        text category
        text recommended_room
        text tag
        text description
    }
    SAVED_SUGGESTIONS {
        text user_id PK,FK
        text suggestion_id PK,FK
    }
    WELLNESS_CHECKINS {
        text user_id PK,FK
        text mood
    }
    APP_STATE {
        text home_id PK,FK
        text key_name PK
        jsonb value_json
        timestamptz updated_at
    }
    ACTUATORS {
        text actuator_id PK
        text room_id FK
        text name
        text status
    }
```

> The `ACTUATORS` entity is shown as a future extension when local alert
> hardware is added. It is not present in the current Supabase migration.

## 11.5 Table Catalog

### 11.5.1 `users`

Stores the account identity used by Habitat.

| Column | Type | Constraints | Description |
| --- | --- | --- | --- |
| `user_id` | `TEXT` | Primary key, not null | Account identifier |
| `full_name` | `TEXT` | Not null | Display name |
| `email` | `TEXT` | Unique, not null | Account email |
| `password_hash` | `TEXT` | Not null | Password hash; never store plaintext passwords |

### 11.5.2 `homes`

Represents a monitored home and its owner.

| Column | Type | Constraints | Description |
| --- | --- | --- | --- |
| `home_id` | `TEXT` | Primary key, not null | Home identifier |
| `owner_user_id` | `TEXT` | Foreign key to `users` | Owning account |
| `location_label` | `TEXT` | Nullable | Human-readable location |

### 11.5.3 `rooms`

Stores rooms within a home, such as living room, bedroom, or kitchen.

| Column | Type | Constraints | Description |
| --- | --- | --- | --- |
| `room_id` | `TEXT` | Primary key, not null | Room identifier |
| `home_id` | `TEXT` | Foreign key to `homes` | Parent home |
| `name` | `TEXT` | Not null | Room name |

### 11.5.4 `user_preferences`

Stores display and notification preferences for one user.

| Column | Type | Constraints | Description |
| --- | --- | --- | --- |
| `user_id` | `TEXT` | Primary key and foreign key | User owning the preferences |
| `environmental_alerts` | `BOOLEAN` | Not null | Environmental alert preference |
| `daily_summary` | `BOOLEAN` | Not null | Daily summary preference |
| `product_tips` | `BOOLEAN` | Not null | Product or suggestion tips preference |
| `temperature_unit` | `TEXT` | Not null | Celsius or Fahrenheit preference |
| `time_zone` | `TEXT` | Not null | Schedule and display time zone |

### 11.5.5 `devices`

Stores the registered sensor device inventory.

| Column | Type | Constraints | Description |
| --- | --- | --- | --- |
| `serial_number` | `TEXT` | Primary key, not null | Device identity |
| `room_id` | `TEXT` | Foreign key to `rooms` | Assigned room |
| `device_name` | `TEXT` | Not null | Display name |
| `model` | `TEXT` | Nullable | Hardware model |
| `status` | `TEXT` | Not null | Online, offline, or review state |
| `battery_percent` | `INTEGER` | Nullable | Battery percentage if available |

### 11.5.6 `sensor_sources`

Associates a device with its sensor endpoint and polling state.

| Column | Type | Constraints | Description |
| --- | --- | --- | --- |
| `device_serial_number` | `TEXT` | Primary key and foreign key | Associated device |
| `endpoint_url` | `TEXT` | Not null | ESP32 source URL |
| `enabled` | `BOOLEAN` | Not null | Whether polling is enabled |
| `last_polled_at` | `TIMESTAMPTZ` | Nullable | Last polling attempt |
| `last_error` | `TEXT` | Nullable | Latest polling or validation error |

### 11.5.7 `sensor_readings`

Stores timestamped measurements received from a device. Its composite primary
key prevents duplicate samples for the same device and timestamp.

| Column | Type | Constraints | Description |
| --- | --- | --- | --- |
| `device_serial_number` | `TEXT` | Composite primary key, foreign key | Source device |
| `recorded_at` | `TIMESTAMPTZ` | Composite primary key, not null | Reading timestamp |
| `air_quality_aqi` | `DOUBLE PRECISION` | Nullable | AQI value if a calibrated source provides one |
| `temperature_c` | `DOUBLE PRECISION` | Nullable | Temperature in Celsius |
| `humidity_percent` | `DOUBLE PRECISION` | Nullable | Relative humidity percentage |
| `co2_ppm` | `INTEGER` | Nullable | CO₂ concentration when supported |
| `air_adc` | `INTEGER` | Nullable | Raw air sensor ADC value |
| `gas_adc` | `INTEGER` | Nullable | Raw gas sensor ADC value |
| `noise_adc` | `INTEGER` | Nullable | Relative noise ADC value |
| `flame_detected` | `BOOLEAN` | Nullable | Flame-module status |
| `dht_error` | `BOOLEAN` | Nullable | Temperature/humidity sensor error |

Nullable fields allow the schema to support sensor sources with different
capabilities. A missing value must not be displayed as zero or presented as a
valid measurement.

### 11.5.8 `schedules`

Stores routines and reminders associated with a home.

| Column | Type | Constraints | Description |
| --- | --- | --- | --- |
| `schedule_id` | `TEXT` | Primary key, not null | Routine identifier |
| `home_id` | `TEXT` | Foreign key to `homes` | Home using the routine |
| `name` | `TEXT` | Not null | Routine name |
| `category` | `TEXT` | Not null | Comfort, air quality, wellbeing, or other category |
| `description` | `TEXT` | Nullable | Intended action or reminder |
| `recurrence` | `TEXT` | Not null | Daily, weekdays, weekends, or custom text |
| `scheduled_time` | `TIME` | Nullable | Time of routine |
| `enabled` | `BOOLEAN` | Not null | Whether routine is active |

### 11.5.9 `activity_events`

Stores notable device or room events for activity views and operational history.

| Column | Type | Constraints | Description |
| --- | --- | --- | --- |
| `event_id` | `TEXT` | Primary key, not null | Event identifier |
| `room_id` | `TEXT` | Nullable foreign key | Related room |
| `device_serial_number` | `TEXT` | Nullable foreign key | Related device |
| `title` | `TEXT` | Not null | Short event title |
| `description` | `TEXT` | Nullable | Event details |
| `status` | `TEXT` | Not null | Current event status |
| `occurred_at` | `TIMESTAMPTZ` | Not null | Event time |

### 11.5.10 `suggestions` and `saved_suggestions`

`suggestions` stores the reusable catalog of general home ideas. The composite
key in `saved_suggestions` ensures that a user can save a suggestion only once.

| Table | Important fields |
| --- | --- |
| `suggestions` | `suggestion_id`, `title`, `category`, `recommended_room`, `tag`, `description` |
| `saved_suggestions` | `user_id`, `suggestion_id` composite key |

### 11.5.11 `wellness_checkins`

Stores a user's current or latest mood check-in in the current migration. The
prototype should store only the selected mood and should not store raw scripted
chat content.

| Column | Type | Constraints | Description |
| --- | --- | --- | --- |
| `user_id` | `TEXT` | Primary key and foreign key | User completing the check-in |
| `mood` | `TEXT` | Not null | Selected mood value |

### 11.5.12 `app_state`

Stores flexible home-level application state as JSONB.

| Column | Type | Constraints | Description |
| --- | --- | --- | --- |
| `home_id` | `TEXT` | Composite primary key, foreign key | Home owning the state |
| `key_name` | `TEXT` | Composite primary key, not null | State key |
| `value_json` | `JSONB` | Not null | Structured value |
| `updated_at` | `TIMESTAMPTZ` | Not null, defaults to `now()` | Last update time |

## 11.6 Relationships and Cardinality

| Relationship | Cardinality | Meaning |
| --- | --- | --- |
| User → Home | One-to-many | A user may own multiple homes in the current schema |
| Home → Room | One-to-many | A home contains rooms |
| Room → Device | One-to-many | A room can host multiple devices |
| Device → Sensor source | One-to-one | A device has one configured source record |
| Device → Sensor readings | One-to-many | A device produces readings over time |
| Home → Schedule | One-to-many | A home can define many routines |
| User → Saved suggestions | One-to-many | A user can save multiple ideas |
| Suggestion → Saved suggestions | One-to-many | A suggestion can be saved by many users |
| Home → Application state | One-to-many | A home can have multiple key/value state records |

## 11.7 Reading Storage and Retention

Each accepted sensor sample is identified by `device_serial_number` and
`recorded_at`. Timestamps should be stored as `TIMESTAMPTZ` in UTC or with an
explicit timezone and converted to a user's configured timezone for display.

The local service is intended to retain a rolling recent history for analytics.
Production deployment should define:

- Retention duration.
- Downsampling or aggregation policy.
- Deletion and export behavior.
- Backup frequency.
- Maximum accepted sampling rate.
- Handling of duplicate timestamps.
- Handling of late or out-of-order readings.

## 11.8 Data Integrity Rules

- User email addresses must be unique.
- Every home owner must reference an existing user.
- Every room must reference an existing home.
- Every device must reference an existing room.
- Every sensor source must reference an existing device.
- Every reading must reference an existing device.
- Saved suggestions must reference an existing user and suggestion.
- Required identifiers and names must not be null.
- Reading timestamps must be present.
- Boolean flags must be stored as booleans, not arbitrary strings.
- ADC and environmental values must be validated before insertion.
- Deletion behavior must be explicitly defined before cascading relationships
  are enabled in production.

## 11.9 Indexing Recommendations

The migration defines primary keys and unique constraints. For production
query performance, add or verify indexes for common access patterns:

```sql
CREATE INDEX IF NOT EXISTS sensor_readings_device_time_idx
    ON sensor_readings (device_serial_number, recorded_at DESC);

CREATE INDEX IF NOT EXISTS devices_room_idx
    ON devices (room_id);

CREATE INDEX IF NOT EXISTS schedules_home_enabled_idx
    ON schedules (home_id, enabled);

CREATE INDEX IF NOT EXISTS activity_events_room_time_idx
    ON activity_events (room_id, occurred_at DESC);
```

Indexes should be introduced after checking actual query plans and expected
data volume. Excessive indexes increase insert and update cost.

## 11.10 API-to-Database Flow

```mermaid
sequenceDiagram
    participant ESP as ESP32
    participant Service as Python service
    participant Validate as Validator
    participant DB as Supabase PostgreSQL
    participant UI as Browser

    Service->>ESP: GET /data
    ESP-->>Service: JSON payload
    Service->>Validate: Check type and range
    Validate-->>Service: Accepted reading
    Service->>DB: INSERT sensor_readings
    DB-->>Service: Success or database error
    UI->>Service: GET /api/latest or /api/readings
    Service->>DB: SELECT current/history data
    DB-->>Service: Rows
    Service-->>UI: JSON response
```

## 11.11 Security and Privacy

### Credentials

Database URLs, passwords, API keys, and Wi-Fi credentials must be kept in
environment configuration or a secret manager. They must not be stored in CSV
fixtures, HTML, JavaScript, firmware committed to source control, or Markdown
documentation.

### Password data

The `password_hash` field must contain a modern slow password hash generated by
a trusted authentication service. Plaintext passwords must never be stored.

### Authorization

The database layer must be accessed through backend operations that verify:

- The current user belongs to the requested home.
- The user has the required role for the operation.
- The device belongs to the selected home or room.
- The report contains only data the requester may export.

### Sensitive data

Household readings, device locations, account data, and wellness information
should be treated as private. Raw microphone audio should not be stored by this
design.

## 11.12 Migration and Deployment

The current schema migration is:

`supabase/migrations/20261223120000_habitat_schema.sql`

The intended deployment sequence is:

1. Create or select the private Supabase project.
2. Configure the project reference and secure database connection.
3. Review the migration for the target environment.
4. Apply the migration using the Supabase CLI.
5. Verify tables, keys, constraints, and permissions.
6. Configure the Python service with the database URL.
7. Insert or provision a test home, room, device, and source.
8. Submit a validated sensor reading and verify the history query.

## 11.13 Current Schema Versus Future Model

The repository contains both the current Supabase migration and a broader table
reference describing a possible future or SQLite-oriented model. The migration
under `supabase/migrations/` is the source of truth for the current Supabase
deployment. The broader reference includes concepts such as home membership,
alerts, actuators, richer sensor metrics, and audit fields that may be added in
future schema revisions.

Before production deployment, reconcile the two models deliberately rather than
assuming that every table or column in the reference document already exists in
Supabase.

## 11.14 Future Database Enhancements

- Add a `home_members` table with owner, member, viewer, and installer roles.
- Add `created_at` and `updated_at` audit timestamps to mutable entities.
- Add explicit alert and alert-resolution tables.
- Add device `last_seen_at`, firmware, and maintenance history.
- Add reading quality flags and source calibration metadata.
- Add safe actuator records only when authenticated output hardware exists.
- Add row-level security policies in Supabase.
- Add retention jobs, aggregates, backups, and data-deletion workflows.
- Add migration tests and automated schema verification.
