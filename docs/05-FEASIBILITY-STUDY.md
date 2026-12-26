# 5. Feasibility Study

## 5.1 Purpose

This feasibility study evaluates whether Habitat can be developed and operated
as a local home environment monitoring prototype. The assessment considers the
available technologies, required resources, operating model, costs, schedule,
risks, and safety limitations.

## 5.2 Project Summary

Habitat connects an ESP32 sensor source to a Python backend and a browser-based
dashboard. The backend validates sensor payloads, exposes application APIs,
serves the web interface, and can store recent readings and application state
in Supabase PostgreSQL. The frontend adds device, analytics, schedules,
suggestions, wellness, settings, and administrator workflows.

## 5.3 Feasibility Conclusion

The project is **feasible as a local prototype**. The required software stack is
lightweight, the hardware is widely available, and the application can be
developed incrementally using the existing project structure. A production
deployment is feasible only after additional work for secure authentication,
role-based authorization, sensor calibration, privacy controls, monitoring,
reliability, and safety validation.

## 5.4 Technical Feasibility

### 5.4.1 Software feasibility

The software design uses technologies that are suitable for a small monitoring
application:

- HTML, CSS, and vanilla JavaScript provide the user interface without a
  mandatory frontend build system.
- Python provides a readable backend with a small runtime footprint.
- The standard-library HTTP server is sufficient for local development and
  prototype API routes.
- Supabase PostgreSQL provides relational storage for readings, devices, homes,
  users, schedules, and preferences.
- JSON is a practical format for ESP32-to-service communication.
- Markdown, CSV, and SQL support documentation, sample data, and migrations.

The stack is technically feasible because each layer has a clear boundary and
can be tested independently.

### 5.4.2 Hardware feasibility

The ESP32 is suitable as a low-cost Wi-Fi sensor gateway. It has the required
networking and input capabilities for the prototype sensor set:

| Hardware area | Feasibility assessment |
| --- | --- |
| Wi-Fi connection | Feasible for a private home network |
| Temperature and humidity | Feasible with the DHT11 prototype sensor |
| Analog air and gas indicators | Feasible with ADC inputs and safe voltage levels |
| Relative sound measurement | Feasible with a MAX4466 and local processing |
| Flame status | Feasible as a supplementary digital indicator |
| JSON HTTP endpoint | Feasible using ESP32 web-server libraries |
| Multiple rooms | Feasible by adding uniquely identified sensor nodes |

Hardware feasibility depends on suitable power, grounding, voltage conversion,
network coverage, wiring, placement, and sensor calibration.

### 5.4.3 Integration feasibility

The ESP32 provides a local `/data` endpoint, and the Habitat service validates
the response before using it. The frontend and backend can therefore be
developed against a stable payload contract even when physical hardware is not
available. Sample readings and local preview data also allow interface work to
continue independently of the ESP32.

## 5.5 Operational Feasibility

### 5.5.1 User operation

The primary user only needs a browser and access to the Habitat service. The
dashboard presents readings as cards, statuses, trends, and summaries instead
of requiring users to interpret raw serial output. Device and settings pages
provide a guided path for connection configuration and maintenance.

### 5.5.2 Administrator operation

Platform administrators can review sample user, device, and report workflows
through the administrator workspace. A production administrator would also need
secure account management, audit logs, data-retention controls, and support
procedures.

### 5.5.3 Maintenance operation

The system can be maintained by separating changes into frontend, backend,
database, firmware, and documentation areas. Sensor payload validation is
centralized in the backend, making it possible to add sensors without changing
every page. Firmware updates and physical maintenance remain the responsibility
of a technical operator.

### 5.5.4 Operational limitations

- The current preview does not provide production authentication.
- Some interactions use browser-local or sample data.
- A local server must remain running for live polling and backend APIs.
- An ESP32 outage prevents current readings from being refreshed.
- The project should not be used for emergency, medical, or certified safety
  decisions.

## 5.6 Economic Feasibility

### 5.6.1 Cost categories

The prototype has relatively low initial costs because it uses open web
technologies and commonly available development hardware. Expected cost
categories include:

- ESP32 development board.
- Environmental sensor modules and safe wiring components.
- Power supplies, cables, enclosures, and mounting materials.
- Computer for local development and service hosting.
- Optional Supabase hosting and database usage.
- Optional replacement sensors, calibration equipment, and maintenance parts.

### 5.6.2 Cost assessment

| Cost area | Prototype assessment | Production consideration |
| --- | --- | --- |
| Software licenses | Low; open technologies are used | May increase with monitoring, security, or commercial services |
| Sensor hardware | Moderate and dependent on room count | Requires durable enclosures, spares, and calibrated components |
| Database | Low for development or small usage | Scales with readings, users, backups, and retention |
| Hosting | Local hosting is low cost | Production hosting needs availability, monitoring, and backups |
| Maintenance | Requires periodic firmware and hardware checks | Requires support, replacement, security updates, and calibration |
| Safety compliance | Not included in the prototype | Certified devices and assessments may be required for safety claims |

The project is economically feasible for coursework, demonstration, and a
small controlled prototype. A commercial product requires a separate budget
for infrastructure, security engineering, hardware certification, support, and
privacy compliance.

## 5.7 Schedule Feasibility

Development can proceed in incremental stages so that a usable result is
available before every advanced feature is complete.

| Phase | Main activities | Outcome |
| --- | --- | --- |
| Phase 1: Foundation | Define scope, users, requirements, and data contract | Approved project baseline |
| Phase 2: Interface | Build navigation, dashboard pages, styles, and local interactions | Usable frontend preview |
| Phase 3: Backend | Implement static delivery, API routes, polling, and validation | Running local service |
| Phase 4: Hardware | Configure ESP32, sensors, Wi-Fi, and `/data` response | Connected sensor prototype |
| Phase 5: Persistence | Apply migration and connect Supabase PostgreSQL | Stored reading history and state |
| Phase 6: Verification | Test readings, status changes, device workflows, and reports | Demonstrated end-to-end flow |
| Phase 7: Documentation | Complete architecture, users, database, GUI, reports, and limitations | Review-ready project package |

The schedule is feasible because frontend development can use sample data while
hardware and database work are completed in parallel.

## 5.8 Security and Privacy Feasibility

Security is feasible but not complete in the current prototype. The project
already has useful boundaries, such as private-network validation for the ESP32
address and explicit sensor-payload validation. Production security would need:

- Verified account registration and secure login.
- Server-side authorization for every page and API route.
- Role-based access for homeowners, members, installers, and administrators.
- Encrypted transport between clients, backend, database, and devices.
- Secret management for database credentials and device provisioning.
- Audit logs for account, device, report, and configuration actions.
- Data minimization, retention, export, and deletion policies.
- Protection against malformed requests, replay, and unauthorized device access.

The privacy design is feasible because Habitat can store summarized sensor
values rather than raw audio or unnecessary personal information. Wellness and
household data should receive stronger access restrictions than public sample
content.

## 5.9 Legal and Safety Feasibility

The project is feasible for educational and prototype use when its limitations
are communicated clearly. The current sensors are not automatically certified
for fire detection, gas concentration, AQI, sound-level measurement, or medical
assessment.

The following conditions are required:

- Keep certified, independently powered smoke and fire alarms installed.
- Do not market prototype flame or gas readings as certified safety detection.
- Do not make medical or health diagnoses from environmental or wellness data.
- Avoid exposing Wi-Fi credentials, database credentials, or sensor endpoints.
- Follow local requirements for electrical wiring, radio devices, privacy, and
  data handling before public or commercial deployment.
- Add appropriate notices, terms, consent, and deletion processes before
  collecting real user information.

## 5.10 Risk Analysis

| Risk | Probability | Impact | Mitigation |
| --- | --- | --- | --- |
| ESP32 loses Wi-Fi | Medium | High for live readings | Show offline state, retry polling, and display last-update time |
| Sensor values drift | Medium | High for interpretation | Calibrate, record sensor metadata, and label values correctly |
| Incorrect voltage or wiring | Medium | High for hardware damage | Use safe ADC levels, correct power rails, and inspection before power-on |
| Database connection fails | Medium | Medium for history | Report persistence state and support retry or local buffering |
| Unauthorized access | Medium | High for private data | Add secure sessions, authorization, secrets management, and encrypted transport |
| Raw values are misunderstood | High | High for safety decisions | Use clear labels, threshold documentation, and safety warnings |
| Prototype data is lost | Medium | Medium | Define retention, backups, exports, and recovery procedures |
| Browser-local state is cleared | Medium | Low to medium | Move important state to authenticated backend storage |
| Hardware is placed poorly | Medium | Medium | Follow placement guidance and compare with reference instruments |

## 5.11 Alternatives Considered

### Alternative 1: Frontend-only static preview

This requires no backend or hardware and is easy to demonstrate. It is useful
for interface design but cannot provide reliable live readings, centralized
history, or validated sensor data.

### Alternative 2: Cloud-only sensor platform

A fully hosted architecture could improve remote access and scalability. It
would also add cloud costs, network dependence, provisioning complexity, and
additional security requirements. It is suitable for a future production
version rather than the first local prototype.

### Alternative 3: Commercial smart-home ecosystem

Using an existing ecosystem could reduce implementation effort but would limit
control over the sensor contract, interface, data model, and learning value of
the project. Habitat retains more control by implementing its own gateway and
dashboard.

### Recommended approach

Continue with the local ESP32, Python, browser, and Supabase architecture for
the prototype. Introduce authenticated cloud access, device provisioning,
calibration, and production monitoring only after the core local flow is
stable.

## 5.12 Feasibility Decision

| Feasibility area | Decision | Reason |
| --- | --- | --- |
| Technical | Feasible | Components and interfaces are available and separable |
| Operational | Feasible with training | Users can operate the dashboard; hardware needs setup |
| Economic | Feasible for prototype | Hardware and software costs are manageable at small scale |
| Schedule | Feasible | Work can proceed in independent incremental phases |
| Security | Feasible with additional work | Production identity, authorization, and secrets are still required |
| Legal and safety | Feasible for prototype only | Safety claims and real-data deployment require further compliance work |

The recommended decision is to proceed with Habitat as a controlled local
prototype and to treat production deployment as a separate hardening and
validation phase.
