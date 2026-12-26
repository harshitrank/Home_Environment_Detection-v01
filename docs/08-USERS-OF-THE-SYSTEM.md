# 8. Users of the System

## 8.1 Overview

Habitat is designed for people who want a simple view of the environmental
conditions in their home. The system combines an ESP32 sensor source, a local
application service, a browser dashboard, and an administrator preview. Users
are grouped by the tasks they perform and the level of access they require.

> **Prototype status:** The current frontend is a demonstration preview. Its
> sign-in flow, administrator pages, schedules, and several account actions are
> local or sample interactions and are not a production authentication or
> safety system.

## 8.2 User Groups

| User group | Main purpose | Typical access |
| --- | --- | --- |
| Homeowner / resident | Understand the home environment and review comfort indicators | Home overview, readings, analytics, suggestions, wellness, schedules, settings |
| Household member | View the same home information and use routine features | Shared homeowner pages according to the configured account permissions |
| Home administrator | Manage the connected home and sensor setup | Device pairing, device status, connection settings, and threshold preferences |
| Platform administrator | Operate and monitor the Habitat service | Admin overview, user directory, device fleet, reports, and platform settings |
| Installer / technical operator | Connect and troubleshoot sensor hardware | ESP32 setup, device identity, network connection, firmware and sensor diagnostics |
| Project reviewer / demonstrator | Evaluate the prototype and its workflows | Demo-user shortcut, sample dashboards, local reports, and documentation |

## 8.3 Homeowner or Resident

The homeowner is the primary user of Habitat. This user wants to know whether
the home is comfortable and whether any environmental reading needs attention.

### Responsibilities

- Sign in to the homeowner workspace or use the demo-user shortcut during a
  demonstration.
- Review the Home overview for current temperature, humidity, air-quality or
  gas indicators, sound level, flame status, and connection state.
- Open Analytics to inspect current readings, trends, recent samples, and
  available snapshot exports.
- Manage connected devices and review whether a sensor is online or offline.
- Create, edit, enable, or disable household routines such as fresh-air,
  sleep-comfort, and daylight reminders.
- Save useful home suggestions and review the Wellness check-in and breathing
  exercise pages.
- Configure display units, time zone, notifications, ESP32 address, and home
  information in Settings.
- Treat prototype alerts as awareness indicators and continue to use approved
  smoke and fire alarms for life safety.

### Information available to the homeowner

- Latest readings received from the configured ESP32 endpoint.
- Sensor connection and stale-data status.
- Historical samples retained by the local backend while it is running.
- User-configured visible sensor cards and alert thresholds.
- Locally stored preview preferences, routines, saved suggestions, and profile
  information.

## 8.4 Household Member

A household member uses the same user-facing dashboard as the homeowner. This
role is intended for people who share responsibility for the home but may not
manage the complete device configuration.

### Typical activities

- Check the overview before opening windows, adjusting ventilation, or changing
  a routine.
- Review analytics for changes in room conditions.
- Follow general suggestions for comfort and wellbeing.
- Complete wellness check-ins and use the guided breathing exercise.
- View or update schedules when the account permits shared routine management.

The application should restrict account, device, and home ownership changes to
an authorized homeowner or platform administrator in a production deployment.

## 8.5 Home Administrator

The home administrator is responsible for the local Habitat installation and
its connected sensor nodes. This role may be the homeowner, a technically
confident household member, or an installer.

### Responsibilities

- Pair or register sensor devices and assign them to rooms.
- Verify device availability, sensor readings, and last-update times.
- Configure the ESP32 base URL and keep the computer and sensor on the same
  network.
- Review firmware, sensor, and connection problems before relying on readings.
- Set display preferences and alert thresholds appropriate to the home.
- Keep Wi-Fi credentials private and avoid exposing the unauthenticated
  prototype sensor API to the public internet.
- Calibrate or validate sensors before interpreting values as environmental
  measurements.

The home administrator must not interpret raw MQ-135, MQ-6, or microphone
values as certified AQI, gas concentration, or dBA values unless a documented
calibration process has been completed. The prototype flame and gas features
are supplementary indicators and must not replace certified alarms.

## 8.6 Platform Administrator

The platform administrator manages Habitat at the service or demonstration
level. The administrator workspace contains separate pages for:

- **Overview:** platform metrics, activity, and operational summary.
- **Users:** user directory, search, account status, plan information, and
  recent activity.
- **Devices:** fleet status, room and owner association, battery level,
  firmware version, and devices requiring review.
- **Reports:** locally generated CSV reports for users, device health, and
  platform summaries.
- **Settings:** example platform configuration and administrative controls.

### Responsibilities

- Monitor platform health and connected-device availability.
- Review offline devices, low battery, outdated firmware, and reported alerts.
- Assist users with account, device, and home-configuration issues.
- Produce operational reports for accounts, devices, and environmental status.
- Protect administrative access and avoid exposing user data in reports.

The current administrator pages are a UI preview. A production system must add
server-side authorization, audit logging, secure sessions, and role-based
permissions before these controls are used with real users or data.

## 8.7 Installer or Technical Operator

The installer or technical operator prepares the physical sensor installation
and confirms that Habitat can receive readings.

### Installation workflow

1. Prepare the ESP32 and supported sensor modules for the selected room.
2. Configure Wi-Fi locally in the firmware and upload the Habitat firmware.
3. Confirm the device IP address from the serial output.
4. Verify that the ESP32 `/data` endpoint returns the expected fields.
5. Configure the same address in Habitat Settings.
6. Confirm that Overview, Devices, and Analytics show current readings.
7. Check CORS, power, wiring, sensor range, and stale-data behavior.
8. Record the room and device identity for future maintenance.

The operator must keep ESP32 inputs within the 3.3 V GPIO limit, use voltage
dividers or level shifting where required, and power 5 V sensors from an
appropriate supply. Sensor placement and calibration should follow the
manufacturer's guidance.

## 8.8 Project Reviewer or Demonstrator

This user evaluates the project without connecting real accounts or hardware.
The reviewer can use the demo-user shortcut to inspect the homeowner pages and
can open the administrator preview to review management workflows.

### Demonstration capabilities

- Navigate the sign-in and demo-user flow.
- Inspect overview, device, analytics, schedule, suggestion, wellness, and
  settings pages.
- Reorder sensor cards and test local controls.
- Create or toggle sample schedules.
- Save and remove suggestions.
- Generate sample administrator CSV downloads.

The reviewer should use sample information only. The preview does not verify
credentials, protect administrator pages, or guarantee that displayed sample
values represent live sensor conditions.

## 8.9 Access Summary

| Capability | Resident | Home admin | Platform admin | Installer | Reviewer |
| --- | :---: | :---: | :---: | :---: | :---: |
| View home overview | Yes | Yes | Optional | Yes | Yes |
| Review analytics and history | Yes | Yes | Optional | Yes | Yes |
| Use suggestions and wellness | Yes | Yes | No | Optional | Yes |
| Create or edit schedules | Yes | Yes | No | Optional | Yes (preview) |
| Configure ESP32 connection | No | Yes | No | Yes | Preview only |
| Pair or troubleshoot devices | No | Yes | Fleet-level | Yes | Preview only |
| Manage users | No | No | Yes | No | Preview only |
| Export platform reports | No | No | Yes | No | Preview only |
| Change platform settings | No | No | Yes | No | Preview only |

## 8.10 Security and Safety Boundaries

- Each production user should receive only the permissions required for their
  role and home.
- Authentication and authorization must be enforced by the backend, not only
  by hidden links or browser-side JavaScript.
- Sensor readings and wellness information should be treated as private user
  data and protected in transit and at rest.
- Do not enter real passwords into the current static preview.
- Do not use Habitat's prototype readings for medical, fire-safety, or other
  life-critical decisions.
- Keep independently powered, certified smoke and fire alarms installed.
- Never publish Wi-Fi credentials, database credentials, or unauthenticated
  sensor endpoints.

## 8.11 Future User and Permission Enhancements

For a production release, Habitat should add:

1. Verified account registration, password recovery, and secure sessions.
2. Home invitations with owner, member, guest, and installer roles.
3. Backend-enforced authorization for every dashboard and API request.
4. Device ownership transfer, installer access expiry, and audit history.
5. Per-room permissions and privacy controls for readings and wellness data.
6. Secure, authenticated device provisioning and encrypted sensor transport.
7. Server-generated reports with access logs and configurable retention.
