<p align="center">
  <img src="./assets/icon.png" alt="Presence & Zone Studio Card Logo" width="96" />
</p>

# Presence & Zone Studio Card

[![GitHub Release](https://img.shields.io/badge/release-v1.2.3-blue?style=flat-square)](https://github.com/mediamensch/presence-zone-studio-card/releases)
[![HACS Custom](https://img.shields.io/badge/HACS-Custom-41BDF5.svg?style=flat-square)](https://github.com/hacs/integration)
[![Validate Build & HACS](https://img.shields.io/github/actions/workflow/status/mediamensch/presence-zone-studio-card/validate.yml?branch=main&style=flat-square&label=CI%20%26%20HACS)](https://github.com/mediamensch/presence-zone-studio-card/actions/workflows/validate.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-green?style=flat-square)](./LICENSE)

[![Open your Home Assistant instance and open a repository inside the Home Assistant Community Store.](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=mediamensch&repository=presence-zone-studio-card&category=plugin)

Interactive Lovelace custom card for Home Assistant to visualize **all presence and motion sensors** as well as **multi-zone mmWave radar sensors** in 2D on calibrated floorplans (e.g., vacuum maps or custom floorplan images).

## Preview

### Interactive Zone Editor & Live Beams
![Presence & Zone Studio Card – Zone Editor with Live Beams](./assets/preview-editor.png)

### Full-Width Floorplan Mode (Collapsed Sidebar)
![Presence & Zone Studio Card – Full-Width Floorplan View](./assets/preview-fullscreen.png)

## Supported Sensors

- **All Presence & Motion Sensors (`binary_sensor`):** Any sensor with `device_class: occupancy`, `presence`, or `motion` (e.g., PIR sensors, Zigbee sensors, Aqara/Tuya detectors, single-zone mmWave sensors) — freely placeable with a directional cone beam or 360° circle, orientation, field-of-view angle, detection range, and map visibility toggle.
- **Multi-Zone mmWave Radar Sensors:** Any sensor following the `zone_N_{x1,x2,y1,y2}` pattern (e.g., ESPHome **LD2450**, Everything Presence Lite, Screek 2A, Apollo MTR-1) including live targets (`T1`–`T3`), drag & drop zone editing, and sequential hardware synchronization.

## Features

- **Auto-Discovery:** Automatically detects all matching presence, motion, and multi-zone radar sensors as well as calibrated floorplan maps (`calibration_points`).
- **Live Targets & Zones in Overview:** Displays active targets (`T1`–`T3` with pulse ring) and zone occupancy in both the read-only overview and edit mode.
- **Direct Floorplan Editing:** Drag and rotate sensor pins, mirror the X-axis, adjust beams/circles, and move or corner-resize zones directly on the floorplan.
- **Automatic HA Entity Renaming on Save:** Writes changed zone coordinates sequentially to zone radar devices and optionally renames all 3 counter entities per zone (`All`, `Moving`, `Still Target Count`) in Home Assistant to match the GUI zone name.
- **Map Visibility Control:** Show or hide any sensor or radar on the map using the per-entity `Map` / `Karte` visibility checkbox.
- **Beam Range ↔ Hardware Range Sync:** For sensors exposing their own range entity (e.g., `max_distance`, `detection_distance`, `range`), the beam range slider stays synchronized with the device in Home Assistant.
- **Deadzones & Device Controls:** Zone radars with `zone_type` (e.g., LD2450 `Disabled` / `Detection` / `Filter`) can be switched directly to deadzone/exclusion mode; for simple sensors (e.g., **LinknLink eMotion Air**), all associated `switch`, `select`, `number`, and `button` entities appear right inside the edit panel.
- **Standalone Floorplan Mode & 2-Point Calibration:** Use custom floorplan images without a vacuum map entity, calibrated via interactive 2-point distance calibration or `floorplan_width_m`.
- **Home Assistant Cross-Device Sync:** Sync floorplan placements, rooms, exclusions, and sidebar state across browsers and mobile apps via Home Assistant user storage (`sync_storage: ha_user`).
- **Multi-Language (EN/DE) & Mobile Optimization:** Automatically follows your Home Assistant language (`en` / `de`, with optional `language` override and English fallback), plus automatic portrait rotation on narrow screens and JSON export/import for all local placements.

---

## Installation

### Option 1: HACS (Custom Repository)

1. Click **"Open in HACS"** above *or* open **HACS → Frontend** in Home Assistant and select **Custom repositories** from the top-right three-dot menu.
2. Enter `https://github.com/mediamensch/presence-zone-studio-card` and choose **Dashboard** (or *Lovelace*) as the category.
3. Download **Presence & Zone Studio Card** and hard-reload your browser (`Ctrl+F5`).

### Option 2: Manual Installation (`/config/www/`)

1. Copy [`dist/presence-zone-studio-card.js`](./dist/presence-zone-studio-card.js) to `/config/www/presence-zone-studio-card.js` in Home Assistant.
2. Go to **Settings → Dashboards → Resources** (top-right three-dot menu) and add a new resource:
   - **URL:** `/local/presence-zone-studio-card.js`
   - **Resource type:** `JavaScript Module`
3. Hard-reload your browser (`Ctrl+F5`).

---

## Configuration

You can add the card via the **visual dashboard editor** (*"Presence & Zone Studio"*) or using YAML:

### Minimal Example (with Auto-Discovery)

```yaml
type: custom:presence-zone-studio-card
title: Presence & Zones
```

### Example with Calibrated Map & Custom Floorplan Overlay

```yaml
type: custom:presence-zone-studio-card
title: Presence & Zone Studio
map_entity: image.roborock_home_custom
background_image: /local/floorplan.jpg
background_rect:
  x: 100
  "y": 100
  w: 800
  h: 600
background_bg: "#f4f1ee"
background_opacity: 0.96
hide_room_labels: true
room_names:
  "1": Living Room
```

### Configuration Options

| Option | Type | Default | Description |
|---|---|---|---|
| `title` | `string` | `"Presence & Zones"` | Card title shown in the header |
| `language` | `string` | `"auto"` | UI language override (`"auto"`, `"en"`, or `"de"`); defaults to Home Assistant language with English fallback |
| `map_entity` | `string` | Auto | Entity ID of the calibrated map (`image.*` or `camera.*`) |
| `background_image` | `string` | – | Optional custom floorplan image (e.g., `/local/floorplan.jpg`) |
| `floorplan_width_m` | `number` | – | Optional floorplan width in meters for quick standalone calibration (used when no vacuum map is configured) |
| `background_rect` | `object` | – | Position/size `{ x, y, w, h }` in the map coordinate system |
| `background_bg` | `string` | `"#f4f1ee"` | Background fill color behind the custom floorplan |
| `background_opacity` | `number` | `0.92` | Overlay opacity (`0.2` to `1.0`) |
| `hide_room_labels` | `boolean` | `true` | Hide room labels from the vacuum map |
| `hide_sidebar` | `boolean` | `false` | Hide the right-hand Live Overview / config sidebar on startup (can still be toggled via header button) |
| `exclude_entities` | `string[]` | `[]` | List of sensor entity IDs (e.g., helpers/groups) to exclude from auto-discovery and overview |
| `import_vacuum_rooms` | `boolean` | `true` | Automatically import rooms from a calibrated vacuum map entity (can also be toggled in the Room Manager UI) |
| `room_names` | `object` | – | Optional mapping from room IDs to display names (`{ "1": "Living Room" }`) |
| `sync_storage` | `string` | `"ha_user"` | Configuration sync mode: `"ha_user"` (sync across devices via Home Assistant) or `"local"` (browser `localStorage` only) |
| `storage_key` | `string` | – | Optional custom profile key for grouping/separating synced configurations across cards |

---

## Recommended ESPHome Configuration (Multi-Zone Radars)

Keep zone names neutral in your ESPHome configuration (`Zone-1`, `Zone-2`, `Zone-3`):

- `number`: `Zone-1 X1`, `Zone-1 Y1`, `Zone-1 X2`, `Zone-1 Y2` (same for `Zone-2`, `Zone-3`)
- `sensor`: `Zone 1 All Target Count`, `Zone 1 Still Target Count`, `Zone 1 Moving Target Count` (same for `Zone 2`, `Zone 3`)

Maintain your actual room/area names (e.g., *Kitchen*, *Desk*, *Sofa*) directly in the card UI — clicking **Save** automatically renames the matching counter entities in Home Assistant.

<details>
<summary>Tested ESPHome LD2450 YAML configuration (adjust <code>tx_pin</code> / <code>rx_pin</code> to your ESP board)</summary>

```yaml
# Note: On ESP8266 using hardware UART0 (GPIO1/GPIO3), disable serial logging (logger: baud_rate: 0)
uart:
  id: uart_ld2450
  tx_pin: GPIO1
  rx_pin: GPIO3
  baud_rate: 256000
  parity: NONE
  stop_bits: 1

ld2450:
  id: ld2450_radar
  uart_id: uart_ld2450
  link_timeout: 5s

binary_sensor:
  - platform: ld2450
    ld2450_id: ld2450_radar
    has_target:
      name: Presence
    has_moving_target:
      name: Moving Target
    has_still_target:
      name: Still Target
    connected:
      name: Radar Link
      entity_category: diagnostic

number:
  - platform: ld2450
    ld2450_id: ld2450_radar
    presence_timeout:
      name: Timeout
      entity_category: config
    zone_1:
      x1: { name: Zone-1 X1, entity_category: config }
      y1: { name: Zone-1 Y1, entity_category: config }
      x2: { name: Zone-1 X2, entity_category: config }
      y2: { name: Zone-1 Y2, entity_category: config }
    zone_2:
      x1: { name: Zone-2 X1, entity_category: config }
      y1: { name: Zone-2 Y1, entity_category: config }
      x2: { name: Zone-2 X2, entity_category: config }
      y2: { name: Zone-2 Y2, entity_category: config }
    zone_3:
      x1: { name: Zone-3 X1, entity_category: config }
      y1: { name: Zone-3 Y1, entity_category: config }
      x2: { name: Zone-3 X2, entity_category: config }
      y2: { name: Zone-3 Y2, entity_category: config }

select:
  - platform: ld2450
    ld2450_id: ld2450_radar
    zone_type:
      name: Zone Type
      entity_category: config

switch:
  - platform: ld2450
    ld2450_id: ld2450_radar
    bluetooth:
      name: Bluetooth
      entity_category: config
    multi_target:
      name: Multi Target Tracking
      entity_category: config

button:
  - platform: ld2450
    ld2450_id: ld2450_radar
    restart:
      name: LD2450 Restart
      entity_category: config

sensor:
  - platform: ld2450
    ld2450_id: ld2450_radar
    target_count:
      name: Presence Target Count
    still_target_count:
      name: Still Target Count
    moving_target_count:
      name: Moving Target Count

    target_1:
      x:
        name: Target-1 X
        filters:
          - throttle: 500ms
      y:
        name: Target-1 Y
        filters:
          - throttle: 500ms
      distance:
        name: Target-1 Distance
        filters:
          - throttle: 500ms
    target_2:
      x:
        name: Target-2 X
        filters:
          - throttle: 500ms
      y:
        name: Target-2 Y
        filters:
          - throttle: 500ms
      distance:
        name: Target-2 Distance
        filters:
          - throttle: 500ms
    target_3:
      x:
        name: Target-3 X
        filters:
          - throttle: 500ms
      y:
        name: Target-3 Y
        filters:
          - throttle: 500ms
      distance:
        name: Target-3 Distance
        filters:
          - throttle: 500ms

    zone_1:
      target_count: { name: Zone-1 All Target Count }
      still_target_count: { name: Zone-1 Still Target Count }
      moving_target_count: { name: Zone-1 Moving Target Count }
    zone_2:
      target_count: { name: Zone-2 All Target Count }
      still_target_count: { name: Zone-2 Still Target Count }
      moving_target_count: { name: Zone-2 Moving Target Count }
    zone_3:
      target_count: { name: Zone-3 All Target Count }
      still_target_count: { name: Zone-3 Still Target Count }
      moving_target_count: { name: Zone-3 Moving Target Count }
```

</details>

---

## Development & Build

```bash
node scripts/build.js
# or: npm run build
```

Builds [`dist/presence-zone-studio-card.js`](./dist/presence-zone-studio-card.js) from [`src/presence-zone-studio-card.js`](./src/presence-zone-studio-card.js) and runs all built-in assertions.
