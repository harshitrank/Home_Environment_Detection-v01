# Habitat

Habitat is a responsive home environment dashboard backed by Supabase PostgreSQL. It includes homeowner pages for sensor readings, analytics, device management, schedules, suggestions, and wellness, plus a separate administrator preview.

## Open the project

No package installation or build step is required. Start the Supabase-backed local server:

```sh
python3 ../../backend/src/sensor_store.py
```

Then visit [http://127.0.0.1:5500](http://127.0.0.1:5500). Stop the server with `Ctrl+C`.

## Pages

| Page | File | What it shows |
| --- | --- | --- |
| Sign in and registration preview | `index.html` | Habitat introduction, local account form, and demo-user shortcut |
| Home overview | `dashboard.html` | Sample readings by default, or current ESP32 readings when configured |
| Devices | `device-pairing.html` | Example sensors, a pairing dialog, and device actions |
| Analytics | `analytics.html` | Example environmental trends and readings |
| Schedules | `schedules.html` | Example routines with local filters and toggles |
| Suggestions | `suggestions.html` | Home ideas with save and unsave controls |
| Wellness | `wellness.html` | Mood check-in, scripted chat, and breathing exercise |
| Settings | `settings.html` | Profile and preference preview |
| Terms | `terms.html` | Terms for the demonstration preview |
| Admin overview | `admin/index.html` | Sample platform metrics and activity |
| Admin users | `admin/users.html` | Sample user directory and search |
| Admin devices | `admin/devices.html` | Sample device fleet |
| Admin reports | `admin/reports.html` | Local sample CSV exports |
| Admin settings | `admin/settings.html` | Example platform configuration |

## Floating assistant

After signing in or choosing the demo-user shortcut, a chatbot button is available throughout the homeowner workspace. Drag it to reposition it; it stays inside the screen and remembers its position across pages. Keyboard users can move the focused button with the arrow keys. The sign-in page does not display the assistant. Replies are scripted preview responses, not a connected AI service.

On the Home overview, drag a sensor card by its grip to change the card order. Keyboard users can focus a grip and press **Alt+↑** or **Alt+↓**. The order is saved with the sensor display preferences.

## Project files

- `styles.css` and `admin/admin.css` contain the homeowner and admin styles.
- `app.js` powers homeowner-page interactions.
- `admin/admin.js` powers admin navigation, search, and report downloads.
- `assets/LOGO_ICON.png` is the shared brand icon.
- `../firmware/HabitatMonitor/HabitatMonitor.ino` reads the DHT11, MQ-135, MQ-6, MAX4466, and flame sensor, and serves the `/data` API for the dashboard.
- `tables/` contains CSV schema references for the preview UI.

## Supabase database

Run the Supabase-backed app server:

```sh
python3 ../../backend/src/sensor_store.py
```

Then open `http://127.0.0.1:5500`. The server polls the configured ESP32 `/data` endpoint every 2.5 seconds and stores readings, schedules, devices, and application state in Supabase PostgreSQL. No local SQLite database file or local history is used.

## Connect the ESP32 to Habitat

The firmware in [`../firmware/HabitatMonitor/HabitatMonitor.ino`](../firmware/HabitatMonitor/HabitatMonitor.ino) serves sensor data at `http://<ESP32-IP>/data`. The Habitat Overview polls this endpoint every 2.5 seconds and shows the latest temperature, humidity, MQ-135 raw ADC, MQ-6 raw ADC, MAX4466 peak-to-peak value, flame status, and threshold alerts. It does not expose a CO₂ value because this sensor set has no CO₂ sensor.

The earlier standalone sketch can serve its own dashboard, but its `/data` response has no CORS header, so a separate Habitat page cannot read it in a browser. Use the integrated sketch below; it includes the required CORS/OPTIONS handling and the full response fields expected by Habitat.

1. Open [`../firmware/HabitatMonitor/HabitatMonitor.ino`](../firmware/HabitatMonitor/HabitatMonitor.ino) in Arduino IDE, install its listed libraries, and select **ESP32 Dev Module**.
2. Set `WIFI_SSID` and `WIFI_PASSWORD` locally in the sketch. Do not commit Wi-Fi credentials or expose this unauthenticated prototype API to the public internet.
3. Keep the computer and ESP32 on the same Wi-Fi network. Upload the sketch and note the device IP printed to Serial Monitor.
4. Start `python3 sensor_store.py` from this `templates/` folder, then open `http://127.0.0.1:5500`. The backend polls the ESP32 and stores readings continuously while the server is running.
5. The Overview, Devices, and Analytics pages use `http://172.20.10.3` by default and poll `/data` every 2.5 seconds. Change the ESP32 address in Settings if the device gets a different IP. The Overview and Analytics show all six current readings from the API; this firmware does not provide CO₂ or historical readings.

The firmware CORS allow-origin is set to `http://127.0.0.1:5500`. If Habitat is served from another origin, change `APP_ORIGIN` in the sketch to that exact origin and re-upload the sketch. The ESP32 must run this integrated Habitat sketch: the earlier standalone sketch has no CORS headers, so a successful `http://<ESP32-IP>/data` response alone does not mean the browser can read it. Opening the UI directly with `file://` will not provide a reliable cross-origin connection.

MQ-135/MQ-6 values are raw ADC readings, not AQI or calibrated gas concentrations. The MAX4466 value is a relative peak-to-peak ADC measurement, not dBA. Keep every ESP32 GPIO input at or below 3.3 V: use a divider for MQ analog outputs and level-shift any 5 V MAX4466 or flame-module output. The shown alert thresholds are prototype values and must be calibrated for the actual sensors. This hardware and its flame module are **not certified life-safety devices**; keep approved smoke/fire alarms installed and do not use this prototype as their replacement. The ESP32 API sends current values only; Habitat's local service stores timestamped samples for the last 72 hours. Remaining demo devices and other preview pages are illustrative.

## Alternative sensor hardware plan

The following is an alternative hardware design, separate from the DHT11/MQ-135/MQ-6 firmware above. Do not use its wiring diagram as the pinout for that firmware. The sample devices and readings cover the living room, bedroom, and kitchen. For room-by-room readings, build **three sensor nodes, one per room**. The dashboard and pairing dialog also support an optional nursery room; add a fourth node only if you create and monitor that room. A practical, specific component set for each alternative node is:

| Part name | Quantity | What it does |
| --- | ---: | --- |
| **ESP32 development board** (Espressif ESP32-WROOM-32 based board) | 1 per room (3) | Microcontroller with Wi-Fi. Reads the sensors, adds the room/device ID and timestamp, and sends readings to the backend. |
| **Sensirion SEN55** environmental sensor | 1 per room (3) | Measures particulate matter (PM), and provides VOC and NOx indices, temperature, and relative humidity. Useful for the air-quality and comfort readings. It does **not** measure CO₂. [Manufacturer details](https://sensirion.com/products/catalog/SEN55). |
| **Sensirion SCD41** CO₂ sensor | 1 per room (3) | Measures actual CO₂ concentration; also has temperature and humidity sensing. This supports the dashboard's CO₂ field and the example ventilation threshold. [Manufacturer details](https://sensirion.com/products/catalog/SCD41). |
| **Hanwei/Winsen MQ-2 smoke and combustible-gas sensor module** | 1 per room (3), for prototype monitoring | Its heated tin-dioxide sensing element changes resistance in smoke and several combustible gases. Use its analog output with the ESP32 ADC and a voltage divider. It needs a long initial preheat/burn-in and calibration; it is cross-sensitive and is **not a certified fire alarm**. [Manufacturer data](https://www.winsen-sensor.com/product/mq-2.html). |
| **TDK InvenSense T5848 I²S MEMS microphone** (on a compatible breakout/evaluation board) | 1 per room (3) | Samples sound as digital I²S audio. The ESP32 should calculate a short-window sound level and discard the audio samples. Calibrate before labeling a value as dBA; otherwise display a relative sound level. [Manufacturer details](https://www.invensense.com/en-us/products/microphone/t5848). |
| **5 V active piezo buzzer** plus NPN transistor/MOSFET driver and resistor | 1 per room (3) | Audible local alert controlled by the ESP32. Drive it through the transistor, not directly from a GPIO. A buzzer is an actuator, not a sensor. |
| USB power supply and cable for the ESP32 board | 1 per room (3) | Powers the node. Select a supply that meets the board and sensor breakout requirements. |

**Humidity is already covered:** the SEN55 and SCD41 both provide relative-humidity readings, so this project does not need a separate humidity module. Use the SEN55 reading as the room's primary humidity value and optionally compare it with the SCD41 as a diagnostic.

The SEN55 and SCD41 communicate over I²C. The SEN55 needs a 5 V supply (within its specified range); the SCD41 can use 3.3 V. Check the specific breakout boards' requirements before wiring them to an ESP32; bare sensor modules and breakout boards can differ. Keep I²C pull-ups at 3.3 V and never connect a 5 V signal to an ESP32 GPIO. The MQ-2 heater also needs 5 V. Its analog output must be reduced to the ESP32 ADC's safe range before connection.

### Wiring diagram (one room node)

Build this circuit three times, assigning one ESP32 node to each room. The diagram shows wiring only; it does not show sensor readings or firmware output. Use the breakout-board labels for the SCD41. For the SEN55 cable, follow the sensor's pin numbers below.

```mermaid
flowchart LR
    USB["USB 5 V supply"] --> ESP["ESP32 DevKitC"]
    USB --> P5["Regulated 5 V rail"]
    ESP -- "3V3" --> P3["3.3 V rail"]
    P5 -- "5 V" --> SENP["SEN55 pin 1 · VDD"]
    P5 -- "GND" --> GND["Common ground"]
    ESP -- "GND" --> GND
    GND --> SENGND["SEN55 pin 2 · GND"]
    GND -- "SEN55 pin 5 · SEL to GND" --> SEL["I²C mode selected"]
    ESP -- "GPIO21 · SDA" --> SDA["Shared SDA · 3.3 V pull-up"]
    ESP -- "GPIO22 · SCL" --> SCL["Shared SCL · 3.3 V pull-up"]
    P3 -. "10 kΩ pull-up if not already on modules" .-> SDA
    P3 -. "10 kΩ pull-up if not already on modules" .-> SCL
    SDA --> SENSDA["SEN55 pin 3 · SDA"]
    SCL --> SENCLK["SEN55 pin 4 · SCL"]
    SENNC["SEN55 pin 6 · NC"]
    SDA --> CO2SDA["SCD41 SDA"]
    SCL --> CO2SCL["SCD41 SCL"]
    P3 -- "3.3 V" --> CO2VDD["SCD41 VDD"]
    GND --> CO2GND["SCD41 GND"]
    P5 -- "5 V" --> MQVCC["MQ-2 VCC"]
    GND --> MQGND["MQ-2 GND"]
    MQAO["MQ-2 AO"] --> R1["15 kΩ series resistor"]
    R1 --> ADC["ESP32 GPIO35 · ADC node"]
    ADC --> R2["22 kΩ divider resistor"]
    R2 --> GND
    P3 --> MICVDD["T5848 breakout · 3.3 V"]
    GND --> MICGND["T5848 breakout · GND"]
    GND --> MICLR["T5848 LR · GND for left channel"]
    ESP -->|"GPIO26 · I²S SCK/BCLK"| MICCLK["T5848 SCK"]
    ESP -->|"GPIO25 · I²S WS/LRCLK"| MICWS["T5848 WS"]
    MICSD["T5848 SD"] -->|"I²S data"| MICDATA["ESP32 GPIO34 · input"]
    ESP -->|"GPIO27 through 1 kΩ"| BASE["NPN base"]
    GND --> EMITTER["NPN emitter"]
    COLLECTOR["NPN collector"] --> BUZZERNEG["Buzzer −"]
    P5 --> BUZZERPOS["Buzzer + · 5 V"]
```

| ESP32 / rail | SEN55 cable pin | SCD41 breakout | Connection |
| --- | --- | --- | --- |
| GPIO21 (SDA) | Pin 3 (SDA) | SDA | Join to the same SDA bus |
| GPIO22 (SCL) | Pin 4 (SCL) | SCL | Join to the same SCL bus |
| Regulated 5 V | Pin 1 (VDD) | — | SEN55 supply only |
| 3V3 | — | VDD | SCD41 supply |
| GND | Pin 2 (GND), Pin 5 (SEL) | GND | Common ground; SEN55 SEL must be grounded for I²C |
| Not connected | Pin 6 (NC) | — | Leave SEN55 pin 6 unconnected |
| GPIO35 (ADC) | — | — | MQ-2 AO → 15 kΩ series resistor → ADC node; connect 22 kΩ from that node to common GND. MQ-2 VCC uses 5 V; do not connect its digital output to ESP32 GPIO |
| GPIO26 / GPIO25 / GPIO34 | — | — | T5848 breakout SCK / WS / SD respectively; power the breakout as its documentation specifies (3.3 V logic) and connect LR for the selected channel |
| GPIO27 | — | — | Connect through a 1 kΩ resistor to NPN base; emitter to common GND; collector to buzzer negative; buzzer positive to its rated supply (5 V in this example) |

Use a stable 5 V supply with enough current for the ESP32, SEN55, MQ-2 heater, and buzzer; do not power the SEN55 or MQ-2 heater from the ESP32's 3V3 pin. The SEN55 connector is a six-pin ACES connector; Sensirion lists JST GHR-06V-S as a compatible cable connector. Keep sensor wiring short. Check the I²C modules for onboard pull-ups; ensure they pull up to 3.3 V and avoid duplicate pull-ups unnecessarily. Use a breakout/evaluation board for the fine-pitch T5848 microphone unless you can assemble its bare surface-mount package correctly. [SEN55 pinout](https://sensirion.com/media/documents/6791EFA0/62A1F68F/Sensirion_Datasheet_Environmental_Node_SEN5x.pdf) · [SCD41 I²C interface](https://sensirion.com/media/documents/E0F04247/631EF271/CD_DS_SCD40_SCD41_Datasheet_D1.pdf) · [MQ-2 data](https://www.winsen-sensor.com/product/mq-2.html) · [T5848 data](https://www.invensense.com/en-us/products/microphone/t5848) · [ESP32 DevKitC pinout](https://docs.espressif.com/projects/esp-idf/en/v5.2.1/esp32/hw-reference/esp32/get-started-devkitc.html).

### What each sensor does and when to alert

- **SEN55 air-quality node:** an internal fan draws room air through the sensor. A laser and optical detector estimate particulate matter (PM); its gas-sensing element reports VOC and NOx indices. Its integrated temperature/humidity sensor reports room comfort conditions. Start its measurement mode over I²C and poll the values while the node is running. Trigger a configurable air-quality warning when a validated PM/air-quality rule stays out of range for the configured duration. Do not label VOC/NOx index alone as AQI. [SEN55 overview](https://sensirion.com/products/catalog/SEN55) · [Particulate measurement principle](https://sensirion.com/products/product-insights/specialist-articles/particulate-matter-sensing-for-air-quality-measurements).
- **SCD41 CO₂ and humidity sensor:** uses photoacoustic NDIR: modulated infrared light absorbed by CO₂ creates a pressure signal that the sensor measures. Its built-in temperature/humidity element also reports RH/T. Use it for CO₂ trends and the sample fresh-air reminder; raise a CO₂ alert only after a configurable limit and duration are met. [SCD41 sensing principle and range](https://sensirion.com/products/catalog/SCD41).
- **Humidity:** no new part is required. Both SEN55 and SCD41 report relative humidity. Store `% RH`; use SEN55 as the primary UI value. Warn when it remains outside user-configured bounds, with hysteresis or a clear/recovery margin to stop rapid alert toggling.
- **MQ-2 smoke/gas prototype sensor:** a heater warms a tin-dioxide sensing layer. Reducing gases and smoke change the layer's electrical resistance; the module converts that change into an analog voltage (some boards also have an adjustable digital comparator output). It also responds to several flammable gases and alcohol, so it cannot identify smoke uniquely. It needs a long initial preheat (manufacturer data says over 24 hours), baseline calibration, and threshold testing. Use it only as a supplementary coursework/prototype indicator. **It is not a certified smoke alarm and must not replace one.** Keep a certified, independently powered smoke alarm installed in the appropriate places under local fire guidance; the IoT app can report a separate MQ-2 threshold event. [MQ-2 manufacturer data](https://www.winsen-sensor.com/product/mq-2.html) · [U.S. Fire Administration smoke-alarm guidance](https://www.usfa.fema.gov/prevention/home-fires/prepare-for-fire/smoke-alarms/).
- **T5848 noise sensor:** its MEMS diaphragm moves with sound pressure; internal electronics digitize the signal and send PCM samples to the ESP32 over I²S. Compute a short-window RMS/weighted level locally, discard the PCM samples, and transmit only the resulting level. The mic's dBFS output is not automatically dBA SPL: use calibration against a sound-level reference before displaying dBA. Trigger a noise notification only when the chosen level remains above a user-set threshold for a set interval. This design should not record or upload speech. [T5848 manufacturer data](https://www.invensense.com/en-us/products/microphone/t5848).
- **Alert buzzer:** this is an output actuator, not a sensor. The ESP32 drives it through a transistor when local firmware detects a configured smoke/gas, noise, humidity, CO₂, or sensor-fault event. Keep urgent smoke alerts local so they can sound even if Wi-Fi or the backend is down; send a separate notification to the app when network service is available. Allow the user to silence a prototype buzzer, but do not let that silence or disable an independent certified smoke alarm.

**Air-quality naming:** label the UI value as `PM2.5` (or the pollutant actually reported) unless the backend calculates AQI using a documented standard and its required pollutant inputs. A particulate sensor or VOC/NOx index is not, by itself, a universal AQI measurement. Temperature and humidity are available from both recommended sensor modules; the SCD41 is included for its CO₂ measurement.

### How to build the live project

1. **Prototype one room first.** Connect an ESP32 board to one SEN55, SCD41, MQ-2, I²S microphone breakout, and transistor-driven buzzer. Verify each sensor on its own before assembling two more nodes. Keep the independent certified smoke alarm separate from this prototype.
2. **Give each node an identity.** Assign a unique device ID and a room name (`living-room`, `bedroom`, or `kitchen`). Keep credentials out of source control.
3. **Send readings over Wi-Fi.** Have the ESP32 publish timestamped environmental readings, MQ-2 raw/threshold status, and computed noise levels to a backend over MQTT or HTTPS. Never upload microphone audio. Espressif provides an [ESP-MQTT guide](https://docs.espressif.com/projects/esp-idf/en/stable/esp32/api-reference/protocols/mqtt.html). Use authenticated, encrypted connections in a deployed system.
4. **Add an application service.** Receive and validate readings, store them in a database, and expose authenticated API endpoints for the dashboard, analytics, and CSV exports. A browser page should not connect directly to a public MQTT broker with embedded secrets.
5. **Connect this front end.** Replace the fixed sample values in the HTML/`app.js` with data loaded from the API. Show a last-updated time and an offline/stale state when a node stops reporting.
6. **Verify room placement and readings.** Compare sensor output with the manufacturer's setup guidance and a suitable reference instrument. Add the remaining room nodes only after the first node works reliably.

```text
SEN55 + SCD41 + MQ-2 + I²S microphone → ESP32 → Wi-Fi → MQTT/API → database → Habitat dashboard
                                                └── GPIO → transistor → local alert buzzer
```

The UI's schedules are currently visual examples. To control ventilation, add a separately designed, appropriately rated actuator and a secured control service; do not connect household mains equipment directly to a sensor node or treat sample thresholds as a certified safety system. MQ sensors and the flame module are supplementary prototype features; install certified, independently powered smoke alarms according to local fire guidance. The Overview, Devices, and Analytics use the configured ESP32 address (default `http://172.20.10.3`). The existing device names and sample readings are listed in [`../SENSOR_LIST.md`](../SENSOR_LIST.md).

## Preview behavior and limitations

This repository includes a local SQLite reading-history service, but no real authentication. The sign-in form accepts entered values locally and sets a browser `localStorage` demo session; the demo-user shortcut opens the preview as “Demo User.” Neither path verifies credentials or protects dashboard or admin pages. Do not enter real passwords or sensitive information.

The Overview, Devices, and Analytics show current readings from the ESP32. The backend polls the configured sensor continuously while it runs and stores readings in SQLite with rolling three-day retention. Analytics charts and the recent-samples table read from this stored history. Use **Customize readings** on the Overview to choose visible sensor cards and adjust app alert thresholds. These settings are saved in browser `localStorage` and change only Habitat's display alerts; they do not configure the ESP32 or control hardware. Profile edits, schedules, and other preview actions are also stored locally.

## Customization

Edit the HTML files to change page content, `styles.css` or `admin/admin.css` to change presentation, and the corresponding JavaScript file to change preview interactions. Relative links and asset paths assume the files stay in their current directory structure.
# Habitat web frontend

This folder contains the homeowner pages, administrator preview, styles, scripts, assets, and CSV table schemas.

Start from the project root:

```sh
python3 backend/src/sensor_store.py
```
