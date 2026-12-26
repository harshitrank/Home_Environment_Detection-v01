# Habitat Sensor List

This inventory lists all sensor devices referenced in the current Habitat static templates.

| Sensor name | Model | Serial | Room | Status | Battery | Firmware | Current reading |
|---|---|---|---|---|---|---:|---|
| Habitat Sensor One | HM-100 | HBT-2048 | Living room | Online | 86% | 2.4.1 | Air quality: Good, 24 AQI |
| Habitat Sensor Mini | HM-80 | HBT-3162 | Bedroom | Online | 72% | 2.4.1 | Air quality: Good, 31 AQI |
| Kitchen Sensor | Not specified | HBT-3912 | Kitchen | Offline | 18% | 2.3.8 | Requires review |

## Measured Environment Values

| Room | Air quality | Temperature | Humidity | Carbon dioxide |
|---|---:|---:|---:|---:|
| Living room | 24 AQI | 22.4 C | 48% RH | 612 ppm |
| Bedroom | 31 AQI | 21.8 C | 45% RH | Not specified |
| Kitchen | 58 AQI | 22.9 C | 47% RH | Not specified |

## Admin Fleet Summary

- Registered devices: 612
- Devices shown in the detailed sensor catalog: 3
- Healthy devices represented as online: 2
- Devices requiring attention: 1

## Adding a Sensor

The Add Device flow accepts a custom device name and room assignment. Available room choices are:

- Living room
- Bedroom
- Kitchen
- Other
