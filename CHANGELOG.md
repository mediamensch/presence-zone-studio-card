# Changelog

All notable changes to **Presence & Zone Studio Card** are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [1.2.3] - 2026-12-15

### Added
- **Uncalibrated Map Entities / HA Core Roborock Support (#11):** Automatically discover and render uncalibrated `image.*` and `camera.*` map entities (including Home Assistant's built-in Core Roborock integration without `calibration_points`), enable the interactive 2-point **Calibrate** tool on them with token-rotation-safe `mapId` persistence, and support optional manual `calibration_points` in card YAML.
- **Clear Map & Calibration Feedback (EN & DE, #11):** Show a localized banner with a quick **Calibrate** button when an active map lacks automatic calibration data, and display explicit missing/unavailable entity warnings when a configured `map_entity` cannot be loaded.
- **Full-Height Desktop Sensor List (#13):** Stretch the Live Overview sidebar box on desktop viewports (`> 980px`) to match at least the height of the floorplan map panel while keeping `.simple-list` internally scrollable and preserving compact edit/mobile layouts.

### Fixed
- **Light Mode Contrast (#12):** Replace hardcoded dark-mode light text colors on `.place-banner`, `.uncal-banner`, `.toast`, `.toast.err`, `#txt-export`, `.badge-*`, `button.warn`, and `.swatch.active` with theme-adaptive Home Assistant CSS variables (`--primary-text-color`, `--success-color`, `--warning-color`, `--info-color`, `--error-color`) for crisp readability in both Light and Dark Mode.

## [1.2.2] - 2026-12-15

### Added
- **Persistent Map Zoom & Pan Position (#10):** Automatically save the manual SVG `viewBox` (`x`, `y`, `w`, `h`) to browser `localStorage` (`presence_zone_studio_view_v1`) after panning, 2-finger pinch-zooming, mouse-wheel zooming, and `+`/`-` zoom button clicks, scoped per view context (`storage_key`, mode, active map, room selection, and orientation) so desktop and mobile viewports keep independent crops.
- **Safe View Restoration & Reset:** Validate persisted `viewBox` bounds against the active base view before restoring (ignoring stale/out-of-bounds values) and clear the saved view when clicking **Reset zoom**, selecting a room button, or toggling orientation.

## [1.2.1] - 2026-12-14

### Fixed
- **Stale LD2450 Ghost Targets (#9):** Filter `_getActiveTargets()` by `binary_sensor.<prefix>_presence` and `sensor.<prefix>_presence_target_count` (with fallback to `target_count` / `all_target_count`) so inactive radar target slots with retained non-zero X/Y coordinates disappear immediately when targets leave, during `presence_timeout`, or after `ld2450_restart`.
- **Active Slot Selection (`last_updated`):** When more target slots hold non-zero coordinates than `presence_target_count` reports, rank candidates by newest `last_updated` across `x`, `y`, and valid positive `distance` so scenarios where e.g. slot 2 remains occupied after slot 1 clears stay accurate.
- **Discovery & Live SVG Fast-Path:** Track `targetCountEntityId`, `binary_sensor.<prefix>_presence`, and target `last_updated` timestamps in `_discoverSensors()`, `_buildDiscoveryKey()`, and `set hass()` so live SVG updates trigger immediately when target counts drop without rebuilding the sidebar DOM.

## [1.2.0] - 2026-12-12

Stable release promoting all features validated in `v1.2.0-beta.1`:

### Added
- **Home Assistant Cross-Device Sync (#7):** Automatically synchronize sensor placements, zones, custom rooms, exclusions, calibration, and sidebar state across devices via Home Assistant user data (`frontend/set_user_data` / `frontend/subscribe_user_data`), including `sync_storage` (`ha_user` / `local`) and `storage_key` options, live sync status, manual **Sync now** button, and offline `localStorage` fallback.
- **Standalone Floorplan Mode & 2-Point Calibration (#6):** Use custom floorplan images (`background_image`) without requiring a vacuum map entity, with automatic aspect-ratio detection, interactive 2-point distance calibration on the floorplan, and optional `floorplan_width_m` quick calibration.
- **English & German UI Translations (#8):** Full `en` (default fallback) and `de` internationalization for all card UI strings, status messages, and `getConfigForm()` labels, controlled automatically via Home Assistant language or the `language` config option.
- **Persistent Collapsed Sidebar State (#5):** Remember the collapsed/expanded state of the right-hand Live Overview sidebar across page reloads.

### Changed
- **ESPHome LD2450 Reference Config:** Streamlined the `README.md` ESPHome LD2450 standard configuration to focus strictly on LD2450-relevant entities with `500ms` target throttling, `link_timeout`, `Radar Link` diagnostics, and `entity_category: config` grouping.
- **Architecture & Performance:** `O(E)` entity discovery cache, proper `disconnectedCallback` lifecycle cleanup, modular renderers, and raised build bundle sanity limit (`512 KB`).

## [1.2.0-beta.1] - 2026-12-06

### Added
- **Home Assistant Cross-Device Sync (#7):** Automatically synchronize sensor placements, zones, custom rooms, exclusions, calibration, and sidebar state across devices via Home Assistant user data (`frontend/set_user_data` / `frontend/subscribe_user_data`), including `sync_storage` (`ha_user` / `local`) and `storage_key` options, live sync status, manual **Sync now** button, and offline `localStorage` fallback.
- **Standalone Floorplan Mode & 2-Point Calibration (#6):** Use custom floorplan images (`background_image`) without requiring a vacuum map entity, with automatic aspect-ratio detection, interactive 2-point distance calibration on the floorplan, and optional `floorplan_width_m` quick calibration.
- **English & German UI Translations (#8):** Full `en` (default fallback) and `de` internationalization for all card UI strings, status messages, and `getConfigForm()` labels, controlled automatically via Home Assistant language or the `language` config option.
- **Persistent Collapsed Sidebar State (#5):** Remember the collapsed/expanded state of the right-hand Live Overview sidebar across page reloads.
- **ESPHome LD2450 Documentation:** Added a tested ESPHome LD2450 YAML configuration example to `README.md`.

### Changed
- **Architecture & Performance Refactoring:** Introduced an `O(E)` entity discovery cache, proper `disconnectedCallback` lifecycle cleanup, and modular renderer helpers.
- **Build Tooling:** Raised the build bundle sanity limit from `128 KB` to `512 KB` and added SemVer pre-release support for the `README.md` release badge.

## [1.1.0] - 2026-12-04

### Added
- **Collapsible Sidebar (`hide_sidebar` & Header Toggle, #1):** Hide or expand the right-hand Live Overview & configuration panel via YAML/UI editor or the header toggle button for full-width floorplan views.
- **Exclude Unwanted Sensors & Helpers (`exclude_entities` & UI Ignore, #2):** Exclude helpers or group `binary_sensor` entities via the multi-entity selector in YAML/UI editor or using the per-sensor **Ignore** / **Restore** buttons in the card UI.
- **Custom Room Management & HA Area Integration (`import_vacuum_rooms`, #4):** Optionally toggle vacuum room import, hide individual rooms (e.g., `Unknown`), and create, move, and corner-resize custom rooms directly on the floorplan with Home Assistant Area (`hass.areas`) pre-selection and sensor-detected area suggestions.

### Changed
- **Map-Visible Header Active Counter (#3):** Header `Aktiv: X / Y` badge now counts only sensors currently enabled/visible on the floorplan map.

## [1.0.3] - 2026-12-04

### Changed
- **Native Home Assistant Theme:** Replaced hardcoded blue panel backgrounds (`.canvas-panel`, `.box`, `.simple-row`, `.zone-tab`, `#floor-svg`, inputs/buttons) with native HA theme CSS variables (`--ha-card-background`, `--secondary-background-color`, `--primary-background-color`, `--divider-color`, `--primary-text-color`, `--secondary-text-color`) so the card adapts automatically to any Light, Dark, or custom theme.

### Security
- **Defense-in-Depth Hardening:** `escHtml()` now also escapes single quotes (`'`), `_importSettingsJson()` filters prototype-pollution keys (`__proto__`, `constructor`, `prototype`), and `background_image` / color values are validated against safe URL schemes and hex color formats.

### Fixed
- **YAML Documentation:** Quoted `"y":` in the `README.md` `background_rect` example to prevent Home Assistant's YAML 1.1 editor from converting it to `'true':`.

## [1.0.2] - 2026-12-04

### Fixed
- **SVG-Only Live Target Fast Path (`T1`–`T3`):** Radar target movements now update only `#floor-svg.innerHTML` without rebuilding the `.simple-list` sidebar, eliminating scroll jumps during live updates.
- **Post-Layout Scroll Restoration (`requestAnimationFrame`):** On actual sensor state changes (`on`/`off`), `scrollTop` is additionally restored in the next `requestAnimationFrame` after Shadow DOM layout.

### Added
- Official card logo assets (`assets/icon.png`, `assets/icon@2x.png`), logo header in `README.md`, and a crisp inline SVG mini-logo in the card header.
- Automatic syncing of the `README.md` release badge with `CARD_VERSION` and `package.json` in `scripts/build.js` and CI.

## [1.0.1] - 2026-12-04

### Fixed
- **Overview Scroll Position:** Preserved the `.simple-list` scroll position across live `hass` updates (resetting cleanly when switching filter tabs).
- **Focused Input Protection:** Deferred live `hass` re-renders while any text, number, range, textarea, or select field has focus, flushing pending updates on `focusout`.

### Added
- GitHub Actions workflow (`validate.yml`) for automated build, assertion, and `hacs/action` validation.
- GitHub issue templates for bug reports and feature requests, plus HACS badges and the *Open in HACS* button in `README.md`.

## [1.0.0] - 2026-12-04

### Added
- **Auto-Discovery:** Automatic detection of calibrated floorplan maps (`calibration_points`), multi-zone mmWave radars (`zone_N_{x1,x2,y1,y2}`), and all `binary_sensor` presence/motion detectors (`occupancy`, `presence`, `motion`).
- **2D Floorplan Studio:** Direct pin dragging and rotation, X-axis mirroring, cone beam / 360° circle modes, and drag & drop or corner-resize for zones.
- **ESPHome LD2450 Integration:** Sequential writing of changed zone coordinates (`45 ms` delay) and automatic Home Assistant entity registry renaming (`All`, `Moving`, `Still Target Count`) on save.
- **Live Targets & Visibility:** Active target rendering (`T1`–`T3` with pulse ring) in both overview and edit mode, plus per-sensor map visibility checkboxes.
- **Hardware Sync & Deadzones:** Bidirectional beam range syncing with hardware distance entities, Deadzone mode (`Filter` via `select.*_zone_type`), and auto-discovered device controls (`switch`, `select`, `number`, `button`).
- **Mobile & Portability:** Automatic portrait rotation on narrow screens, visual UI config editor (`getConfigForm()` / `getStubConfig()`), and JSON export/import for all local placements.
