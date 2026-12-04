# Presence & Zone Studio Card

[![GitHub Release](https://img.shields.io/github/v/release/mediamensch/presence-zone-studio-card?style=flat-square)](https://github.com/mediamensch/presence-zone-studio-card/releases)
[![HACS Custom](https://img.shields.io/badge/HACS-Custom-41BDF5.svg?style=flat-square)](https://github.com/hacs/integration)
[![Validate Build & HACS](https://img.shields.io/github/actions/workflow/status/mediamensch/presence-zone-studio-card/validate.yml?branch=main&style=flat-square&label=CI%20%26%20HACS)](https://github.com/mediamensch/presence-zone-studio-card/actions/workflows/validate.yml)
[![License: MIT](https://img.shields.io/github/license/mediamensch/presence-zone-studio-card?style=flat-square)](./LICENSE)

[![Open your Home Assistant instance and open a repository inside the Home Assistant Community Store.](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=mediamensch&repository=presence-zone-studio-card&category=plugin)

Interaktive Lovelace Custom Card für Home Assistant zur 2D-Visualisierung von **allen Präsenz- und Bewegungsmeldern** sowie **zonenfähigen mmWave-Radarsensoren** auf kalibrierten Grundrissen (z. B. Staubsauger-Karten oder eigenen Grundrissbildern).

## Unterstützte Sensoren

- **Alle Präsenz- & Bewegungsmelder (`binary_sensor`):** Jeder Sensor mit `device_class: occupancy`, `presence` oder `motion` (z. B. PIR-Melder, Zigbee-Sensoren, Aqara/Tuya-Melder, einzelne mmWave-Sensoren) – frei platzierbar mit Kegel-Beam oder 360°-Kreis, Richtung, Öffnungswinkel, Reichweite und `Karte`-Sichtbarkeit.
- **Zonenfähige mmWave-Radarsensoren:** Alle Sensoren nach dem `zone_N_{x1,x2,y1,y2}`-Schema (z. B. ESPHome **LD2450**, Everything Presence Lite, Screek 2A, Apollo MTR-1) inkl. Live-Targets (`T1`–`T3`), Drag & Drop für Zonen und automatischer Synchronisation auf das Gerät.

## Features

- **Automatische Erkennung (Auto-Discovery):** Erkennt alle passenden Präsenz-, Bewegungs- und Zonen-Sensoren sowie kalibrierte Karten (`calibration_points`) automatisch.
- **Live-Targets & Zonen in der Übersicht:** Zeigt aktive Targets (`T1`–`T3` mit Puls-Ring) und Zonenbelegung sowohl in der Gesamtübersicht als auch im Bearbeitungsmodus.
- **Direktes Bearbeiten auf dem Grundriss:** Pins verschieben und drehen, X-Achse spiegeln, Beams/Kreise anpassen, Zonen per Drag & Drop verschieben oder an den Ecken skalieren.
- **Automatische HA-Entitäts-Umbenennung beim Speichern:** Schreibt geänderte Zonenkoordinaten sequenziell auf Zonen-Sensoren und benennt auf Wunsch automatisch alle 3 Zähler-Entitäten pro Zone (`All`, `Moving`, `Still Target Count`) in Home Assistant nach dem Zonennamen aus der GUI um.
- **Sichtbarkeits-Steuerung:** Jede Entität lässt sich über die `Karte`-Checkbox ein- oder ausblenden.
- **Kegellänge ↔ Hardware-Reichweite:** Bei Sensoren mit eigener Reichweiten-Entität (z. B. `max_distance`, `detection_distance`, `range`) synchronisiert der Reichweiten-Regler direkt mit dem Gerät in Home Assistant.
- **Deadzones & Geräte-Einstellungen:** Zonen-Radare mit `zone_type` (z. B. LD2450 `Disabled` / `Detection` / `Filter`) lassen sich direkt auf Deadzone-Modus umschalten; bei einfachen Sensoren (z. B. **LinknLink eMotion Air**) erscheinen alle zugehörigen `switch`-, `select`-, `number`- und `button`-Einstellungen direkt in der Bearbeitungsleiste.
- **Mobile-Optimierung & Export/Import:** Automatische Hochkant-Rotation auf schmalen Bildschirmen sowie JSON-Export/-Import aller lokalen Platzierungen.

---

## Installation

### Option 1: HACS (Benutzerdefiniertes Repository)

1. Klicke oben auf **„Open in HACS“** *oder* öffne in Home Assistant **HACS → Frontend** und wähle oben rechts über das Drei-Punkte-Menü **Benutzerdefinierte Repositories**.
2. Trage `https://github.com/mediamensch/presence-zone-studio-card` ein und wähle als Typ **Dashboard** (bzw. *Lovelace*).
3. **Presence & Zone Studio Card** herunterladen und den Browser-Cache neu laden (`Strg+F5`).

### Option 2: Manuelle Installation (`/config/www/`)

1. Die gebaute Datei [`dist/presence-zone-studio-card.js`](./dist/presence-zone-studio-card.js) nach `/config/www/presence-zone-studio-card.js` in Home Assistant kopieren.
2. In Home Assistant unter **Einstellungen → Dashboards → Ressourcen** (oben rechts über das Drei-Punkte-Menü) eine neue Ressource anlegen:
   - **URL:** `/local/presence-zone-studio-card.js`
   - **Ressourcentyp:** `JavaScript-Modul`
3. Browser-Cache mit `Strg+F5` neu laden.

---

## Konfiguration

Die Karte kann über den **visuellen Dashboard-Editor** hinzugefügt werden (*„Presence & Zone Studio“*) oder per YAML:

### Minimalbeispiel (mit Auto-Discovery)

```yaml
type: custom:presence-zone-studio-card
title: Präsenz & Zonen
```

### Beispiel mit kalibrierter Karte & eigenem Grundriss-Overlay

```yaml
type: custom:presence-zone-studio-card
title: Präsenzmelder & Zonen-Studio
map_entity: image.roborock_home_custom
background_image: /local/grundriss.jpg
background_rect:
  x: 100
  y: 100
  w: 800
  h: 600
background_bg: "#f4f1ee"
background_opacity: 0.96
hide_room_labels: true
room_names:
  "1": Wohnzimmer
```

### Konfigurationsoptionen

| Option | Typ | Standard | Beschreibung |
|---|---|---|---|
| `title` | `string` | `"Präsenz & Zonen"` | Kartentitel im Header |
| `map_entity` | `string` | Auto | Entitäts-ID der kalibrierten Karte (`image.*` oder `camera.*`) |
| `background_image` | `string` | – | Optionales eigenes Grundrissbild (z. B. `/local/grundriss.jpg`) |
| `background_rect` | `object` | – | Position/Größe `{ x, y, w, h }` im Koordinatensystem der Karte |
| `background_bg` | `string` | `"#f4f1ee"` | Hintergrundfarbe hinter dem eigenen Grundriss |
| `background_opacity` | `number` | `0.92` | Deckkraft (`0.2` bis `1.0`) |
| `hide_room_labels` | `boolean` | `true` | Raum-Labels der Saugroboter-Karte ausblenden |
| `room_names` | `object` | – | Optionale Zuordnung von Raum-IDs zu Anzeigenamen (`{ "1": "Wohnzimmer" }`) |

---

## Empfohlene ESPHome-Konfiguration (für Zonen-Radare)

Benenne die Zonen in deiner ESPHome-Konfiguration neutral (`Zone-1`, `Zone-2`, `Zone-3`):

- `number`: `Zone-1 X1`, `Zone-1 Y1`, `Zone-1 X2`, `Zone-1 Y2` (analog `Zone-2`, `Zone-3`)
- `sensor`: `Zone 1 All Target Count`, `Zone 1 Still Target Count`, `Zone 1 Moving Target Count` (analog `Zone 2`, `Zone 3`)

Die eigentlichen Raumnamen (z. B. *Küche*, *Schreibtisch*, *Sofa*) pflegst du direkt in der Karten-GUI — beim Klick auf **Speichern** benennt die Karte die passenden Zähler-Entitäten in Home Assistant automatisch entsprechend um.

---

## Entwicklung & Build

```bash
npm run build
```

Erzeugt [`dist/presence-zone-studio-card.js`](./dist/presence-zone-studio-card.js) aus [`src/presence-zone-studio-card.js`](./src/presence-zone-studio-card.js) und führt alle integrierten Funktions-Assertions aus.
