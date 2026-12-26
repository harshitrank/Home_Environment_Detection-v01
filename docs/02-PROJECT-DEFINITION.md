# 2. Project Definition

## 2.1 Project Title

**Habitat: Home Environment Detection and Monitoring System**

## 2.2 Definition

Habitat is a local, web-based home environment monitoring system that collects
readings from an ESP32 sensor source and presents them through a centralized
dashboard. The system is intended to help residents understand indoor
conditions, identify readings that need attention, review recent environmental
history, and maintain connected-device information.

The project combines four layers:

1. **Sensing layer:** ESP32 firmware and environmental sensors.
2. **Service layer:** Python backend for polling, validation, API responses, and
   frontend delivery.
3. **Persistence layer:** Supabase PostgreSQL for readings and application
   state.
4. **Presentation layer:** Responsive HTML, CSS, and JavaScript pages for
   residents and platform administrators.

## 2.3 Existing Problem

Home environmental information is often fragmented across individual devices,
technical serial output, or unrelated applications. Raw readings can be
difficult for non-technical users to interpret, and an offline sensor may not
be obvious until the user checks it manually. A lack of short-term history also
makes it difficult to understand whether a reading is a one-time value or part
of a continuing pattern.

The project addresses these issues by giving users a single interface for live
readings, device status, recent history, routines, suggestions, and wellbeing
features.

## 2.4 Proposed Solution

Habitat uses an ESP32 device to provide sensor data at a local `/data` endpoint.
The Python backend polls that endpoint at a regular interval, validates the
payload, and exposes application APIs such as:

- `GET /api/latest`
- `GET /api/status`
- `GET /api/readings`
- `POST /api/config`
- `POST /api/readings`

Validated readings are shown in the web dashboard and can be stored in Supabase
PostgreSQL for short-term analysis. The interface separates homeowner tasks
from administrative tasks so that users can focus on their own home while
platform operators can review users, devices, and reports.

## 2.5 Project Goals

The project goals are to:

- Make indoor environmental data easier to understand.
- Provide a single dashboard for current readings and device status.
- Preserve recent timestamped readings for trend inspection.
- Support local ESP32 connectivity without requiring a complex frontend build.
- Provide clear workflows for device setup and maintenance.
- Encourage practical comfort and wellbeing actions through schedules and
  suggestions.
- Establish a foundation for secure, multi-room, production-ready monitoring.

## 2.6 Functional Requirements

### FR-01: Sensor connection

The system shall allow a private ESP32 base address to be configured and shall
poll the device for the supported sensor payload.

### FR-02: Payload validation

The backend shall validate required numeric values, sensor flags, temperature,
humidity, and ADC ranges before accepting a reading.

### FR-03: Live overview

The system shall display the latest available readings and indicate whether the
sensor source is connected, offline, stale, or reporting an error.

### FR-04: Device management

The system shall provide a device view for room assignment, connection status,
device identity, pairing actions, and device review.

### FR-05: Reading history

The backend shall store timestamped readings and provide recent data for the
analytics page while the service is running.

### FR-06: Analytics

The system shall provide a view of current values, historical samples, trends,
and available report or snapshot export actions.

### FR-07: Preferences

Users shall be able to configure display preferences such as temperature unit,
time zone, visible sensor cards, notification preferences, and ESP32 address.

### FR-08: Schedules

Users shall be able to create, edit, enable, disable, and review routines for
comfort, air quality, reminders, and wellbeing.

### FR-09: Suggestions and wellness

The system shall provide general home suggestions, saved suggestions, wellness
check-ins, scripted assistance, and a breathing exercise.

### FR-10: Administration

The administrator workspace shall provide user, device, report, and platform
overview pages with search, status review, and local sample export workflows.

### FR-11: Reporting

The system shall support report generation or export for appropriate user,
device, environmental, and platform summary information.

## 2.7 Non-Functional Requirements

### Usability

The interface should be understandable to a non-technical homeowner, provide
clear status labels, work on common desktop and mobile viewport sizes, and keep
important readings visible without requiring technical interpretation.

### Performance

The dashboard should load as a lightweight static frontend. Sensor polling
should occur at a controlled interval, and the backend should avoid accepting
malformed or excessively large requests.

### Reliability

The system should clearly identify stale or unavailable data rather than
presenting old readings as current. The service should continue serving local
pages when the ESP32 is temporarily unavailable.

### Security

The system should restrict ESP32 connections to private or local addresses,
keep credentials outside source control, validate request data, and protect
user and device information. A production deployment must add server-side
authentication and authorization.

### Maintainability

The project should remain organized into separate frontend, backend, database,
firmware, and documentation areas. Sensor validation and API behavior should be
implemented in a way that can be extended for additional rooms or devices.

### Privacy

Only the environmental information required by the application should be
stored. Raw microphone audio should not be recorded or transmitted. User
wellness information and household readings should be treated as private data.

## 2.8 System Boundaries

### Inside the boundary

- Habitat web pages and browser interactions.
- Python HTTP service and `/api/*` endpoints.
- ESP32 polling and sensor-payload validation.
- Supabase PostgreSQL persistence when configured.
- Device, reading, schedule, suggestion, wellness, and preference workflows.
- Administrator preview and local report generation.

### Outside the boundary

- Manufacture or certification of sensors.
- Internet-wide device discovery.
- Professional air-quality, gas, noise, or fire certification.
- Household mains control and automatic ventilation hardware.
- Medical diagnosis or emergency response.
- Full identity and access management in the current static preview.

## 2.9 Inputs and Outputs

| Category | Inputs | Outputs |
| --- | --- | --- |
| Sensor data | Temperature, humidity, air ADC, gas ADC, noise ADC, flame flag, sensor-error flags | Validated readings, alerts, current status, historical samples |
| User configuration | ESP32 address, thresholds, units, time zone, preferences | Updated dashboard behavior and connection state |
| Device management | Device name, room, pairing and connection actions | Device inventory and online/offline status |
| Routine management | Schedule name, category, recurrence, time, description | Active or disabled routines and summaries |
| Administration | User/device search and report actions | Filtered views and generated local reports |

## 2.10 Expected Deliverables

The project is expected to provide:

1. A responsive homeowner web dashboard.
2. A Python backend service for local execution.
3. ESP32 firmware for the supported prototype sensor source.
4. Supabase migration and database configuration support.
5. Device, analytics, schedule, suggestion, wellness, and settings pages.
6. Administrator preview pages for platform workflows.
7. Sensor inventory and hardware documentation.
8. Project documentation covering architecture, users, features, database,
   interface design, reports, limitations, and future scope.

## 2.11 Success Criteria

The project will be considered successful when:

- The local service serves the Habitat web application.
- A configured ESP32 can provide a valid sensor payload to the service.
- Invalid or out-of-range payloads are rejected with a useful error.
- The overview shows the latest accepted readings and connection state.
- Recent readings can be retrieved for analytics.
- Users can navigate the primary homeowner workflows.
- Device, schedule, suggestion, wellness, and settings interactions respond as
  documented.
- Administrator pages present the expected user, device, and report workflows.
- Safety and prototype limitations are visible to users and reviewers.

## 2.12 Assumptions and Constraints

- The ESP32 and the computer running Habitat share a private local network.
- Sensor hardware is powered and wired within the manufacturer's limits.
- The required Supabase database configuration is available when persistence is
  needed.
- The current project is a prototype and includes sample or local-preview
  interactions.
- The current sensor readings are supplementary indicators and require
  calibration before scientific or safety-critical interpretation.
- The system is not a replacement for certified smoke alarms or other approved
  safety equipment.
