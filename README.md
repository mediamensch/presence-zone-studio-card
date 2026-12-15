<p align="center">
  <img src="./assets/icon.png" alt="Presence & Zone Studio Card Logo" width="96" />
</p>

# Presence & Zone Studio Card

[![GitHub Release](https://img.shields.io/badge/release-v1.2.3-blue?style=flat-square)](https://github.com/mediamensch/presence-zone-studio-card/releases)
[![HACS Custom](https://img.shields.io/badge/HACS-Custom-41BDF5.svg?style=flat-square)](https://github.com/hacs/integration)
[![Validate Build & HACS](https://img.shields.io/github/actions/workflow/status/mediamensch/presence-zone-studio-card/validate.yml?branch=main&style=flat-square&label=CI%20%26%20HACS)](https://github.com/mediamensch/presence-zone-studio-card/actions/workflows/validate.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-green?style=flat-square)](./LICENSE)

[![Open your Home Assistant instance and open a repository inside the Home Assistant Community Store.](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=mediamensch&repository=presence-zone-studio-card&category=plugin)

**Design mmWave radar detection zones directly on your Home Assistant floorplan and write them straight back to your sensor hardware — no manual X/Y coordinate math required.**

Interactive Lovelace custom card for Home Assistant to visualize **all presence and motion sensors** as well as **multi-zone mmWave radar sensors** in 2D on calibrated floorplans (such as Roborock / vacuum maps or custom floorplan images).

## Preview

### Interactive Zone Editor & Live Beams
![Presence & Zone Studio Card – Zone Editor with Live Beams](./assets/preview-editor.png)

### Full-Width Floorplan Mode (Collapsed Sidebar)
![Presence & Zone Studio Card – Full-Width Floorplan View](./assets/preview-fullscreen.png)

---

## Getting Started (Step-by-Step)

### 1. Integrate & Calibrate Your Map (Roborock, Vacuum Maps & Custom Floorplans)

You can use a vacuum map from Home Assistant or your own floorplan image:

- **Official Roborock Integration (`image.*`):**
  The standard Home Assistant Roborock integration exposes a map entity (e.g. `image.roborock_...`) without automatic calibration metadata.
  1. Open the card's visual editor and select your Roborock entity under **Map entity (Vacuum / Floorplan)** (or set `map_entity` in YAML).
  2. The card automatically detects that the map has no scale metadata and shows a calibration banner with **📏 Calibrate**.
  3. Click **📏 Calibrate**, tap **two reference points** on the map whose real-world distance you know (e.g. two corners of a wall or room), enter the distance in **meters** (e.g. `4.5`), and click **Apply**.
  4. The calculated scale (`px/m`) is saved automatically and synced across all your devices.
- **Pre-Calibrated Vacuum Maps (`camera.*` / `image.*`):**
  Map entities that provide `calibration_points` (e.g. *Xiaomi Cloud Map Extractor* or *Valetudo*) are auto-discovered with scale and rooms ready out of the box — no manual calibration needed.
- **Custom Floorplan Image (Standalone or Overlay):**
  Set `background_image` (e.g. `/local/floorplan.jpg`) in the card editor. Use **📏 Calibrate** for 2-point calibration (or set `floorplan_width_m` for quick width-based scaling). You can also overlay a clean floorplan image on top of a calibrated vacuum map using `background_rect`.

### 2. Place & Align Your Sensors

1. In the right-hand **Live Overview** sidebar, click **Edit** on any discovered sensor.
2. Click **📍 Place** and tap the sensor's physical mounting location on the floorplan.
3. Drag the **blue handle** to rotate the sensor beam so it points in the real viewing direction.
4. For wall-mounted mmWave radars whose left/right axis appears flipped, toggle **Mirror X**.
5. *Tip:* Walk into the room and watch the live target dots (`T1`–`T3`). When the live dot matches where you are standing, your sensor position, angle, and map scale are calibrated accurately.

### 3. Create, Edit & Write Zones Directly to Your Sensor

This is the core feature of **Presence & Zone Studio Card** — visually drawing detection or exclusion zones on your floorplan and flashing the exact coordinates straight to your mmWave radar:

1. Click **Edit** on a multi-zone radar sensor (e.g. ESPHome **LD2450**, Everything Presence Lite, Screek 2A, Apollo MTR-1).
2. Click **Load** to pull any existing zone coordinates from the sensor, or pick a zone (`Zone 1`–`Zone 3`) and click **Default box** to place a starter rectangle in front of the sensor.
3. **Draw & fine-tune on the map:**
   - Drag the zone rectangle to move it over a sofa, desk, bed, or doorway.
   - Drag any of the **four corner handles** to resize it.
   - The card automatically converts floorplan pixels into exact sensor millimeter coordinates (`x1`, `y1`, `x2`, `y2`) in real time.
   - Need to test without walking around? Toggle **Demo: ON** to preview simulated target hits inside your zones.
4. **Name & configure the zone:**
   - Enter a friendly **Zone name** (e.g. *Desk*, *Sofa*, *Kitchen*) and choose a color.
   - Want an exclusion/deadzone (e.g. to ignore a ceiling fan or curtain)? Under **Hardware → Zone mode / Deadzone**, switch from **Detection** to **Filter (Deadzone / Exclusion)** — zones switch to a dashed red outline.
   - Click **Disable zone** to clear an unused zone back to `0`.
5. **Write to the sensor hardware:**
   - Click **Save**. The card writes all changed `x1`/`y1`/`x2`/`y2` coordinates **sequentially** to the sensor's Home Assistant `number` entities (keeping ESP8266 devices stable without API/UART overload).
   - At the same time, Home Assistant automatically renames all 3 counter entities for each zone (`All`, `Moving`, `Still Target Count`) to match your GUI zone name (requires HA admin rights for entity renaming).
   - If the sensor is temporarily offline, your edits are safely stored as a local draft so you can click **Save** again once it reconnects.

### 4. Configure Standard Presence & Motion Sensors

Every `binary_sensor` with `device_class: occupancy`, `presence`, or `motion` can also be placed on the floorplan:
- Choose between a directional **Beam** (adjustable field-of-view angle and range) or a 360° **Circle**.
- If the sensor exposes its own hardware distance entity (e.g. `max_distance`, `detection_distance`, `range`), moving the range slider in the card updates the hardware setting directly (and vice versa).
- Associated device controls (`switch`, `select`, `number`, `button` — e.g. for **LinknLink eMotion Air**) appear automatically under **Device settings** inside the edit panel.

---

## Supported Sensors

- **Multi-Zone mmWave Radar Sensors:** Any sensor following the `zone_N_{x1,x2,y1,y2}` pattern (e.g., ESPHome **LD2450**, Everything Presence Lite, Screek 2A, Apollo MTR-1) — full visual zone creation, drag & corner-resize editing, live targets (`T1`–`T3`), deadzone mode, and sequential hardware write-back.
- **All Presence & Motion Sensors (`binary_sensor`):** Any sensor with `device_class: occupancy`, `presence`, or `motion` (e.g., PIR sensors, Zigbee sensors, Aqara/Tuya detectors, single-zone mmWave sensors) — freely placeable with a directional cone beam or 360° circle, orientation, field-of-view angle, detection range, and map visibility toggle.

## Features

- **Visual Zone Studio & Hardware Sync:** Create, move, and corner-resize radar zones directly on your floorplan and write exact `x1`/`y1`/`x2`/`y2` coordinates sequentially back to the sensor with a single **Save** click.
- **Automatic HA Entity Renaming:** On save, automatically renames all 3 counter entities per zone (`All`, `Moving`, `Still Target Count`) in Home Assistant to match your chosen zone name.
- **Roborock, Vacuum Map & Standalone Floorplan Support:** Works with pre-calibrated vacuum maps (`calibration_points`), standard Roborock `image.*` maps (via built-in 2-point **📏 Calibrate** tool), or custom floorplan images (`background_image` + `floorplan_width_m` or 2-point calibration).
- **Auto-Discovery:** Automatically detects all matching presence, motion, and multi-zone radar sensors as well as calibrated maps.
- **Live Targets & Zones in Overview:** Displays active targets (`T1`–`T3` with pulse ring) and zone occupancy in both the read-only overview and edit mode.
- **Deadzones & Device Controls:** Switch zone radars with `zone_type` (e.g. LD2450 `Disabled` / `Detection` / `Filter`) directly into deadzone/exclusion mode; manage associated `switch`, `select`, `number`, and `button` controls right inside the card.
- **Beam Range ↔ Hardware Range Sync:** Keeps the visual beam range slider bidirectionally synchronized with hardware range entities (`max_distance`, `detection_distance`, `range`).
- **Map Visibility & Room Management:** Toggle individual sensors on/off the map (`Map` / `Karte` checkbox), hide unwanted entities, and organize rooms (imported from vacuum maps or custom HA areas).
- **Home Assistant Cross-Device Sync & Backup:** Automatically syncs placements, calibration, rooms, and settings across browsers and mobile apps via Home Assistant user storage (`sync_storage: ha_user`), plus JSON copy/file export & import.
- **Multi-Language (EN/DE) & Mobile Optimization:** Automatically follows your Home Assistant language (`en` / `de`, with optional `language` override and English fallback), plus automatic portrait rotation and pinch-to-zoom on mobile devices.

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

## Troubleshooting

- **Roborock map appears without scale / radar looks too big or small:** The official Roborock integration exposes `image.*` maps without `calibration_points`. Click **📏 Calibrate** once, pick two points with a known distance in meters, and click **Apply**.
- **Card changes don't appear after updating via HACS:** Perform a hard refresh (`Ctrl+F5` / `Cmd+Shift+R`) or clear the Home Assistant Companion App frontend cache.
- **Zone coordinates don't save on ESP8266 / LD2450:** Make sure the sensor is online (green **Zones Online** badge) and that all `zone_N_{x1,y1,x2,y2}` `number` entities are enabled in Home Assistant. The card writes changed coordinates sequentially with a short pause to prevent ESP8266 API/UART overload.
- **Entity renaming on Save fails:** Automatic renaming of `Zone N All/Moving/Still Target Count` entities requires a Home Assistant user with **Administrator** privileges; coordinate updates still succeed even without admin rights.
- **Zigbee battery sensor controls show `unknown`:** Sleeping battery-powered Zigbee devices may report `unknown` until they wake up; trigger the sensor once or use the control when awake.

---

## Development & Build

```bash
node scripts/build.js
# or: npm run build
```

Builds [`dist/presence-zone-studio-card.js`](./dist/presence-zone-studio-card.js) from [`src/presence-zone-studio-card.js`](./src/presence-zone-studio-card.js) and runs all built-in assertions.
