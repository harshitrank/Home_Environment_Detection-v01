# 13. MIS and Reports Design

## 13.1 Overview

The Management Information System (MIS) and reporting module converts Habitat
data into summaries that support household review, device maintenance, and
platform administration. Reports should present useful information without
exposing data beyond the requester's role or home.

The current frontend includes administrator report cards for user directory,
device health, and platform summary exports. The analytics page also provides a
user-facing environmental snapshot action when readings are available.

## 13.2 Reporting Objectives

The reporting design aims to:

- Give residents a concise view of recent environmental conditions.
- Help home administrators identify disconnected or unhealthy devices.
- Help platform administrators review users, fleet health, and service status.
- Provide CSV output that can be opened in spreadsheet software.
- Keep report contents understandable and traceable to source data.
- Clearly distinguish sample preview data from live production data.
- Protect household, device, account, and wellness information.

## 13.3 Report Categories

| Report | Audience | Main purpose | Format |
| --- | --- | --- | --- |
| Environmental snapshot | Resident, home administrator | Review current or recent readings | CSV or browser snapshot |
| Reading history | Resident, home administrator | Inspect timestamped trends | CSV or chart/table |
| Device health | Home administrator, platform administrator | Review availability, battery, and firmware | CSV |
| User directory | Platform administrator | Review registered accounts and activity | CSV |
| Platform summary | Platform administrator | Review homes, readings, devices, and exceptions | CSV or dashboard summary |
| Activity report | Home administrator, platform administrator | Review notable device and room events | CSV or table |
| Schedule summary | Resident, home administrator | Review active and disabled routines | CSV or table |

## 13.4 Report Access Model

```mermaid
flowchart LR
    Resident[Resident]
    HomeAdmin[Home administrator]
    PlatformAdmin[Platform administrator]
    Request[Report request]
    Auth[Authentication and role check]
    Scope[Home and field scope check]
    Query[Authorized data query]
    Format[CSV or dashboard formatting]
    Download[View or download report]

    Resident --> Request
    HomeAdmin --> Request
    PlatformAdmin --> Request
    Request --> Auth
    Auth --> Scope
    Scope --> Query
    Query --> Format
    Format --> Download
```

The current static preview generates local sample reports. A production system
must enforce authentication and authorization on the backend before querying or
downloading any report.

## 13.5 Environmental Snapshot Report

### Purpose

The environmental snapshot gives a resident or home administrator a concise
record of the latest accepted readings.

### Suggested fields

| Field | Description |
| --- | --- |
| `recorded_at` | Reading timestamp in UTC or the selected display time zone |
| `home_name` | Monitored home |
| `room_name` | Device room |
| `device_serial_number` | Source device |
| `temperature_c` | Temperature in Celsius |
| `humidity_percent` | Relative humidity |
| `air_quality_aqi` | Calibrated AQI when available |
| `air_adc` | Raw air indicator when applicable |
| `gas_adc` | Raw gas indicator when applicable |
| `noise_adc` | Relative sound indicator |
| `flame_detected` | Flame-module status |
| `dht_error` | Temperature/humidity sensor error |
| `data_status` | Current, stale, offline, or error |

Raw ADC fields must be labeled as raw indicators. They must not be presented as
calibrated AQI, gas concentration, or sound-level units without documented
calibration.

## 13.6 Reading History Report

### Purpose

The reading history report supports comparison of conditions across a selected
period and device.

### Filters

- Home.
- Room.
- Device.
- Start date and end date.
- Metric.
- Reading quality or status.

### Suggested output

```text
recorded_at,home,room,device,metric,value,unit,data_status
2026-12-26T10:00:00Z,Demo Home,Living Room,HBT-2048,temperature,22.4,C,current
2026-12-26T10:00:00Z,Demo Home,Living Room,HBT-2048,humidity,48,percent,current
```

The report should include the query period and source device so that exported
values can be interpreted later.

## 13.7 Device Health Report

### Purpose

The Device Health report helps operators identify maintenance needs across the
connected fleet.

### Suggested fields

| Field | Description |
| --- | --- |
| Device serial number | Unique device identifier |
| Device name | Human-readable device name |
| Model | Device model when available |
| Home | Associated home |
| Room | Assigned room |
| Status | Online, offline, maintenance, or review |
| Battery percentage | Current battery level when supported |
| Firmware version | Installed firmware |
| Last polled time | Last backend polling attempt |
| Last successful reading | Last accepted sensor reading |
| Last error | Most recent connection or validation error |

### Operational indicators

- **Healthy:** Device is online and has a recent accepted reading.
- **Stale:** Device was previously available but has not updated recently.
- **Offline:** Connection attempts are failing.
- **Review:** Battery, firmware, sensor, or data-quality issue needs attention.

## 13.8 User Directory Report

### Purpose

The User Directory report gives a platform administrator an operational view of
registered accounts without exposing unnecessary household data.

### Suggested fields

- User identifier.
- Full name.
- Email address, subject to administrator permission.
- Account status.
- Role.
- Home count.
- Device count or active-device count.
- Last activity time.
- Account creation time.

Sensitive fields such as password hashes must never be included in a report.
Email addresses and wellness information should be restricted to the minimum
administrative need.

## 13.9 Platform Summary Report

### Purpose

The Platform Summary gives an administrator a high-level view of system health.

### Suggested metrics

| Metric | Description |
| --- | --- |
| Registered users | Number of registered accounts |
| Monitored homes | Number of configured homes |
| Registered devices | Number of known devices |
| Online devices | Devices with recent successful readings |
| Offline devices | Devices with failed or stale polling |
| Readings received | Samples received in the selected period |
| Validation failures | Rejected or malformed payloads |
| Open review items | Devices, sources, or data requiring action |
| Active schedules | Enabled household routines |
| Report generated at | Time the summary was created |

## 13.10 Activity Report

The activity report summarizes notable events such as device connection changes,
sensor errors, pairing actions, schedule changes, and administrative actions.

### Suggested fields

| Field | Description |
| --- | --- |
| `event_id` | Event identifier |
| `occurred_at` | Event time |
| `event_type` | Connection, device, schedule, report, or user action |
| `home_id` | Related home when applicable |
| `room_id` | Related room when applicable |
| `device_serial_number` | Related device when applicable |
| `title` | Short event title |
| `description` | Human-readable detail |
| `status` | Open, resolved, informational, or failed |

## 13.11 Schedule Summary Report

The schedule summary helps residents review routines and helps administrators
understand household configuration without exposing unrelated sensor data.

### Suggested fields

- Home and room.
- Routine name.
- Category.
- Description.
- Recurrence.
- Scheduled time.
- Enabled state.
- Last updated time.

Schedules are currently reminders or preview routines. The report must not claim
that physical ventilation, lighting, or other household equipment was operated
unless an authenticated actuator service confirms it.

## 13.12 Report Generation Workflow

```mermaid
sequenceDiagram
    actor User
    participant UI as Report page
    participant API as Backend API
    participant Auth as Authorization layer
    participant DB as PostgreSQL
    participant CSV as CSV formatter

    User->>UI: Select report and filters
    UI->>API: Submit report request
    API->>Auth: Verify user, role, and scope
    Auth-->>API: Approved or rejected
    alt Approved
        API->>DB: Query permitted records
        DB-->>API: Return report rows
        API->>CSV: Format headers and rows
        CSV-->>UI: Return CSV response
        UI-->>User: Download or display report
    else Rejected
        API-->>UI: Authorization error
        UI-->>User: Show access message
    end
```

## 13.13 CSV Design Rules

Generated CSV files should follow these rules:

- Use a single header row with stable field names.
- Escape commas, quotes, and line breaks according to CSV rules.
- Use UTF-8 encoding.
- Include an explicit generated timestamp where useful.
- Use ISO 8601 timestamps for machine-readable date fields.
- Keep units in column names or include a separate `unit` field.
- Use blank or `NULL` values for unavailable measurements, never a misleading
  zero.
- Include a report title or metadata file when a report requires additional
  context.
- Avoid including secrets, password hashes, raw tokens, or unnecessary personal
  fields.

## 13.14 Dashboard MIS Cards

The administrator overview can present the following management cards:

```text
┌────────────────┐ ┌────────────────┐ ┌────────────────┐
│ Registered     │ │ Online         │ │ Needs review   │
│ users          │ │ devices        │ │ devices        │
│ 248            │ │ 611            │ │ 1              │
└────────────────┘ └────────────────┘ └────────────────┘

┌─────────────────────────────────────────────────────────┐
│ Platform activity and latest sensor/device exceptions   │
└─────────────────────────────────────────────────────────┘
```

Each card should include a label, value, period or scope, and a link to the
underlying detail page. A number without a time period or definition can be
misleading and should be avoided.

## 13.15 Empty and Error States

| Report state | GUI message or behavior |
| --- | --- |
| No records | Explain that no data matches the selected filters |
| Device offline | Include last successful reading and offline status |
| Database unavailable | Explain that the report could not be generated and offer retry |
| Unauthorized | Do not reveal whether restricted records exist |
| Invalid filter | Highlight the invalid field and preserve other selections |
| Sample preview | Label the report as demonstration or sample data |
| Partial data | Identify unavailable metrics and continue with valid fields |

## 13.16 Report Security and Privacy

- Require authentication for all non-public reports.
- Verify home membership and role for every request.
- Keep platform reports separate from household reports.
- Do not expose password hashes, tokens, Wi-Fi credentials, or database URLs.
- Minimize personally identifiable information.
- Restrict wellness data to authorized users and services.
- Record who generated a report and when in production.
- Set expiration or retention rules for generated files.
- Use encrypted transport and secure download responses.
- Sanitize CSV values to reduce spreadsheet formula injection risk.

## 13.17 Report Quality Checks

Before a report is released, verify:

1. The selected period and timezone are correct.
2. The home, room, and device scope is correct.
3. The report timestamp is present.
4. Missing sensor values are represented honestly.
5. Device and reading statuses match backend state.
6. Duplicate reading rows are not introduced.
7. CSV headers and units are stable.
8. Restricted fields are excluded.
9. Sample or preview values are clearly labeled.
10. The report can be opened by the intended spreadsheet or analysis tool.

## 13.18 Future MIS Enhancements

- Scheduled report delivery with user-controlled frequency.
- PDF reports with accessible tables and chart alternatives.
- Report templates by resident, installer, and platform role.
- Alert trend reports and resolution-time metrics.
- Device uptime and firmware compliance reports.
- Room comparison and multi-home summaries.
- Calibrated environmental trend reports.
- Audit log reports for administrative activity.
- Data retention and deletion reports.
- Export API with signed, expiring download links.
