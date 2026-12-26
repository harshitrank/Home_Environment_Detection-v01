# 10. UML Diagrams

## 10.1 Purpose

The following diagrams describe Habitat from user, structural, interaction, and
state perspectives. They represent the current prototype and provide a model
for future backend authorization, multi-room support, and production device
management.

## 10.2 Use-Case Diagram

```mermaid
flowchart LR
    Resident[Homeowner / resident]
    HomeAdmin[Home administrator]
    Installer[Installer / technical operator]
    PlatformAdmin[Platform administrator]
    Reviewer[Project reviewer]
    Sensor[ESP32 sensor gateway]
    Database[(Supabase database)]

    subgraph Habitat[Habitat system]
        SignIn((Sign in / demo entry))
        Overview((View home overview))
        Analytics((Review analytics))
        Devices((Manage devices))
        Schedules((Manage schedules))
        Suggestions((Use suggestions))
        Wellness((Use wellness tools))
        Settings((Configure preferences))
        Reports((Export reports))
        Users((Manage users))
        Fleet((Review device fleet))
        Read((Provide sensor readings))
        Store((Store reading history))
    end

    Resident --> SignIn
    Resident --> Overview
    Resident --> Analytics
    Resident --> Schedules
    Resident --> Suggestions
    Resident --> Wellness
    Resident --> Settings
    HomeAdmin --> Overview
    HomeAdmin --> Devices
    HomeAdmin --> Settings
    HomeAdmin --> Analytics
    Installer --> Devices
    Installer --> Settings
    Installer --> Read
    PlatformAdmin --> Users
    PlatformAdmin --> Fleet
    PlatformAdmin --> Reports
    PlatformAdmin --> Store
    Reviewer --> SignIn
    Reviewer --> Overview
    Reviewer --> Reports
    Sensor --> Read
    Read --> Store
    Database --> Store
```

## 10.3 Actor Descriptions

| Actor | Description |
| --- | --- |
| Homeowner / resident | Uses the dashboard to view conditions, analytics, routines, suggestions, and wellness features |
| Home administrator | Configures devices, rooms, sensor connections, and household preferences |
| Installer / technical operator | Installs hardware, uploads firmware, verifies wiring, and troubleshoots connectivity |
| Platform administrator | Reviews users, device fleet health, platform summaries, and reports |
| Project reviewer | Uses the demo flow to inspect the prototype and sample workflows |
| ESP32 sensor gateway | Reads connected sensors and serves the current `/data` payload |
| Supabase database | Persists readings and application state when configured |

## 10.4 Component Diagram

```mermaid
flowchart TB
    subgraph Presentation[Presentation components]
        HomePages[Homeowner pages]
        AdminPages[Administrator pages]
        BrowserJS[app.js and admin.js]
        Styles[styles.css and admin.css]
    end

    subgraph Application[Application components]
        HTTP[Python HTTP server]
        Routes[API route handler]
        Static[Static file service]
        Poller[ESP32 polling worker]
        Validator[Sensor payload validator]
        State[Latest state manager]
        Reports[CSV report generator]
    end

    subgraph Persistence[Persistence components]
        Driver[psycopg database driver]
        Migration[Supabase migrations]
        PostgreSQL[(Supabase PostgreSQL)]
    end

    subgraph Hardware[Hardware components]
        Firmware[HabitatMonitor ESP32 firmware]
        DHT[DHT11]
        Air[MQ-135]
        Gas[MQ-6]
        Noise[MAX4466]
        Flame[Flame sensor]
    end

    HomePages --> BrowserJS
    AdminPages --> BrowserJS
    HomePages --> Styles
    AdminPages --> Styles
    BrowserJS --> HTTP
    HTTP --> Routes
    HTTP --> Static
    Routes --> State
    Routes --> Reports
    Poller --> Validator
    Validator --> Firmware
    Firmware --> DHT
    Firmware --> Air
    Firmware --> Gas
    Firmware --> Noise
    Firmware --> Flame
    State --> Driver
    Reports --> Driver
    Driver --> PostgreSQL
    Migration --> PostgreSQL
```

## 10.5 Domain Class Diagram

```mermaid
classDiagram
    class User {
        +id: string
        +email: string
        +role: string
        +homeId: string
    }

    class Home {
        +id: string
        +name: string
        +location: string
    }

    class Room {
        +id: string
        +name: string
        +homeId: string
    }

    class Device {
        +id: string
        +serialNumber: string
        +name: string
        +status: string
        +firmware: string
        +roomId: string
    }

    class SensorSource {
        +id: string
        +endpoint: string
        +sourceType: string
    }

    class SensorReading {
        +id: string
        +recordedAt: datetime
        +temperatureC: float
        +humidityPercent: float
        +airAdc: int
        +gasAdc: int
        +noiseAdc: int
        +flameDetected: bool
        +dhtError: bool
    }

    class UserPreference {
        +id: string
        +key: string
        +value: string
    }

    class Schedule {
        +id: string
        +name: string
        +category: string
        +description: string
        +recurrence: string
        +time: time
        +enabled: bool
    }

    class Suggestion {
        +id: string
        +title: string
        +description: string
        +category: string
    }

    class SavedSuggestion {
        +id: string
        +savedAt: datetime
    }

    class WellnessCheckIn {
        +id: string
        +recordedAt: datetime
        +response: string
    }

    Home "1" --> "many" Room : contains
    Home "1" --> "many" User : serves
    Room "1" --> "many" Device : hosts
    Device "1" --> "1" SensorSource : uses
    Device "1" --> "many" SensorReading : produces
    User "1" --> "many" UserPreference : owns
    User "1" --> "many" Schedule : creates
    User "1" --> "many" SavedSuggestion : saves
    SavedSuggestion "many" --> "1" Suggestion : references
    User "1" --> "many" WellnessCheckIn : records
```

## 10.6 Sensor Reading Sequence Diagram

```mermaid
sequenceDiagram
    actor User
    participant Browser
    participant API as Habitat API
    participant Poller as Polling worker
    participant ESP32
    participant Validator
    participant DB as PostgreSQL

    Poller->>ESP32: Request /data
    ESP32-->>Poller: Sensor JSON
    Poller->>Validator: Validate payload
    alt Valid payload
        Validator-->>Poller: Accepted values
        Poller->>DB: Insert timestamped reading
        Poller->>API: Update latest state
    else Invalid payload
        Validator-->>Poller: Validation error
        Poller->>API: Update error state
    end
    User->>Browser: Open overview
    Browser->>API: GET /api/latest
    API-->>Browser: Latest values and status
    Browser-->>User: Render cards and alerts
```

## 10.7 Device Pairing Sequence Diagram

```mermaid
sequenceDiagram
    actor Admin as Home administrator
    participant Browser
    participant API as Habitat service
    participant ESP32
    participant DB as PostgreSQL

    Admin->>Browser: Open Devices
    Browser->>API: Request device inventory
    API->>DB: Load devices and rooms
    DB-->>API: Device records
    API-->>Browser: Device inventory
    Admin->>Browser: Enter device name and room
    Browser->>API: Submit pairing/configuration
    API->>ESP32: Verify local sensor endpoint
    ESP32-->>API: Return current sensor response
    API->>DB: Save device and source association
    DB-->>API: Saved device
    API-->>Browser: Pairing result and status
    Browser-->>Admin: Show connected device
```

## 10.8 Schedule Management Sequence Diagram

```mermaid
sequenceDiagram
    actor User
    participant Browser
    participant API as Habitat service
    participant DB as PostgreSQL

    User->>Browser: Open Schedules
    Browser->>API: Request schedules
    API->>DB: Query user schedules
    DB-->>API: Schedule list
    API-->>Browser: Render routines
    User->>Browser: Create or edit routine
    Browser->>API: Submit name, category, recurrence, time
    API->>API: Validate schedule fields
    API->>DB: Insert or update schedule
    DB-->>API: Saved schedule
    API-->>Browser: Updated routine state
    Browser-->>User: Show active or disabled status
```

## 10.9 Report Generation Sequence Diagram

```mermaid
sequenceDiagram
    actor Admin as Platform administrator
    participant Browser
    participant Reports as Report module
    participant DB as PostgreSQL
    participant File as CSV download

    Admin->>Browser: Open Reports
    Browser->>Reports: Select report type
    Reports->>DB: Query authorized report data
    DB-->>Reports: User, device, or platform records
    Reports->>Reports: Filter fields and format rows
    Reports->>File: Generate CSV
    File-->>Browser: Download report
    Browser-->>Admin: Save report locally
```

## 10.10 Activity Diagram: Reading Processing

```mermaid
flowchart TD
    Start([Start polling cycle])
    Load[Load configured ESP32 origin]
    Request[Request /data]
    Reachable{Response received?}
    Parse[Parse JSON payload]
    Valid{Payload valid?}
    Store[Store reading with timestamp]
    Latest[Update latest state]
    Error[Record connection, parse, or validation error]
    Status[Update status for dashboard]
    Wait[Wait until next polling interval]
    End([Cycle complete])

    Start --> Load
    Load --> Request
    Request --> Reachable
    Reachable -->|No| Error
    Reachable -->|Yes| Parse
    Parse --> Valid
    Valid -->|No| Error
    Valid -->|Yes| Store
    Store --> Latest
    Latest --> Status
    Error --> Status
    Status --> Wait
    Wait --> End
```

## 10.11 Activity Diagram: User Dashboard Flow

```mermaid
flowchart TD
    Start([User opens Habitat])
    Entry[Show sign-in or demo entry]
    Choice{Valid preview entry?}
    Error[Show entry message]
    Dashboard[Open home overview]
    Review{User goal}
    Device[Open Devices]
    Analytics[Open Analytics]
    Routine[Open Schedules]
    Guide[Open Suggestions or Wellness]
    Settings[Open Settings]
    End([User completes action])

    Start --> Entry
    Entry --> Choice
    Choice -->|No| Error
    Error --> Entry
    Choice -->|Yes| Dashboard
    Dashboard --> Review
    Review -->|Check sensor| Analytics
    Review -->|Manage hardware| Device
    Review -->|Set routine| Routine
    Review -->|Get guidance| Guide
    Review -->|Change preferences| Settings
    Device --> End
    Analytics --> End
    Routine --> End
    Guide --> End
    Settings --> End
```

## 10.12 State Diagram: Sensor Source

```mermaid
stateDiagram-v2
    [*] --> Unconfigured
    Unconfigured --> Configured: Save private ESP32 address
    Configured --> Connecting: Start polling
    Connecting --> Online: Valid response received
    Connecting --> Offline: Timeout or connection failure
    Online --> Online: Valid response received
    Online --> Stale: No fresh response
    Online --> SensorError: Sensor error flag
    Stale --> Online: Fresh valid response
    Stale --> Offline: Repeated failures
    SensorError --> Online: Sensor recovers
    SensorError --> Offline: Device unavailable
    Offline --> Connecting: Retry polling
    Configured --> Unconfigured: Disconnect
```

## 10.13 State Diagram: Schedule

```mermaid
stateDiagram-v2
    [*] --> Draft
    Draft --> Active: Valid schedule submitted
    Draft --> Cancelled: Cancel
    Active --> Disabled: User disables routine
    Disabled --> Active: User enables routine
    Active --> Editing: Edit selected
    Disabled --> Editing: Edit selected
    Editing --> Active: Save enabled routine
    Editing --> Disabled: Save disabled routine
    Editing --> Cancelled: Cancel edit
    Cancelled --> [*]
```

## 10.14 State Diagram: Device

```mermaid
stateDiagram-v2
    [*] --> Unpaired
    Unpaired --> Pairing: Add device submitted
    Pairing --> Online: Endpoint verified
    Pairing --> NeedsReview: Verification failed
    Online --> Offline: Polling fails
    Offline --> Online: Polling succeeds
    Online --> NeedsReview: Low battery, old firmware, or sensor issue
    NeedsReview --> Online: Issue resolved
    NeedsReview --> Offline: Device unavailable
    Offline --> Unpaired: Remove device
```

## 10.15 UML Interpretation Notes

- The diagrams model the current prototype and intended service boundaries;
  deployed database columns and permissions remain authoritative in migrations
  and backend code.
- Browser-local preview interactions are shown as application actions even
  where a production implementation would require an authenticated API.
- A sensor reading is not considered valid merely because it is numeric; it must
  also satisfy the payload and range rules.
- A schedule represents a routine or reminder in the current project. It does
  not imply direct control of household mains equipment.
- Device and platform administration must be protected by server-side roles in
  a production deployment.
