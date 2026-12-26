# 14. Conclusion and Future Scope

## 14.1 Conclusion

Habitat demonstrates a complete concept for monitoring the indoor environment
of a home through connected sensors, a local application service, a structured
database, and a browser-based dashboard. The project brings together readings,
device status, recent history, household routines, general suggestions, and
wellness interactions in one user-facing experience.

The system is organized into clear layers. The ESP32 firmware reads the
prototype sensors and exposes a local data endpoint. The Python backend polls
and validates the sensor payload, serves the frontend, exposes application API
routes, and coordinates persistence. Supabase PostgreSQL provides a relational
foundation for users, homes, rooms, devices, sensor sources, readings,
schedules, suggestions, wellness state, and application configuration.

The documentation defines the system users, requirements, technology stack,
feasibility, modules, features, architecture, UML diagrams, database design,
GUI, and management reports. Together, these deliverables provide a structured
foundation for further development and evaluation.

## 14.2 Achievements

The project provides the following achievements:

- Defined a clear home environment monitoring problem and solution.
- Designed a layered architecture for sensing, service, persistence, and
  presentation.
- Created a responsive homeowner workspace with overview, devices, analytics,
  schedules, suggestions, wellness, and settings pages.
- Created an administrator preview for users, device fleet, reports, and
  platform settings.
- Implemented a Python service boundary for static files and application APIs.
- Defined validation rules for sensor payload types, flags, and ranges.
- Connected the project model to an ESP32 sensor gateway design.
- Defined a Supabase PostgreSQL migration and relational entity structure.
- Documented reports and MIS workflows for operational review.
- Identified prototype limitations involving calibration, authentication,
  privacy, and safety.
- Provided a future direction for secure, multi-room, production-ready use.

## 14.3 Project Benefits

### Benefits to residents

Residents can view environmental information in a format that is easier to
understand than raw device output. The dashboard helps them notice current
conditions, identify disconnected sensors, inspect recent history, and create
simple routines or reminders.

### Benefits to administrators

Administrators receive a structured view of users, homes, rooms, devices,
firmware, connection status, reports, and operational exceptions. This creates
a foundation for maintenance and support workflows.

### Benefits to developers and reviewers

The project is modular, readable, and suitable for incremental development.
Frontend pages can be reviewed with sample data while hardware, backend, and
database components are developed separately. The documented interfaces make
future replacement or extension of individual components easier.

## 14.4 Current Limitations

The current implementation remains a prototype and has important limitations:

1. The static sign-in flow does not provide production identity verification.
2. Some page actions use browser-local or sample state.
3. Administrator pages are a preview and do not provide complete server-side
   authorization.
4. The ESP32 endpoint is intended for a private network and is not a secure
   public device API.
5. Raw MQ-135, MQ-6, and MAX4466 values require calibration and cannot
   automatically be called AQI, gas concentration, or dBA.
6. The flame and gas prototype features are not certified fire or life-safety
   systems.
7. The service depends on local computer, network, ESP32, and database
   availability for live operation.
8. Full multi-room provisioning, notifications, offline buffering, and secure
   firmware management are not complete.
9. Wellness features are not medical or clinical services.
10. Production privacy, retention, audit, backup, and deletion policies still
    need to be implemented.

## 14.5 Recommendations

Before using Habitat with real users or important household data, the following
recommendations should be addressed:

- Replace browser-only sign-in with secure server-side authentication.
- Add role-based access control for homeowners, members, installers, and
  platform administrators.
- Protect all API routes with authentication and home/device ownership checks.
- Keep secrets in a managed environment and rotate them appropriately.
- Use encrypted transport for browser, backend, database, and device traffic.
- Add sensor calibration records and quality indicators.
- Show last-update time and stale state for every live sensor source.
- Keep certified smoke and fire alarms installed independently.
- Add database backups, migration tests, retention, and deletion workflows.
- Test the interface with assistive technologies and real mobile devices.
- Add monitoring, structured logs, health checks, and recovery procedures.

## 14.6 Future Scope

### 14.6.1 Secure identity and access

Future versions should provide verified registration, login, password recovery,
session management, household invitations, role-based permissions, and audit
history. Access should be enforced by the backend and database policies rather
than by browser navigation.

### 14.6.2 Multi-room monitoring

The system can be extended with one identified sensor node per room. Each node
would report a device identity, room identity, timestamp, firmware version, and
validated sensor values. Room-specific dashboards and permissions could then
support larger homes and shared household access.

### 14.6.3 Improved sensors and calibration

The alternative hardware plan can add SEN55 particulate/VOC/NOx readings,
SCD41 CO₂ measurements, a calibrated microphone path, and a supplementary MQ-2
prototype sensor. Future releases should store calibration metadata and use
documented standards before displaying terms such as AQI or dBA.

### 14.6.4 Notifications and alert management

Habitat can add email, push, or local notifications for sustained threshold
events, device failures, low battery, and sensor maintenance. Users should be
able to acknowledge, silence, resolve, and review alert history. Urgent local
hardware alerts must remain independent of cloud or database availability.

### 14.6.5 Secure automation

Future schedules could integrate with appropriately rated ventilation or comfort
equipment through an authenticated control service. The system should verify
device capability, authorization, safe operating limits, and action outcomes.
Household mains equipment must never be connected directly to an unprotected
prototype sensor node.

### 14.6.6 Offline operation and resilience

Sensor nodes and the local service could buffer readings during short network or
database outages and synchronize them later. The dashboard could provide a
clear offline mode, last-known values, queue status, and recovery timestamp.

### 14.6.7 Advanced analytics

Future analytics may include:

- Room-to-room comparison.
- Daily and weekly environmental summaries.
- Comfort trend detection.
- Sensor quality and drift detection.
- Device uptime and maintenance trends.
- Threshold duration analysis.
- Personalized but non-medical home suggestions.

Analytics should distinguish measured data, calculated metrics, estimates, and
recommendations so that users can understand the confidence of each result.

### 14.6.8 Mobile and accessibility improvements

The responsive web interface can evolve into a progressive web app or dedicated
mobile application. Future work should add offline-friendly navigation, push
notifications, larger touch targets, improved screen-reader descriptions,
multilingual content, and user-selectable visual themes.

### 14.6.9 Operational and enterprise features

For larger deployments, Habitat could add:

- Fleet provisioning and bulk device registration.
- Secure firmware update management.
- Health monitoring and service dashboards.
- Tenant, installer, and support roles.
- Organization-level reporting.
- Database backups and disaster recovery.
- Data export, deletion, and retention administration.
- Compliance documentation and security review.

## 14.7 Recommended Roadmap

```mermaid
flowchart LR
    P1[Prototype stabilization\nValidation and UI testing]
    P2[Secure foundation\nAuthentication and authorization]
    P3[Reliable sensing\nCalibration and offline recovery]
    P4[Multi-room platform\nProvisioning and roles]
    P5[Production operations\nNotifications, monitoring, backups]
    P6[Advanced services\nAnalytics and secure automation]

    P1 --> P2 --> P3 --> P4 --> P5 --> P6
```

### Phase 1: Prototype stabilization

- Verify all documented pages and API routes.
- Correct inconsistencies between preview data and backend behavior.
- Add focused tests for sensor validation and status transitions.
- Test the dashboard across browsers and viewport sizes.

### Phase 2: Secure foundation

- Implement identity and role-based access.
- Protect API and database operations.
- Move important browser-local state to authorized backend storage.
- Establish secret management and audit logging.

### Phase 3: Reliable sensing

- Calibrate supported sensors.
- Add data-quality and calibration metadata.
- Implement retry, stale, buffering, and recovery behavior.
- Establish device health and maintenance workflows.

### Phase 4: Multi-room platform

- Add secure device provisioning.
- Add household membership and room-level permissions.
- Support multiple nodes and room-specific histories.
- Improve fleet management and installer access.

### Phase 5: Production operations

- Add notifications and alert lifecycle management.
- Add monitoring, backups, disaster recovery, and retention controls.
- Harden firmware updates and network transport.
- Complete accessibility and privacy review.

### Phase 6: Advanced services

- Add calibrated trend analytics.
- Add carefully controlled automation integrations.
- Add mobile or progressive web application support.
- Add organization-level reporting where appropriate.

## 14.8 Final Statement

Habitat provides a strong foundation for a home environment monitoring system by
combining embedded sensing with a clear browser experience and a structured
backend. Its current form is appropriate for local development, education, and
prototype demonstration. With secure identity, validated measurements,
resilient services, privacy controls, and certified safety boundaries, the
project can evolve into a dependable multi-room platform for understanding and
managing indoor environmental conditions.
