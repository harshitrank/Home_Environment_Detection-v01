/*
  ============================================================
              HOME ENVIRONMENT MONITOR
  ============================================================

  Board: ESP32 Dev Module

  COMPONENTS:
  1. ESP32 Dev Module
  2. DHT11 Temperature & Humidity Sensor
  3. MQ135 Air Quality Sensor
  4. MQ6 Gas Sensor
  5. MAX4466 Microphone Sensor
  6. Flame Sensor
  7. Active Buzzer
  8. SSD1306 OLED 128x64

  LIBRARIES:
  - WiFi (ESP32 built-in)
  - WiFiMulti (ESP32 built-in)
  - WebServer (ESP32 built-in)
  - Wire
  - Adafruit GFX
  - Adafruit SSD1306
  - DHT sensor library
  - Adafruit Unified Sensor

  IMPORTANT:
  MQ135 / MQ6 powered by 5V:
  Use voltage divider on analog output:
  10K resistor: AO to ESP32 input
  20K resistor: ESP32 input to GND

  ESP32 GPIO maximum input voltage = 3.3V
*/

// ============================================================
// LIBRARIES
// ============================================================

#include <WiFi.h>
#include <WiFiMulti.h>
#include <WebServer.h>
#include <Wire.h>
#include <Adafruit_GFX.h>
#include <Adafruit_SSD1306.h>
#include <DHT.h>
#include <math.h>

// ============================================================
// MULTIPLE WIFI SETTINGS
// ============================================================

WiFiMulti wifiMulti;

// Add your Wi-Fi networks here.
// ESP32 connects to an available network.

void setupWiFiNetworks() {

  wifiMulti.addAP("Kano", "College@1010");

  wifiMulti.addAP("Harshit_Rank", "11223344");

  wifiMulti.addAP("Oppo", "11111111");


  // Add more networks if required.
}

// ============================================================
// PIN CONFIGURATION
// ============================================================

#define DHT_PIN       4
#define MQ135_PIN     34
#define MQ6_PIN       35
#define MIC_PIN       32
#define FLAME_PIN     27
#define BUZZER_PIN    26

#define OLED_SDA      21
#define OLED_SCL      22

#define FLAME_ACTIVE  LOW

// ============================================================
// SENSOR SETTINGS
// ============================================================

const int AIR_LIMIT = 2000;
const int GAS_LIMIT = 1800;
const int NOISE_LIMIT = 70;

const float DB_OFFSET = 30.0;

const float TEMP_LOW = 18.0;
const float TEMP_LIMIT = 35.0;

const float HUM_HIGH = 70.0;
const float HUM_LOW = 25.0;

const unsigned long SENSOR_MS = 2500;
const unsigned long WARMUP_MS = 120000;
const unsigned long HOLD_MS = 5000;

// ============================================================
// OBJECTS
// ============================================================

DHT dht(DHT_PIN, DHT11);

Adafruit_SSD1306 display(128, 64, &Wire, -1);

WebServer server(80);

// ============================================================
// GLOBAL VARIABLES
// ============================================================

bool oledReady = false;
bool dhtError = true;
bool warming = true;
bool wifiWasUp = false;

bool flame = false;
bool airAlert = false;
bool gasAlert = false;
bool noiseAlert = false;
bool tempAlert = false;
bool humAlert = false;

float temperature = 0;
float humidity = 0;

int air = 0;
int gas = 0;
int noise = 0;

float soundSum = 0;
float soundAvg = 0;

int soundCount = 0;

unsigned long lastRead = 0;
unsigned long lastMic = 0;
unsigned long lastWiFiCheck = 0;
unsigned long flameSeen = 0;

// ============================================================
// WEB DASHBOARD
// ============================================================

const char PAGE[] PROGMEM = R"rawliteral(
<!DOCTYPE html>
<html lang="en">
<head>

<meta charset="UTF-8">

<meta name="viewport"
content="width=device-width,initial-scale=1">

<title>Home Environment Monitor</title>

<style>

:root {
--ink:#14212b;
--mute:#66757f;
--line:#e3e9ed;
--ok:#0f7a55;
--bad:#c0341d;
}

* {
box-sizing:border-box;
}

body {
margin:0;
background:#f4f6f8;
color:var(--ink);
font-family:system-ui,sans-serif;
}

main {
max-width:760px;
margin:auto;
padding:20px 16px 32px;
}

header {
display:flex;
justify-content:space-between;
align-items:center;
margin-bottom:16px;
}

h1 {
font-size:18px;
margin:0;
}

#net {
font-size:13px;
padding:5px 12px;
border-radius:20px;
background:#fff;
border:1px solid var(--line);
}

.card {
background:#fff;
border:1px solid var(--line);
border-radius:16px;
padding:18px;
}

#top {
border-left:6px solid var(--ok);
margin-bottom:12px;
}

#top.bad {
border-left-color:var(--bad);
background:#fff5f3;
}

h2 {
font-size:22px;
margin:0 0 4px;
}

p {
margin:0;
color:var(--mute);
font-size:14px;
}

.grid {
display:grid;
gap:12px;
grid-template-columns:repeat(auto-fit,minmax(150px,1fr));
margin-bottom:12px;
}

.label {
font-size:13px;
color:var(--mute);
}

.num {
display:block;
font-size:34px;
font-weight:600;
margin:6px 0;
}

.state {
font-size:12px;
font-weight:600;
color:var(--ok);
}

.bad .state,
.bad .num,
.bad h2 {
color:var(--bad);
}

.card.bad {
border-color:#f0b8ae;
}

.track {
height:6px;
border-radius:3px;
background:var(--line);
margin:4px 0 8px;
}

.fill {
height:100%;
width:0;
border-radius:3px;
background:var(--ok);
transition:width .4s;
}

.bad .fill {
background:var(--bad);
}

.spark {
display:block;
width:100%;
height:40px;
fill:none;
stroke:var(--ok);
stroke-width:2;
}

footer {
margin-top:14px;
font-size:12px;
color:var(--mute);
text-align:center;
}

</style>

</head>

<body>

<main>

<header>
<h1>Home Monitor</h1>
<span id="net">Connecting</span>
</header>

<section class="card" id="top">

<h2 id="title">Checking</h2>

<p id="why">Waiting for sensor data</p>

</section>

<div class="grid">

<div class="card" id="cT">

<span class="label">Temperature</span>

<span class="num" id="t">--</span>

<span class="state" id="sT">Waiting</span>

<svg class="spark" viewBox="0 0 100 36"
preserveAspectRatio="none">

<polyline id="lT"
vector-effect="non-scaling-stroke"/>

</svg>

<p id="rT"></p>

</div>

<div class="card" id="cH">

<span class="label">Humidity</span>

<span class="num" id="h">--</span>

<span class="state" id="sH">Waiting</span>

<svg class="spark" viewBox="0 0 100 36"
preserveAspectRatio="none">

<polyline id="lH"
vector-effect="non-scaling-stroke"/>

</svg>

<p id="rH"></p>

</div>

</div>

<div class="grid">

<div class="card" id="cA">

<span class="label">Air Quality (Raw)</span>

<span class="num" id="a">--</span>

<div class="track">
<div class="fill" id="bA"></div>
</div>

<span class="state" id="sA">Waiting</span>

</div>

<div class="card" id="cG">

<span class="label">Gas (Raw)</span>

<span class="num" id="g">--</span>

<div class="track">
<div class="fill" id="bG"></div>
</div>

<span class="state" id="sG">Waiting</span>

</div>

<div class="card" id="cN">

<span class="label">Noise (Approx. dB)</span>

<span class="num" id="n">--</span>

<div class="track">
<div class="fill" id="bN"></div>
</div>

<span class="state" id="sN">Waiting</span>

</div>

<div class="card" id="cF">

<span class="label">Flame</span>

<span class="num" id="f">--</span>

<span class="state" id="sF">Waiting</span>

</div>

</div>

<footer id="time">
Waiting for first reading
</footer>

</main>

<script>

const $ = id => document.getElementById(id);

const bad = (id,v) =>
$(id).classList.toggle("bad",v);

const past = {
T:[],
H:[]
};

function climate(k,v,unit,alert) {

const none = v === null;

$(k.toLowerCase()).textContent =
none ? "--" : v.toFixed(1)+unit;

$("s"+k).textContent =
none ? "Sensor not responding" :
alert ? "Out of range" : "Normal";

bad("c"+k,none || alert);

if(none) return;

const a = past[k];

a.push(v);

if(a.length > 150) a.shift();

const lo = Math.min(...a);
const hi = Math.max(...a);

const span = Math.max(hi-lo,4);
const mid = (hi+lo)/2;

$("l"+k).setAttribute(
"points",
a.map((y,i)=>
(i*100/Math.max(a.length-1,1))+","+
(18-(y-mid)*32/span)
).join(" ")
);

$("r"+k).textContent =
"Low "+lo.toFixed(1)+", high "+hi.toFixed(1);

}

function meter(k,v,limit,alert,wait) {

$(k.toLowerCase()).textContent = v;

$("b"+k).style.width =
Math.min(100,v*100/limit)+"%";

$("s"+k).textContent =
wait ? "Warming up" :
alert ? "Above limit "+limit : "Normal";

bad("c"+k,alert);

}

async function refresh() {

const c = new AbortController();

const timer = setTimeout(
()=>c.abort(),4000
);

try {

const r = await fetch(
"/data",
{
cache:"no-store",
signal:c.signal
}
);

if(!r.ok) throw new Error("HTTP error");

const d = await r.json();

const list = [];

if(d.flame) list.push("Flame detected");
if(d.gasAlert) list.push("High gas");
if(d.airAlert) list.push("Poor air");

if(d.tempAlert)
list.push("Temperature out of range");

if(d.humAlert)
list.push("Humidity out of range");

if(d.noiseAlert)
list.push("Loud noise");

if(d.temp === null)
list.push("DHT11 not responding");

$("title").textContent =
d.flame ? "Fire warning" :
list.length ? "Needs attention" :
d.warming ? "Warming up" :
"All normal";

$("why").textContent =
list.join(", ") ||
(d.warming ?
"Gas and air alerts start after 2 minutes" :
"Every reading is within limits");

bad("top",list.length>0);

climate("T",d.temp,"°C",d.tempAlert);

climate("H",d.hum,"%",d.humAlert);

meter("A",d.air,d.airLimit,d.airAlert,d.warming);

meter("G",d.gas,d.gasLimit,d.gasAlert,d.warming);

meter("N",d.noise,d.noiseLimit,d.noiseAlert,false);

$("f").textContent = d.flame ? "Yes" : "None";

$("sF").textContent =
d.flame ? "Check now" : "Safe";

bad("cF",d.flame);

$("net").textContent = "● Live";

$("time").textContent =
"Updated "+new Date().toLocaleTimeString();

} catch(e) {

$("net").textContent = "○ Offline";

$("title").textContent = "No connection";

$("why").textContent =
"Readings below are old. Check ESP32 and Wi-Fi.";

bad("top",true);

}

clearTimeout(timer);

setTimeout(refresh,2000);

}

refresh();

</script>

</body>
</html>
)rawliteral";

// ============================================================
// SOUND SENSOR
// ============================================================

float readSoundPower() {

  float sum = 0;
  float squares = 0;

  int n = 0;

  unsigned long start = millis();

  while (millis() - start < 30) {

    float v = analogRead(MIC_PIN);

    sum += v;
    squares += v*v;

    n++;
  }

  if(n == 0) return 1.0f;

  float mean = sum/n;

  return max(squares/n-mean*mean,1.0f);

}

// ============================================================
// FAST SENSOR READING
// ============================================================

void readFast() {

  if(digitalRead(FLAME_PIN) == FLAME_ACTIVE) {

    flameSeen = millis();
    flame = true;

  }

  else if(millis()-flameSeen >= HOLD_MS) {

    flame = false;

  }

  if(millis()-lastMic >= 100) {

    lastMic = millis();

    soundSum += readSoundPower();

    soundCount++;

  }

}

// ============================================================
// SLOW SENSOR READING
// ============================================================

void readSlow() {

  float t = dht.readTemperature();

  float h = dht.readHumidity();

  dhtError = isnan(t) || isnan(h);

  if(!dhtError) {

    temperature = t;
    humidity = h;

  }

  air = analogRead(MQ135_PIN);

  gas = analogRead(MQ6_PIN);

  if(soundCount > 0) {

    float now = soundSum/soundCount;

    soundAvg =
    soundAvg == 0 ? now :
    soundAvg*0.9 + now*0.1;

    noise = 10*log10(soundAvg)+DB_OFFSET;

    soundSum = 0;
    soundCount = 0;

  }

  // Complete MQ warm-up period

  warming = millis() < WARMUP_MS;

  airAlert = !warming && air >= AIR_LIMIT;

  gasAlert = !warming && gas >= GAS_LIMIT;

  noiseAlert = noise >= NOISE_LIMIT;

  tempAlert =
  !dhtError &&
  (temperature >= TEMP_LIMIT ||
   temperature < TEMP_LOW);

  humAlert =
  !dhtError &&
  (humidity >= HUM_HIGH ||
   humidity <= HUM_LOW);

  Serial.printf(
  "T:%.1f H:%.0f Air:%d Gas:%d Noise:%d Flame:%d DHT:%s\n",
  temperature,
  humidity,
  air,
  gas,
  noise,
  flame,
  dhtError ? "ERROR" : "OK"
  );

}

// ============================================================
// OLED FUNCTIONS
// ============================================================

void centerText(const char* text,int y,int size) {

  display.setTextSize(size);

  display.setCursor(
  (128-(int)strlen(text)*6*size)/2,
  y
  );

  display.print(text);

}

void drawWifi(int x) {

  if(WiFi.status()!=WL_CONNECTED) {

    display.setCursor(x+4,2);
    display.print("x");

    return;

  }

  int rssi = WiFi.RSSI();

  int level =
  rssi > -60 ? 4 :
  rssi > -70 ? 3 :
  rssi > -80 ? 2 : 1;

  for(int i=0;i<level;i++) {

    display.fillRect(
    x+i*3,
    7-i*2,
    2,
    2+i*2,
    SSD1306_BLACK
    );

  }

}

void drawLevel(
int x,
const char* name,
int value,
int limit
) {

  int percent =
  constrain((long)value*100/limit,0L,100L);

  display.setCursor(x,43);
  display.print(name);

  display.setCursor(x,52);
  display.printf("%d%%",percent);

  display.drawRect(x,60,38,4,SSD1306_WHITE);

  display.fillRect(
  x,60,percent*38/100,4,SSD1306_WHITE
  );

}

// ============================================================
// OLED UPDATE
// ============================================================

void updateOLED() {

  if(!oledReady) return;

  display.clearDisplay();

  display.setTextSize(1);

  display.setTextColor(SSD1306_WHITE);

  static byte page = 0;

  page = (page+1)%6;

  if(flame || gasAlert || airAlert) {

    bool on = (millis()/500)%2;

    display.fillTriangle(
    20,3,0,42,40,42,SSD1306_WHITE
    );

    display.fillRect(
    18,16,5,15,SSD1306_BLACK
    );

    display.fillRect(
    18,35,5,4,SSD1306_BLACK
    );

    display.setTextSize(2);

    display.setCursor(48,6);

    display.print(
    flame ? "FIRE" :
    gasAlert ? "GAS" : "BAD"
    );

    display.setCursor(48,26);

    display.print(
    flame ? "ALERT" :
    gasAlert ? "HIGH" : "AIR"
    );

    if(on) {

      display.fillRoundRect(
      0,48,128,16,3,SSD1306_WHITE
      );

    }

    display.setTextColor(
    on ? SSD1306_BLACK : SSD1306_WHITE
    );

    centerText(
    flame ? "CHECK NOW!" : "OPEN WINDOWS",
    52,1
    );

    display.display();

    return;

  }

  if(page==0) {

    centerText("HABITAT",2,1);

    display.drawFastHLine(
    0,13,128,SSD1306_WHITE
    );

    String ip =
    WiFi.status()==WL_CONNECTED ?
    WiFi.localIP().toString() :
    String("WiFi offline");

    centerText(ip.c_str(),26,1);

    char up[24];

    snprintf(
    up,sizeof(up),
    "Running %lu min",
    millis()/60000UL
    );

    centerText(up,46,1);

    display.display();

    return;

  }

  const char* title =
  dhtError ? "NO DHT DATA" :
  tempAlert ?
  (temperature<TEMP_LOW ? "TOO COLD":"TOO HOT") :
  humAlert ? "HUMIDITY !" :
  noiseAlert ? "LOUD NOISE" :
  warming ? "WARMING UP" :
  "HOME MONITOR";

  display.fillRect(
  0,0,128,11,SSD1306_WHITE
  );

  display.setTextColor(SSD1306_BLACK);

  display.setCursor(3,2);

  display.print(title);

  drawWifi(113);

  display.setTextColor(SSD1306_WHITE);

  display.setCursor(0,14);
  display.print("TEMP C");

  display.setCursor(72,14);
  display.print("HUMID %");

  display.drawFastVLine(
  64,14,24,SSD1306_WHITE
  );

  display.setTextSize(2);

  display.setCursor(0,23);

  if(dhtError) display.print("--");
  else display.printf("%.1f",temperature);

  display.setCursor(72,23);

  if(dhtError) display.print("--");
  else display.printf("%.0f",humidity);

  display.drawFastHLine(
  0,40,128,SSD1306_WHITE
  );

  display.setTextSize(1);

  drawLevel(0,"AIR",air,AIR_LIMIT);

  drawLevel(45,"GAS",gas,GAS_LIMIT);

  drawLevel(90,"NOISE",noise,NOISE_LIMIT);

  display.display();

}

// ============================================================
// WEB API
// ============================================================

const char* tf(bool v) {

  return v ? "true" : "false";

}

void handleData() {

  String t =
  dhtError ? "null" : String(temperature,1);

  String h =
  dhtError ? "null" : String(humidity,1);

  char json[400];

  snprintf(
  json,
  sizeof(json),

  "{\"temp\":%s,\"hum\":%s,"
  "\"air\":%d,\"gas\":%d,\"noise\":%d,"
  "\"airLimit\":%d,\"gasLimit\":%d,"
  "\"noiseLimit\":%d,"
  "\"flame\":%s,\"airAlert\":%s,"
  "\"gasAlert\":%s,\"noiseAlert\":%s,"
  "\"tempAlert\":%s,\"humAlert\":%s,"
  "\"dhtErr\":%s,\"warming\":%s}",

  t.c_str(),
  h.c_str(),

  air,
  gas,
  noise,

  AIR_LIMIT,
  GAS_LIMIT,
  NOISE_LIMIT,

  tf(flame),
  tf(airAlert),
  tf(gasAlert),
  tf(noiseAlert),
  tf(tempAlert),
  tf(humAlert),
  tf(dhtError),
  tf(warming)

  );

  server.sendHeader(
  "Cache-Control","no-store"
  );
  server.sendHeader(
  "Access-Control-Allow-Origin","*"
  );

  server.send(
  200,
  "application/json",
  json
  );

}

// ============================================================
// WIFI AUTO CONNECTION
// ============================================================

void checkWiFi() {

  if(millis()-lastWiFiCheck < 5000) return;

  lastWiFiCheck = millis();

  if(wifiMulti.run() == WL_CONNECTED) {

    if(!wifiWasUp) {

      Serial.println();
      Serial.println("==========================");
      Serial.println(" WIFI CONNECTED SUCCESS ");
      Serial.println("==========================");

      Serial.print("SSID: ");
      Serial.println(WiFi.SSID());

      Serial.print("IP Address: ");
      Serial.println(WiFi.localIP());

      Serial.print("Signal: ");
      Serial.print(WiFi.RSSI());
      Serial.println(" dBm");

      Serial.print("Habitat: http://");
      Serial.println(WiFi.localIP());

      Serial.println("==========================");

    }

    wifiWasUp = true;

  }

  else {

    if(wifiWasUp) {

      Serial.println("WiFi Disconnected!");

    }

    wifiWasUp = false;

    Serial.println("Searching available WiFi...");

  }

}

// ============================================================
// SETUP
// ============================================================

void setup() {

  Serial.begin(115200);

  analogReadResolution(12);

  analogSetAttenuation(ADC_11db);

  pinMode(FLAME_PIN,INPUT_PULLUP);

  pinMode(BUZZER_PIN,OUTPUT);

  digitalWrite(BUZZER_PIN,LOW);

  // DHT11 initialization

  dht.begin();

  // OLED initialization

  Wire.begin(OLED_SDA,OLED_SCL);

  oledReady = display.begin(
  SSD1306_SWITCHCAPVCC,
  0x3C
  );

  if(!oledReady) {

    Serial.println("OLED NOT FOUND");

  }

  // MULTIPLE WIFI INITIALIZATION

  WiFi.mode(WIFI_STA);

  WiFi.setAutoReconnect(true);

  WiFi.setSleep(false);

  setupWiFiNetworks();

  Serial.println();
  Serial.println("Connecting to available WiFi...");

  // Allow WiFiMulti to find an available network

  unsigned long start = millis();

  while(
  wifiMulti.run() != WL_CONNECTED &&
  millis()-start < 20000
  ) {

    Serial.print(".");

    delay(500);

  }

  if(WiFi.status()==WL_CONNECTED) {

    wifiWasUp = true;

    Serial.println();
    Serial.println("WiFi Connected!");

    Serial.print("SSID: ");
    Serial.println(WiFi.SSID());

    Serial.print("IP: ");
    Serial.println(WiFi.localIP());

    Serial.print("Habitat: http://");
    Serial.println(WiFi.localIP());

  }

  else {

    Serial.println();
    Serial.println("WiFi not available.");
    Serial.println("Sensor monitoring will continue.");

  }

  // WEB SERVER

  server.on(
  "/",
  HTTP_GET,
  []() {
    server.send_P(
    200,
    "text/html",
    PAGE
    );
  }
  );

  server.on(
  "/data",
  HTTP_GET,
  handleData
  );

  server.onNotFound(
  []() {
    server.send(
    404,
    "text/plain",
    "Page Not Found"
    );
  }
  );

  server.begin();

  Serial.println("Web Server Started");

  // SENSOR INITIALIZATION

  delay(2000);

  readFast();

  readSlow();

  updateOLED();

  lastRead = millis();

}

// ============================================================
// MAIN LOOP
// ============================================================

void loop() {

  // Handle dashboard requests

  server.handleClient();

  // WiFi automatic reconnection

  checkWiFi();

  // Buzzer alerts

  bool beep =
  (flame && millis()%300<150) ||
  (gasAlert && millis()%1000<200);

  digitalWrite(BUZZER_PIN,beep);

  // Fast sensor reading

  bool before = flame;

  readFast();

  if(flame != before) {

    updateOLED();

  }

  // OLED warning animation

  static unsigned long lastBlink = 0;

  if(
  (flame || gasAlert || airAlert) &&
  millis()-lastBlink>=500
  ) {

    lastBlink=millis();

    updateOLED();

  }

  // Periodic sensor reading

  if(millis()-lastRead>=SENSOR_MS) {

    lastRead=millis();

    readSlow();

    updateOLED();

  }

  delay(2);

}