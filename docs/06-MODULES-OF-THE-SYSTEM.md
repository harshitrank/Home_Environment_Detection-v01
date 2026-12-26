# 6. Modules of the System

## 6.1 Module Overview

Habitat is organized into modules so that sensing, data processing, storage,
presentation, and administration can evolve independently. The main data path
is:

```text
Sensor hardware → ESP32 gateway → Backend service → Database
                                      ↓              ↓
                                Web dashboard ← History and state
```

The system contains the following major modules:

1. User entry and session module.
2. Home overview module.
3. Sensor and device management module.
4. Sensor polling and validation module.
5. Reading history and analytics module.
6. Schedule and routine module.
7. Suggestions module.
8. Wellness module.
9. Preferences and settings module.
10. Administrator module.
11. Reporting and export module.
12. Database and persistence module.
13. ESP32 firmware and sensor module.

## 6.2 User Entry and Session Module

### Purpose

The user entry module provides the initial Habitat introduction, sign-in form,
demo-user shortcut, account creation preview, and local session transition into
the homeowner workspace.

### Responsibilities

- Present the Habitat introduction and sign-in form.
- Accept local preview form interactions.
- Provide a demo-user entry path for demonstrations.
- Set or clear the browser preview session.
- Direct the user to the homeowner dashboard.
- Explain that the current authentication is a static preview.

### Inputs and outputs

| Inputs | Outputs |
| --- | --- |
| Email and password fields | Local session state |
| Demo-user action | Redirect to homeowner workspace |
| Create-account action | Preview account interaction |
| Logout action | Cleared local session |

In production, this module must be replaced or extended with server-side
identity verification, secure sessions, password recovery, and authorization.

## 6.3 Home Overview Module

### Purpose

The Home overview is the primary resident view. It summarizes the latest
environmental readings, device condition, alerts, and actions that may require
attention.

### Responsibilities

- Display current temperature and humidity.
- Display air, gas, noise, and flame indicators when available.
- Show reading freshness and sensor connection state.
- Present threshold or attention indicators.
- Allow users to customize visible sensor cards.
- Persist the preferred card order for the current preview user.
- Link to devices, analytics, settings, suggestions, and schedules.

### Inputs and outputs

| Inputs | Outputs |
| --- | --- |
| Latest validated sensor payload | Reading cards and status labels |
| User display preferences | Ordered and filtered cards |
| Device status | Online, offline, or attention state |
| Threshold configuration | Visual alert indicators |

## 6.4 Sensor and Device Management Module

### Purpose

The device module allows users and operators to understand which sensors are
registered, where they are located, and whether they are available.

### Responsibilities

- Display device names, serial numbers, rooms, firmware, and status.
- Show online, offline, battery, and maintenance indicators when available.
- Support the add-device or pairing workflow.
- Assign devices to rooms such as living room, bedroom, kitchen, or other.
- Open device actions and review details.
- Link the user to ESP32 connection settings.

### Typical device information

| Field | Description |
| --- | --- |
| Device name | Human-readable name shown in the dashboard |
| Serial number | Unique device identity |
| Room | Area where the sensor is installed |
| Status | Online, offline, or needs review |
| Battery | Current or sample battery percentage |
| Firmware | Installed firmware version |
| Last update | Most recent accepted reading time |

## 6.5 Sensor Polling and Validation Module

### Purpose

The polling and validation module is the boundary between the ESP32 and the
Habitat application. It retrieves sensor data, verifies that the payload is
safe to process, and provides a consistent internal reading representation.

### Responsibilities

- Poll the configured private ESP32 origin at the configured interval.
- Request the ESP32 `/data` endpoint.
- Parse the JSON response.
- Validate required numeric values and boolean flags.
- Reject malformed, non-finite, or out-of-range values.
- Detect temperature and humidity sensor errors.
- Record the latest accepted reading and polling status.
- Report connection, timeout, or validation errors to the application.

### Current validated values

| Value | Validation concept |
| --- | --- |
| Air ADC | Integer within the supported ADC range |
| Gas ADC | Integer within the supported ADC range |
| Noise ADC | Integer within the supported ADC range |
| Temperature | Supported Celsius range when the DHT sensor is healthy |
| Humidity | Supported percentage range when the DHT sensor is healthy |
| Flame status | Boolean value |
| DHT error | Boolean value |

This module must not convert raw readings into certified AQI, gas concentration,
dBA, or life-safety claims without separate calibration and validation.

## 6.6 Reading History and Analytics Module

### Purpose

The analytics module transforms current and timestamped readings into a view of
environmental behavior over time.

### Responsibilities

- Request current and recent readings from the backend.
- Display environmental metrics and trend summaries.
- Show recent samples in a readable table or chart.
- Indicate when the ESP32 is disconnected or history is unavailable.
- Provide an export or snapshot action when data is available.
- Use the configured temperature unit and time zone where supported.

### Data flow

```text
ESP32 reading → validation → timestamp → database history → analytics API
                                                               ↓
                                                        Analytics page
```

The local backend is intended to retain a rolling short-term history. A
production system should make retention, aggregation, backup, and deletion
policies explicit.

## 6.7 Schedule and Routine Module

### Purpose

The schedule module lets users define recurring household reminders or
comfort-oriented routines.

### Responsibilities

- Display existing routines.
- Create a schedule with a name, category, description, recurrence, and time.
- Edit schedule details.
- Enable or disable a routine.
- Show active and inactive state clearly.
- Provide a summary of the home's routine activity.

### Example routines

- Fresh-air reset when conditions indicate ventilation may be useful.
- Sleep comfort routine for a bedroom at night.
- Daylight balance reminder for morning wellbeing.

The current schedules are preview interactions. They do not directly control
mains equipment or guarantee that ventilation or other physical actions occur.

## 6.8 Suggestions Module

### Purpose

The suggestions module gives users general, non-critical ideas for improving
comfort and maintaining a pleasant home environment.

### Responsibilities

- Display suggestion cards and descriptions.
- Group suggestions by environmental or lifestyle theme.
- Allow users to save and unsave suggestions.
- Link suggestions to schedules or related actions.
- Store the saved state for the current preview experience.

Suggestions are general guidance. They must not be presented as medical advice,
certified environmental advice, or a replacement for professional assessment.

## 6.9 Wellness Module

### Purpose

The wellness module provides a calm space for users to record a simple mood or
wellbeing check-in and use a guided breathing activity.

### Responsibilities

- Present a wellness check-in form or selection.
- Provide scripted conversational responses.
- Offer a breathing exercise.
- Keep the interaction separate from environmental safety alerts.
- Communicate that the module is not a medical diagnostic service.

Wellness information should be handled as private information in a production
system, with appropriate access restrictions, retention, and deletion controls.

## 6.10 Preferences and Settings Module

### Purpose

The settings module lets users control how Habitat displays information and
connects to the local ESP32.

### Responsibilities

- Configure environmental alert preferences.
- Configure daily summary and product-tip preferences.
- Select temperature unit.
- Select time zone.
- Save or disconnect the ESP32 base address.
- Display connected-home and device summaries.
- Set home location information where supported.
- Provide terms and logout actions.

### ESP32 connection rules

The configured address should be an HTTP address on a private, loopback, or
link-local network. It should not contain embedded credentials, query strings,
or a public internet host. The address must point to the sensor gateway that
serves the expected `/data` response.

## 6.11 Administrator Module

### Purpose

The administrator module provides a separate operational view for platform
management and demonstration.

### Submodules

#### Administrator overview

Displays platform-level metrics, recent activity, and a high-level operational
summary.

#### User directory

Displays sample registered users, account information, status, search, and
recent activity.

#### Device fleet

Displays connected devices, room and owner associations, battery, firmware,
online/offline state, and devices requiring review.

#### Administrator settings

Displays example platform-level configuration options and controls.

The current administrator pages are a preview. Production administrator access
requires server-side authorization, secure sessions, audit logging, and strict
separation between platform and household data.

## 6.12 Reporting and Export Module

### Purpose

The reporting module provides summaries that help administrators and users
review or reuse Habitat information.

### Responsibilities

- Export user-directory information where authorized.
- Export device-health information.
- Export platform summaries.
- Export available analytics snapshots.
- Generate CSV output for compatible reports.
- Indicate whether a report is local preview data or production data.

Reports can contain personal and household information. A production system
must restrict report access, log downloads, minimize fields, and apply retention
rules.

## 6.13 Database and Persistence Module

### Purpose

The persistence module stores the structured state required by the application
and provides a durable source for recent readings when Supabase is configured.

### Responsibilities

- Apply and maintain the database schema.
- Store timestamped sensor readings.
- Store devices, homes, rooms, and source information.
- Store users and user preferences.
- Store schedules, suggestions, saved suggestions, and wellness data.
- Provide safe, parameterized database operations.
- Handle unavailable database connections without presenting false success.

### Persistence boundaries

Browser-local preview state is useful for demonstrations but is not equivalent
to authenticated, durable server storage. Important production state should be
stored in the backend with ownership, authorization, validation, backups, and
retention policies.

## 6.14 ESP32 Firmware and Sensor Module

### Purpose

The firmware module reads attached sensors and makes the current values
available to Habitat over the local network.

### Responsibilities

- Connect to the configured Wi-Fi network.
- Initialize the attached sensors.
- Read temperature, humidity, air, gas, noise, and flame values.
- Detect supported sensor errors.
- Build a JSON response for `/data`.
- Provide the CORS and OPTIONS behavior required by the configured app origin.
- Report the device network address through serial output during setup.

### Hardware boundary

The firmware does not certify the readings. It reports what the attached
components measure. Calibration, safe wiring, appropriate power, and sensor
placement are required before readings can be meaningfully interpreted.

## 6.15 Module Interaction Table

| Source module | Destination module | Interaction |
| --- | --- | --- |
| ESP32 firmware | Polling and validation | Provides JSON sensor readings |
| Polling and validation | Database | Stores accepted timestamped samples |
| Polling and validation | Home overview | Provides latest values and status |
| Database | Analytics | Provides recent reading history |
| Settings | Polling and validation | Supplies the ESP32 address and preferences |
| Device management | Settings and database | Maintains device identity and room state |
| Schedules | Suggestions and preferences | Connects routines to user choices |
| Wellness | User session and persistence | Stores or displays wellbeing interactions |
| Database | Administrator | Supplies users, devices, and report data |
| Reporting | Browser download | Produces authorized CSV or snapshot output |

## 6.16 Module Security Responsibilities

| Module | Security responsibility |
| --- | --- |
| User entry | Authenticate users and establish secure sessions in production |
| Overview | Display only readings available to the current home/user |
| Device management | Verify ownership before pairing, moving, or removing devices |
| Polling | Restrict origins and reject unsafe or malformed payloads |
| Analytics | Enforce reading-history access and export permissions |
| Settings | Protect connection configuration and sensitive preferences |
| Administrator | Require elevated role and record administrative actions |
| Database | Apply least privilege, validation, backups, and retention |
| Firmware | Protect credentials and use authenticated transport in production |

## 6.17 Future Module Extensions

Future versions may add:

- Multi-room device provisioning and bulk setup.
- Notification and alert acknowledgment service.
- Background job and message-queue processing.
- Calibrated metrics and documented AQI calculations.
- Secure firmware update management.
- Offline buffering and synchronization after network recovery.
- Household member invitations and role permissions.
- Accessibility preferences and multilingual support.
- Integrations with appropriately rated, authenticated home equipment.
