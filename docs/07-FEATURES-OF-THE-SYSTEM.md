# 7. Features of the System

## 7.1 Feature Overview

Habitat combines environmental monitoring with practical home-management and
wellness workflows. Features are grouped into the homeowner workspace, the
sensor and service layer, the administrator workspace, and future production
capabilities.

## 7.2 Feature Categories

| Category | Main features |
| --- | --- |
| Access | Sign-in preview, demo-user entry, logout, terms page |
| Environment | Live readings, status indicators, thresholds, alerts |
| Devices | Pairing, room assignment, device status, connection settings |
| Analytics | Recent history, trends, sample tables, snapshot export |
| Routines | Schedule creation, editing, recurrence, enable/disable controls |
| Guidance | Suggestions, saved suggestions, comfort reminders |
| Wellness | Mood check-in, scripted assistant, breathing exercise |
| Administration | User directory, device fleet, platform overview, settings |
| Reports | User, device, platform, and environmental exports |
| Safety | Validation, private-network checks, limitations and warnings |

## 7.3 Access and Session Features

### 7.3.1 Habitat introduction

The entry page introduces Habitat and explains its purpose as a home
environment dashboard. It provides a clear route into the resident workspace.

### 7.3.2 Sign-in preview

The sign-in form provides email and password fields for the interface flow. In
the current prototype, these values are not verified by a production identity
service. The page explicitly identifies the authentication as a static preview.

### 7.3.3 Demo-user entry

The demo-user button lets a reviewer open the main workspace without configuring
a real account. This supports demonstrations and interface review with sample
data.

### 7.3.4 Logout

The settings page provides a local logout action that clears the preview session
on the current browser.

### 7.3.5 Terms and limitations

The terms page explains that readings, analytics, recommendations, and account
actions in the preview may be sample data and must not be used for safety-
critical decisions.

## 7.4 Home Overview Features

### 7.4.1 Current environment summary

The overview presents the latest available environmental values in a compact
home summary. Depending on the connected sensor source, values can include:

- Temperature.
- Relative humidity.
- Air-quality indicator or raw air-sensor value.
- Gas indicator or raw gas-sensor value.
- Relative sound level.
- Flame status.

### 7.4.2 Reading cards

Each reading card presents a value, label, unit or interpretation, and status.
Users can customize which cards are visible and change their order by dragging
the card grip or using supported keyboard shortcuts.

### 7.4.3 Connection status

The overview shows whether the configured sensor source is connected and
whether the latest reading is current. Offline, stale, and sensor-error states
should be visually different from healthy readings.

### 7.4.4 Attention indicators

The interface highlights readings that cross a configured prototype threshold or
require review. These indicators are awareness features and do not represent
certified fire, medical, or environmental safety alerts.

### 7.4.5 Quick navigation

The overview links to devices, analytics, schedules, suggestions, wellness, and
settings so that a user can move from a reading to an appropriate next action.

## 7.5 Device Features

### 7.5.1 Device inventory

The Devices page lists registered or sample devices with their names, serial
numbers, rooms, status, battery information, and firmware versions.

### 7.5.2 Add or pair a device

The add-device flow accepts a device name and room assignment. Supported sample
room choices include living room, bedroom, kitchen, and other.

### 7.5.3 Device health

Users can identify online, offline, and attention-required devices. The status
view helps locate a low-battery, disconnected, or outdated device.

### 7.5.4 Room association

A device can be associated with a room so that readings and maintenance status
are easier to understand in a multi-room home.

### 7.5.5 Connection management

The user can configure the ESP32 base address in Settings and disconnect the
configured source when the device is no longer available.

## 7.6 Live Sensor Features

### 7.6.1 ESP32 polling

The backend or connected application polls the configured ESP32 `/data`
endpoint at a controlled interval. The polling process retrieves the latest
sensor values and updates the application state.

### 7.6.2 Supported prototype readings

| Reading | Prototype source | Feature use |
| --- | --- | --- |
| Temperature | DHT11 | Comfort overview and analytics |
| Humidity | DHT11 | Comfort overview and analytics |
| Air ADC | MQ-135 | Supplementary air indicator |
| Gas ADC | MQ-6 | Supplementary gas indicator |
| Noise ADC | MAX4466 | Relative sound indicator |
| Flame flag | Flame sensor | Prototype attention indicator |

### 7.6.3 Payload validation

The backend validates the sensor response before storing or displaying it. It
checks JSON structure, number types, finite values, boolean flags, ADC limits,
temperature range, and humidity range. Invalid data is rejected and reported as
an error rather than silently becoming a dashboard reading.

### 7.6.4 Sensor error reporting

The system can identify a temperature/humidity sensor error and distinguish it
from an ordinary environmental value. This helps users understand why some
fields are unavailable.

## 7.7 Analytics Features

### 7.7.1 Current metrics

Analytics displays the latest accepted sensor values with labels and units or
appropriate prototype descriptions.

### 7.7.2 Historical samples

Timestamped readings can be stored by the backend and retrieved for a recent
history view. This lets users compare current conditions with earlier samples.

### 7.7.3 Trend presentation

The analytics interface can present environmental changes using charts,
summaries, or recent-sample tables. A production implementation should include
the sampling period, last-update time, and data-quality state.

### 7.7.4 Snapshot export

When data is available, users can export an analytics snapshot or report for
later review. Exports should be restricted to authorized home data in a
production deployment.

## 7.8 Schedule Features

### 7.8.1 Schedule list

The Schedules page presents active and disabled routines with their category,
description, recurrence, time, and state.

### 7.8.2 Create schedule

Users can create a routine with:

- Routine name.
- Category.
- Description of the intended action.
- Recurrence such as every day, weekdays, or weekends.
- Time of execution or reminder.

### 7.8.3 Edit schedule

Existing routines can be edited to change their name, description, category,
recurrence, or time.

### 7.8.4 Enable and disable schedule

Each routine includes an enable/disable control and a visible status. Disabled
routines remain available for later review or reactivation.

### 7.8.5 Routine examples

- Fresh air reset.
- Sleep comfort.
- Daylight balance.

The current routines are visual and local preview features. They do not directly
control household mains equipment.

## 7.9 Suggestions Features

### 7.9.1 Suggestion cards

Suggestions present general ideas for improving comfort, air freshness, plant
care, or home wellbeing.

### 7.9.2 Save and unsave

Users can save a suggestion for later and remove it from the saved collection
when it is no longer useful.

### 7.9.3 Suggested follow-up

Suggestions can link to the Schedules page so a user can turn a general idea
into a reminder or routine.

Suggestions are general guidance and should not be interpreted as medical,
professional environmental, or safety advice.

## 7.10 Wellness Features

### 7.10.1 Mood check-in

The Wellness page lets a user record a simple check-in about how they are
feeling. The interaction is intended for personal reflection, not diagnosis.

### 7.10.2 Scripted assistant

The workspace provides a scripted assistant with predefined responses. It is a
product interaction and is not a connected clinical or general-purpose AI
service.

### 7.10.3 Breathing exercise

The breathing exercise gives the user a short guided activity in a calm visual
space. It does not infer health conditions or provide treatment.

### 7.10.4 Privacy boundary

Wellness information should be private and minimized. A production system must
define consent, storage, access, and deletion behavior for check-in data.

## 7.11 Settings Features

### 7.11.1 Alert preferences

Users can control whether environmental alerts and daily home summaries are
enabled, and whether they want product tips or ideas.

### 7.11.2 Units and time zone

The settings page supports temperature-unit selection and time-zone selection.
These preferences help readings and schedules match the user's expectations.

### 7.11.3 ESP32 address

Users can enter, save, or disconnect the private ESP32 base address. The address
is validated as a local HTTP origin and is used to locate the `/data` endpoint.

### 7.11.4 Connected-home summary

Settings shows a summary of registered sensors and their connection state, with a
link to manage devices.

### 7.11.5 Account and privacy controls

The page provides access to terms and the local logout action. Production
versions should add account security, privacy settings, data export, and data
deletion controls.

## 7.12 Backend and API Features

### 7.12.1 Static frontend delivery

The Python service serves files from the frontend web directory so the browser
can use the complete Habitat application from one local origin.

### 7.12.2 Latest reading API

The latest-reading route provides the most recent accepted sensor values for the
overview and connection status displays.

### 7.12.3 Status API

The status route exposes connection, polling, sensor, and persistence state so
the interface can distinguish healthy data from stale or unavailable data.

### 7.12.4 Reading history API

The readings route returns recent timestamped data for analytics and samples.

### 7.12.5 Configuration API

The configuration route accepts supported application or sensor settings after
validation.

### 7.12.6 Reading submission API

The readings route can accept a validated-compatible reading payload for backend
processing or integration workflows.

## 7.13 Database and Persistence Features

The persistence layer is designed to store:

- Homes and rooms.
- User profiles and preferences.
- Devices and sensor sources.
- Sensor readings and timestamps.
- Activity events.
- Schedules.
- Suggestions and saved suggestions.
- Wellness check-ins.

The database migration provides a structured foundation for relational queries,
ownership, history, and reporting. A production implementation must apply
least-privilege access, backups, retention, and deletion policies.

## 7.14 Administrator Features

### 7.14.1 Admin overview

The administrator landing page displays sample platform metrics and recent
activity for an operational summary.

### 7.14.2 User management

The user directory supports sample user search and review of account status,
plans, and recent activity.

### 7.14.3 Device fleet management

The device fleet page shows sample devices, room and owner association, battery,
firmware, online/offline state, and review actions.

### 7.14.4 Platform settings

The platform settings page provides example operational configuration controls.

### 7.14.5 Admin navigation

The administrator interface has its own navigation, responsive mobile menu,
administrator profile area, and link back to the homeowner dashboard.

The current admin pages are a preview. All production admin actions require
server-enforced roles and audit logging.

## 7.15 Reporting Features

The Reports page provides local sample exports for:

- User directory.
- Device health.
- Platform summary.

Reports may include personal, device, and household information. Production
exports must verify authorization, minimize fields, log downloads, and use a
defined retention policy.

## 7.16 Accessibility and Interaction Features

Habitat includes interface patterns intended to improve usability:

- Semantic headings and labels.
- Named buttons and form controls.
- Keyboard-friendly controls for navigation and card ordering.
- Responsive layouts for smaller viewports.
- Visible status text and live form messages.
- Drag support with keyboard alternatives where available.
- Dialogs for focused create or edit workflows.
- Clear link labels and page breadcrumbs.

Accessibility should be verified with keyboard-only navigation, screen readers,
contrast checks, zoom, and small-screen testing before production release.

## 7.17 Safety and Data-Quality Features

The system includes or should include the following protections:

- Private-network validation for the ESP32 address.
- Sensor payload type and range validation.
- Connection and stale-data indicators.
- Explicit prototype labels for raw ADC values.
- Safety notices explaining that the system is not certified.
- Separation of local alert indicators from certified alarm systems.
- No raw microphone-audio upload in the documented design.

These controls reduce misunderstanding but do not make the prototype a certified
safety device.

## 7.18 Feature Access Matrix

| Feature | Resident | Home admin | Installer | Platform admin | Reviewer |
| --- | :---: | :---: | :---: | :---: | :---: |
| View overview | Yes | Yes | Yes | Optional | Yes |
| View analytics | Yes | Yes | Yes | Optional | Yes |
| Manage devices | Limited | Yes | Yes | Fleet-level | Preview |
| Configure ESP32 | No | Yes | Yes | No | Preview |
| Manage schedules | Yes | Yes | Optional | No | Preview |
| Save suggestions | Yes | Yes | Optional | No | Yes |
| Use wellness tools | Yes | Yes | Optional | No | Yes |
| Manage users | No | No | No | Yes | Preview |
| Manage fleet | No | No | No | Yes | Preview |
| Export platform reports | No | No | No | Yes | Preview |

## 7.19 Future Features

Future versions can add:

1. Secure account registration and role-based household invitations.
2. Authenticated ESP32 provisioning and encrypted device communication.
3. Multi-room sensor setup with per-room permissions.
4. Notifications through email, push, or approved local channels.
5. Alert acknowledgment, escalation, and maintenance history.
6. Calibrated environmental metrics and documented AQI calculations.
7. Offline buffering and synchronization after network recovery.
8. Secure firmware update and device-health monitoring.
9. Data export, deletion, consent, and privacy-management tools.
10. Integration with appropriately rated, authenticated home equipment.
