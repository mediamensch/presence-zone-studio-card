# Changelog

Alle nennenswerten Änderungen an der **Presence & Zone Studio Card** werden in dieser Datei dokumentiert.

Das Format orientiert sich an [Keep a Changelog](https://keepachangelog.com/de/1.1.0/), und dieses Projekt folgt [Semantic Versioning](https://semver.org/lang/de/).

## [Unreleased]

## [1.0.3] - 2026-12-04

### Changed
- **Natives Home-Assistant-Theme:** Hartcodierte blaue Panel-Hintergründe (`.canvas-panel`, `.box`, `.simple-row`, `.zone-tab`, `#floor-svg`, Inputs/Buttons) durch native HA-Theme-Variablen (`--ha-card-background`, `--secondary-background-color`, `--primary-background-color`, `--divider-color`, `--primary-text-color`, `--secondary-text-color`) ersetzt – passt sich automatisch an jedes Light-, Dark- oder Custom-Theme an.

### Security
- **Defense-in-Depth Härtungen:** `escHtml()` maskiert nun auch einfache Anführungszeichen (`'`), `_importSettingsJson()` filtert Prototype-Pollution-Keys (`__proto__`, `constructor`, `prototype`), und `background_image` / Farbwerte werden auf sichere URL-Schemata bzw. gültige Hex-Farben geprüft.

### Fixed
- **YAML-Doku:** `"y":` im `background_rect`-Beispiel der `README.md` in Anführungszeichen gesetzt (verhindert automatische Umwandlung zu `'true':` im HA YAML-1.1-Editor).

## [1.0.2] - 2026-12-04

### Fixed
- **SVG-Only Fast-Path für Live-Targets (`T1`–`T3`):** Bewegungen von Radar-Targets aktualisieren ausschließlich `#floor-svg.innerHTML`, ohne die rechte Seitenleiste (`.simple-list`) neu aufzubauen – kein Scroll-Springen mehr während des Scrollens.
- **Scroll-Wiederherstellung nach Layout (`requestAnimationFrame`):** Bei echten Sensor-Statuswechseln (`on`/`off`) wird `scrollTop` zusätzlich im nächsten `requestAnimationFrame` nach dem Shadow-DOM-Layout wiederhergestellt.

### Added
- Offizielles Karten-Logo (`assets/icon.png`, `assets/icon@2x.png`), Logo-Header in der `README.md` und passendes Inline-SVG-Mini-Logo im Card-Header.
- Automatische Synchronisierung des `README.md`-Release-Badges mit `CARD_VERSION` und `package.json` in `scripts/build.js` & CI.

## [1.0.1] - 2026-12-04

### Fixed
- **Live-Übersicht Scroll-Position:** Die Scroll-Position der Sensorliste (`.simple-list`) bleibt bei automatischen Live-`hass`-Updates nun stabil erhalten und springt nicht mehr an den Anfang zurück (beim Wechsel der Filter-Tabs wird sauber zurückgesetzt).
- **Fokus-Schutz bei Eingabefeldern:** Während ein Text-, Zahlen- oder Bereichsfeld, ein `<textarea>` oder ein `<select>` fokussiert ist (z. B. *Name auf der Karte*, *Zonenname* oder Geräte-Parameter), werden Live-`hass`-Re-Renders zurückgestellt und erst beim Verlassen des Feldes (`focusout`) sauber nachgeholt.

### Added
- GitHub Actions Workflow (`validate.yml`) für automatischen Build-, Assertion- und `hacs/action`-Check.
- GitHub Issue Templates für Bug-Reports und Feature-Requests sowie HACS-Badges & *Open in HACS*-Button in der `README.md`.

## [1.0.0] - 2026-12-04

### Added
- **Auto-Discovery:** Automatische Erkennung kalibrierter Grundriss-Karten (`calibration_points`), zonenfähiger mmWave-Radare (`zone_N_{x1,x2,y1,y2}`) sowie aller `binary_sensor`-Präsenz- und Bewegungsmelder (`occupancy`, `presence`, `motion`).
- **2D-Grundriss-Studio:** Direktes Verschieben und Drehen von Sensoren, X-Achsen-Spiegelung, Beam-/Kreis-Darstellung, Zonen-Drag & Drop und Ecken-Skalierung.
- **ESPHome LD2450 Integration:** Sequenzielles Schreiben geänderter Zonenkoordinaten (`45 ms` Pause) sowie automatische Umbenennung der 3 Zähler-Entitäten pro Zone (`All`, `Moving`, `Still Target Count`) in Home Assistant beim Speichern.
- **Live-Targets & Sichtbarkeit:** Darstellung aktiver Targets (`T1`–`T3` mit Puls-Ring) im Ansichts- und Bearbeitungsmodus sowie `Karte`-Sichtbarkeits-Checkbox pro Sensor.
- **Hardware-Kopplung & Deadzones:** Bidirektionale Kegellängen-Kopplung mit Hardware-Reichweiten-Entitäten, Deadzone-Modus (`Filter` via `select.*_zone_type`) und automatische Erkennung zugehöriger Geräte-Einstellungen (`switch`, `select`, `number`, `button`).
- **Mobile & Portabilität:** Hochkant-Rotation für schmale Bildschirme, UI-Editor (`getConfigForm()` / `getStubConfig()`) und JSON-Export/-Import aller lokalen Platzierungen.
