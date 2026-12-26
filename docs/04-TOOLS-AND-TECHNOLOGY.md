# 4. Tools and Technology

## 4.1 Technology Overview

Habitat uses a lightweight web stack and an optional embedded sensor source.
The project is designed to run locally without a frontend build pipeline while
still providing a clear path to a Supabase-backed deployment.

```text
HTML/CSS/JavaScript frontend
             ↓
Python HTTP service and API
             ↓
Supabase PostgreSQL database
             ↑
ESP32 sensor gateway over private Wi-Fi
```

## 4.2 Technology Stack Summary

| Area | Technology | Purpose |
| --- | --- | --- |
| Page structure | HTML5 | Defines dashboard, forms, navigation, cards, tables, and dialogs |
| Presentation | CSS3 | Provides responsive layouts, visual hierarchy, states, and branding |
| Client behavior | Vanilla JavaScript | Handles page interactions, polling, local preferences, schedules, and admin actions |
| Backend language | Python 3 | Implements the local HTTP service, validation, polling, and persistence coordination |
| HTTP service | Python `http.server` | Serves static frontend files and `/api/*` routes |
| Database | Supabase PostgreSQL | Stores sensor history and application state |
| Database driver | `psycopg` | Connects the Python service to PostgreSQL when installed and configured |
| Embedded platform | ESP32 | Reads sensors and provides the local sensor API |
| Firmware language | Arduino-compatible C++ | Controls sensor acquisition, Wi-Fi, JSON responses, and CORS |
| Documentation | Markdown | Stores project, technical, user, and design documentation |
| Data interchange | JSON | Transports sensor payloads and API responses |
| Data exports | CSV | Provides sample tables and administrator report output |
| Version control | Git | Tracks source, firmware, database migrations, and documentation |

## 4.3 Frontend Technologies

### HTML5

The frontend is composed of standalone HTML pages. Semantic elements such as
`header`, `main`, `nav`, `section`, `form`, `table`, `button`, and `dialog` are
used to organize the interface and support keyboard navigation. Separate pages
are provided for major user tasks:

- `index.html` — sign-in and demonstration entry.
- `dashboard.html` — home overview.
- `device-pairing.html` — device management.
- `analytics.html` — environmental readings and history.
- `schedules.html` — household routines.
- `suggestions.html` — home suggestions.
- `wellness.html` — wellness interactions.
- `settings.html` — preferences and sensor connection.
- `terms.html` — terms and prototype limitations.
- `admin/` — administrator preview pages.

### CSS3

The homeowner interface uses `styles.css`, while the administrator interface
uses `admin/admin.css`. CSS provides:

- Responsive desktop and mobile layouts.
- Sidebar and topbar navigation.
- Cards, panels, tables, forms, switches, dialogs, and status pills.
- Color-coded states for healthy, warning, offline, and attention conditions.
- Shared spacing, typography, buttons, and Habitat branding.

### Vanilla JavaScript

The project uses browser JavaScript without a required framework or bundler.
`app.js` powers homeowner interactions such as:

- Page navigation and mobile menu behavior.
- ESP32 connection configuration and live status updates.
- Sensor-card ordering and display preferences.
- Schedule creation, editing, toggling, and local summaries.
- Suggestion saving and unsaving.
- Wellness check-ins and scripted assistant responses.
- Local preview session behavior and logout.

`admin/admin.js` powers administrator navigation, search, sample actions, and
local CSV report downloads.

## 4.4 Backend Technologies

### Python

Python provides the local application service. The backend uses standard
library modules for HTTP serving, JSON handling, CSV processing, file paths,
threading, time handling, URL parsing, validation, and request processing.
This keeps the prototype easy to run and inspect.

### HTTP service

The backend uses `ThreadingHTTPServer` and a custom request handler to:

- Serve files from `frontend/web/`.
- Respond to the application API routes.
- Accept and validate sensor readings.
- Poll the ESP32 at a controlled interval.
- Return latest status and recent history.
- Coordinate configuration and database operations.

The default local application URL is `http://127.0.0.1:5500`.

### JSON

JSON is used for the ESP32 `/data` response and browser API communication. The
current payload includes values corresponding to:

| Field | Meaning |
| --- | --- |
| `temp` | Temperature in degrees Celsius when the temperature sensor is healthy |
| `hum` | Relative humidity percentage when available |
| `air` | Raw air-sensor ADC value |
| `gas` | Raw gas-sensor ADC value |
| `noise` | Relative sound ADC value |
| `flame` | Boolean flame-status indicator |
| `dhtErr` | Temperature/humidity sensor error flag |

The backend validates numeric types, finite values, flags, and supported ranges
before storing or exposing a reading.

## 4.5 Database Technology

### Supabase PostgreSQL

Supabase provides the hosted PostgreSQL database and project management layer.
The repository includes a migration under `supabase/migrations/` and database
scripts under `database/` for generating or provisioning schema content.

The backend reads the database connection from environment configuration such as
`DATABASE_URL` or `SUPABASE_DATABASE_URL`. When a valid PostgreSQL connection
and the `psycopg` package are available, the service can synchronize readings
and application state with Supabase.

### Database responsibilities

The persistence layer is intended to store:

- Sensor readings and timestamps.
- Device identity and room assignments.
- Homes and rooms.
- User preferences and profile state.
- Schedules and routine settings.
- Suggestions and saved suggestions.
- Wellness check-ins and related application state.

### Migration and configuration tools

The project includes database scripts for generating migration content and a
Supabase migration file for schema deployment. A typical deployment workflow is:

```sh
python3 database/generate_supabase_migration.py
supabase login
supabase link --project-ref YOUR_PROJECT_REF
supabase db push
```

Database passwords, API keys, and connection URLs must be stored in local
environment configuration and must not be committed to source control.

## 4.6 Embedded Hardware and Firmware

### ESP32

The ESP32 acts as the local sensor gateway. It connects to Wi-Fi, reads the
attached sensors, and serves a JSON response from `/data`. Habitat is designed
to poll this response from the local backend or browser workflow.

### Current prototype sensors

The integrated firmware references:

| Sensor | Function | Data type |
| --- | --- | --- |
| DHT11 | Temperature and humidity | Celsius and relative humidity |
| MQ-135 | Air indicator | Raw ADC reading |
| MQ-6 | Gas indicator | Raw ADC reading |
| MAX4466 | Sound level indicator | Relative peak-to-peak ADC value |
| Flame sensor | Flame detection indicator | Boolean status |

The firmware is uploaded using Arduino IDE or an equivalent ESP32-compatible
toolchain. Wi-Fi credentials are configured locally and must not be committed.

### Hardware safety requirements

- Keep ESP32 GPIO inputs at or below 3.3 V.
- Use voltage dividers for sensor outputs that can exceed the ESP32 ADC range.
- Use level shifting for incompatible digital signals.
- Provide suitable power for 5 V sensor heaters and modules.
- Connect all components to a correct common ground.
- Keep sensor placement and calibration consistent with the manufacturer's
  guidance.
- Retain certified smoke and fire alarms; the prototype sensors are not
  replacements for life-safety equipment.

## 4.7 Alternative Hardware Plan

The frontend documentation also describes an alternative room-node design using
an ESP32, Sensirion SEN55, Sensirion SCD41, MQ-2, I²S microphone, and a
transistor-driven buzzer. This is a future or alternative design and is
separate from the current DHT11/MQ-135/MQ-6/MAX4466/flame firmware.

The alternative design is intended to support:

- Particulate, VOC, NOx, temperature, and humidity sensing with SEN55.
- CO₂ measurement with SCD41.
- Supplementary smoke or combustible-gas indication with MQ-2.
- Local sound-level calculation without transmitting raw audio.
- Local buzzer alerts through a transistor driver.

The hardware must be calibrated and validated before its values are given
standardized labels such as AQI or dBA.

## 4.8 Development Tools

| Tool | Use in the project |
| --- | --- |
| Visual Studio Code | Source editing, workspace navigation, and integrated development |
| Terminal / shell | Running the backend, database scripts, and version-control commands |
| Web browser | Opening and testing the Habitat dashboard |
| Arduino IDE | Compiling and uploading ESP32 firmware |
| Git | Source history, branches, and collaboration |
| Supabase CLI | Linking a project and applying database migrations |
| PostgreSQL tools | Inspecting and maintaining the hosted database when required |
| Serial Monitor | Observing ESP32 startup, Wi-Fi, and device address information |

## 4.9 File and Data Formats

| Format | Usage |
| --- | --- |
| `.html` | Frontend pages and administrator pages |
| `.css` | Homeowner and administrator presentation styles |
| `.js` | Browser interactions and report generation |
| `.py` | Backend and database utility scripts |
| `.ino` | ESP32 firmware sketch |
| `.sql` | Supabase database migration |
| `.md` | Project documentation and instructions |
| `.csv` | Table schemas, sample data, and exports |
| `.json` | Sensor and API payloads |
| `.png` / `.pdf` | Branding assets and diagrams |

## 4.10 Local Run and Deployment Workflow

### Local development

1. Open the project in a code editor.
2. Configure an isolated Python environment.
3. Configure Supabase variables if database persistence is required.
4. Connect and configure the ESP32 if live readings are required.
5. Run the backend:

   ```sh
   python3 backend/src/sensor_store.py
   ```

6. Open `http://127.0.0.1:5500` in a browser.
7. Verify the overview, status, analytics, and device pages.

### Database deployment

The Supabase migration should be reviewed, applied to the intended project, and
verified before the application is connected to real data. Production
deployment should use restricted database credentials, backups, access rules,
and a defined retention policy.

### Firmware deployment

1. Open `firmware/HabitatMonitor/HabitatMonitor.ino` in Arduino IDE.
2. Set Wi-Fi values locally.
3. Select an ESP32 board and the correct serial port.
4. Compile and upload the sketch.
5. Read the assigned local IP from the Serial Monitor.
6. Enter the address in Habitat Settings.
7. Confirm that `/data` returns the expected JSON payload.

## 4.11 Technology Selection Rationale

The selected technologies fit the prototype's goals:

- HTML, CSS, and vanilla JavaScript minimize setup and make the interface easy
  to inspect.
- Python provides a readable backend with a small local runtime footprint.
- ESP32 offers Wi-Fi connectivity and sufficient GPIO/ADC capability for the
  prototype sensors.
- PostgreSQL provides a structured, reliable store for timestamped readings and
  relational application data.
- Supabase reduces the infrastructure required to provision hosted PostgreSQL
  while retaining standard database concepts and migrations.
- Markdown keeps the project documentation portable and version-controlled.

## 4.12 Technology Limitations

- The current preview does not include a frontend bundler, automated deployment,
  or complete production authentication.
- Browser-local features are not equivalent to server-enforced persistence.
- Raw ADC values require calibration and should not be treated as certified
  environmental measurements.
- A local HTTP sensor endpoint should not be exposed directly to the public
  internet.
- The current backend and firmware are prototypes and require hardening for
  concurrent users, secure updates, monitoring, and fault recovery.
