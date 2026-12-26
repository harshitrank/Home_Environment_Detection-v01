# 3. Project Profile

## 3.1 Project Identity

| Item | Description |
| --- | --- |
| Project name | Habitat |
| Full title | Home Environment Detection and Monitoring System |
| Project type | Web-based IoT monitoring prototype |
| Application domain | Smart home, indoor environment, and personal wellbeing |
| Primary users | Homeowners and household members |
| Supporting users | Home administrators, installers, platform administrators, and project reviewers |
| Deployment style | Local development and local-network prototype |
| Main interface | Responsive browser dashboard |
| Sensor gateway | ESP32 with connected environmental sensors |
| Backend | Python HTTP service |
| Persistence | Supabase-hosted PostgreSQL |

## 3.2 Vision

Habitat aims to make home environmental information understandable, useful, and
easy to act on. Instead of requiring residents to inspect raw device output or
multiple disconnected applications, Habitat presents the important information
in one calm dashboard and helps users notice changes in their home environment.

## 3.3 Mission

The mission of the project is to combine low-cost sensing, local data
processing, short-term history, and a user-friendly web interface into a clear
home-monitoring experience. The project also establishes a foundation for
future secure multi-room monitoring, notifications, and validated automation.

## 3.4 Product Description

Habitat consists of a browser frontend, a local service, a database integration,
and an optional sensor device:

- The **frontend** provides homeowner and administrator pages built with HTML,
  CSS, and JavaScript.
- The **backend** serves the frontend, polls the ESP32, validates sensor
  payloads, exposes API endpoints, and stores recent application data.
- The **database** stores sensor readings and application state in Supabase
  PostgreSQL when connection settings are available.
- The **ESP32 firmware** reads connected sensors and provides current values via
  a local HTTP `/data` endpoint.
- The **documentation set** describes the project, users, features,
  architecture, database, interface, reports, and future scope.

## 3.5 Core Value Proposition

Habitat provides value by:

1. Combining several environmental signals in one place.
2. Translating technical sensor values into readable dashboard cards and status
   indicators.
3. Showing whether a device is online, offline, stale, or in need of review.
4. Preserving recent readings so users can identify short-term patterns.
5. Connecting environmental monitoring with routines, suggestions, and wellness
   activities.
6. Giving administrators a view of users, devices, and platform reports.

## 3.6 Main Features

### Homeowner workspace

- Sign-in and demo-user entry flow.
- Home overview with current readings and alert indicators.
- Device pairing and sensor connection management.
- Analytics for recent environmental samples.
- Schedules for comfort and wellbeing routines.
- Suggestions that can be saved for later.
- Wellness check-in, scripted assistant, and breathing exercise.
- Settings for units, time zone, notifications, profile, and sensor address.

### Administrator workspace

- Platform overview and activity summary.
- Searchable user directory.
- Connected device fleet view.
- Device health and firmware information.
- User, device, and platform report exports.
- Example platform settings.

### Backend and data services

- ESP32 polling at a controlled interval.
- Input validation for readings and sensor flags.
- Latest-reading and status APIs.
- Recent reading-history API.
- Configuration and reading submission APIs.
- Short-term retention of timestamped samples.

## 3.7 Technology Profile

| Layer | Technology or resource | Role |
| --- | --- | --- |
| Frontend structure | HTML5 | Page structure and accessible controls |
| Frontend styling | CSS3 | Responsive layout, cards, forms, navigation, and status styles |
| Frontend behavior | Vanilla JavaScript | Navigation, sensor updates, local interactions, and admin workflows |
| Backend | Python standard-library HTTP service | Static-file delivery, APIs, polling, validation, and storage coordination |
| Database | Supabase PostgreSQL | Persistent readings and application state |
| Embedded device | ESP32 | Wi-Fi sensor gateway and `/data` endpoint |
| Firmware | Arduino-compatible C++ sketch | Sensor acquisition, JSON response, and CORS handling |
| Data references | CSV files | Preview tables, schemas, and sample values |
| Documentation | Markdown | Project and technical documentation |

The project intentionally avoids a required frontend package installation or
build step. This keeps local demonstration simple and makes the page source easy
to inspect and modify.

## 3.8 Operating Environment

The expected development environment contains:

- A computer capable of running the Python backend.
- A modern web browser.
- Optional Supabase project credentials and a PostgreSQL connection URL.
- An ESP32 and supported sensor hardware when live readings are required.
- A private local network shared by the computer and ESP32.
- Arduino IDE or an equivalent toolchain for firmware uploads.

The application can be opened locally at `http://127.0.0.1:5500` when the
backend is running. The ESP32 address is configurable and must remain on a
private or local network.

## 3.9 Stakeholders

| Stakeholder | Interest in the project |
| --- | --- |
| Residents | Want clear information about comfort and indoor conditions |
| Home administrators | Need to connect devices and maintain the home setup |
| Installers | Need predictable wiring, configuration, and troubleshooting steps |
| Platform administrators | Need visibility into users, fleet health, and reports |
| Project reviewers | Need to evaluate workflows and technical completeness |
| Developers | Need a modular codebase that can be extended and maintained |
| Database operators | Need reliable schema, migrations, retention, and access controls |

## 3.10 Development Characteristics

Habitat is a prototype with a modular and incremental development approach.
Frontend pages are separated by user task, the backend centralizes validation
and API behavior, and the firmware has a clear sensor-response boundary. This
allows future development to replace sample interactions with secure services
without redesigning the complete user experience.

The project favors:

- Small, understandable components over a large framework dependency.
- Local-first development and testing.
- Explicit sensor validation and status reporting.
- Reusable navigation and visual patterns.
- Documentation of hardware limitations and safety boundaries.
- Separation between homeowner workflows and administrator workflows.

## 3.11 Data Profile

The system handles several categories of data:

| Data category | Examples | Expected handling |
| --- | --- | --- |
| Sensor data | Temperature, humidity, air ADC, gas ADC, noise ADC, flame flag | Validate, display, and store recent samples |
| Device data | Serial number, room, firmware, battery, connection state | Use for pairing, fleet health, and maintenance |
| User data | Account identity, profile, preferences, home details | Protect with authentication and authorization in production |
| Routine data | Schedule name, category, time, recurrence, enabled state | Store and display for household routines |
| Wellness data | Check-in responses and wellbeing interactions | Treat as private and minimize retention |
| Reports | User, device, and platform summaries | Restrict access and audit downloads in production |

The current preview includes sample and browser-local data. A production
implementation must define data ownership, retention, consent, deletion, and
access policies before real personal information is used.

## 3.12 Benefits

### Benefits for residents

- Easier access to current environmental conditions.
- Better awareness of device availability and stale readings.
- A single location for analytics, routines, and suggestions.
- Practical support for comfort and everyday wellbeing.

### Benefits for administrators

- Centralized device and user visibility.
- Faster identification of offline or outdated devices.
- Consistent reports for platform operations.
- A foundation for future support and maintenance workflows.

### Benefits for developers and reviewers

- Clear separation between hardware, service, data, and presentation layers.
- Simple local execution without a frontend build pipeline.
- Extensible APIs and database migration structure.
- Demonstrable workflows for a complete IoT monitoring concept.

## 3.13 Risks and Mitigations

| Risk | Impact | Mitigation |
| --- | --- | --- |
| Sensor drift or poor calibration | Misleading readings | Calibrate against suitable references and label prototype values clearly |
| ESP32 disconnection | Missing or stale data | Show connection state, timestamps, and offline indicators |
| Exposed local endpoint | Unauthorized access to readings or control paths | Restrict to private networks and add authentication in production |
| Weak preview authentication | Unauthorized page access | Replace browser-only demo sessions with server-side identity controls |
| Raw ADC interpretation | Incorrect safety or health conclusions | Use documented calibration and avoid safety-critical claims |
| Database unavailable | Loss of persistence or history | Report storage state and define retry and backup behavior |
| Hardware power or wiring fault | Invalid or missing measurements | Follow voltage, grounding, power, and placement requirements |
| Privacy exposure | Harm to residents or households | Minimize data, encrypt transport, restrict access, and define retention |

## 3.14 Current Limitations

- The static preview does not provide production authentication.
- Some pages use sample or browser-local interactions.
- Sensor values require calibration for meaningful real-world interpretation.
- The prototype is not a certified fire, smoke, medical, or emergency system.
- Automatic control of household equipment is not included.
- Full multi-room provisioning and secure device management remain future work.

## 3.15 Future Profile

The project can evolve into a secure multi-room platform by adding:

1. Account registration, recovery, and role-based access control.
2. Authenticated device provisioning and encrypted transport.
3. Multiple sensor nodes with room-specific ownership and permissions.
4. Calibrated metrics and documented environmental standards.
5. Notifications, maintenance reminders, and alert acknowledgment.
6. Secure integrations with properly rated ventilation or comfort equipment.
7. Mobile-responsive offline support and improved accessibility.
8. Audited reports, backups, data deletion, and privacy controls.
