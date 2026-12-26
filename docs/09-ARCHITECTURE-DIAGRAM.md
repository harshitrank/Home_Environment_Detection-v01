# 9. Architecture Diagram

## 9.1 Architecture Overview

Habitat uses a layered architecture that separates physical sensing, local
service processing, persistence, and browser presentation. The separation keeps
the frontend usable with sample data while the ESP32 and database are being
configured, and it gives each layer a clear responsibility.

```mermaid
flowchart TB
    U[Homeowner or administrator]
    B[Web browser]
    F[Habitat frontend\nHTML, CSS, JavaScript]
    S[Python backend service\nHTTP server and API]
    P[Polling and validation\nESP32 data contract]
    D[(Supabase PostgreSQL)]
    E[ESP32 sensor gateway]
    H[Environmental sensors\nDHT11, MQ-135, MQ-6, MAX4466, flame]

    U --> B
    B --> F
    F <--> S
    S --> P
    P <--> E
    E --> H
    S <--> D
```

## 9.2 Architectural Layers

| Layer | Components | Responsibility |
| --- | --- | --- |
| Presentation | Homeowner pages, admin pages, CSS, JavaScript | Display information and collect user actions |
| Application service | Python HTTP server and API routes | Serve files, process requests, coordinate application behavior |
| Integration | ESP32 polling and payload validation | Retrieve and verify current sensor data |
| Persistence | Supabase PostgreSQL and migrations | Store readings, devices, users, preferences, schedules, and state |
| Sensing | ESP32 firmware and sensor modules | Measure environmental signals and return JSON data |
| Documentation | Markdown, diagrams, CSV references | Describe operation, data, architecture, and limitations |

## 9.3 Logical Component Diagram

```mermaid
flowchart LR
    subgraph Client[Client layer]
        Login[Sign-in and demo entry]
        Home[Home overview]
        Devices[Devices]
        Analytics[Analytics]
        Schedules[Schedules]
        Suggestions[Suggestions]
        Wellness[Wellness]
        Settings[Settings]
        Admin[Administrator workspace]
    end

    subgraph Service[Habitat service layer]
        Static[Static file delivery]
        API[API request handler]
        Config[Configuration manager]
        Poller[ESP32 polling worker]
        Validate[Payload validation]
        History[Reading history coordinator]
        Report[Report and CSV generation]
    end

    subgraph Data[Data layer]
        DB[(Supabase PostgreSQL)]
        Tables[Homes, rooms, users, devices, readings, schedules, preferences]
    end

    subgraph Device[Device layer]
        Firmware[ESP32 firmware]
        Sensors[Sensor modules]
    end

    Login --> Static
    Home --> API
    Devices --> API
    Analytics --> API
    Schedules --> API
    Suggestions --> API
    Wellness --> API
    Settings --> Config
    Admin --> API
    API --> History
    API --> Report
    Config --> Poller
    Poller --> Validate
    Validate --> Firmware
    Firmware --> Sensors
    History <--> DB
    Report --> Tables
    DB --- Tables
```

## 9.4 Deployment Diagram

The prototype is intended to run on a computer connected to the same private
network as the ESP32. Supabase may be hosted remotely, but its connection must
be configured securely in the backend environment.

```mermaid
flowchart TB
    subgraph HomeNetwork[Private home network]
        Laptop[Development computer\n127.0.0.1:5500]
        Browser[Web browser]
        ESP[ESP32\nprivate IP address]
        Sensors[Connected sensors]
        Browser --> Laptop
        Laptop <--> ESP
        ESP --> Sensors
    end

    subgraph Hosted[Supabase project]
        PostgreSQL[(PostgreSQL database)]
    end

    Laptop <--> PostgreSQL
```

### Deployment responsibilities

| Node | Responsibilities |
| --- | --- |
| Browser | Renders pages, sends user actions, displays API responses |
| Development computer | Runs the Python service and serves the frontend |
| ESP32 | Reads sensors and serves the `/data` endpoint |
| Supabase project | Stores persistent readings and application state |

## 9.5 Sensor Data Flow

```mermaid
sequenceDiagram
    participant E as ESP32
    participant P as Polling worker
    participant V as Validator
    participant DB as PostgreSQL
    participant API as Backend API
    participant UI as Browser dashboard

    P->>E: GET /data
    E-->>P: JSON sensor payload
    P->>V: Validate payload
    alt Valid payload
        V-->>P: Accepted reading
        P->>DB: Store timestamped sample
        P->>API: Update latest state
        UI->>API: Request latest/status
        API-->>UI: Reading and connection state
    else Invalid payload or sensor error
        V-->>P: Validation or sensor error
        P->>API: Update error state
        UI->>API: Request status
        API-->>UI: Error or stale-data status
    end
```

## 9.6 Frontend Navigation Architecture

```mermaid
flowchart TD
    Entry[index.html\nSign in / demo entry]
    Dashboard[dashboard.html\nHome overview]
    Pairing[device-pairing.html\nDevices]
    Analytics[analytics.html\nAnalytics]
    Schedules[schedules.html\nSchedules]
    Suggestions[suggestions.html\nSuggestions]
    Wellness[wellness.html\nWellness]
    Settings[settings.html\nSettings]
    Terms[terms.html\nTerms]
    AdminHome[admin/index.html\nAdmin overview]
    AdminUsers[admin/users.html\nUsers]
    AdminDevices[admin/devices.html\nDevices]
    AdminReports[admin/reports.html\nReports]
    AdminSettings[admin/settings.html\nSettings]

    Entry --> Dashboard
    Dashboard --> Pairing
    Dashboard --> Analytics
    Dashboard --> Schedules
    Dashboard --> Suggestions
    Dashboard --> Wellness
    Dashboard --> Settings
    Settings --> Terms
    AdminHome --> AdminUsers
    AdminHome --> AdminDevices
    AdminHome --> AdminReports
    AdminHome --> AdminSettings
    AdminHome --> Dashboard
```

## 9.7 Backend Request Architecture

The Python service receives browser requests and routes them according to their
purpose. Static page requests are served from `frontend/web/`; API requests are
handled by application logic.

```mermaid
flowchart LR
    Request[Incoming HTTP request]
    Route{Request type}
    Files[Static file handler]
    API[API route handler]
    Input[Input validation]
    State[Latest state and configuration]
    Poll[ESP32 polling]
    Store[Persistence operation]
    Response[JSON or HTML response]

    Request --> Route
    Route -->|HTML, CSS, JS, image| Files
    Route -->|/api/*| API
    API --> Input
    Input --> State
    State --> Poll
    State --> Store
    Files --> Response
    API --> Response
```

## 9.8 API Boundary

The backend exposes a small API surface for the frontend and sensor workflows:

| Endpoint | Method | Purpose |
| --- | --- | --- |
| `/api/latest` | GET | Return the latest accepted sensor reading |
| `/api/status` | GET | Return connection, polling, and service status |
| `/api/readings` | GET | Return recent timestamped readings |
| `/api/config` | POST | Save supported application or sensor configuration |
| `/api/readings` | POST | Accept a compatible reading payload |
| `/data` | GET | ESP32 endpoint polled by the service or integration |

The exact authorization and persistence policy must be enforced by the backend
in production. Browser-side visibility or hidden navigation is not sufficient
access control.

## 9.9 Database Architecture

```mermaid
erDiagram
    HOMES ||--o{ ROOMS : contains
    HOMES ||--o{ USERS : serves
    ROOMS ||--o{ DEVICES : hosts
    DEVICES ||--o{ SENSOR_READINGS : produces
    USERS ||--o{ USER_PREFERENCES : owns
    USERS ||--o{ SCHEDULES : creates
    USERS ||--o{ SAVED_SUGGESTIONS : saves
    USERS ||--o{ WELLNESS_CHECKINS : records
    DEVICES }o--|| SENSOR_SOURCES : uses

    HOMES {
        text id PK
        text name
        text location
    }
    ROOMS {
        text id PK
        text home_id FK
        text name
    }
    USERS {
        text id PK
        text home_id FK
        text email
        text role
    }
    DEVICES {
        text id PK
        text room_id FK
        text serial_number
        text status
        text firmware
    }
    SENSOR_READINGS {
        text id PK
        text device_serial_number FK
        text recorded_at
        real temperature_c
        real humidity_percent
        integer air_adc
        integer gas_adc
        integer noise_adc
        boolean flame_detected
    }
    SENSOR_SOURCES {
        text id PK
        text device_id FK
        text source_type
        text endpoint
    }
    USER_PREFERENCES {
        text id PK
        text user_id FK
        text preference_key
        text preference_value
    }
    SCHEDULES {
        text id PK
        text user_id FK
        text name
        text recurrence
        text time
        boolean enabled
    }
    SAVED_SUGGESTIONS {
        text id PK
        text user_id FK
        text suggestion_id
    }
    WELLNESS_CHECKINS {
        text id PK
        text user_id FK
        text recorded_at
        text response
    }
```

The diagram represents the intended relational structure. The migration and
database scripts are the source of truth for deployed column types and
constraints.

## 9.10 Security Architecture

```mermaid
flowchart TB
    User[Authorized user]
    Browser[Browser session]
    Backend[Backend authorization boundary]
    Validation[Request and payload validation]
    DB[(Protected database)]
    Device[Private ESP32 endpoint]
    Secrets[Environment secrets]

    User --> Browser
    Browser --> Backend
    Backend --> Validation
    Validation --> DB
    Backend --> Device
    Backend --> Secrets
```

### Security boundaries

- The ESP32 endpoint should remain on a private network.
- The backend should validate all browser and sensor input.
- Database credentials must remain in environment configuration.
- Production requests require authentication and role authorization.
- Device ownership and home membership must be checked before access.
- Reports must be restricted and downloads should be auditable.
- Production transport should use encryption and authenticated devices.

The current static preview does not implement all production controls. Its
browser-local session is suitable only for demonstration.

## 9.11 Error and Recovery Flow

```mermaid
flowchart TD
    Poll[Poll ESP32]
    Reachable{Reachable?}
    Valid{Payload valid?}
    Save[Store reading and update timestamp]
    Stale[Mark source stale or offline]
    Error[Record validation or sensor error]
    Display[Show status to user]
    Retry[Retry on next polling interval]

    Poll --> Reachable
    Reachable -->|Yes| Valid
    Reachable -->|No| Stale
    Valid -->|Yes| Save
    Valid -->|No| Error
    Save --> Display
    Stale --> Display
    Error --> Display
    Display --> Retry
    Retry --> Poll
```

The interface must not present an old reading as current. It should show the
last update time and make stale, offline, and invalid states visible.

## 9.12 Physical and Logical Separation

The architecture intentionally separates the physical measurement process from
the logical interpretation and presentation process:

1. Sensors produce electrical or digital signals.
2. ESP32 firmware converts those signals into a JSON response.
3. The backend validates and timestamps the response.
4. The database stores accepted readings.
5. APIs expose data to authorized application pages.
6. The frontend presents values, trends, and actions.

This separation allows sensor hardware to be replaced or expanded without
rewriting every user-facing page.

## 9.13 Architecture Strengths

- Clear separation of concerns.
- Lightweight local deployment.
- Reusable API boundary.
- Hardware-independent frontend development through sample data.
- Centralized validation and persistence coordination.
- Extensible database structure for devices, rooms, and users.
- Separate homeowner and administrator experiences.

## 9.14 Architecture Limitations

- The current preview has incomplete production authentication and authorization.
- The local HTTP sensor endpoint is not suitable for public exposure.
- A local server or network failure interrupts live updates.
- Raw sensor readings require calibration and careful labeling.
- The current architecture does not include a message queue, offline device
  buffer, high availability, or automated firmware management.

## 9.15 Future Architecture Direction

Future production architecture can add an authenticated API gateway, device
provisioning service, background queue, notification service, time-series
aggregation, secure firmware updates, monitoring, backups, and a dedicated
mobile or progressive web client. These additions should preserve the existing
separation between sensing, service, persistence, and presentation layers.
