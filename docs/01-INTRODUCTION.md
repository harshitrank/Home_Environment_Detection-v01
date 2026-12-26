# 1. Introduction

## 1.1 Background

The quality of the indoor environment affects comfort, concentration, sleep,
and everyday wellbeing. Temperature, humidity, air-quality indicators, gas
levels, sound, and possible flame events can change throughout the day and may
not be noticed until they become uncomfortable or require attention. Habitat is
a home environment monitoring project that brings these signals together in a
single, understandable dashboard.

The project combines a browser-based frontend, a Python application service, a
Supabase PostgreSQL data store, and an optional ESP32 sensor node. The ESP32
collects readings from connected sensors and exposes them through a local HTTP
endpoint. The backend validates and polls those readings, stores timestamped
history, and serves the Habitat web application.

## 1.2 Project Overview

Habitat provides a calm, user-friendly view of a home's environmental state.
The system is designed around the following workflow:

```text
Sensors → ESP32 → Local Wi-Fi → Habitat backend → Supabase PostgreSQL
                                      ↓
                              Browser dashboard
```

The user-facing application includes:

- A sign-in and demonstration entry page.
- A home overview with current sensor readings and alerts.
- Device pairing and connection management.
- Environmental analytics and recent reading history.
- Schedules for household routines and reminders.
- Suggestions for improving comfort and the home environment.
- A wellness area containing check-ins and a breathing exercise.
- Settings for preferences, units, time zone, and ESP32 connection details.

The repository also includes a separate administrator preview for user, device,
report, and platform-management workflows.

## 1.3 Problem Statement

Many home sensor devices expose individual readings through separate apps or
technical interfaces. This makes it difficult for a resident to answer simple
questions such as:

- Is the current room comfortable?
- Has the environment changed during the day?
- Which sensor is offline or needs attention?
- What routine could improve ventilation or comfort?
- Can readings be reviewed without manually inspecting each device?

Habitat addresses this problem by presenting relevant readings, device status,
historical information, and practical actions in one interface.

## 1.4 Aim of the Project

The aim of Habitat is to develop a local home environment monitoring platform
that collects sensor readings, stores useful history, and presents the results
through an accessible web dashboard.

## 1.5 Objectives

The main objectives are to:

1. Collect environmental readings from an ESP32-based sensor source.
2. Validate sensor data before it is displayed or stored.
3. Show current readings for temperature, humidity, air, gas, noise, and flame
   status where the sensor source provides them.
4. Store timestamped samples for short-term analytics and recent-history views.
5. Provide device status, connection details, and sensor configuration controls.
6. Allow users to review environmental trends and export available snapshots.
7. Support schedules, suggestions, and wellness features alongside sensor data.
8. Provide an administrator workflow for monitoring users, devices, and reports.
9. Keep the system suitable for local development and prototype demonstration.
10. Document safety, privacy, calibration, and deployment limitations clearly.

## 1.6 Scope of the System

### Included in the scope

- Static HTML, CSS, and JavaScript web pages for the homeowner workspace.
- A Python HTTP backend that serves the frontend and exposes `/api/*`
  endpoints.
- ESP32 polling through a configurable private-network HTTP address.
- Validation of numeric readings, sensor flags, and supported ranges.
- Supabase PostgreSQL integration for readings and application state when the
  required database configuration is available.
- Short-term reading retention for recent analytics.
- Local preview interactions for schedules, suggestions, wellness, and settings.
- Administrator preview pages and sample CSV report downloads.
- Firmware for the integrated Habitat ESP32 sensor source.

### Outside the current scope

- Production-grade identity verification and password authentication.
- A cloud-hosted, multi-tenant deployment with complete authorization.
- Certified fire, smoke, medical, or life-safety monitoring.
- Automatic control of household mains equipment.
- Calibrated AQI, gas concentration, or professional sound-level measurement
  unless separately implemented and validated.
- Recording or uploading raw microphone audio.

## 1.7 Sensor and Hardware Context

The integrated prototype firmware references the following sensor functions:

| Measurement | Prototype source | Purpose in Habitat |
| --- | --- | --- |
| Temperature and humidity | DHT11 | Comfort conditions and dashboard readings |
| Air indicator | MQ-135 raw ADC | Supplementary air-quality indicator |
| Gas indicator | MQ-6 raw ADC | Supplementary gas-level indicator |
| Sound level | MAX4466 raw peak-to-peak ADC | Relative noise indicator |
| Flame status | Flame sensor | Prototype flame-event indicator |

The project also documents an alternative multi-room hardware plan using SEN55,
SCD41, MQ-2, and an I²S microphone. That plan is separate from the current
integrated firmware and should not be treated as its pinout or measurement
implementation.

## 1.8 Importance of the Project

Habitat demonstrates how embedded sensing, local services, database storage, and
human-centered interfaces can work together in a practical home-monitoring
scenario. It helps users understand environmental information without requiring
them to interpret raw device output, and it provides a foundation for future
features such as multi-room monitoring, secure accounts, notifications, and
validated automation.

## 1.9 Intended Users

The primary users are homeowners and household members. Home administrators can
configure devices and connection settings, while platform administrators can
review users, devices, and reports. Installers or technical operators can set up
the ESP32 and verify sensor connectivity. Project reviewers can use the demo
workflow to evaluate the user interface without real accounts or hardware.

## 1.10 Safety, Privacy, and Prototype Limitations

Habitat is a prototype and should be used for awareness and education. Raw
MQ-135, MQ-6, and MAX4466 values are not automatically calibrated AQI, gas
concentration, or dBA measurements. Sensor thresholds must be validated for the
actual hardware and installation environment.

The flame and gas indicators are not certified safety devices. Certified,
independently powered smoke and fire alarms must remain installed and must not
be replaced by this system. Users should not expose the unauthenticated ESP32
endpoint or enter real passwords into the static preview. A production release
must add secure authentication, authorization, encrypted transport, audit logs,
and suitable data-retention controls.

## 1.11 Document Organization

The remaining project documents describe the project definition and profile,
technology choices, feasibility, system modules and features, users,
architecture, UML diagrams, database design, graphical interface, reports, and
future scope. Together, they provide a complete description of the Habitat
prototype and its planned evolution.
