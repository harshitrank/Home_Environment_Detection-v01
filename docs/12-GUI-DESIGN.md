# 12. GUI Design

## 12.1 GUI Overview

Habitat uses a calm, dashboard-oriented interface for presenting home
environment information. The design prioritizes readable status, clear next
actions, responsive layouts, and separation between resident features and
administrator operations.

The interface is implemented as static HTML pages with shared CSS and
JavaScript behavior. The homeowner workspace uses `styles.css` and `app.js`;
the administrator workspace uses `admin/admin.css` and `admin/admin.js`.

## 12.2 Design Goals

The GUI is designed to:

- Make current home conditions understandable at a glance.
- Make stale, offline, and attention states visible.
- Reduce the need to interpret raw sensor output.
- Keep navigation consistent across homeowner pages.
- Provide short paths from a reading to a useful action.
- Support keyboard and small-screen interaction.
- Separate operational administration from household use.
- Communicate prototype and safety limitations clearly.

## 12.3 Information Architecture

```mermaid
flowchart TD
    Entry[Sign in / demo entry]
    Home[Homeowner workspace]
    Overview[Overview]
    Devices[Devices]
    Analytics[Analytics]
    Schedules[Schedules]
    Suggestions[Suggestions]
    Wellness[Wellness]
    Settings[Settings]
    Terms[Terms]
    Admin[Administrator workspace]
    AdminOverview[Admin overview]
    AdminUsers[Users]
    AdminDevices[Devices]
    AdminReports[Reports]
    AdminSettings[Admin settings]

    Entry --> Home
    Home --> Overview
    Home --> Devices
    Home --> Analytics
    Home --> Schedules
    Home --> Suggestions
    Home --> Wellness
    Home --> Settings
    Settings --> Terms
    Admin --> AdminOverview
    Admin --> AdminUsers
    Admin --> AdminDevices
    Admin --> AdminReports
    Admin --> AdminSettings
    AdminOverview --> Home
```

## 12.4 Homeowner Layout

The primary homeowner pages use a shared shell:

```text
┌──────────────────────────────────────────────────────────────┐
│ Sidebar: Habitat · navigation              Topbar: breadcrumb │
├──────────────────────────────────────────────────────────────┤
│                                                              │
│ Page heading, description, and primary action                 │
│                                                              │
│ Summary panel or connection status                            │
│                                                              │
│ Main cards, tables, charts, forms, or workflow content         │
│                                                              │
│                                      Floating assistant        │
└──────────────────────────────────────────────────────────────┘
```

### Shared shell elements

- Habitat brand mark and application name.
- Navigation links for Overview, Devices, Analytics, Schedules, Suggestions,
  and Wellness.
- Active navigation state for the current page.
- Mobile menu control for narrow viewports.
- Breadcrumb or page context in the topbar.
- Connection or live-data indicator where relevant.
- Notification affordance where supported.
- Floating assistant on homeowner workspace pages.

## 12.5 Sign-In and Entry Page

### Purpose

The entry page introduces Habitat and provides access to the demonstration or
future authenticated workspace.

### Layout

- **Introduction panel:** Habitat identity, short value statement, and home
  environment message.
- **Entry panel:** Email field, password field, sign-in button, demo-user button,
  account creation action, and privacy note.
- **Prototype notice:** Clarifies that authentication is not connected in the
  static preview.

### Interaction states

| State | GUI behavior |
| --- | --- |
| Empty form | Show placeholders and allow entry |
| Invalid or incomplete form | Show an inline message near the form |
| Demo selected | Open homeowner workspace as demo user |
| Sign-in submitted | Show local preview response or future authentication result |

## 12.6 Home Overview Design

### Purpose

The Overview page is the first destination after entry. It presents the current
state of the connected home and prioritizes readings that need attention.

### Main regions

1. Page heading with greeting and current-home context.
2. Live connection indicator and last-update information.
3. Summary or insight panel with a short environmental message.
4. Sensor card grid for temperature, humidity, air, gas, noise, and flame.
5. Device or room summary.
6. Quick actions to devices, analytics, schedules, or settings.

### Sensor card design

Each sensor card should include:

- Sensor name.
- Room or source context.
- Current value and unit.
- Short interpretation or status.
- Visual state such as good, warning, offline, or error.
- Last-updated information when useful.
- Card grip or control if reordering is available.

```text
┌───────────────────────┐
│ Temperature      ⋮    │
│                       │
│ 22.4 °C               │
│ Comfortable           │
│ Living room           │
│ Updated just now      │
└───────────────────────┘
```

### Attention hierarchy

1. Critical-looking prototype state or sensor failure.
2. Offline or stale connection state.
3. Warning threshold.
4. Normal reading and contextual trend.
5. Optional guidance or suggestion.

The visual hierarchy must not imply that prototype sensor values are certified
life-safety alerts.

## 12.7 Devices Page Design

The Devices page presents the connected sensor inventory and supports pairing or
maintenance actions.

### Components

- Device count and connection summary.
- Device cards or table rows.
- Status pill for online, offline, or review state.
- Room, serial, model, battery, and firmware metadata.
- Add Device button.
- Device action button.
- Pairing dialog with device name and room fields.

### Device card example

```text
┌────────────────────────────────────┐
│ Online                         ⋮   │
│ Habitat Sensor One                 │
│ Living room · HBT-2048             │
│ Battery 86% · Firmware 2.4.1       │
│                    View details    │
└────────────────────────────────────┘
```

## 12.8 Analytics Page Design

### Purpose

The Analytics page gives users more detail than the Overview while keeping
reading quality and freshness visible.

### Main regions

- Page heading with live sensor-data label.
- ESP32 connection indicator.
- Export snapshot action.
- Metric cards for current values.
- Trend chart or visual summary.
- Recent-samples table.
- Empty, loading, stale, and error states.

### Data-quality presentation

The page should show:

- Source device.
- Last successful update.
- Selected time range.
- Missing or unsupported measurements.
- Whether values are raw prototype indicators or calibrated metrics.

## 12.9 Schedules Page Design

The Schedules page uses cards to make routines easy to scan and toggle.

### Schedule card contents

- Routine category and icon.
- Routine name.
- Enable/disable switch.
- Description.
- Recurrence and time.
- Active or disabled status pill.
- Edit routine action.

### Create/edit dialog

The schedule dialog contains:

- Routine name input.
- Category selector.
- Description input.
- Recurrence input or selector.
- Time input.
- Cancel action.
- Create or save action.
- Inline validation message.

The form should preserve the user's input after a validation error and move
focus to the first invalid field.

## 12.10 Suggestions Page Design

The Suggestions page displays approachable, general ideas as cards.

### Suggestion card contents

- Category label.
- Suggestion title.
- Short description.
- Room or context label where relevant.
- Save or unsave control.
- Optional link to create a related schedule.

Saved state should be represented by text and not color alone. Suggestions must
be labeled as general guidance rather than professional or medical advice.

## 12.11 Wellness Page Design

The Wellness page uses a softer visual treatment while retaining the shared
Habitat navigation.

### Main regions

- Introductory mental-wellness heading.
- Mood or wellbeing check-in.
- Scripted assistant conversation area.
- Breathing exercise panel.
- Short, calm next-step prompt.

The page should avoid presenting wellness interactions as diagnosis or
treatment. Any private check-in information should be stored and displayed only
with appropriate authorization in a production system.

## 12.12 Settings Page Design

Settings is divided into clearly labeled sections:

1. **Profile:** User identity and profile information.
2. **Preferences:** Environmental alerts, daily summaries, and product tips.
3. **Units and display:** Temperature unit and time zone.
4. **ESP32 sensor connection:** Address input, save, and disconnect controls.
5. **Connected home:** Sensor count, online/offline summary, and device link.
6. **Home location:** Optional location context.
7. **Account and privacy:** Terms and logout.

### Connection form

The ESP32 connection form should display:

- The expected private-network URL format.
- A clear save action.
- A disconnect action.
- A success or error message with `role="status"`.
- A warning that the computer and ESP32 must share a network.

## 12.13 Administrator GUI

The administrator interface has a separate visual shell to distinguish
platform-level operations from household pages.

```text
┌──────────────────────────────────────────────────────────────┐
│ Habitat Admin                                                │
├───────────────┬──────────────────────────────────────────────┤
│ Overview      │ Breadcrumb                                   │
│ Users         │ Page heading and toolbar                     │
│ Devices       │                                              │
│ Reports       │ Metrics, tables, device cards, or reports    │
│ Settings      │                                              │
│ User dashboard│                                              │ 
└───────────────┴──────────────────────────────────────────────┘
```

### Administrator pages

| Page | GUI purpose |
| --- | --- |
| Admin overview | Platform metrics and activity summary |
| Users | Searchable user directory and account information |
| Devices | Device fleet health, battery, firmware, and review status |
| Reports | User, device, and platform export actions |
| Settings | Example platform configuration |

Production administrator pages must be protected by server-side role checks,
audit logging, and data-minimizing views.

## 12.14 Visual Design System

### Color semantics

Colors should communicate state consistently:

| Semantic state | Intended use |
| --- | --- |
| Green | Healthy, online, active, or comfortable |
| Amber | Attention, approaching threshold, or pending action |
| Red | Error, offline, critical-looking prototype state, or review required |
| Blue | Informational, device, or connection context |
| Violet | Wellness, suggestion, or calm supporting content |
| Neutral | Backgrounds, borders, disabled controls, and supporting text |

Every important state must also include text, iconography, or a label. Color
alone must not communicate status.

### Typography

The interface uses a strong heading hierarchy:

- Page title for the current task.
- Section heading for a related group of controls or data.
- Card title for a metric, device, or routine.
- Supporting text for context, units, and limitations.
- Eyebrow or label for category and metadata.

Text should remain readable at browser zoom and on narrow screens. Long values
should wrap rather than overflow cards or tables.

### Spacing and surfaces

The layout uses consistent spacing between navigation, page headings, panels,
cards, and form controls. Panels use visible boundaries and sufficient contrast
to separate current values from supporting information.

## 12.15 Reusable Components

| Component | Usage |
| --- | --- |
| Button | Primary, outline, quiet, danger, and small actions |
| Status pill | Online, offline, active, disabled, or review states |
| Metric card | Current environmental reading |
| Device card | Device identity and health |
| Schedule card | Routine details and toggle |
| Panel | Grouped information or settings section |
| Dialog | Add, edit, or focused form workflow |
| Switch | Boolean preference or schedule state |
| Toast or status message | Result of a save, error, or connection attempt |
| Breadcrumb | Current position in a page hierarchy |
| Data table | Recent samples, users, devices, or reports |
| Floating assistant | Scripted guidance interaction in homeowner pages |

Components should preserve the same wording, focus behavior, status semantics,
and spacing across pages.

## 12.16 Responsive Design

### Desktop

- Persistent sidebar navigation.
- Multi-column metric and device grids.
- Wide tables and chart areas.
- Page heading actions aligned to the right.

### Tablet

- Reduced sidebar width or collapsible navigation.
- Two-column cards where space permits.
- Tables may scroll horizontally or collapse into cards.

### Mobile

- Collapsible navigation opened through the mobile menu button.
- Single-column card layout.
- Full-width primary actions.
- Dialogs sized to the viewport with visible close controls.
- Tables converted to stacked detail groups where appropriate.
- Floating assistant kept inside the visible screen.

## 12.17 Interaction and Feedback States

Every data-driven component should account for the following states:

| State | Expected presentation |
| --- | --- |
| Loading | Skeleton, progress message, or disabled action |
| Empty | Clear explanation and useful next action |
| Healthy | Current data and normal status |
| Warning | Value, reason, and recommended review |
| Offline | Last-known state, timestamp, and retry or settings action |
| Error | Human-readable message and recovery guidance |
| Saved | Confirmation and updated control label |
| Unsaved changes | Clear cancel, save, or discard choice |
| Disabled | Reduced emphasis with an explanation where necessary |

Messages should be concise, placed close to the affected control, and exposed
to assistive technologies through appropriate live-region semantics.

## 12.18 Accessibility Requirements

The GUI should meet the following requirements:

- Use semantic headings in logical order.
- Give every form field a visible label.
- Provide accessible names for icon-only buttons.
- Keep keyboard focus visible.
- Make all actions reachable without a mouse.
- Provide keyboard alternatives for drag-based interactions.
- Use sufficient color contrast for text and controls.
- Do not rely on color alone for status or saved state.
- Announce important dynamic status changes.
- Make dialogs trap focus and return focus to their trigger on close.
- Support browser zoom without clipping content.
- Provide meaningful alternative text for images and logos.

## 12.19 GUI Safety and Privacy Notices

The GUI should display or link to the following boundaries:

- Raw ADC readings are prototype indicators unless calibrated.
- The system is not a certified fire, smoke, gas, medical, or emergency device.
- Certified alarms must remain installed.
- Browser preview authentication is not production account security.
- Users should not enter real passwords into an unconnected static preview.
- Home, device, and wellness data should be protected in production.
- Sensor connection addresses and credentials should not be publicly exposed.

## 12.20 GUI Testing Checklist

Before release, test each page for:

1. Correct navigation and active-page state.
2. Keyboard-only operation.
3. Visible focus and accessible labels.
4. Desktop, tablet, and mobile layouts.
5. Loading, empty, offline, and error states.
6. Long names, large values, and missing measurements.
7. Dialog open, validation, save, cancel, and close behavior.
8. Screen-reader announcements for dynamic status.
9. Correct display of temperature units and time zone.
10. Privacy and prototype safety messaging.
