const CARD_TAG = "presence-zone-studio-card";
const CARD_VERSION = "1.2.3";
const STORAGE_PREFIX = "presence_zone_studio_v1:";
const SIMPLE_STORAGE_KEY = "presence_zone_studio_simple_v1";
const GLOBAL_STORAGE_KEY = "presence_zone_studio_global_v1";
const VIEW_STORAGE_KEY = "presence_zone_studio_view_v1";
const SYNC_META_KEY = "presence_zone_studio_sync_v1";
const DEFAULT_HA_STORAGE_KEY = "presence_zone_studio_v1";
const SYNC_DEBOUNCE_MS = 600;
const STANDALONE_MAP_ID = "__standalone_floorplan__";
const ZONE_PALETTE = ["#38bdf8", "#34d399", "#f59e0b", "#f472b6", "#a78bfa", "#fb7185"];

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function roundInt(v) {
  return Math.round(Number(v) || 0);
}

function escHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function isSafeKey(k) {
  return typeof k === "string" && k !== "__proto__" && k !== "constructor" && k !== "prototype";
}

function isSafeImageUrl(url) {
  if (typeof url !== "string") return false;
  return /^(\/(?!\/)|https?:\/\/|data:image\/(png|jpeg|jpg|webp|gif);base64,)/i.test(url.trim());
}

function safeColor(val, fallback) {
  return typeof val === "string" && /^#[0-9a-f]{3,8}$/i.test(val.trim()) ? val.trim() : fallback;
}

function niceCounterName(entityId, prefix) {
  const short = entityId
    .replace(`sensor.${prefix}_`, "")
    .replace(/_all_target_count$/, "")
    .replace(/_target_count$/, "");
  return short.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

function resolveTargetCountEntityId(states, prefix) {
  if (!states) return null;
  for (const suffix of ["presence_target_count", "target_count", "all_target_count"]) {
    const eid = `sensor.${prefix}_${suffix}`;
    if (states[eid]) return eid;
  }
  return null;
}

function getEntityTimestampMs(st) {
  const raw = st?.last_updated || st?.last_changed;
  if (!raw) return 0;
  const ms = Date.parse(raw);
  return Number.isFinite(ms) ? ms : 0;
}

function normalizeRect(z) {
  const x1 = roundInt(Math.min(z.x1, z.x2));
  const x2 = roundInt(Math.max(z.x1, z.x2));
  const y1 = roundInt(Math.min(z.y1, z.y2));
  const y2 = roundInt(Math.max(z.y1, z.y2));
  return { x1, y1, x2, y2 };
}

function isZoneEmpty(z) {
  return z.x1 === 0 && z.x2 === 0 && z.y1 === 0 && z.y2 === 0;
}

function normalizeRoomKey(name) {
  const s = String(name || "").toLowerCase().trim();
  if (s === "bad" || s.includes("badezimmer") || /\bbad\b/.test(s)) return "badezimmer";
  if (s.includes("kuche") || s.includes("küche")) return "kuche";
  if (s.includes("wohn")) return "wohnzimmer";
  if (s.includes("schlaf")) return "schlafzimmer";
  if (s.includes("toilette") || s.includes("wc") || s.includes("gäste")) return "toilette";
  if (s.includes("flur") || s.includes("diele")) return "flur";
  return s;
}

function _buildBeamPoints(cx, cy, angleDeg, fovDeg, rPx) {
  if (rPx <= 2) return "";
  const half = Math.max(5, Math.min(355, fovDeg || 100)) / 2;
  const start = (angleDeg || 0) - half;
  const end = (angleDeg || 0) + half;
  const steps = 12;
  const pts = [`${cx.toFixed(1)},${cy.toFixed(1)}`];
  for (let i = 0; i <= steps; i++) {
    const a = start + ((end - start) * i) / steps;
    const rad = (a * Math.PI) / 180;
    const px = cx + Math.sin(rad) * rPx;
    const py = cy - Math.cos(rad) * rPx;
    pts.push(`${px.toFixed(1)},${py.toFixed(1)}`);
  }
  return pts.join(" ");
}

function lsGetObj(key) {
  try {
    const raw = localStorage.getItem(key);
    const p = raw ? JSON.parse(raw) : null;
    return p && typeof p === "object" && !Array.isArray(p) ? p : {};
  } catch {
    return {};
  }
}

function lsSetObj(key, val) {
  try { localStorage.setItem(key, JSON.stringify(val)); } catch {}
}

function calcPointerAngle(cx, cy, pt, snap) {
  let deg = (Math.atan2(pt.x - cx, -(pt.y - cy)) * 180) / Math.PI;
  if (deg < 0) deg += 360;
  return (snap ? Math.round(deg / 15) * 15 : Math.round(deg)) % 360;
}

const I18N = {
  en: {
    cfg_title: "Card title",
    cfg_language: "Language",
    cfg_map_entity: "Map entity (Vacuum / Floorplan)",
    cfg_background_image: "Custom floorplan image (URL)",
    cfg_floorplan_width_m: "Floorplan width (m, optional)",
    cfg_background_bg: "Background color (Hex)",
    cfg_background_opacity: "Background opacity",
    cfg_hide_room_labels: "Hide map room labels",
    cfg_hide_sidebar: "Hide right sidebar",
    cfg_exclude_entities: "Excluded sensors / helpers",
    cfg_import_vacuum_rooms: "Import rooms from vacuum map",
    default_title: "Presence & Zones",
    err_title: "Error in presence-zone-studio-card ({ctx})",
    empty_sensors: "No presence or motion sensors detected yet.",
    room_default: "Room {id}",
    badge_active: "Active: {active} / {total}",
    badge_online: "Zones Online",
    badge_offline: "Offline (Draft)",
    badge_dirty: "Unsaved",
    sidebar_toggle_title: "Show/hide sidebar",
    sidebar_show: "« Overview",
    sidebar_hide: "» Hide",
    orient_portrait: "↻ Portrait",
    orient_landscape: "↻ Landscape",
    beams_on: "Beams: ON",
    beams_off: "Beams: OFF",
    zoom_in: "Zoom in",
    zoom_out: "Zoom out",
    zoom_reset: "Reset zoom",
    no_map_hint: "No calibrated map — Radar active.",
    map_uncal_hint: "This map has no automatic calibration data (e.g. standard Roborock integration). Use Calibrate once to set the scale.",
    map_cfg_missing: "Configured map entity \"{entityId}\" was not found — Radar active.",
    map_cfg_unavailable: "Configured map entity \"{entityId}\" is unavailable or has no image — Radar active.",
    all_rooms: "All rooms",
    place_banner_pre: "📍 Placing:",
    place_banner_post: "— Tap the spot on the floorplan.",
    cancel: "Cancel",
    hint_ld: "Drag pin/zones/blue dot directly • Drag beside = pan map • 2 fingers = zoom",
    hint_simple: "Drag diamond/blue dot = place & rotate • Drag beside = pan map",
    hint_view: "View mode (locked): Drag = pan map • 2 fingers / scroll wheel = zoom • Tap Edit on a sensor below",
    radar_demo_hit: "Demo hit",
    radar_demo: "Demo",
    img_error: "Image error: {url}",
    edit_ld_title: "Edit {label}",
    place_btn: "📍 Place",
    demo_on: "Demo: ON",
    demo_off: "Demo: OFF",
    load_btn: "Load",
    save_btn: "Save",
    ignore_btn: "Ignore",
    ignore_title: "Hide sensor from list and map",
    back_btn: "Back",
    back_overview_btn: "Back to overview",
    map_name_lbl: "Name on map",
    map_name_ph: "Empty = no text on map",
    beam_dir_lbl: "Beam direction:",
    mirror_x: "Mirror X",
    show_on_map: "Show on map",
    entity_lbl: "Entity:",
    zones_heading: "Zones ({count})",
    zone_inactive: "inactive",
    zone_name_lbl: "Zone name",
    counter_entity_lbl: "Counter entity (custom mapping)",
    counter_none: "(No fixed entity)",
    color_lbl: "Color",
    default_box_btn: "Default box",
    clear_zone_btn: "Disable zone",
    hardware_heading: "Hardware",
    zone_mode_lbl: "Zone mode / Deadzone",
    zt_disabled: "Disabled",
    zt_detection: "Detection (Zone detection)",
    zt_filter: "Filter (Deadzone / Exclusion)",
    set_btn: "Set",
    restart_ld_btn: "LD2450 Restart",
    edit_sensor_title: "Edit sensor ({kind})",
    kind_motion: "Motion",
    kind_presence: "Presence",
    map_shape_lbl: "Map shape",
    shape_beam: "Beam",
    shape_circle: "Circle",
    fov_lbl: "Field of view (Beam): {deg}°",
    radius_circle_lbl: "Radius (Circle)",
    range_beam_lbl: "Range (Beam)",
    dev_settings_heading: "Device settings ({count})",
    sw_on: "ON",
    sw_off: "OFF",
    sw_toggle: "Toggle",
    unknown_val: "unknown",
    vac_rooms_lbl: "Vacuum rooms ({count}):",
    vac_import: "Import",
    vac_none: "None",
    custom_room_lbl: "Create custom room (HA area optional)",
    select_area_opt: "– Select area –",
    room_name_ph: "Room name (e.g. Office)",
    add_room_btn: "+ Room",
    map_room_btn: "Map",
    hide_title: "Hide",
    no_active_rooms: "No active rooms.",
    restore_rooms_btn: "Restore hidden ({count})",
    export_lbl: "Export (copy or save as file)",
    copy_btn: "Copy",
    file_json_btn: "File (.json)",
    import_lbl: "Import (paste JSON or load file)",
    import_ph: "Paste exported JSON here...",
    import_btn: "Import",
    load_file_btn: "Load file",
    close_btn: "Close",
    overview_heading: "Live Overview (View mode)",
    rooms_btn: "🏠 Rooms",
    transfer_btn: "⇄ Export / Import",
    filter_all: "All ({count})",
    filter_on: "Active ({count})",
    filter_map: "On map",
    ignored_btn: "Ignored ({count})",
    zones_suffix: "(Zones)",
    presence_detected: "Presence detected",
    state_offline: "Offline",
    state_clear: "Clear",
    state_active: "Active",
    map_prefix: "Map:",
    no_text: "no text",
    map_chk: "Map",
    edit_btn: "Edit",
    st_import_empty: "Please paste export JSON first.",
    st_import_invalid_json: "Invalid JSON: {err}",
    st_import_unknown_fmt: "Unknown format.",
    st_import_no_settings: "No valid settings found in JSON.",
    st_import_ok: "Settings imported successfully!",
    st_export_copied: "Export JSON copied to clipboard!",
    st_export_copy_manual: "Please select & copy the text in the export field manually.",
    st_export_downloaded: "Backup file (.json) downloaded.",
    st_sensor_hidden: "Sensor hidden ({entityId}).",
    st_ignored_restored: "All locally ignored sensors restored.",
    st_zones_loaded: "{count} zone(s) loaded from sensor.",
    st_sensor_offline_draft: "Sensor is offline — local draft kept.",
    st_sensor_offline_save: "Sensor is offline — saved locally. Save again when online!",
    st_coord_unit: "{count} coord.",
    st_names_unit: "{count} names in HA",
    st_saved_msg: "{msg} saved!{suffix}",
    st_ha_admin_suffix: " (HA rename: admin required)",
    st_rename_failed: "Coordinates up to date, HA rename failed (admin required).",
    st_already_synced: "Zones & names are already in sync.",
    st_save_error: "Error saving: {err}",
    st_service_error: "Error: {err}",
    st_value_updated: "Value for {entityId} updated.",
    st_cmd_sent: "Command sent.",
    st_option_set: "Option for {entityId} set.",
    st_ld_placed: "Zone sensor placed on floorplan.",
    st_simple_placed: "Sensor placed on floorplan.",
    standalone_map_name: "Custom Floorplan",
    cal_btn: "📏 Calibrate",
    cal_step1: "📏 Calibration (1/2): Tap the first reference point on the floorplan.",
    cal_step2: "📏 Calibration (2/2): Tap the second reference point.",
    cal_step3: "📏 Measured {px} px — Enter real distance:",
    cal_dist_ph: "e.g. 4.5",
    cal_apply: "Apply",
    cal_repick: "Repick",
    cal_reset: "Reset",
    st_cal_saved: "Scale calibrated ({pxPerM} px/m).",
    st_cal_invalid: "Please pick two distinct points and enter a distance > 0.",
    st_cal_reset: "Floorplan calibration reset.",
    pin_motion_glyph: "M",
    cfg_sync_storage: "Configuration sync",
    cfg_storage_key: "Sync profile key (optional)",
    sync_lbl: "Home Assistant Sync",
    sync_st_synced: "Synced with Home Assistant ({time})",
    sync_st_ready: "Connected to Home Assistant (ready)",
    sync_st_syncing: "Syncing...",
    sync_st_local: "Local only (browser storage)",
    sync_st_offline: "Offline (using local cache)",
    sync_st_error: "Sync error: {err}",
    sync_now_btn: "Sync now",
    st_sync_pushed: "Configuration synced to Home Assistant.",
    st_sync_pulled: "Newer configuration loaded from Home Assistant.",
    st_sync_local_only: "Sync is set to local only.",
    st_sync_offline: "Home Assistant WebSocket unavailable (offline).",
    st_sync_err: "Home Assistant sync failed: {err}",
  },
  de: {
    cfg_title: "Kartentitel",
    cfg_language: "Sprache",
    cfg_map_entity: "Karten-Entität (Saugroboter / Grundriss)",
    cfg_background_image: "Eigenes Grundrissbild (URL)",
    cfg_floorplan_width_m: "Grundrissbreite (m, optional)",
    cfg_background_bg: "Hintergrundfarbe (Hex)",
    cfg_background_opacity: "Deckkraft Hintergrund",
    cfg_hide_room_labels: "Raum-Labels der Karte ausblenden",
    cfg_hide_sidebar: "Rechte Seitenleiste ausblenden",
    cfg_exclude_entities: "Ausgeschlossene Sensoren / Helfer",
    cfg_import_vacuum_rooms: "Räume aus Saugroboter-Karte übernehmen",
    default_title: "Präsenz & Zonen",
    err_title: "Fehler in presence-zone-studio-card ({ctx})",
    empty_sensors: "Noch kein Präsenz- oder Bewegungsmelder erkannt.",
    room_default: "Raum {id}",
    badge_active: "Aktiv: {active} / {total}",
    badge_online: "Zonen Online",
    badge_offline: "Offline (Entwurf)",
    badge_dirty: "Ungespeichert",
    sidebar_toggle_title: "Seitenleiste ein-/ausblenden",
    sidebar_show: "« Übersicht",
    sidebar_hide: "» Ausblenden",
    orient_portrait: "↻ Hochkant",
    orient_landscape: "↻ Quer",
    beams_on: "Beams: AN",
    beams_off: "Beams: AUS",
    zoom_in: "Hineinzoomen",
    zoom_out: "Herauszoomen",
    zoom_reset: "Zoom zurücksetzen",
    no_map_hint: "Keine kalibrierte Karte — Radar aktiv.",
    map_uncal_hint: "Diese Karte liefert keine automatischen Kalibrierungsdaten (z. B. Standard-Roborock-Integration). Bitte einmalig mit „Kalibrieren“ den Maßstab festlegen.",
    map_cfg_missing: "Konfigurierte Karten-Entität „{entityId}“ nicht gefunden — Radar aktiv.",
    map_cfg_unavailable: "Konfigurierte Karten-Entität „{entityId}“ ist nicht verfügbar oder liefert kein Bild — Radar aktiv.",
    all_rooms: "Alle Räume",
    place_banner_pre: "📍 Platziere:",
    place_banner_post: "— Tippe auf die Stelle im Grundriss.",
    cancel: "Abbrechen",
    hint_ld: "Pin/Zonen/Blauer Punkt direkt ziehen • Ziehen daneben = Karte verschieben • 2 Finger = Zoom",
    hint_simple: "Raute/Blauer Punkt ziehen = platzieren & drehen • Ziehen daneben = Karte verschieben",
    hint_view: "Ansichtsmodus (geschützt): Ziehen = Karte verschieben • 2 Finger / Mausrad = Zoom • Unten bei einem Melder auf Bearbeiten tippen",
    radar_demo_hit: "Demo-Treffer",
    radar_demo: "Demo",
    img_error: "Bild-Fehler: {url}",
    edit_ld_title: "{label} bearbeiten",
    place_btn: "📍 Platzieren",
    demo_on: "Demo: AN",
    demo_off: "Demo: AUS",
    load_btn: "Laden",
    save_btn: "Speichern",
    ignore_btn: "Ignorieren",
    ignore_title: "Sensor aus Liste und Karte ausblenden",
    back_btn: "Zurück",
    back_overview_btn: "Zurück zur Übersicht",
    map_name_lbl: "Name auf der Karte",
    map_name_ph: "Leer = ohne Text auf Karte",
    beam_dir_lbl: "Beamrichtung:",
    mirror_x: "X spiegeln",
    show_on_map: "Auf Karte anzeigen",
    entity_lbl: "Entität:",
    zones_heading: "Zonen ({count})",
    zone_inactive: "inaktiv",
    zone_name_lbl: "Zonenname",
    counter_entity_lbl: "Zähler-Entität (freie Zuordnung)",
    counter_none: "(Keine feste Entität)",
    color_lbl: "Farbe",
    default_box_btn: "Standard-Box",
    clear_zone_btn: "Zone deaktivieren",
    hardware_heading: "Hardware",
    zone_mode_lbl: "Zonen-Modus / Deadzone",
    zt_disabled: "Disabled (Deaktiviert)",
    zt_detection: "Detection (Erkennung in Zonen)",
    zt_filter: "Filter (Deadzone / Ausschluss)",
    set_btn: "Set",
    restart_ld_btn: "LD2450 Neustart",
    edit_sensor_title: "Melder bearbeiten ({kind})",
    kind_motion: "Bewegung",
    kind_presence: "Präsenz",
    map_shape_lbl: "Darstellung auf Karte",
    shape_beam: "Beam",
    shape_circle: "Kreis",
    fov_lbl: "Öffnungswinkel (Beam): {deg}°",
    radius_circle_lbl: "Radius (Kreis)",
    range_beam_lbl: "Reichweite (Beam)",
    dev_settings_heading: "Geräte-Einstellungen ({count})",
    sw_on: "AN",
    sw_off: "AUS",
    sw_toggle: "Umschalten",
    unknown_val: "unbekannt",
    vac_rooms_lbl: "Saugroboter-Räume ({count}):",
    vac_import: "Übernehmen",
    vac_none: "Ohne",
    custom_room_lbl: "Eigenen Raum anlegen (HA-Bereich optional)",
    select_area_opt: "– Bereich wählen –",
    room_name_ph: "Raumname (z. B. Büro)",
    add_room_btn: "+ Raum",
    map_room_btn: "Mappen",
    hide_title: "Ausblenden",
    no_active_rooms: "Keine Räume aktiv.",
    restore_rooms_btn: "Ausgeblendete ({count}) wiederherstellen",
    export_lbl: "Export (kopieren oder als Datei sichern)",
    copy_btn: "Kopieren",
    file_json_btn: "Datei (.json)",
    import_lbl: "Import (JSON einfügen oder Datei laden)",
    import_ph: "Exportiertes JSON hier einfügen...",
    import_btn: "Importieren",
    load_file_btn: "Datei laden",
    close_btn: "Schließen",
    overview_heading: "Live-Übersicht (Ansichtsmodus)",
    rooms_btn: "🏠 Räume",
    transfer_btn: "⇄ Export / Import",
    filter_all: "Alle ({count})",
    filter_on: "Aktiv ({count})",
    filter_map: "Auf Karte",
    ignored_btn: "Ignorierte ({count})",
    zones_suffix: "(Zonen)",
    presence_detected: "Präsenz erkannt",
    state_offline: "Offline",
    state_clear: "Frei",
    state_active: "Aktiv",
    map_prefix: "Karte:",
    no_text: "ohne Text",
    map_chk: "Karte",
    edit_btn: "Bearbeiten",
    st_import_empty: "Bitte zuerst Export-JSON einfügen.",
    st_import_invalid_json: "Ungültiges JSON: {err}",
    st_import_unknown_fmt: "Unbekanntes Format.",
    st_import_no_settings: "Keine gültigen Einstellungen im JSON.",
    st_import_ok: "Einstellungen erfolgreich importiert!",
    st_export_copied: "Export-JSON in Zwischenablage kopiert!",
    st_export_copy_manual: "Bitte Text im Export-Feld manuell markieren & kopieren.",
    st_export_downloaded: "Backup-Datei (.json) heruntergeladen.",
    st_sensor_hidden: "Sensor ausgeblendet ({entityId}).",
    st_ignored_restored: "Alle lokal ignorierten Sensoren wiederhergestellt.",
    st_zones_loaded: "{count} Zone(n) vom Sensor geladen.",
    st_sensor_offline_draft: "Sensor ist offline — Entwurf bleibt lokal erhalten.",
    st_sensor_offline_save: "Sensor ist offline — lokal gespeichert. Sobald online, erneut speichern!",
    st_coord_unit: "{count} Koord.",
    st_names_unit: "{count} Namen in HA",
    st_saved_msg: "{msg} gespeichert!{suffix}",
    st_ha_admin_suffix: " (HA-Umbenennung: Admin nötig)",
    st_rename_failed: "Koordinaten aktuell, HA-Umbenennung fehlgeschlagen (Admin nötig).",
    st_already_synced: "Zonen & Namen sind bereits synchron.",
    st_save_error: "Fehler beim Speichern: {err}",
    st_service_error: "Fehler: {err}",
    st_value_updated: "Wert für {entityId} aktualisiert.",
    st_cmd_sent: "Befehl gesendet.",
    st_option_set: "Option für {entityId} gesetzt.",
    st_ld_placed: "Zonen-Sensor auf dem Grundriss platziert.",
    st_simple_placed: "Melder auf dem Grundriss platziert.",
    standalone_map_name: "Eigener Grundriss",
    cal_btn: "📏 Kalibrieren",
    cal_step1: "📏 Kalibrierung (1/2): Ersten Referenzpunkt auf dem Grundriss antippen.",
    cal_step2: "📏 Kalibrierung (2/2): Zweiten Referenzpunkt antippen.",
    cal_step3: "📏 Gemessen {px} px — Reale Distanz eingeben:",
    cal_dist_ph: "z. B. 4,5",
    cal_apply: "Übernehmen",
    cal_repick: "Neu setzen",
    cal_reset: "Zurücksetzen",
    st_cal_saved: "Maßstab kalibriert ({pxPerM} px/m).",
    st_cal_invalid: "Bitte zwei verschiedene Punkte wählen und eine Distanz > 0 eingeben.",
    st_cal_reset: "Grundriss-Kalibrierung zurückgesetzt.",
    pin_motion_glyph: "B",
    cfg_sync_storage: "Konfigurations-Sync",
    cfg_storage_key: "Sync-Profilschlüssel (optional)",
    sync_lbl: "Home Assistant Sync",
    sync_st_synced: "Mit Home Assistant synchronisiert ({time})",
    sync_st_ready: "Mit Home Assistant verbunden (bereit)",
    sync_st_syncing: "Synchronisiere...",
    sync_st_local: "Nur lokal (Browser-Speicher)",
    sync_st_offline: "Offline (lokaler Cache aktiv)",
    sync_st_error: "Sync-Fehler: {err}",
    sync_now_btn: "Jetzt synchronisieren",
    st_sync_pushed: "Konfiguration mit Home Assistant synchronisiert.",
    st_sync_pulled: "Neuere Konfiguration aus Home Assistant geladen.",
    st_sync_local_only: "Sync ist auf „Nur lokal“ eingestellt.",
    st_sync_offline: "Home Assistant WebSocket nicht verfügbar (offline).",
    st_sync_err: "Home Assistant Sync fehlgeschlagen: {err}",
  },
};

function resolveLanguage(configLang, hass) {
  const rawCfg = typeof configLang === "string" ? configLang.trim().toLowerCase() : "";
  const raw = (rawCfg && rawCfg !== "auto")
    ? rawCfg
    : String(hass?.locale?.language || hass?.language || "en").trim().toLowerCase();
  return raw.startsWith("de") ? "de" : "en";
}

function detectEditorLang(data) {
  const rawCfg = typeof data?.language === "string" ? data.language.trim().toLowerCase() : "";
  if (rawCfg && rawCfg !== "auto") return rawCfg.startsWith("de") ? "de" : "en";
  const docLang = (typeof document !== "undefined" && document.documentElement?.lang)
    || (typeof navigator !== "undefined" && navigator.language)
    || "en";
  return String(docLang).trim().toLowerCase().startsWith("de") ? "de" : "en";
}

const CARD_STYLES = `<style>
  *,*::before,*::after{box-sizing:border-box;}
  :host{display:block;width:100%;max-width:100%;overflow-x:hidden;font-family:system-ui,-apple-system,sans-serif;color:var(--primary-text-color,#e2e8f0);}
  ha-card{width:100%;max-width:100%;overflow-x:hidden;background:var(--ha-card-background,var(--card-background-color,#1c1c1c));border-radius:16px;padding:14px;border:1px solid var(--ha-card-border-color,var(--divider-color,rgba(127,127,127,0.2)));}
  .header,.title-row,.canvas-panel,.subbar,.room-bar,.sidebar,.box,.zone-tab,.simple-row,.field,.tr-ta,select,input[type="text"],input[type="number"],input[type="range"]{min-width:0;max-width:100%;}
  .header,.title-row,.rf{display:flex;align-items:center;flex-wrap:wrap;}
  .header{justify-content:space-between;gap:8px;margin-bottom:10px;}
  .title-row{gap:8px;}
  .card-logo{width:26px;height:26px;flex-shrink:0;display:block;border-radius:7px;}
  .title{font-size:1.08rem;font-weight:700;margin:0;}
  .badge{padding:2px 9px;border-radius:999px;font-size:0.74rem;font-weight:600;}
  .badge-online{background:rgba(16,185,129,0.18);color:var(--success-color,#10b981);border:1px solid rgba(16,185,129,0.45);}
  .badge-offline{background:rgba(245,158,11,0.18);color:var(--warning-color,#d97706);border:1px solid rgba(245,158,11,0.45);}
  .badge-dirty{background:rgba(2,132,199,0.16);color:var(--info-color,#0284c7);border:1px solid rgba(2,132,199,0.45);}
  .badge-simple{background:rgba(34,197,94,0.16);color:var(--success-color,#16a34a);border:1px solid rgba(34,197,94,0.45);}
  select,input[type="text"],input[type="number"],input[type="range"]{background:var(--secondary-background-color,rgba(127,127,127,0.14));color:var(--primary-text-color,#f1f5f9);border:1px solid var(--divider-color,rgba(127,127,127,0.28));border-radius:8px;padding:6px 9px;font-size:0.84rem;width:100%;}
  input[type="range"]{padding:0;border:none;background:transparent;}
  button{background:var(--secondary-background-color,rgba(127,127,127,0.14));color:var(--primary-text-color,#e2e8f0);border:1px solid var(--divider-color,rgba(127,127,127,0.28));border-radius:8px;padding:5px 10px;font-size:0.8rem;font-weight:600;cursor:pointer;max-width:100%;}
  button:hover{filter:brightness(1.12);}
  button.active{background:#0284c7;border-color:#38bdf8;color:#ffffff;}
  button.primary{background:#059669;border-color:#10b981;color:#ffffff;}
  button.warn{background:rgba(239,68,68,0.15);border-color:rgba(239,68,68,0.5);color:var(--error-color,#dc2626);}
  .layout{display:grid;grid-template-columns:minmax(0,1.55fr) minmax(280px,1fr);gap:14px;align-items:start;width:100%;min-width:0;}
  .layout.no-sidebar{grid-template-columns:minmax(0,1fr);}
  .canvas-panel{background:var(--ha-card-background,var(--card-background-color,transparent));border:1px solid var(--divider-color,rgba(127,127,127,0.22));border-radius:12px;padding:8px;}
  .subbar,.room-bar{display:flex;flex-wrap:wrap;gap:5px;margin-bottom:6px;}
  .subbar{align-items:center;}
  .room-bar{width:100%;}
  .room-btn{padding:4px 9px;font-size:0.75rem;border-radius:999px;white-space:nowrap;max-width:100%;overflow:hidden;text-overflow:ellipsis;}
  #floor-svg{width:100%;max-width:100%;height:auto;max-height:70vh;display:block;border-radius:8px;touch-action:none;user-select:none;background:var(--primary-background-color,transparent);cursor:grab;}
  #floor-svg.placing{cursor:crosshair;}
  .place-banner{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:6px;padding:7px 10px;border-radius:9px;background:rgba(2,132,199,0.14);border:1px solid rgba(2,132,199,0.55);color:var(--primary-text-color,#e2e8f0);font-size:0.8rem;}
  .uncal-banner{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:6px;padding:7px 10px;border-radius:9px;background:rgba(245,158,11,0.14);border:1px solid rgba(245,158,11,0.55);color:var(--primary-text-color,#e2e8f0);font-size:0.8rem;}
  .hint{font-size:0.74rem;color:var(--secondary-text-color,#94a3b8);margin-top:6px;display:flex;justify-content:space-between;flex-wrap:wrap;gap:6px;}
  .sidebar{display:flex;flex-direction:column;gap:10px;}
  .box{background:var(--ha-card-background,var(--card-background-color,transparent));border:1px solid var(--divider-color,rgba(127,127,127,0.22));border-radius:12px;padding:10px;}
  .box h3{margin:0 0 8px 0;font-size:0.85rem;color:var(--secondary-text-color,#94a3b8);text-transform:uppercase;letter-spacing:0.04em;}
  .zone-tabs,.simple-list{display:flex;flex-direction:column;gap:5px;}
  .zone-tabs{margin-bottom:8px;}
  .zone-tab{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:7px 9px;border-radius:9px;background:var(--secondary-background-color,rgba(127,127,127,0.08));border:1px solid var(--divider-color,rgba(127,127,127,0.2));cursor:pointer;text-align:left;width:100%;}
  .zone-tab.selected{border-color:#38bdf8;background:rgba(2,132,199,0.22);}
  .simple-list{max-height:290px;overflow-y:auto;}
  .simple-row{display:flex;align-items:center;justify-content:space-between;gap:6px;padding:6px 8px;border-radius:8px;background:var(--secondary-background-color,rgba(127,127,127,0.08));border:1px solid var(--divider-color,rgba(127,127,127,0.2));}
  .dot{width:9px;height:9px;border-radius:50%;flex-shrink:0;}
  .grid-2{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:7px;}
  .field{display:flex;flex-direction:column;gap:3px;margin-bottom:7px;}
  .field label{font-size:0.74rem;color:var(--secondary-text-color,#94a3b8);font-weight:600;}
  .swatches{display:flex;gap:6px;flex-wrap:wrap;}
  .swatch{width:22px;height:22px;border-radius:50%;border:2px solid transparent;padding:0;}
  .swatch.active{border-color:var(--primary-text-color,#ffffff);transform:scale(1.1);}
  .toast{margin-bottom:8px;padding:7px 10px;border-radius:8px;font-size:0.82rem;background:rgba(16,185,129,0.16);border:1px solid rgba(16,185,129,0.45);color:var(--primary-text-color,#e2e8f0);}
  .toast.err{background:rgba(245,158,11,0.16);border-color:rgba(245,158,11,0.5);color:var(--primary-text-color,#e2e8f0);}
  .tr-box{margin-bottom:10px;padding:9px;border-radius:10px;background:var(--secondary-background-color,rgba(127,127,127,0.1));border:1px solid var(--divider-color,rgba(56,189,248,0.35));}
  .tr-ta{width:100%;background:var(--primary-background-color,rgba(0,0,0,0.2));color:var(--primary-text-color,#f1f5f9);border:1px solid var(--divider-color,rgba(127,127,127,0.28));border-radius:8px;padding:6px;font-size:0.72rem;font-family:monospace;resize:vertical;}
  .rf{gap:5px;}
  .sr-l{display:flex;align-items:center;gap:7px;min-width:0;flex:1;}
  .el{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
  .sh0{flex-shrink:0;}
  .mw0{min-width:0;}
  .mb8{margin-bottom:8px;}
  .mla{margin-left:auto;}
  .sr-t{font-size:0.81rem;font-weight:600;}
  .sr-e{font-size:0.67rem;color:var(--secondary-text-color,#64748b);}
  .m-sub{font-size:0.7rem;color:var(--secondary-text-color,#94a3b8);}
  .m-id{font-size:0.73rem;color:var(--secondary-text-color,#94a3b8);word-break:break-all;}
  .fl{font-size:0.78rem;display:flex;align-items:center;gap:5px;cursor:pointer;}
  .pe0,.pulse-ring,.rot-line,.pin-label,.srot-line{pointer-events:none;}
  .nw{white-space:nowrap;}
  .m7{font-size:0.74rem;color:var(--secondary-text-color,#94a3b8);}
  .vis-lbl{font-size:0.72rem;color:var(--primary-text-color,#cbd5e1);display:flex;align-items:center;gap:3px;cursor:pointer;flex-shrink:0;}
  @media (min-width: 981px) {
    .layout:has(.overview-box){align-items:stretch;}
    .sidebar:has(> .overview-box){position:relative;min-height:380px;}
    .sidebar:has(> .overview-box) > .overview-box{position:absolute;inset:0;display:flex;flex-direction:column;}
    .sidebar:has(> .overview-box) .simple-list{flex:1 1 auto;min-height:0;max-height:none;}
  }
  @media (max-width: 980px) { .layout { grid-template-columns: minmax(0, 1fr); } }
  @media (max-width: 680px) {
    ha-card{padding:8px;border-radius:10px;}
    .title{font-size:0.96rem;}
    .canvas-panel{padding:6px;}
    .room-bar{flex-wrap:wrap;gap:4px;}
    .room-btn{padding:3px 8px;font-size:0.72rem;}
    #floor-svg{max-height:62vh;}
    button{padding:5px 8px;font-size:0.75rem;}
    select{font-size:0.78rem;padding:5px 7px;}
  }
</style>`;

class PresenceZoneStudioCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._hass = null;
    this._config = {};
    this._sensors = {};
    this._sensorOrder = [];
    this._selected = null; // null | { type: "ld2450", id } | { type: "simple", id }
    this._selectedZoneIdx = 1;
    this._simpleSensors = {};
    this._simpleOrder = [];
    this._simplePrefs = this._loadSimplePrefs();
    this._overviewFilter = "all";
    this._showTransfer = false;
    this._importDraft = "";
    this._maps = {};
    this._mapOrder = [];
    this._activeMapId = null;
    this._mapConfigWarning = null;
    this._imgCache = {};
    this._globalPrefs = this._loadGlobalPrefs();
    this._sensorStates = {};
    this._placeMode = null;
    this._calMode = null;
    this._demoMode = false;
    this._demoTargets = [
      { id: 1, lx: -1200, ly: 2200, moving: true },
      { id: 2, lx: 1100, ly: 3200, moving: false },
    ];
    this._manualVb = null;
    this._manualVbCtx = "";
    this._savedViews = this._loadSavedViews();
    this._activePointers = new Map();
    this._pinch = null;
    this._drag = null;
    this._statusMsg = null;
    this._statusTimer = null;
    this._renderedSignature = "";
    this._renderedUiSignature = "";
    this._sidebarHidden = false;
    this._configInitialized = false;
    this._showRoomMgr = false;
    this._editingRoomId = null;
    this._overviewScrollTop = 0;
    this._pendingHassRender = false;
    this._focusTimer = null;
    this._discoveryKey = "";
    this._clientId = "c_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 8);
    this._syncState = "idle";
    this._syncLastAt = 0;
    this._syncError = "";
    this._syncKeyLoaded = "";
    this._syncUnsub = null;
    this._syncPushTimer = null;
    this._syncApplyingRemote = false;
    this.shadowRoot?.addEventListener?.("focusout", () => {
      clearTimeout(this._focusTimer);
      this._focusTimer = setTimeout(() => {
        if (this._pendingHassRender && !this._isEditingFormField()) {
          this._pendingHassRender = false;
          this._render(false);
        }
      }, 0);
    });
    this._resizeTimer = null;
    this._lastCompact = typeof window !== "undefined" ? window.innerWidth <= 720 : false;
    this._boundPointerMove = (e) => this._onPointerMove(e);
    this._boundPointerUp = (e) => this._onPointerUp(e);
    this._boundResize = () => this._onResize();
  }

  static getStubConfig() {
    return { title: "Presence & Zones" };
  }

  static getConfigForm() {
    return {
      schema: [
        { name: "title", selector: { text: {} } },
        {
          name: "language",
          selector: {
            select: {
              mode: "dropdown",
              options: [
                { value: "auto", label: "Auto (Home Assistant)" },
                { value: "en", label: "English" },
                { value: "de", label: "Deutsch" },
              ],
            },
          },
        },
        { name: "map_entity", selector: { entity: { domain: ["image", "camera"] } } },
        { name: "background_image", selector: { text: {} } },
        { name: "floorplan_width_m", selector: { number: { min: 1, max: 200, step: 0.5, mode: "box", unit_of_measurement: "m" } } },
        { name: "background_bg", selector: { text: {} } },
        { name: "background_opacity", selector: { number: { min: 0.2, max: 1, step: 0.02, mode: "slider" } } },
        { name: "hide_room_labels", selector: { boolean: {} } },
        { name: "hide_sidebar", selector: { boolean: {} } },
        { name: "exclude_entities", selector: { entity: { domain: "binary_sensor", multiple: true } } },
        { name: "import_vacuum_rooms", selector: { boolean: {} } },
        {
          name: "sync_storage",
          selector: {
            select: {
              mode: "dropdown",
              options: [
                { value: "ha_user", label: "Home Assistant (User Sync)" },
                { value: "local", label: "Local only (Browser)" },
              ],
            },
          },
        },
        { name: "storage_key", selector: { text: {} } },
      ],
      computeLabel: (schema, data) => {
        const lang = detectEditorLang(data);
        const k = `cfg_${schema.name}`;
        return I18N[lang]?.[k] || I18N.en[k] || schema.name;
      },
    };
  }

  _lang() {
    return resolveLanguage(this._config?.language, this._hass);
  }

  _t(key, vars) {
    const lang = this._lang();
    let str = I18N[lang]?.[key] ?? I18N.en[key] ?? key;
    if (vars) {
      for (const [k, v] of Object.entries(vars)) {
        str = str.replaceAll(`{${k}}`, String(v ?? ""));
      }
    }
    return str;
  }

  _renderError(ctx, err) {
    if (!this.shadowRoot) return;
    const msg = (err && (err.stack || err.message)) || String(err);
    this.shadowRoot.innerHTML = `<ha-card style="padding:14px;background:#1e1b24;color:#fca5a5;border:1px solid rgba(239,68,68,0.45);border-radius:12px;font-family:system-ui,sans-serif;"><div style="font-weight:700;margin-bottom:6px;">${escHtml(this._t("err_title", { ctx }))}</div><pre style="white-space:pre-wrap;font-size:0.78rem;margin:0;color:#fecaca;">${escHtml(msg)}</pre></ha-card>`;
  }

  setConfig(config) {
    try {
      const prevHide = Boolean(this._config?.hide_sidebar);
      const prevSyncEnabled = this._isHaSyncEnabled();
      const prevStorageKey = this._getHaStorageKey();
      this._config = config || {};
      const nextSyncEnabled = this._isHaSyncEnabled();
      const nextStorageKey = this._getHaStorageKey();
      if (prevSyncEnabled !== nextSyncEnabled || prevStorageKey !== nextStorageKey) {
        this._teardownHaSync();
        if (!nextSyncEnabled) this._syncState = "local";
      }
      const nextHide = Boolean(this._config.hide_sidebar);
      if (!this._configInitialized) {
        this._sidebarHidden = typeof this._globalPrefs.sidebarHidden === "boolean"
          ? this._globalPrefs.sidebarHidden
          : nextHide;
        this._configInitialized = true;
      } else if (prevHide !== nextHide) {
        this._sidebarHidden = nextHide;
        this._globalPrefs.sidebarHidden = null;
        this._saveGlobalPrefs();
      }
      if (this._hass) {
        this._discoveryKey = "";
        this._renderedUiSignature = "";
        this._renderedSignature = "";
        this.hass = this._hass;
      } else {
        this._render(true);
      }
    } catch (err) {
      this._renderError("setConfig", err);
    }
  }

  getCardSize() {
    return 10;
  }

  connectedCallback() {
    window.addEventListener("pointermove", this._boundPointerMove);
    window.addEventListener("pointerup", this._boundPointerUp);
    window.addEventListener("pointercancel", this._boundPointerUp);
    window.addEventListener("resize", this._boundResize);
  }

  disconnectedCallback() {
    window.removeEventListener("pointermove", this._boundPointerMove);
    window.removeEventListener("pointerup", this._boundPointerUp);
    window.removeEventListener("pointercancel", this._boundPointerUp);
    window.removeEventListener("resize", this._boundResize);
    clearTimeout(this._resizeTimer);
    clearTimeout(this._statusTimer);
    clearTimeout(this._focusTimer);
    this._teardownHaSync();
    this._activePointers.clear();
    this._drag = null;
    this._pinch = null;
  }

  _onResize() {
    clearTimeout(this._resizeTimer);
    this._resizeTimer = setTimeout(() => {
      if (this._drag || this._pinch) return;
      const compact = typeof window !== "undefined" && window.innerWidth <= 720;
      if (compact !== this._lastCompact) {
        this._lastCompact = compact;
        if (this._globalPrefs.orientation === "auto") {
          this._manualVb = null;
        }
        this._render(false);
      }
    }, 150);
  }

  _buildDiscoveryKey(hass) {
    const states = hass.states;
    for (const p of this._sensorOrder) {
      const ps = this._sensors[p];
      const hasPres = Boolean(states[`binary_sensor.${p}_presence`]);
      if (!hasPres && !ps?.zoneEntityIds?.some((id) => states[id])) return "";
      if (hasPres !== Boolean(ps?.binaryEntityIds?.includes(`binary_sensor.${p}_presence`))) return "";
      if (resolveTargetCountEntityId(states, p) !== (ps?.targetCountEntityId || null)) return "";
      for (let t = 1; t <= 3; t++) {
        for (const axis of ["x", "y", "distance"]) {
          const eid = `sensor.${p}_target_${t}_${axis}`;
          if (Boolean(states[eid]) !== Boolean(ps?.targetEntityIds?.includes(eid))) return "";
        }
      }
    }
    for (const eid of this._simpleOrder) {
      if (!states[eid]) return "";
    }
    const mapSig = this._mapOrder.map((mid) => {
      const a = states[mid]?.attributes;
      return `${mid}:${a?.entity_picture || ""}:${a?.calibration_points?.length || 0}:${a?.rooms ? Object.keys(a.rooms).length : 0}`;
    }).join(",");
    const cfgMapId = this._config?.map_entity || "";
    const cfgMapSt = cfgMapId ? states[cfgMapId] : null;
    const cfgMapSig = cfgMapId ? `${cfgMapSt?.state || "missing"}:${cfgMapSt?.attributes?.entity_picture || ""}` : "";
    return [
      Object.keys(states).length,
      Object.keys(hass.entities || {}).length,
      cfgMapId,
      cfgMapSig,
      JSON.stringify(this._config?.calibration_points || null),
      this._config?.background_image || "",
      this._hasValidBackgroundRect() ? "1" : "0",
      String(this._config?.floorplan_width_m || ""),
      JSON.stringify(this._config?.room_names || null),
      [...this._getExcludedSet()].sort().join(","),
      mapSig,
    ].join("|");
  }

  _refreshLiveStates(states) {
    for (const eid of this._simpleOrder) {
      const info = this._simpleSensors[eid];
      if (!info) continue;
      if (states[eid]) info.state = states[eid].state;
      for (const c of info.controls || []) {
        if (states[c.entityId]) c.state = states[c.entityId].state;
      }
    }
    for (const mid of this._mapOrder) {
      const pic = states[mid]?.attributes?.entity_picture;
      if (pic && this._maps[mid]) this._maps[mid].pictureUrl = pic;
    }
  }

  set hass(hass) {
    try {
      const prevHass = this._hass;
      this._hass = hass;
      if (!hass || !hass.states) return;
      this._initHaSync();

      const nextDiscKey = this._discoveryKey ? this._buildDiscoveryKey(hass) : "";
      if (nextDiscKey && nextDiscKey === this._discoveryKey) {
        this._refreshLiveStates(hass.states);
      } else {
        const discoveredSensors = this._discoverSensors(hass.states);
        this._sensors = discoveredSensors.sensors;
        this._sensorOrder = discoveredSensors.order;

        const discoveredMaps = this._discoverMaps(hass.states);
        this._maps = discoveredMaps.maps;
        this._mapOrder = discoveredMaps.order;
        if (!this._activeMapId || !this._maps[this._activeMapId]) {
          const savedMap = this._globalPrefs.mapEntityId;
          const cfgMap = this._config.map_entity;
          if (cfgMap && this._maps[cfgMap]) this._activeMapId = cfgMap;
          else if (savedMap && this._maps[savedMap]) this._activeMapId = savedMap;
          else if (this._maps[STANDALONE_MAP_ID] && !this._hasValidBackgroundRect()) this._activeMapId = STANDALONE_MAP_ID;
          else this._activeMapId = this._mapOrder[0] || null;
        }

        for (const prefix of this._sensorOrder) {
          this._ensureSensorDraft(prefix, hass.states);
        }

        const zonePrefixes = new Set(this._sensorOrder);
        const simpleDisc = this._discoverSimpleSensors(hass.states, zonePrefixes, hass);
        this._simpleSensors = simpleDisc.sensors;
        this._simpleOrder = simpleDisc.order;
        this._discoveryKey = this._buildDiscoveryKey(hass);
      }

      const customBg = this._getCustomBgConfig();
      if (customBg) this._ensureMapImageLoaded(customBg.url);
      if (this._activeMapId && this._maps[this._activeMapId]) {
        this._ensureMapImageLoaded(this._maps[this._activeMapId].pictureUrl);
      }

      this._ensureSimplePlacements();

      if (this._selected) {
        if (this._selected.type === "ld2450" && !this._sensors[this._selected.id]) this._selected = null;
        if (this._selected?.type === "simple" && !this._simpleSensors[this._selected.id]) this._selected = null;
      }

      if (this._drag || this._pinch) return;

      const uiParts = [
        this._lang(),
        this._sensorOrder.join(","),
        this._getSelectedKey(),
        this._activeMapId || "",
        this._activeMapId && this._maps[this._activeMapId] ? (this._maps[this._activeMapId].pictureUrl || "") : "",
      ];
      const targetParts = [];

      for (const p of this._sensorOrder) {
        const ps = this._sensors[p];
        const st = hass.states[`binary_sensor.${p}_presence`];
        uiParts.push(st ? `${p}:${st.state}` : `${p}:?`);
        for (const id of ps.counterEntityIds) {
          const cst = hass.states[id];
          uiParts.push(cst ? `${id}:${cst.state}` : `${id}:?`);
        }
        if (ps.targetCountEntityId) {
          const tcst = hass.states[ps.targetCountEntityId];
          targetParts.push(tcst ? `${ps.targetCountEntityId}:${tcst.state}` : `${ps.targetCountEntityId}:?`);
        }
        for (const id of ps.targetEntityIds) {
          const tst = hass.states[id];
          targetParts.push(tst ? `${id}:${tst.state}:${tst.last_updated || tst.last_changed || ""}` : `${id}:?`);
        }
      }

      const selLd = this._getSelectedLdPrefix();
      if (selLd && this._sensors[selLd]) {
        const s = this._sensors[selLd];
        const zoneCounterIds = Object.values(this._sensorStates[selLd]?.zones || {})
          .map((z) => z?.counterEntityId)
          .filter((id) => id && !s.counterEntityIds.includes(id));
        const watchIds = [
          ...s.zoneEntityIds,
          ...s.binaryEntityIds,
          ...zoneCounterIds,
          s.timeoutEntityId,
          s.bluetoothEntityId,
          s.zoneTypeEntityId,
        ].filter(Boolean);
        for (const id of watchIds) {
          const st = hass.states[id];
          uiParts.push(st ? `${id}:${st.state}` : `${id}:?`);
        }
      }

      const selSimpleId = this._getSelectedSimpleId();
      if (selSimpleId && this._simpleSensors[selSimpleId]?.controls) {
        for (const c of this._simpleSensors[selSimpleId].controls) {
          const cst = hass.states[c.entityId];
          uiParts.push(cst ? `${c.entityId}:${cst.state}` : `${c.entityId}:?`);
        }
      }

      for (const eid of this._simpleOrder) {
        const st = hass.states[eid];
        uiParts.push(st ? `${eid}:${st.state}` : `${eid}:?`);
        const rId = this._simpleSensors[eid]?.rangeEntityId;
        if (rId) {
          const rst = hass.states[rId];
          uiParts.push(rst ? `${rId}:${rst.state}` : `${rId}:?`);
        }
      }

      const uiSig = uiParts.join("|");
      const sig = targetParts.length ? `${uiSig}||${targetParts.join("|")}` : uiSig;
      if (prevHass && uiSig === this._renderedUiSignature && sig !== this._renderedSignature) {
        this._renderedSignature = sig;
        const svgEl = this.shadowRoot?.querySelector?.("#floor-svg");
        if (svgEl) svgEl.innerHTML = this._buildSvgContent(this._getViewConfig());
        return;
      }
      if (!prevHass || sig !== this._renderedSignature) {
        this._renderedUiSignature = uiSig;
        this._renderedSignature = sig;
        if (prevHass && this._isEditingFormField()) {
          this._pendingHassRender = true;
          return;
        }
        this._render(false);
      }
    } catch (err) {
      this._renderError("set hass", err);
    }
  }

  _isEditingFormField() {
    const ae = this.shadowRoot?.activeElement;
    if (!ae) return false;
    const tag = (ae.tagName || "").toUpperCase();
    if (tag === "TEXTAREA" || tag === "SELECT") return true;
    if (tag === "INPUT") {
      const t = (ae.type || "text").toLowerCase();
      return t !== "checkbox" && t !== "radio" && t !== "button" && t !== "submit";
    }
    return false;
  }

  _getSelectedKey() {
    if (!this._selected) return "";
    return `${this._selected.type}:${this._selected.id}`;
  }

  _getSelectedLdPrefix() {
    return this._selected?.type === "ld2450" ? this._selected.id : null;
  }

  _getSelectedSimpleId() {
    return this._selected?.type === "simple" ? this._selected.id : null;
  }

  _selectByKey(key) {
    this._placeMode = null;
    this._calMode = null;
    if (!key) {
      this._selected = null;
    } else if (key.startsWith("ld2450:")) {
      const id = key.slice(7);
      if (this._sensors[id]) {
        this._selected = { type: "ld2450", id };
        this._selectedZoneIdx = this._sensors[id].zoneIndices[0] || 1;
      } else {
        this._selected = null;
      }
    } else if (key.startsWith("simple:")) {
      const id = key.slice(7);
      this._selected = this._simpleSensors[id] ? { type: "simple", id } : null;
    }
    this._render(true);
  }

  _sanitizeFloorplanCal(raw) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
    const okPt = (pt) => pt && typeof pt === "object" && !Array.isArray(pt) && Number.isFinite(pt.x) && Number.isFinite(pt.y);
    if (!Number.isFinite(raw.scalePxPerMm) || raw.scalePxPerMm <= 0) return null;
    if (!Number.isFinite(raw.distanceMm) || raw.distanceMm <= 0) return null;
    if (!okPt(raw.p1) || !okPt(raw.p2)) return null;
    return {
      mapId: typeof raw.mapId === "string" ? raw.mapId : "",
      url: typeof raw.url === "string" ? raw.url : "",
      p1: { x: raw.p1.x, y: raw.p1.y },
      p2: { x: raw.p2.x, y: raw.p2.y },
      distanceMm: raw.distanceMm,
      scalePxPerMm: raw.scalePxPerMm,
    };
  }

  _loadGlobalPrefs() {
    const p = lsGetObj(GLOBAL_STORAGE_KEY);
    const sa = (a) => (Array.isArray(a) ? a.filter((v) => typeof v === "string" && v.trim()) : []);
    const ok = (r) => r && typeof r.id === "string" && typeof r.name === "string" && ["minX", "minY", "maxX", "maxY"].every((k) => Number.isFinite(r[k]));
    return {
      showBeams: p.showBeams !== undefined ? p.showBeams !== false : (p.showSimple !== false),
      orientation: p.orientation || "auto",
      mapOpacity: typeof p.mapOpacity === "number" && p.mapOpacity >= 0.4 ? clamp(p.mapOpacity, 0.4, 1) : 0.85,
      zoomRoomId: p.zoomRoomId || "all",
      mapEntityId: p.mapEntityId || "",
      ignoredEntities: sa(p.ignoredEntities),
      useVacuumRooms: typeof p.useVacuumRooms === "boolean" ? p.useVacuumRooms : null,
      sidebarHidden: typeof p.sidebarHidden === "boolean" ? p.sidebarHidden : null,
      hiddenRooms: sa(p.hiddenRooms),
      customRooms: Array.isArray(p.customRooms) ? p.customRooms.filter(ok).map((r) => ({ id: r.id, name: r.name, areaId: typeof r.areaId === "string" ? r.areaId : "", minX: Math.min(r.minX, r.maxX), minY: Math.min(r.minY, r.maxY), maxX: Math.max(r.minX, r.maxX), maxY: Math.max(r.minY, r.maxY) })) : [],
      floorplanCal: this._sanitizeFloorplanCal(p.floorplanCal),
    };
  }

  _saveGlobalPrefs() {
    lsSetObj(GLOBAL_STORAGE_KEY, this._globalPrefs);
    this._markLocalMutation();
  }

  _loadSavedViews() {
    const raw = lsGetObj(VIEW_STORAGE_KEY);
    const out = {};
    const keys = Object.keys(raw).slice(-40);
    for (const k of keys) {
      if (!isSafeKey(k)) continue;
      const v = raw[k];
      if (v && typeof v === "object" && !Array.isArray(v)
        && Number.isFinite(v.x) && Number.isFinite(v.y)
        && Number.isFinite(v.w) && Number.isFinite(v.h)
        && v.w > 0 && v.h > 0) {
        out[k] = { x: v.x, y: v.y, w: v.w, h: v.h };
      }
    }
    return out;
  }

  _buildViewContextKey(mode, mapId, zoomRoomId, rotate90) {
    const profile = this._getHaStorageKey();
    return `${profile}|${mode}|${mapId || ""}|${zoomRoomId || "all"}|${rotate90 ? 1 : 0}`;
  }

  _isValidSavedVb(vb, baseVb) {
    if (!vb || !baseVb) return false;
    if (![vb.x, vb.y, vb.w, vb.h, baseVb.x, baseVb.y, baseVb.w, baseVb.h].every(Number.isFinite)) return false;
    if (vb.w <= 0 || vb.h <= 0 || baseVb.w <= 0 || baseVb.h <= 0) return false;
    const minW = baseVb.w / 6 * 0.9;
    const maxW = baseVb.w * 1.6 * 1.1;
    const minH = baseVb.h / 6 * 0.9;
    const maxH = baseVb.h * 1.6 * 1.1;
    if (vb.w < minW || vb.w > maxW || vb.h < minH || vb.h > maxH) return false;
    const cx = vb.x + vb.w / 2;
    const cy = vb.y + vb.h / 2;
    const bcx = baseVb.x + baseVb.w / 2;
    const bcy = baseVb.y + baseVb.h / 2;
    if (Math.abs(cx - bcx) > baseVb.w * 3 || Math.abs(cy - bcy) > baseVb.h * 3) return false;
    return true;
  }

  _resolveManualVb(viewCtx, baseVb, allowRestore = true) {
    if (this._manualVb && this._manualVbCtx === viewCtx) {
      return this._manualVb;
    }
    if (allowRestore && viewCtx && this._savedViews?.[viewCtx]) {
      const saved = this._savedViews[viewCtx];
      if (this._isValidSavedVb(saved, baseVb)) {
        this._manualVb = { ...saved };
        this._manualVbCtx = viewCtx;
        return this._manualVb;
      }
    }
    if (allowRestore) {
      this._manualVb = null;
      this._manualVbCtx = viewCtx;
    }
    return null;
  }

  _saveManualVb(vb, viewCtx) {
    const ctx = viewCtx || this._manualVbCtx;
    if (!ctx || !vb || ![vb.x, vb.y, vb.w, vb.h].every(Number.isFinite) || vb.w <= 0 || vb.h <= 0) return;
    const r2 = (n) => Math.round(n * 100) / 100;
    const next = { x: r2(vb.x), y: r2(vb.y), w: r2(vb.w), h: r2(vb.h) };
    if (!this._savedViews || typeof this._savedViews !== "object") this._savedViews = {};
    delete this._savedViews[ctx];
    this._savedViews[ctx] = next;
    const keys = Object.keys(this._savedViews);
    while (keys.length > 40) {
      delete this._savedViews[keys.shift()];
    }
    lsSetObj(VIEW_STORAGE_KEY, this._savedViews);
  }

  _clearSavedManualVb(viewCtx) {
    const ctx = viewCtx || this._manualVbCtx;
    if (!ctx || !this._savedViews || !Object.prototype.hasOwnProperty.call(this._savedViews, ctx)) return;
    delete this._savedViews[ctx];
    lsSetObj(VIEW_STORAGE_KEY, this._savedViews);
  }
  _loadSimplePrefs() { return lsGetObj(SIMPLE_STORAGE_KEY); }
  _saveSimplePrefs() {
    lsSetObj(SIMPLE_STORAGE_KEY, this._simplePrefs);
    this._markLocalMutation();
  }
  _loadSensorLocal(prefix) { return lsGetObj(`${STORAGE_PREFIX}${prefix}`); }

  _saveSensorLocal(prefix) {
    const st = this._sensorStates[prefix];
    if (!st) return;
    lsSetObj(`${STORAGE_PREFIX}${prefix}`, {
      zones: st.zones,
      mount: st.mount,
      mapLabel: st.mapLabel,
      visible: st.visible !== false,
    });
    this._markLocalMutation();
  }

  _isHaSyncEnabled() {
    return String(this._config?.sync_storage || "ha_user").trim().toLowerCase() !== "local";
  }

  _getHaStorageKey() {
    const raw = typeof this._config?.storage_key === "string" ? this._config.storage_key.trim() : "";
    if (!raw) return DEFAULT_HA_STORAGE_KEY;
    const clean = raw.replace(/[^a-zA-Z0-9._:-]/g, "_").slice(0, 64);
    return clean ? `${DEFAULT_HA_STORAGE_KEY}:${clean}` : DEFAULT_HA_STORAGE_KEY;
  }

  _getSyncMetaKey() {
    return `${SYNC_META_KEY}:${this._getHaStorageKey()}`;
  }

  _loadSyncMeta() {
    return lsGetObj(this._getSyncMetaKey());
  }

  _saveSyncMeta(meta) {
    lsSetObj(this._getSyncMetaKey(), meta);
  }

  _hasLocalSavedData() {
    if (Object.keys(lsGetObj(GLOBAL_STORAGE_KEY)).length > 0) return true;
    if (Object.keys(lsGetObj(SIMPLE_STORAGE_KEY)).length > 0) return true;
    if (typeof localStorage !== "undefined" && typeof localStorage.length === "number" && typeof localStorage.key === "function") {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith(STORAGE_PREFIX) && Object.keys(lsGetObj(k)).length > 0) return true;
      }
    }
    return false;
  }

  _buildSyncPayload(updatedAt) {
    return {
      ...this._exportSettingsData(),
      updatedAt,
      clientId: this._clientId,
    };
  }

  _markLocalMutation() {
    if (this._syncApplyingRemote) return;
    const now = Math.max(Date.now(), (this._syncLastAt || 0) + 1);
    this._saveSyncMeta({ updatedAt: now, migrated: true });
    this._scheduleHaSync();
  }

  _scheduleHaSync() {
    if (!this._isHaSyncEnabled()) {
      this._syncState = "local";
      return;
    }
    clearTimeout(this._syncPushTimer);
    if (!this._hass || typeof this._hass.callWS !== "function") {
      this._syncState = "offline";
      return;
    }
    this._syncPushTimer = setTimeout(() => {
      this._pushToHaSync();
    }, SYNC_DEBOUNCE_MS);
  }

  _teardownHaSync() {
    clearTimeout(this._syncPushTimer);
    this._syncPushTimer = null;
    if (typeof this._syncUnsub === "function") {
      try { this._syncUnsub(); } catch {}
    } else if (this._syncUnsub && typeof this._syncUnsub.then === "function") {
      this._syncUnsub.then((fn) => {
        if (typeof fn === "function") {
          try { fn(); } catch {}
        }
      }).catch(() => {});
    }
    this._syncUnsub = null;
    this._syncKeyLoaded = "";
  }

  async _pushToHaSync() {
    clearTimeout(this._syncPushTimer);
    this._syncPushTimer = null;
    if (!this._isHaSyncEnabled()) {
      this._syncState = "local";
      return false;
    }
    if (!this._hass || typeof this._hass.callWS !== "function") {
      this._syncState = "offline";
      return false;
    }
    const metaAt = Number(this._loadSyncMeta().updatedAt) || 0;
    const updatedAt = Math.max(Date.now(), metaAt, (this._syncLastAt || 0) + 1);
    this._saveSyncMeta({ updatedAt, migrated: true });
    const payload = this._buildSyncPayload(updatedAt);
    this._syncState = "syncing";
    this._syncError = "";
    try {
      await this._hass.callWS({
        type: "frontend/set_user_data",
        key: this._getHaStorageKey(),
        value: payload,
      });
      this._syncLastAt = updatedAt;
      this._syncState = "synced";
      this._syncError = "";
      if (this._showTransfer) this._render(false);
      return true;
    } catch (err) {
      this._syncState = "error";
      this._syncError = err?.message || String(err);
      if (this._showTransfer) this._render(false);
      return false;
    }
  }

  _initHaSync() {
    if (!this._isHaSyncEnabled()) {
      this._teardownHaSync();
      this._syncState = "local";
      return;
    }
    if (!this._hass || typeof this._hass.callWS !== "function") {
      this._syncState = "offline";
      return;
    }
    const key = this._getHaStorageKey();
    if (this._syncKeyLoaded === key) return;
    this._teardownHaSync();
    this._syncKeyLoaded = key;
    this._syncState = "syncing";
    this._syncError = "";
    if (typeof this._hass.connection?.subscribeMessage === "function") {
      try {
        const subPromise = this._hass.connection.subscribeMessage(
          (msg) => {
            if (this._syncKeyLoaded !== key) return;
            const val = msg && Object.prototype.hasOwnProperty.call(msg, "value") ? msg.value : msg;
            this._handleRemoteSyncData(val);
          },
          { type: "frontend/subscribe_user_data", key }
        );
        this._syncUnsub = subPromise;
        Promise.resolve(subPromise)
          .then((unsub) => {
            if (this._syncKeyLoaded !== key) {
              if (typeof unsub === "function") {
                try { unsub(); } catch {}
              }
            } else {
              this._syncUnsub = unsub;
            }
          })
          .catch(() => {
            if (this._syncKeyLoaded === key) this._pullFromHaSync(key);
          });
      } catch {
        this._pullFromHaSync(key);
      }
    } else {
      this._pullFromHaSync(key);
    }
  }

  async _pullFromHaSync(expectedKey) {
    if (!this._hass || typeof this._hass.callWS !== "function") return;
    try {
      const res = await this._hass.callWS({ type: "frontend/get_user_data", key: expectedKey });
      if (this._syncKeyLoaded !== expectedKey) return;
      await this._handleRemoteSyncData(res?.value ?? null);
    } catch (err) {
      if (this._syncKeyLoaded !== expectedKey) return;
      this._syncState = "error";
      this._syncError = err?.message || String(err);
      if (this._showTransfer) this._render(false);
    }
  }

  async _handleRemoteSyncData(remoteVal) {
    if (!this._isHaSyncEnabled()) return;
    const isObj = (v) => Boolean(v) && typeof v === "object" && !Array.isArray(v);
    const localAt = Number(this._loadSyncMeta().updatedAt) || 0;
    const validRemote = isObj(remoteVal)
      && (!remoteVal.app || remoteVal.app === CARD_TAG)
      && (isObj(remoteVal.global) || isObj(remoteVal.simple) || isObj(remoteVal.sensors));

    if (validRemote) {
      const remoteAt = Number(remoteVal.updatedAt) || 0;
      if (remoteVal.clientId && remoteVal.clientId === this._clientId && remoteAt <= this._syncLastAt) {
        this._syncLastAt = Math.max(this._syncLastAt, remoteAt);
        this._syncState = "synced";
        this._syncError = "";
        return;
      }
      if (remoteAt > localAt || (localAt === 0 && !this._hasLocalSavedData())) {
        this._applySettingsData(remoteVal, { fromSync: true });
        const effectiveAt = remoteAt || Date.now();
        this._syncLastAt = effectiveAt;
        this._saveSyncMeta({ updatedAt: effectiveAt, migrated: true });
        this._syncState = "synced";
        this._syncError = "";
        this._discoveryKey = "";
        this._renderedUiSignature = "";
        this._renderedSignature = "";
        if (this._hass) this.hass = this._hass;
        else this._render(true);
      } else if (localAt > remoteAt) {
        await this._pushToHaSync();
      } else {
        this._syncLastAt = Math.max(this._syncLastAt, remoteAt);
        this._syncState = "synced";
        this._syncError = "";
        if (this._showTransfer) this._render(false);
      }
    } else if (this._hasLocalSavedData()) {
      await this._pushToHaSync();
    } else {
      this._syncState = "synced";
      this._syncError = "";
      if (this._showTransfer) this._render(false);
    }
  }

  async _manualSyncNow() {
    if (!this._isHaSyncEnabled()) {
      this._setStatus(this._t("st_sync_local_only"), true);
      return false;
    }
    if (!this._hass || typeof this._hass.callWS !== "function") {
      this._setStatus(this._t("st_sync_offline"), true);
      return false;
    }
    const key = this._getHaStorageKey();
    const localAt = Number(this._loadSyncMeta().updatedAt) || 0;
    try {
      const res = await this._hass.callWS({ type: "frontend/get_user_data", key });
      const remoteVal = res?.value ?? null;
      const isObj = (v) => Boolean(v) && typeof v === "object" && !Array.isArray(v);
      const validRemote = isObj(remoteVal)
        && (!remoteVal.app || remoteVal.app === CARD_TAG)
        && (isObj(remoteVal.global) || isObj(remoteVal.simple) || isObj(remoteVal.sensors));
      const remoteAt = validRemote ? (Number(remoteVal.updatedAt) || 0) : 0;
      if (validRemote && remoteAt > localAt) {
        await this._handleRemoteSyncData(remoteVal);
        this._setStatus(this._t("st_sync_pulled"));
        return true;
      }
    } catch (err) {
      this._syncState = "error";
      this._syncError = err?.message || String(err);
      this._setStatus(this._t("st_sync_err", { err: this._syncError }), true);
      return false;
    }
    const ok = await this._pushToHaSync();
    if (ok) {
      this._setStatus(this._t("st_sync_pushed"));
    } else {
      this._setStatus(this._t("st_sync_err", { err: this._syncError || "?" }), true);
    }
    return ok;
  }

  _getSyncStatusText() {
    if (!this._isHaSyncEnabled() || this._syncState === "local") return this._t("sync_st_local");
    if (this._syncState === "syncing") return this._t("sync_st_syncing");
    if (this._syncState === "offline") return this._t("sync_st_offline");
    if (this._syncState === "error") return this._t("sync_st_error", { err: this._syncError || "?" });
    if (this._syncState === "synced") {
      if (this._syncLastAt > 0) {
        const locale = this._lang() === "de" ? "de-DE" : "en-US";
        let timeStr = "";
        try {
          timeStr = new Date(this._syncLastAt).toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" });
        } catch {
          timeStr = new Date(this._syncLastAt).toISOString().slice(11, 16);
        }
        return this._t("sync_st_synced", { time: timeStr });
      }
      return this._t("sync_st_ready");
    }
    return this._t("sync_st_ready");
  }

  _exportSettingsData() {
    const sensors = {};
    if (typeof localStorage !== "undefined" && typeof localStorage.length === "number" && typeof localStorage.key === "function") {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith(STORAGE_PREFIX)) {
          const p = k.slice(STORAGE_PREFIX.length);
          const parsed = this._loadSensorLocal(p);
          if (Object.keys(parsed).length) sensors[p] = parsed;
        }
      }
    }
    for (const prefix of Object.keys(this._sensorStates)) {
      const st = this._sensorStates[prefix];
      if (!st) continue;
      sensors[prefix] = {
        zones: st.zones,
        mount: st.mount,
        mapLabel: st.mapLabel,
        visible: st.visible !== false,
      };
    }
    return {
      app: CARD_TAG,
      version: 1,
      exportedAt: new Date().toISOString(),
      global: { ...this._globalPrefs },
      simple: { ...this._simplePrefs },
      sensors,
    };
  }

  _exportSettingsJson() {
    return JSON.stringify(this._exportSettingsData());
  }

  _importSettingsJson(rawText) {
    const txt = String(rawText || "").trim();
    if (!txt) { this._setStatus(this._t("st_import_empty"), true); return false; }
    let data;
    try { data = JSON.parse(txt); } catch (err) { this._setStatus(this._t("st_import_invalid_json", { err: err?.message || err }), true); return false; }
    const isObj = (v) => Boolean(v) && typeof v === "object" && !Array.isArray(v);
    if (!isObj(data) || (data.app && data.app !== CARD_TAG)) { this._setStatus(this._t("st_import_unknown_fmt"), true); return false; }
    if (!isObj(data.global) && !isObj(data.simple) && !isObj(data.sensors)) { this._setStatus(this._t("st_import_no_settings"), true); return false; }

    this._applySettingsData(data, { fromSync: false });
    this._importDraft = "";
    this._showTransfer = false;
    this._setStatus(this._t("st_import_ok"));
    if (this._isHaSyncEnabled()) {
      this._pushToHaSync();
    }
    this._render(true);
    return true;
  }

  _applySettingsData(data, { fromSync = false } = {}) {
    const isObj = (v) => Boolean(v) && typeof v === "object" && !Array.isArray(v);
    const isNum = (v) => typeof v === "number" && Number.isFinite(v);
    const isStr = (v) => typeof v === "string";
    const isBool = (v) => typeof v === "boolean";
    const prevApplying = this._syncApplyingRemote;
    if (fromSync) this._syncApplyingRemote = true;
    try {
      if (isObj(data.global)) {
        const g = data.global;
        if (isBool(g.showBeams)) this._globalPrefs.showBeams = g.showBeams;
        if (g.orientation === "auto" || g.orientation === "portrait" || g.orientation === "landscape") this._globalPrefs.orientation = g.orientation;
        if (isNum(g.mapOpacity)) this._globalPrefs.mapOpacity = clamp(g.mapOpacity, 0.1, 1);
        if (isStr(g.zoomRoomId)) this._globalPrefs.zoomRoomId = g.zoomRoomId;
        if (Array.isArray(g.ignoredEntities)) {
          this._globalPrefs.ignoredEntities = g.ignoredEntities.filter((v) => isStr(v) && v.trim()).slice(0, 200);
        }
        if (isBool(g.useVacuumRooms) || g.useVacuumRooms === null) this._globalPrefs.useVacuumRooms = g.useVacuumRooms;
        if (isBool(g.sidebarHidden) || g.sidebarHidden === null) {
          this._globalPrefs.sidebarHidden = g.sidebarHidden;
          this._sidebarHidden = isBool(g.sidebarHidden) ? g.sidebarHidden : Boolean(this._config?.hide_sidebar);
        }
        if (Array.isArray(g.hiddenRooms)) {
          this._globalPrefs.hiddenRooms = g.hiddenRooms.filter((v) => isStr(v) && v.trim()).slice(0, 100);
        }
        if (Array.isArray(g.customRooms)) {
          this._globalPrefs.customRooms = g.customRooms
            .filter((r) => isObj(r) && isStr(r.id) && r.id.trim() && isStr(r.name) && r.name.trim() && ["minX", "minY", "maxX", "maxY"].every((k) => isNum(r[k])))
            .slice(0, 50)
            .map((r) => ({ id: r.id.trim(), name: r.name.trim(), areaId: isStr(r.areaId) ? r.areaId : "", minX: Math.min(r.minX, r.maxX), minY: Math.min(r.minY, r.maxY), maxX: Math.max(r.minX, r.maxX), maxY: Math.max(r.minY, r.maxY) }));
        }
        if (isStr(g.mapEntityId)) {
          this._globalPrefs.mapEntityId = g.mapEntityId;
          if (g.mapEntityId && this._maps[g.mapEntityId]) {
            this._activeMapId = g.mapEntityId;
            this._ensureMapImageLoaded(this._maps[g.mapEntityId].pictureUrl);
          }
        }
        if (g.floorplanCal === null) {
          this._globalPrefs.floorplanCal = null;
        } else if (isObj(g.floorplanCal)) {
          const sc = this._sanitizeFloorplanCal(g.floorplanCal);
          if (sc) this._globalPrefs.floorplanCal = sc;
        }
        this._manualVb = null;
        this._saveGlobalPrefs();
      }

      if (isObj(data.simple)) {
        for (const [eid, sp] of Object.entries(data.simple)) {
          if (!isSafeKey(eid) || !isObj(sp)) continue;
          const c = this._simplePrefs[eid] || {};
          this._simplePrefs[eid] = {
            mapX: isNum(sp.mapX) ? roundInt(sp.mapX) : (c.mapX ?? 1100),
            mapY: isNum(sp.mapY) ? roundInt(sp.mapY) : (c.mapY ?? 550),
            visible: isBool(sp.visible) ? sp.visible : (c.visible ?? true),
            label: isStr(sp.label) ? sp.label : (c.label ?? ""),
            shape: (sp.shape === "circle" || sp.shape === "beam") ? sp.shape : (c.shape || "beam"),
            angleDeg: isNum(sp.angleDeg) ? ((roundInt(sp.angleDeg) % 360) + 360) % 360 : (c.angleDeg ?? 0),
            fovDeg: isNum(sp.fovDeg) ? clamp(roundInt(sp.fovDeg), 5, 355) : (c.fovDeg ?? 100),
            rangeMm: isNum(sp.rangeMm) ? clamp(roundInt(sp.rangeMm), 0, 10000) : (c.rangeMm ?? 2000),
          };
        }
        this._ensureSimplePlacements();
        this._saveSimplePrefs();
      }

      if (isObj(data.sensors)) {
        for (const [prefix, sd] of Object.entries(data.sensors)) {
          if (!isSafeKey(prefix) || !isObj(sd)) continue;
          const ex = this._sensorStates[prefix] || this._loadSensorLocal(prefix);
          const mount = isObj(sd.mount) && isNum(sd.mount.mapX) && isNum(sd.mount.mapY)
            ? { mapX: roundInt(sd.mount.mapX), mapY: roundInt(sd.mount.mapY), angleDeg: isNum(sd.mount.angleDeg) ? sd.mount.angleDeg : 0, mirrorX: Boolean(sd.mount.mirrorX) }
            : (ex.mount || this._defaultMountForSensor(prefix));
          const mapLabel = isStr(sd.mapLabel) ? sd.mapLabel : ex.mapLabel;
          const visible = isBool(sd.visible) ? sd.visible : (ex.visible !== false);
          const zones = isObj(ex.zones) ? { ...ex.zones } : {};
          if (isObj(sd.zones)) {
            for (const [idxStr, zd] of Object.entries(sd.zones)) {
              if (!isSafeKey(idxStr) || !isObj(zd)) continue;
              const pz = zones[idxStr] || {};
              const ok = ["x1", "y1", "x2", "y2"].every((k) => isNum(zd[k]));
              const rect = ok ? normalizeRect(zd) : (isNum(pz.x1) ? normalizeRect(pz) : { x1: 0, y1: 0, x2: 0, y2: 0 });
              zones[idxStr] = {
                name: isStr(zd.name) ? zd.name : (pz.name || `Zone ${idxStr}`),
                color: safeColor(zd.color, pz.color || ZONE_PALETTE[0]),
                counterEntityId: isStr(zd.counterEntityId) ? zd.counterEntityId : (pz.counterEntityId || ""),
                x1: rect.x1, y1: rect.y1, x2: rect.x2, y2: rect.y2,
              };
            }
          }
          const savedObj = { zones, mount, mapLabel, visible };
          lsSetObj(`${STORAGE_PREFIX}${prefix}`, savedObj);
          if (this._sensorStates[prefix]) this._sensorStates[prefix] = savedObj;
          else if (this._sensors[prefix] && this._hass?.states) this._ensureSensorDraft(prefix, this._hass.states);
        }
        if (!fromSync) this._markLocalMutation();
      }
    } finally {
      this._syncApplyingRemote = prevApplying;
    }
  }

  async _copyExportText() {
    const ta = this.shadowRoot?.querySelector("#txt-export");
    const txt = ta ? ta.value : this._exportSettingsJson();
    let copied = false;
    if (typeof navigator !== "undefined" && navigator.clipboard && typeof window !== "undefined" && window.isSecureContext) {
      try {
        await navigator.clipboard.writeText(txt);
        copied = true;
      } catch {
        copied = false;
      }
    }
    if (!copied && ta && typeof document !== "undefined") {
      try {
        ta.focus();
        ta.select();
        if (typeof ta.setSelectionRange === "function") ta.setSelectionRange(0, txt.length);
        copied = Boolean(document.execCommand && document.execCommand("copy"));
      } catch {
        copied = false;
      }
    }
    if (copied) {
      this._setStatus(this._t("st_export_copied"));
    } else {
      this._setStatus(this._t("st_export_copy_manual"), true);
    }
  }

  _downloadExportFile() {
    if (typeof document === "undefined" || typeof Blob === "undefined" || typeof URL === "undefined") return;
    const json = this._exportSettingsJson();
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `presence-zone-studio-settings-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    this._setStatus(this._t("st_export_downloaded"));
  }

  _getExcludedSet() {
    const set = new Set();
    const cfgEx = this._config?.exclude_entities;
    if (Array.isArray(cfgEx)) {
      for (const e of cfgEx) if (typeof e === "string" && e.trim()) set.add(e.trim());
    }
    const locEx = this._globalPrefs?.ignoredEntities;
    if (Array.isArray(locEx)) {
      for (const e of locEx) if (typeof e === "string" && e.trim()) set.add(e.trim());
    }
    return set;
  }

  _ignoreEntity(entityId) {
    if (!entityId) return;
    const list = Array.isArray(this._globalPrefs.ignoredEntities) ? [...this._globalPrefs.ignoredEntities] : [];
    if (!list.includes(entityId)) list.push(entityId);
    this._globalPrefs.ignoredEntities = list;
    this._saveGlobalPrefs();
    this._selected = null;
    this._placeMode = null;
    this._calMode = null;
    this._discoveryKey = "";
    this._renderedUiSignature = "";
    this._renderedSignature = "";
    if (this._hass) this.hass = this._hass;
    else this._render(true);
    this._setStatus(this._t("st_sensor_hidden", { entityId }));
  }

  _restoreIgnoredEntities() {
    this._globalPrefs.ignoredEntities = [];
    this._saveGlobalPrefs();
    this._discoveryKey = "";
    this._renderedUiSignature = "";
    this._renderedSignature = "";
    if (this._hass) this.hass = this._hass;
    else this._render(true);
    this._setStatus(this._t("st_ignored_restored"));
  }

  _discoverSensors(states) {
    const sensors = {};
    const userExcluded = this._getExcludedSet();
    const zoneRe = /^number\.([a-z0-9_]+)_zone_(\d+)_(x1|y1|x2|y2)$/;
    for (const [entityId, st] of Object.entries(states)) {
      const m = entityId.match(zoneRe);
      if (!m) continue;
      const prefix = m[1];
      if (userExcluded.has(`binary_sensor.${prefix}_presence`) || userExcluded.has(prefix)) continue;
      const idx = Number(m[2]);
      const coord = m[3];
      if (!sensors[prefix]) {
        sensors[prefix] = {
          prefix,
          label: prefix.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
          zones: {},
          zoneCounters: {},
          zoneEntityIds: [],
          targetEntityIds: [],
          targetCountEntityId: null,
          counterEntityIds: [],
          binaryEntityIds: [],
          timeoutEntityId: null,
          bluetoothEntityId: null,
          restartEntityId: null,
          zoneTypeEntityId: null,
          bounds: { xMin: -4860, xMax: 4860, yMin: 0, yMax: 7560 },
        };
      }
      const s = sensors[prefix];
      if (!s.zones[idx]) s.zones[idx] = {};
      s.zones[idx][coord] = entityId;
      s.zoneEntityIds.push(entityId);
      const attrs = st.attributes || {};
      if ((coord === "x1" || coord === "x2") && typeof attrs.min === "number" && typeof attrs.max === "number") {
        s.bounds.xMin = attrs.min;
        s.bounds.xMax = attrs.max;
      }
      if ((coord === "y1" || coord === "y2") && typeof attrs.min === "number" && typeof attrs.max === "number") {
        s.bounds.yMin = attrs.min;
        s.bounds.yMax = attrs.max;
      }
    }

    for (const [prefix, s] of Object.entries(sensors)) {
      s.zoneIndices = Object.keys(s.zones).map(Number).sort((a, b) => a - b);
      for (let t = 1; t <= 3; t++) {
        for (const axis of ["x", "y", "distance"]) {
          const eid = `sensor.${prefix}_target_${t}_${axis}`;
          if (states[eid]) s.targetEntityIds.push(eid);
        }
      }
      s.targetCountEntityId = resolveTargetCountEntityId(states, prefix);
      const counterRe = new RegExp(`^sensor\\.${prefix}_.+_all_target_count$`);
      for (const eid of Object.keys(states).sort()) {
        if (counterRe.test(eid)) s.counterEntityIds.push(eid);
      }
      for (const idx of s.zoneIndices) {
        const zb = `sensor.${prefix}_zone_${idx}`;
        s.zoneCounters[idx] = {
          all: states[`${zb}_all_target_count`] ? `${zb}_all_target_count` : null,
          moving: states[`${zb}_moving_target_count`] ? `${zb}_moving_target_count` : null,
          still: states[`${zb}_still_target_count`] ? `${zb}_still_target_count` : null,
        };
      }
      for (const bin of ["presence", "moving_target", "still_target"]) {
        const eid = `binary_sensor.${prefix}_${bin}`;
        if (states[eid]) s.binaryEntityIds.push(eid);
      }
      if (states[`number.${prefix}_timeout`]) s.timeoutEntityId = `number.${prefix}_timeout`;
      if (states[`switch.${prefix}_bluetooth`]) s.bluetoothEntityId = `switch.${prefix}_bluetooth`;
      if (states[`button.${prefix}_ld2450_restart`]) s.restartEntityId = `button.${prefix}_ld2450_restart`;
      s.zoneTypeEntityId =
        states[`select.${prefix}_zone_type`] ? `select.${prefix}_zone_type`
        : states[`select.${prefix}_zone_mode`] ? `select.${prefix}_zone_mode`
        : states[`select.${prefix}_area_type`] ? `select.${prefix}_area_type`
        : null;

      const fname = states[`binary_sensor.${prefix}_presence`]?.attributes?.friendly_name;
      if (fname) {
        s.label = fname.replace(/\s*(Presence|Anwesenheit|Präsenz)\s*$/i, "").trim() || s.label;
      }
    }

    const order = Object.keys(sensors).sort();
    return { sensors, order };
  }

  _discoverSimpleSensors(states, zonePrefixes, hass) {
    const userExcluded = this._getExcludedSet();
    const excludedBinary = new Set();
    for (const p of zonePrefixes) {
      excludedBinary.add(`binary_sensor.${p}_presence`);
      excludedBinary.add(`binary_sensor.${p}_moving_target`);
      excludedBinary.add(`binary_sensor.${p}_still_target`);
    }

    const ctrlPrio = { switch: 0, select: 1, number: 2, button: 3 };
    const byDevice = new Map();
    const noDevice = [];
    for (const [eid, st] of Object.entries(states)) {
      const dot = eid.indexOf(".");
      if (dot < 0) continue;
      const domain = eid.slice(0, dot);
      if (!(domain in ctrlPrio) || /_(internet_access|internetzugang)$/i.test(eid)) continue;
      const regDevId = hass?.entities?.[eid]?.device_id || null;
      if (regDevId) {
        let list = byDevice.get(regDevId);
        if (!list) { list = []; byDevice.set(regDevId, list); }
        list.push([eid, st, domain]);
      } else {
        noDevice.push([eid, st, domain, eid.slice(dot + 1)]);
      }
    }
    const ctrlIndex = { byDevice, noDevice, prio: ctrlPrio };

    const areaFallbacks = [
      ["wohnzimmer", "Wohnzimmer"], ["schlafzimmer", "Schlafzimmer"],
      ["badezimmer", "Bad"], ["toilette", "Toilette"],
      ["kuche", "Küche"], ["küche", "Küche"], ["flur", "Flur"],
    ];

    const sensors = {};
    for (const [eid, st] of Object.entries(states)) {
      if (!eid.startsWith("binary_sensor.")) continue;
      if (excludedBinary.has(eid) || userExcluded.has(eid)) continue;
      const dc = st.attributes?.device_class || "";
      if (dc !== "motion" && dc !== "occupancy" && dc !== "presence") continue;

      const kind = (dc === "motion" || /bewegung|motion/i.test(eid)) ? "motion" : "presence";
      let areaName = "";
      const entReg = hass?.entities?.[eid];
      let areaId = entReg?.area_id || "";
      if (!areaId && entReg?.device_id && hass?.devices?.[entReg.device_id]) {
        areaId = hass.devices[entReg.device_id].area_id || "";
      }
      if (areaId && hass?.areas?.[areaId]) {
        areaName = hass.areas[areaId].name || "";
      }
      if (!areaName) {
        const lower = eid.toLowerCase();
        const found = areaFallbacks.find(([kw]) => lower.includes(kw));
        if (found) areaName = found[1];
        else if (/_bad_|_bad$/.test(lower)) areaName = "Bad";
      }

      const rawFn = (st.attributes?.friendly_name || eid).trim();
      let defaultLabel = rawFn.replace(/\s+Belegung$/i, "").trim() || rawFn;
      if (areaName && !defaultLabel.toLowerCase().includes(areaName.toLowerCase())) {
        defaultLabel = `${defaultLabel} (${areaName})`;
      }

      const devCtrl = this._discoverDeviceControls(eid, states, hass, rawFn, ctrlIndex);
      const defaultVisible = !(/geofencing|ist_jemand_zu_hause/i.test(eid));
      sensors[eid] = {
        entityId: eid,
        kind,
        deviceClass: dc,
        areaName,
        friendlyName: rawFn,
        defaultLabel,
        defaultVisible,
        state: st.state,
        controls: devCtrl.controls,
        rangeEntityId: devCtrl.rangeEntityId,
      };
    }

    const order = Object.keys(sensors).sort((a, b) =>
      sensors[a].defaultLabel.localeCompare(sensors[b].defaultLabel, this._lang())
    );
    return { sensors, order };
  }

  _unitToMmFactor(unit, maxVal) {
    const u = String(unit || "").toLowerCase().trim();
    if (u === "m") return 1000;
    if (u === "cm") return 10;
    if (u === "mm") return 1;
    if (typeof maxVal === "number" && maxVal <= 25) return 1000;
    if (typeof maxVal === "number" && maxVal <= 1000) return 10;
    return 1;
  }

  _discoverDeviceControls(entityId, states, hass, parentFriendlyName, ctrlIndex) {
    const devId = hass?.entities?.[entityId]?.device_id || null;
    const basePrefix = entityId.replace(/^binary_sensor\./, "").replace(/_(occupancy|motion|presence)$/, "");
    const devBaseName = String(parentFriendlyName || "").replace(/\s+(Belegung|Presence|Occupancy|Motion|Bewegung)$/i, "").trim();
    const prio = ctrlIndex?.prio || { switch: 0, select: 1, number: 2, button: 3 };
    const controls = [];

    let candidates;
    if (ctrlIndex) {
      candidates = devId
        ? (ctrlIndex.byDevice.get(devId) || [])
        : ctrlIndex.noDevice.filter(([, , , slug]) => slug.startsWith(`${basePrefix}_`));
    } else {
      candidates = [];
      for (const [eid, st] of Object.entries(states)) {
        const dot = eid.indexOf(".");
        if (dot < 0) continue;
        const domain = eid.slice(0, dot);
        if (!(domain in prio) || /_(internet_access|internetzugang)$/i.test(eid)) continue;
        const regDevId = hass?.entities?.[eid]?.device_id || null;
        if (devId ? regDevId === devId : eid.slice(dot + 1).startsWith(`${basePrefix}_`)) {
          candidates.push([eid, st, domain]);
        }
      }
    }

    for (const [eid, st, domain] of candidates) {
      const attrs = st.attributes || {};
      let label = String(attrs.friendly_name || eid).trim();
      if (devBaseName && label.toLowerCase().startsWith(devBaseName.toLowerCase())) {
        label = label.slice(devBaseName.length).trim() || label;
      }
      controls.push({
        entityId: eid,
        domain,
        label,
        state: st.state,
        min: typeof attrs.min === "number" ? attrs.min : null,
        max: typeof attrs.max === "number" ? attrs.max : null,
        step: typeof attrs.step === "number" ? attrs.step : null,
        unit: attrs.unit_of_measurement || "",
        options: Array.isArray(attrs.options) ? attrs.options : [],
      });
    }

    controls.sort((a, b) => (prio[a.domain] - prio[b.domain]) || a.label.localeCompare(b.label, this._lang()));
    const rangeCtrl = controls.find((c) => {
      if (c.domain !== "number") return false;
      const slug = c.entityId.replace(/^number\./, "");
      if (/timeout|interval|thread|trith|freq/i.test(slug)) return false;
      return /(^|_)(max_?distance|detection_?distance|radar_?range|detection_?range|fading_?distance|motion_?range|range)$/i.test(slug);
    });
    return { controls, rangeEntityId: rangeCtrl ? rangeCtrl.entityId : null };
  }

  _getSimpleRangeMeta(eid) {
    const info = this._simpleSensors[eid];
    if (!info?.rangeEntityId || !this._hass?.states?.[info.rangeEntityId]) return null;
    const st = this._hass.states[info.rangeEntityId];
    const attrs = st.attributes || {};
    const hwMin = typeof attrs.min === "number" ? attrs.min : 0;
    const hwMax = typeof attrs.max === "number" ? attrs.max : 6;
    const hwStep = typeof attrs.step === "number" && attrs.step > 0 ? attrs.step : 0.1;
    const factor = this._unitToMmFactor(attrs.unit_of_measurement, hwMax);
    return {
      entityId: info.rangeEntityId,
      factor,
      hwMin,
      hwMax,
      hwStep,
      unit: attrs.unit_of_measurement || (factor === 1000 ? "m" : factor === 10 ? "cm" : "mm"),
      minMm: roundInt(hwMin * factor),
      maxMm: roundInt(hwMax * factor),
      stepMm: Math.max(10, roundInt(hwStep * factor)),
    };
  }

  _syncSimpleRange(eid, fallbackMm) {
    const rMeta = this._getSimpleRangeMeta(eid);
    if (rMeta) {
      const hwVal = parseFloat(this._hass?.states?.[rMeta.entityId]?.state);
      if (Number.isFinite(hwVal) && hwVal > 0) {
        return clamp(roundInt(hwVal * rMeta.factor), rMeta.minMm, rMeta.maxMm);
      }
    }
    return fallbackMm;
  }

  _ensureSimplePlacements() {
    const map = this._activeMapId ? this._maps[this._activeMapId] : null;
    const roomCounts = {};
    let changed = false;

    for (const eid of this._simpleOrder) {
      const info = this._simpleSensors[eid];
      const existing = this._simplePrefs[eid];
      if (existing && typeof existing.mapX === "number" && typeof existing.mapY === "number") {
        if (typeof existing.visible !== "boolean") { existing.visible = info.defaultVisible; changed = true; }
        if (typeof existing.label !== "string") { existing.label = info.defaultLabel; changed = true; }
        if (existing.shape !== "circle" && existing.shape !== "beam") {
          existing.shape = info.kind === "motion" ? "circle" : "beam";
          changed = true;
        }
        if (typeof existing.angleDeg !== "number") { existing.angleDeg = 0; changed = true; }
        if (typeof existing.fovDeg !== "number") { existing.fovDeg = 100; changed = true; }
        if (typeof existing.rangeMm !== "number") { existing.rangeMm = info.kind === "motion" ? 1300 : 2200; changed = true; }
        const syncedMm = this._syncSimpleRange(eid, existing.rangeMm);
        if (syncedMm !== existing.rangeMm) { existing.rangeMm = syncedMm; changed = true; }
        continue;
      }

      let baseX = 1100;
      let baseY = 550;
      let rKey = normalizeRoomKey(info.areaName);
      if (map && map.rooms.length) {
        const matched =
          map.rooms.find((r) => normalizeRoomKey(r.name) === rKey) ||
          map.rooms[0];
        if (matched) {
          rKey = matched.id;
          baseX = matched.cx;
          baseY = matched.cy;
        }
      } else if (map) {
        const imgInfo = this._imgCache[map.pictureUrl];
        baseX = Math.round((imgInfo?.width || 1000) / 2);
        baseY = Math.round((imgInfo?.height || 800) / 2);
      }

      const idxInRoom = roomCounts[rKey] || 0;
      roomCounts[rKey] = idxInRoom + 1;
      const offsets = [[0, 0], [-38, -28], [38, -28], [-38, 32], [38, 32], [0, -48], [0, 48]];
      const off = offsets[idxInRoom % offsets.length];

      const fallbackMm = typeof existing?.rangeMm === "number" ? existing.rangeMm : (info.kind === "motion" ? 1300 : 2200);
      this._simplePrefs[eid] = {
        mapX: Math.round(baseX + off[0]),
        mapY: Math.round(baseY + off[1]),
        visible: existing && typeof existing.visible === "boolean" ? existing.visible : info.defaultVisible,
        label: typeof existing?.label === "string" ? existing.label : info.defaultLabel,
        shape: (existing?.shape === "circle" || existing?.shape === "beam")
          ? existing.shape
          : (info.kind === "motion" ? "circle" : "beam"),
        angleDeg: typeof existing?.angleDeg === "number" ? existing.angleDeg : 0,
        fovDeg: typeof existing?.fovDeg === "number" ? existing.fovDeg : 100,
        rangeMm: this._syncSimpleRange(eid, fallbackMm),
      };
      changed = true;
    }

    if (changed) this._saveSimplePrefs();
  }

  _discoverMaps(states) {
    const maps = {};
    this._mapConfigWarning = null;
    for (const [eid, st] of Object.entries(states)) {
      if (!eid.startsWith("image.") && !eid.startsWith("camera.")) continue;
      const attrs = st.attributes || {};
      if (!attrs.entity_picture || !Array.isArray(attrs.calibration_points) || attrs.calibration_points.length < 3) {
        continue;
      }
      const cal = this._buildCalibration(attrs.calibration_points);
      if (!cal) continue;
      const rooms = [];
      if (attrs.rooms && typeof attrs.rooms === "object") {
        for (const [id, r] of Object.entries(attrs.rooms)) {
          if (!r || typeof r.x0 !== "number" || typeof r.y0 !== "number") continue;
          let name = (this._config?.room_names && this._config.room_names[id]) ? String(this._config.room_names[id]) : (r.name || this._t("room_default", { id }));
          const c1 = cal.vacuumToMap(r.x0, r.y0);
          const c2 = cal.vacuumToMap(r.x1, r.y1);
          const minX = Math.min(c1.x, c2.x);
          const maxX = Math.max(c1.x, c2.x);
          const minY = Math.min(c1.y, c2.y);
          const maxY = Math.max(c1.y, c2.y);
          rooms.push({ id, name, minX, maxX, minY, maxY, cx: (minX + maxX) / 2, cy: (minY + maxY) / 2 });
        }
      }
      maps[eid] = {
        entityId: eid,
        friendlyName: attrs.friendly_name || eid,
        pictureUrl: attrs.entity_picture,
        cal,
        rooms,
      };
    }

    const refMap = (this._config?.map_entity && maps[this._config.map_entity]) || Object.values(maps)[0] || null;
    if (refMap) {
      for (const [eid, st] of Object.entries(states)) {
        if (maps[eid]) continue;
        if (!eid.startsWith("image.") && !eid.startsWith("camera.")) continue;
        if (!/roborock|vacuum|map|floorplan|grundriss/i.test(eid)) continue;
        if (!st || st.state === "unavailable" || st.state === "unknown") continue;
        const attrs = st.attributes || {};
        if (!attrs.entity_picture) continue;
        maps[eid] = {
          entityId: eid,
          friendlyName: attrs.friendly_name || eid,
          pictureUrl: attrs.entity_picture,
          cal: refMap.cal,
          rooms: refMap.rooms,
        };
      }
    }

    const cfgMap = typeof this._config?.map_entity === "string" ? this._config.map_entity.trim() : "";
    if (cfgMap && !maps[cfgMap]) {
      const st = states[cfgMap];
      if (!st) {
        this._mapConfigWarning = { key: "map_cfg_missing", entityId: cfgMap };
      } else if (st.state === "unavailable" || st.state === "unknown" || !st.attributes?.entity_picture) {
        this._mapConfigWarning = { key: "map_cfg_unavailable", entityId: cfgMap };
      } else {
        const attrs = st.attributes || {};
        const cfgCal = Array.isArray(this._config?.calibration_points) && this._config.calibration_points.length >= 3
          ? this._buildCalibration(this._config.calibration_points)
          : null;
        const natW = this._imgCache[attrs.entity_picture]?.width || 1000;
        maps[cfgMap] = {
          entityId: cfgMap,
          friendlyName: attrs.friendly_name || cfgMap,
          pictureUrl: attrs.entity_picture,
          needsCalibration: !cfgCal,
          cal: cfgCal || { scalePxPerMm: this._getStandaloneScale(attrs.entity_picture, natW, cfgMap) },
          rooms: [],
        };
      }
    }

    if (Object.keys(maps).length === 0) {
      for (const [eid, st] of Object.entries(states)) {
        if (!eid.startsWith("image.") && !eid.startsWith("camera.")) continue;
        if (!/roborock|vacuum|map|floorplan|grundriss/i.test(eid)) continue;
        if (!st || st.state === "unavailable" || st.state === "unknown") continue;
        const attrs = st.attributes || {};
        if (!attrs.entity_picture) continue;
        const natW = this._imgCache[attrs.entity_picture]?.width || 1000;
        maps[eid] = {
          entityId: eid,
          friendlyName: attrs.friendly_name || eid,
          pictureUrl: attrs.entity_picture,
          needsCalibration: true,
          cal: { scalePxPerMm: this._getStandaloneScale(attrs.entity_picture, natW, eid) },
          rooms: [],
        };
      }
    }

    const bgUrl = this._config?.background_image;
    if (isSafeImageUrl(bgUrl) && (Object.keys(maps).length === 0 || !this._hasValidBackgroundRect())) {
      const natW = this._imgCache[bgUrl]?.width || 1000;
      maps[STANDALONE_MAP_ID] = {
        entityId: STANDALONE_MAP_ID,
        friendlyName: this._t("standalone_map_name"),
        pictureUrl: bgUrl,
        isStandalone: true,
        cal: { scalePxPerMm: this._getStandaloneScale(bgUrl, natW, STANDALONE_MAP_ID) },
        rooms: [],
      };
    }

    const order = Object.keys(maps).sort();
    return { maps, order };
  }

  _buildCalibration(pts) {
    const [p0, p1, p2] = pts;
    if (!p0?.vacuum || !p1?.vacuum || !p2?.vacuum || !p0?.map || !p1?.map || !p2?.map) return null;
    const dv1x = p1.vacuum.x - p0.vacuum.x;
    const dv1y = p1.vacuum.y - p0.vacuum.y;
    const dv2x = p2.vacuum.x - p0.vacuum.x;
    const dv2y = p2.vacuum.y - p0.vacuum.y;
    const det = dv1x * dv2y - dv1y * dv2x;
    if (Math.abs(det) < 1e-9) return null;

    const dm1x = p1.map.x - p0.map.x;
    const dm1y = p1.map.y - p0.map.y;
    const dm2x = p2.map.x - p0.map.x;
    const dm2y = p2.map.y - p0.map.y;
    const mapDist = Math.hypot(dm1x, dm1y);
    const vacDist = Math.hypot(dv1x, dv1y);
    const scalePxPerMm = vacDist > 0 ? mapDist / vacDist : 0.08;

    return {
      scalePxPerMm,
      vacuumToMap(vx, vy) {
        const dx = vx - p0.vacuum.x;
        const dy = vy - p0.vacuum.y;
        const a = (dx * dv2y - dy * dv2x) / det;
        const b = (dv1x * dy - dv1y * dx) / det;
        return {
          x: p0.map.x + a * dm1x + b * dm2x,
          y: p0.map.y + a * dm1y + b * dm2y,
        };
      },
    };
  }

  _ensureMapImageLoaded(url) {
    if (!url) return;
    const existing = this._imgCache[url];
    if (existing && (existing.loaded || existing.loading)) return;
    const img = new Image();
    this._imgCache[url] = { img, loaded: false, loading: true, width: 1000, height: 800 };
    img.onload = () => {
      this._imgCache[url] = {
        img,
        loaded: true,
        loading: false,
        width: img.naturalWidth || 1000,
        height: img.naturalHeight || 800,
      };
      this._render(false);
    };
    img.onerror = () => {
      this._imgCache[url] = { img, loaded: false, loading: false, width: 1000, height: 800, error: true };
      this._render(false);
    };
    img.src = url;
  }

  _defaultMountForSensor(prefix) {
    const map = this._activeMapId ? this._maps[this._activeMapId] : null;
    if (map && map.rooms.length) {
      const living = map.rooms.find((r) => /wohn|living/i.test(r.name)) || map.rooms[0];
      return { mapX: Math.round(living.cx), mapY: Math.round(living.cy), angleDeg: 0, mirrorX: false };
    }
    if (map) {
      const imgInfo = this._imgCache[map.pictureUrl];
      return {
        mapX: Math.round((imgInfo?.width || 1000) / 2),
        mapY: Math.round((imgInfo?.height || 800) / 2),
        angleDeg: 0,
        mirrorX: false,
      };
    }
    return { mapX: 1000, mapY: 600, angleDeg: 0, mirrorX: false };
  }

  _readHaZones(prefix, states) {
    const s = this._sensors[prefix];
    const result = {};
    if (!s || !states) return result;
    for (const idx of s.zoneIndices) {
      const eids = s.zones[idx];
      const vals = ["x1", "y1", "x2", "y2"].map((k) => {
        const st = states[eids[k]];
        const num = st ? parseFloat(st.state) : NaN;
        return Number.isFinite(num) ? roundInt(num) : null;
      });
      const online = vals.every((v) => v !== null);
      result[idx] = online
        ? normalizeRect({ x1: vals[0], y1: vals[1], x2: vals[2], y2: vals[3] })
        : null;
    }
    return result;
  }

  _extractHaZoneName(prefix, idx, states) {
    const s = this._sensors[prefix];
    const allId = s?.zoneCounters?.[idx]?.all;
    if (!allId) return null;
    let raw = this._hass?.entities?.[allId]?.name || "";
    if (!raw) {
      let fn = states?.[allId]?.attributes?.friendly_name || "";
      const dev = (s.label || "").trim();
      if (dev && fn.toLowerCase().startsWith(dev.toLowerCase() + " ")) fn = fn.slice(dev.length + 1);
      raw = fn;
    }
    const cleaned = raw.replace(/\s+(All\s+)?Target\s+Count$/i, "").trim();
    if (!cleaned || /^Zone[-\s]*\d+$/i.test(cleaned)) return null;
    return cleaned;
  }

  _zoneCounterTargets(prefix, idx, z) {
    const s = this._sensors[prefix];
    const st = this._hass?.states || {};
    const zc = s?.zoneCounters?.[idx];
    let items = zc ? [
      [zc.all, "All Target Count"],
      [zc.moving, "Moving Target Count"],
      [zc.still, "Still Target Count"],
    ] : [];
    if (!items.some(([id]) => id && st[id]) && z?.counterEntityId && z.counterEntityId.endsWith("_all_target_count")) {
      const base = z.counterEntityId.replace(/_all_target_count$/, "");
      items = [
        [`${base}_all_target_count`, "All Target Count"],
        [`${base}_moving_target_count`, "Moving Target Count"],
        [`${base}_still_target_count`, "Still Target Count"],
      ];
    }
    return items.filter(([id]) => Boolean(id && st[id]));
  }

  _ensureSensorDraft(prefix, states) {
    const s = this._sensors[prefix];
    if (!s || this._sensorStates[prefix]) return;

    const saved = this._loadSensorLocal(prefix);
    const haZones = this._readHaZones(prefix, states);
    const zones = {};
    const defaultNames = {};
    s.counterEntityIds.forEach((cid, i) => {
      defaultNames[i + 1] = niceCounterName(cid, prefix);
    });

    const fallbackRects = {
      1: { x1: -1400, y1: 600, x2: 1400, y2: 2800 },
      2: { x1: -2200, y1: 3000, x2: 600, y2: 5200 },
      3: { x1: 800, y1: 3000, x2: 2800, y2: 5400 },
    };

    for (const idx of s.zoneIndices) {
      const sz = saved.zones && saved.zones[idx] ? saved.zones[idx] : {};
      const ha = haZones[idx];
      const def = fallbackRects[idx] || { x1: -1000, y1: 1000, x2: 1000, y2: 3000 };
      const rect = ha && !isZoneEmpty(ha)
        ? ha
        : (typeof sz.x1 === "number" ? normalizeRect(sz) : def);
      const exactAll = s.zoneCounters?.[idx]?.all || "";
      const savedCid = sz.counterEntityId;
      const cidValid = Boolean(savedCid && states[savedCid]);
      const haName = this._extractHaZoneName(prefix, idx, states);
      zones[idx] = {
        name: haName || sz.name || defaultNames[idx] || `Zone ${idx}`,
        color: sz.color || ZONE_PALETTE[(idx - 1) % ZONE_PALETTE.length],
        counterEntityId: cidValid ? savedCid : (savedCid === "" ? "" : (exactAll || s.counterEntityIds[idx - 1] || "")),
        x1: rect.x1,
        y1: rect.y1,
        x2: rect.x2,
        y2: rect.y2,
      };
    }

    const mount = saved.mount && typeof saved.mount.mapX === "number"
      ? {
          mapX: saved.mount.mapX,
          mapY: saved.mount.mapY,
          angleDeg: saved.mount.angleDeg || 0,
          mirrorX: Boolean(saved.mount.mirrorX),
        }
      : this._defaultMountForSensor(prefix);

    const mapLabel = typeof saved.mapLabel === "string" ? saved.mapLabel : s.label;
    const visible = typeof saved.visible === "boolean" ? saved.visible : true;

    this._sensorStates[prefix] = { zones, mount, mapLabel, visible };
  }

  _isSensorOnline(prefix) {
    const s = this._sensors[prefix];
    if (!s || !this._hass) return false;
    return s.zoneEntityIds.some((eid) => {
      const st = this._hass.states[eid]?.state;
      return st && st !== "unavailable" && st !== "unknown";
    });
  }

  _isPortraitRotated(aptW, aptH) {
    const pref = this._globalPrefs.orientation;
    if (pref === "portrait") return true;
    if (pref === "landscape") return false;
    return typeof window !== "undefined" && window.innerWidth <= 720 && aptW > aptH;
  }

  _hasValidBackgroundRect() {
    const r = this._config?.background_rect;
    return Boolean(r && typeof r.x === "number" && typeof r.y === "number" && typeof r.w === "number" && typeof r.h === "number");
  }

  _hasManualCalibration(mapId, url) {
    const fc = this._globalPrefs?.floorplanCal;
    if (!fc || !Number.isFinite(fc.scalePxPerMm) || fc.scalePxPerMm <= 0) return false;
    if (fc.mapId) return fc.mapId === mapId;
    return !fc.url || fc.url === url;
  }

  _getStandaloneScale(url, natW, mapId = STANDALONE_MAP_ID) {
    if (this._hasManualCalibration(mapId, url)) {
      return this._globalPrefs.floorplanCal.scalePxPerMm;
    }
    const wMeters = Number(this._config?.floorplan_width_m);
    if (Number.isFinite(wMeters) && wMeters > 0 && natW > 0) {
      return natW / (wMeters * 1000);
    }
    return (natW || 1000) / 10000;
  }

  _getCustomBgConfig() {
    if (this._activeMapId === STANDALONE_MAP_ID) return null;
    const url = this._config?.background_image;
    const r = this._config?.background_rect;
    if (!isSafeImageUrl(url) || !r || typeof r.x !== "number" || typeof r.y !== "number" || typeof r.w !== "number" || typeof r.h !== "number") return null;
    const targetMap = this._config?.map_entity || null;
    if (targetMap && this._activeMapId && this._activeMapId !== targetMap) return null;
    if (this._imgCache[url]?.error) return null;
    return { url, x: r.x, y: r.y, w: r.w, h: r.h, bgColor: safeColor(this._config.background_bg, "#f4f1ee"), hideRoomLabels: this._config.hide_room_labels !== false, opacity: typeof this._config.background_opacity === "number" ? clamp(this._config.background_opacity, 0.2, 1) : 0.92 };
  }

  _useVacuumRooms() {
    if (typeof this._globalPrefs?.useVacuumRooms === "boolean") return this._globalPrefs.useVacuumRooms;
    return this._config?.import_vacuum_rooms !== false;
  }

  _getEffectiveRooms(map) {
    const out = [];
    const hidden = new Set(this._globalPrefs?.hiddenRooms || []);
    if (map?.rooms && this._useVacuumRooms()) {
      for (const r of map.rooms) {
        if (!hidden.has(String(r.id))) out.push({ ...r, source: "vacuum" });
      }
    }
    for (const r of this._globalPrefs?.customRooms || []) {
      out.push({ ...r, source: "custom", cx: (r.minX + r.maxX) / 2, cy: (r.minY + r.maxY) / 2 });
    }
    return out;
  }

  _getSuggestedAreas() {
    const map = new Map();
    const sensorAreas = new Set();
    for (const eid of this._simpleOrder) {
      const a = this._simpleSensors[eid]?.areaName;
      if (a) sensorAreas.add(a);
    }
    const areas = this._hass?.areas || {};
    for (const [id, a] of Object.entries(areas)) {
      if (!a?.name) continue;
      map.set(id, { id, name: a.name, fromSensor: sensorAreas.has(a.name) });
    }
    for (const aName of sensorAreas) {
      if (![...map.values()].some((x) => x.name === aName)) {
        map.set(`area_${aName.toLowerCase().replace(/[^a-z0-9]+/g, "_")}`, { id: aName, name: aName, fromSensor: true });
      }
    }
    return [...map.values()].sort((a, b) => Number(b.fromSensor) - Number(a.fromSensor) || a.name.localeCompare(b.name));
  }

  _setUseVacuumRooms(val) {
    this._globalPrefs.useVacuumRooms = Boolean(val);
    if (!val && this._globalPrefs.zoomRoomId !== "all") {
      const isCustom = (this._globalPrefs.customRooms || []).some((r) => r.id === this._globalPrefs.zoomRoomId);
      if (!isCustom) this._globalPrefs.zoomRoomId = "all";
    }
    this._manualVb = null;
    this._saveGlobalPrefs();
    this._render(true);
  }

  _hideVacuumRoom(id) {
    const sid = String(id || "");
    if (!sid) return;
    const list = Array.isArray(this._globalPrefs.hiddenRooms) ? [...this._globalPrefs.hiddenRooms] : [];
    if (!list.includes(sid)) list.push(sid);
    this._globalPrefs.hiddenRooms = list;
    if (this._globalPrefs.zoomRoomId === sid) { this._globalPrefs.zoomRoomId = "all"; this._manualVb = null; }
    this._saveGlobalPrefs();
    this._render(true);
  }

  _restoreHiddenRooms() {
    this._globalPrefs.hiddenRooms = [];
    this._saveGlobalPrefs();
    this._render(true);
  }

  _addCustomRoom(name, areaId) {
    const clean = String(name || "").trim();
    if (!clean) return null;
    const vc = this._getViewConfig();
    const vb = vc.vb || vc.baseVb;
    const w = Math.max(40, vb.w * 0.32);
    const h = Math.max(40, vb.h * 0.32);
    const cx = vb.x + vb.w / 2;
    const cy = vb.y + vb.h / 2;
    const id = `custom_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
    const room = { id, name: clean, areaId: String(areaId || ""), minX: Math.round(cx - w / 2), minY: Math.round(cy - h / 2), maxX: Math.round(cx + w / 2), maxY: Math.round(cy + h / 2) };
    this._globalPrefs.customRooms = [...(this._globalPrefs.customRooms || []), room];
    this._editingRoomId = id;
    this._saveGlobalPrefs();
    this._render(true);
    return room;
  }

  _deleteCustomRoom(id) {
    this._globalPrefs.customRooms = (this._globalPrefs.customRooms || []).filter((r) => r.id !== id);
    if (this._editingRoomId === id) this._editingRoomId = null;
    if (this._globalPrefs.zoomRoomId === id) { this._globalPrefs.zoomRoomId = "all"; this._manualVb = null; }
    this._saveGlobalPrefs();
    this._render(true);
  }

  _getViewConfig() {
    const map = this._activeMapId ? this._maps[this._activeMapId] : null;
    const useMap = Boolean(map);
    const effRooms = this._getEffectiveRooms(map);
    if (!useMap) {
      const selLd = this._getSelectedLdPrefix() || this._sensorOrder[0] || null;
      const s = selLd ? this._sensors[selLd] : null;
      const b = s ? s.bounds : { xMin: -4860, xMax: 4860, yMin: 0, yMax: 7560 };
      const pad = 400;
      const baseVb = { x: b.xMin - pad, y: b.yMin - pad, w: (b.xMax - b.xMin) + pad * 2, h: (b.yMax - b.yMin) + pad * 2 };
      const viewCtx = this._buildViewContextKey("radar", selLd || "", "all", false);
      const vb = this._resolveManualVb(viewCtx, baseVb, true) || baseVb;
      return {
        mode: "radar",
        rotate90: false,
        rotCx: 0,
        rotCy: 0,
        baseVb,
        vb,
        viewCtx,
        viewBox: `${vb.x.toFixed(1)} ${vb.y.toFixed(1)} ${vb.w.toFixed(1)} ${vb.h.toFixed(1)}`,
        scalePxPerMm: 1,
        rooms: effRooms,
      };
    }

    const isStandalone = Boolean(map.isStandalone);
    const needsCal = Boolean(map.needsCalibration);
    const canCalibrate = isStandalone || needsCal;
    const customBg = this._getCustomBgConfig();
    const imgInfo = this._imgCache[customBg ? customBg.url : map.pictureUrl];
    const natW = imgInfo ? imgInfo.width : 1000;
    const natH = imgInfo ? imgInfo.height : 800;
    const scalePxPerMm = canCalibrate ? this._getStandaloneScale(map.pictureUrl, natW, map.entityId) : map.cal.scalePxPerMm;
    const isUncalibrated = needsCal && !this._hasManualCalibration(map.entityId, map.pictureUrl) && !(Number(this._config?.floorplan_width_m) > 0);
    const getRoomMinY = (r) => (customBg ? Math.max(r.minY, customBg.y) : r.minY);
    const calRooms = map.rooms.length > 0 ? map.rooms : effRooms;

    let aptMinX = 0, aptMinY = 0, aptMaxX = natW, aptMaxY = natH;
    if (!isStandalone && !needsCal && calRooms.length > 0) {
      aptMinX = Math.min(...calRooms.map((r) => r.minX));
      aptMinY = Math.min(...calRooms.map(getRoomMinY));
      aptMaxX = Math.max(...calRooms.map((r) => r.maxX));
      aptMaxY = Math.max(...calRooms.map((r) => r.maxY));
    }
    const aptW = aptMaxX - aptMinX;
    const aptH = aptMaxY - aptMinY;

    const pad = isStandalone ? Math.round(Math.min(natW, natH) * 0.03) : 75;
    let rawX = aptMinX - pad;
    let rawY = aptMinY - pad;
    let rawW = aptW + pad * 2;
    let rawH = aptH + pad * 2;

    if (this._globalPrefs.zoomRoomId && this._globalPrefs.zoomRoomId !== "all") {
      const room = effRooms.find((r) => r.id === this._globalPrefs.zoomRoomId);
      if (room) {
        const rPad = 55;
        const rMinY = getRoomMinY(room);
        rawX = room.minX - rPad;
        rawY = rMinY - rPad;
        rawW = (room.maxX - room.minX) + rPad * 2;
        rawH = (room.maxY - rMinY) + rPad * 2;
      }
    }

    const rotCx = rawX + rawW / 2;
    const rotCy = rawY + rawH / 2;
    const rotate90 = this._isPortraitRotated(aptW, aptH);

    const baseVb = rotate90
      ? { x: rotCx - rawH / 2, y: rotCy - rawW / 2, w: rawH, h: rawW }
      : { x: rawX, y: rawY, w: rawW, h: rawH };

    const viewCtx = this._buildViewContextKey("map", this._activeMapId || "", this._globalPrefs.zoomRoomId || "all", rotate90);
    const allowRestore = !(isStandalone && !imgInfo);
    const vb = this._resolveManualVb(viewCtx, baseVb, allowRestore) || baseVb;

    return {
      mode: "map",
      isStandalone,
      canCalibrate,
      isUncalibrated,
      map,
      customBg,
      natW,
      natH,
      rotate90,
      rotCx,
      rotCy,
      baseVb,
      vb,
      viewCtx,
      viewBox: `${vb.x.toFixed(1)} ${vb.y.toFixed(1)} ${vb.w.toFixed(1)} ${vb.h.toFixed(1)}`,
      scalePxPerMm,
      rooms: effRooms,
    };
  }

  _mountBasis(prefix, viewCfg) {
    const mount = this._sensorStates[prefix].mount;
    const rad = ((mount.angleDeg || 0) * Math.PI) / 180;
    const m = mount.mirrorX ? -1 : 1;
    return { mount, s: viewCfg.scalePxPerMm, fx: Math.sin(rad), fy: -Math.cos(rad), rx: Math.cos(rad) * m, ry: Math.sin(rad) * m };
  }

  _localToSvg(lx, ly, prefix, viewCfg) {
    if (viewCfg.mode === "radar") return { x: lx, y: viewCfg.baseVb.y + viewCfg.baseVb.h - 400 - ly };
    const { mount, s, fx, fy, rx, ry } = this._mountBasis(prefix, viewCfg);
    return { x: mount.mapX + (lx * rx + ly * fx) * s, y: mount.mapY + (lx * ry + ly * fy) * s };
  }

  _svgToLocal(sx, sy, prefix, viewCfg) {
    if (viewCfg.mode === "radar") return { x: sx, y: viewCfg.baseVb.y + viewCfg.baseVb.h - 400 - sy };
    const { mount, s, fx, fy, rx, ry } = this._mountBasis(prefix, viewCfg);
    const dx = (sx - mount.mapX) / s;
    const dy = (sy - mount.mapY) / s;
    return { x: dx * rx + dy * ry, y: dx * fx + dy * fy };
  }

  _clientToWorld(clientX, clientY) {
    const svg = this.shadowRoot.querySelector("#floor-svg");
    if (!svg) return { x: 0, y: 0 };
    const wg = svg.querySelector("#world-group") || svg;
    const ctm = wg.getScreenCTM();
    if (!ctm) return { x: 0, y: 0 };
    const pt = svg.createSVGPoint();
    pt.x = clientX;
    pt.y = clientY;
    const inv = pt.matrixTransform(ctm.inverse());
    return { x: inv.x, y: inv.y };
  }

  _applyManualVb(vb, viewCtx) {
    this._manualVb = vb;
    if (viewCtx) this._manualVbCtx = viewCtx;
    const svg = this.shadowRoot?.querySelector("#floor-svg");
    if (svg) {
      svg.setAttribute("viewBox", `${vb.x.toFixed(1)} ${vb.y.toFixed(1)} ${vb.w.toFixed(1)} ${vb.h.toFixed(1)}`);
    }
  }

  _zoomAt(factor, clientX, clientY) {
    const viewCfg = this._getViewConfig();
    const cur = this._manualVb ? { ...this._manualVb } : { ...viewCfg.baseVb };
    const minW = viewCfg.baseVb.w / 6;
    const maxW = viewCfg.baseVb.w * 1.6;
    const newW = clamp(cur.w * factor, minW, maxW);
    const scale = newW / cur.w;
    const newH = cur.h * scale;

    const svg = this.shadowRoot?.querySelector("#floor-svg");
    let fx = 0.5, fy = 0.5;
    if (svg && typeof clientX === "number" && typeof clientY === "number") {
      const rect = svg.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        fx = clamp((clientX - rect.left) / rect.width, 0, 1);
        fy = clamp((clientY - rect.top) / rect.height, 0, 1);
      }
    }
    const nx = cur.x + (cur.w - newW) * fx;
    const ny = cur.y + (cur.h - newH) * fy;
    const nextVb = { x: nx, y: ny, w: newW, h: newH };
    this._applyManualVb(nextVb, viewCfg.viewCtx);
    this._saveManualVb(nextVb, viewCfg.viewCtx);
  }

  _resetZoom() {
    const viewCfg = this._getViewConfig();
    this._clearSavedManualVb(viewCfg.viewCtx);
    this._manualVb = null;
    this._render(true);
  }

  _getActiveTargets(prefix, allowDemo = true) {
    if (allowDemo && this._demoMode) {
      return this._demoTargets.map((t) => ({
        id: t.id, lx: t.lx, ly: t.ly, moving: t.moving, demo: true,
      }));
    }
    const states = this._hass?.states;
    if (!states) return [];

    if (states[`binary_sensor.${prefix}_presence`]?.state === "off") return [];

    const tcId = this._sensors[prefix]?.targetCountEntityId || resolveTargetCountEntityId(states, prefix);
    const tcRaw = tcId ? parseFloat(states[tcId]?.state) : NaN;
    const count = Number.isFinite(tcRaw) ? Math.round(tcRaw) : NaN;
    if (Number.isFinite(count) && count <= 0) return [];

    const out = [];
    for (let t = 1; t <= 3; t++) {
      const xSt = states[`sensor.${prefix}_target_${t}_x`];
      const ySt = states[`sensor.${prefix}_target_${t}_y`];
      const dSt = states[`sensor.${prefix}_target_${t}_distance`];
      const x = parseFloat(xSt?.state);
      const y = parseFloat(ySt?.state);
      if (Number.isFinite(x) && Number.isFinite(y) && (x !== 0 || y !== 0)) {
        const dNum = parseFloat(dSt?.state);
        const updatedMs = Math.max(
          getEntityTimestampMs(xSt),
          getEntityTimestampMs(ySt),
          Number.isFinite(dNum) && dNum > 0 ? getEntityTimestampMs(dSt) : 0
        );
        out.push({ id: t, lx: x, ly: y, moving: true, demo: false, updatedMs });
      }
    }

    if (Number.isFinite(count) && out.length > count) {
      out.sort((a, b) => (b.updatedMs - a.updatedMs) || (a.id - b.id));
      return out.slice(0, count)
        .sort((a, b) => a.id - b.id)
        .map(({ id, lx, ly, moving, demo }) => ({ id, lx, ly, moving, demo }));
    }
    return out.map(({ id, lx, ly, moving, demo }) => ({ id, lx, ly, moving, demo }));
  }

  _pointInZone(lx, ly, z) {
    if (isZoneEmpty(z)) return false;
    return lx >= z.x1 && lx <= z.x2 && ly >= z.y1 && ly <= z.y2;
  }

  _setStatus(text, isError = false) {
    this._statusMsg = { text, isError };
    clearTimeout(this._statusTimer);
    this._statusTimer = setTimeout(() => {
      this._statusMsg = null;
      const el = this.shadowRoot.querySelector("#status-toast");
      if (el) el.remove();
    }, 3500);
    this._render(false);
  }

  _loadFromSensor() {
    const prefix = this._getSelectedLdPrefix();
    if (!prefix || !this._hass) return;
    const s = this._sensors[prefix];
    const haZones = this._readHaZones(prefix, this._hass.states);
    const draft = this._sensorStates[prefix];
    let loaded = 0;
    for (const [idxStr, rect] of Object.entries(haZones)) {
      const idx = Number(idxStr);
      const dz = draft.zones[idxStr];
      if (!dz) continue;
      if (rect) {
        Object.assign(dz, rect);
        loaded++;
      }
      const haName = this._extractHaZoneName(prefix, idx, this._hass.states);
      if (haName) dz.name = haName;
      if (dz.counterEntityId && !this._hass.states[dz.counterEntityId] && s.zoneCounters?.[idx]?.all) {
        dz.counterEntityId = s.zoneCounters[idx].all;
      }
    }
    this._saveSensorLocal(prefix);
    if (loaded > 0) this._setStatus(this._t("st_zones_loaded", { count: loaded }));
    else this._setStatus(this._t("st_sensor_offline_draft"), true);
    this._render(true);
  }

  async _uploadToSensor() {
    const prefix = this._getSelectedLdPrefix();
    if (!prefix || !this._hass) return;
    if (!this._isSensorOnline(prefix)) {
      this._setStatus(this._t("st_sensor_offline_save"), true);
      return;
    }
    const s = this._sensors[prefix];
    const draft = this._sensorStates[prefix];
    try {
      let written = 0;
      for (const idx of s.zoneIndices) {
        const z = normalizeRect(draft.zones[idx]);
        draft.zones[idx] = { ...draft.zones[idx], ...z };
        const eids = s.zones[idx];
        for (const coord of ["x1", "y1", "x2", "y2"]) {
          const eid = eids[coord];
          const cur = parseFloat(this._hass.states[eid]?.state);
          if (Number.isFinite(cur) && roundInt(cur) === z[coord]) continue;
          await this._hass.callService("number", "set_value", { entity_id: eid, value: z[coord] });
          written++;
          await new Promise((r) => setTimeout(r, 45));
        }
      }
      let renamed = 0;
      let renameErr = false;
      if (typeof this._hass.callWS === "function") {
        for (const idx of s.zoneIndices) {
          const z = draft.zones[idx];
          const zName = (z?.name || `Zone-${idx}`).trim();
          if (!zName) continue;
          for (const [eid, suffix] of this._zoneCounterTargets(prefix, idx, z)) {
            const targetName = `${zName} ${suffix}`;
            const curReg = this._hass.entities?.[eid]?.name || "";
            if (curReg === targetName) continue;
            try {
              await this._hass.callWS({ type: "config/entity_registry/update", entity_id: eid, name: targetName });
              try { if (this._hass.entities?.[eid]) this._hass.entities[eid].name = targetName; } catch {}
              renamed++;
            } catch {
              renameErr = true;
            }
          }
        }
      }
      this._saveSensorLocal(prefix);
      const msg = [written ? this._t("st_coord_unit", { count: written }) : "", renamed ? this._t("st_names_unit", { count: renamed }) : ""].filter(Boolean).join(" & ");
      if (msg) {
        this._setStatus(this._t("st_saved_msg", { msg, suffix: renameErr ? this._t("st_ha_admin_suffix") : "" }));
      } else if (renameErr) {
        this._setStatus(this._t("st_rename_failed"), true);
      } else {
        this._setStatus(this._t("st_already_synced"));
      }
      this._render(true);
    } catch (err) {
      this._setStatus(this._t("st_save_error", { err: err?.message || err }), true);
    }
  }

  async _callService(domain, service, data, okMsg) {
    if (!this._hass || !data?.entity_id) return;
    try {
      await this._hass.callService(domain, service, data);
      if (okMsg) this._setStatus(okMsg);
    } catch (err) {
      this._setStatus(this._t("st_service_error", { err: err?.message || err }), true);
    }
  }

  _setNumberEntity(entityId, value) {
    return this._callService("number", "set_value", { entity_id: entityId, value: Number(value) }, this._t("st_value_updated", { entityId }));
  }

  _toggleSwitch(entityId) {
    return this._callService("switch", "toggle", { entity_id: entityId });
  }

  _pressButton(entityId) {
    return this._callService("button", "press", { entity_id: entityId }, this._t("st_cmd_sent"));
  }

  _selectOption(entityId, option) {
    return this._callService("select", "select_option", { entity_id: entityId, option }, this._t("st_option_set", { entityId }));
  }

  _applyFloorplanCalibration(p1, p2, distVal, unit) {
    const rawNum = parseFloat(String(distVal ?? "").trim().replace(",", "."));
    const distanceMm = unit === "cm" ? rawNum * 10 : rawNum * 1000;
    const pxDist = (p1 && p2) ? Math.hypot(p2.x - p1.x, p2.y - p1.y) : 0;
    if (!p1 || !p2 || pxDist < 2 || !Number.isFinite(distanceMm) || distanceMm <= 0) {
      this._setStatus(this._t("st_cal_invalid"), true);
      return false;
    }
    const scalePxPerMm = pxDist / distanceMm;
    this._globalPrefs.floorplanCal = {
      mapId: this._activeMapId || "",
      url: this._activeMapId === STANDALONE_MAP_ID ? (this._config?.background_image || "") : "",
      p1: { x: p1.x, y: p1.y },
      p2: { x: p2.x, y: p2.y },
      distanceMm: Math.round(distanceMm),
      scalePxPerMm,
    };
    this._saveGlobalPrefs();
    this._calMode = null;
    this._setStatus(this._t("st_cal_saved", { pxPerM: Math.round(scalePxPerMm * 1000) }));
    this._render(true);
    return true;
  }

  _resetFloorplanCalibration() {
    this._globalPrefs.floorplanCal = null;
    this._calMode = null;
    this._saveGlobalPrefs();
    this._setStatus(this._t("st_cal_reset"));
    this._render(true);
  }

  _onPointerDownSvg(e) {
    this._activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const viewCfg = this._getViewConfig();

    if (this._activePointers.size === 2) {
      e.preventDefault();
      this._drag = null;
      const pts = [...this._activePointers.values()];
      const curVb = this._manualVb ? { ...this._manualVb } : { ...viewCfg.baseVb };
      this._pinch = {
        startDist: Math.max(10, Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y)),
        startMid: { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 },
        startVb: curVb,
        baseW: viewCfg.baseVb.w,
        viewCtx: viewCfg.viewCtx,
      };
      return;
    }

    const svgPt = this._clientToWorld(e.clientX, e.clientY);
    const targetEl = (this._placeMode || this._calMode) ? null : e.target.closest("[data-drag]");

    if (targetEl) {
      e.preventDefault();
      const kind = targetEl.getAttribute("data-drag");

      if (kind === "simple-move" && viewCfg.mode === "map") {
        const eid = targetEl.getAttribute("data-simple-id");
        if (eid && eid === this._getSelectedSimpleId()) {
          const pref = this._simplePrefs[eid];
          this._drag = {
            kind: "simple-move", eid, startSvg: svgPt,
            origPos: { mapX: pref.mapX, mapY: pref.mapY }, viewCfg,
          };
          return;
        }
      }

      if (kind === "simple-rotate" && viewCfg.mode === "map") {
        const eid = targetEl.getAttribute("data-simple-id");
        if (eid && eid === this._getSelectedSimpleId()) {
          this._drag = { kind: "simple-rotate", eid, viewCfg };
          return;
        }
      }

      const selLd = this._getSelectedLdPrefix();
      if (selLd) {
        if (kind === "zone-move" || kind === "zone-corner") {
          const zIdx = Number(targetEl.getAttribute("data-zone"));
          this._selectedZoneIdx = zIdx;
          const z = this._sensorStates[selLd].zones[zIdx];
          const startLocal = this._svgToLocal(svgPt.x, svgPt.y, selLd, viewCfg);
          this._drag = {
            kind, prefix: selLd, zIdx,
            corner: targetEl.getAttribute("data-corner") || "",
            startLocal, origRect: { x1: z.x1, y1: z.y1, x2: z.x2, y2: z.y2 }, viewCfg,
          };
          return;
        }
        if (kind === "sensor-move" && viewCfg.mode === "map") {
          const m = this._sensorStates[selLd].mount;
          this._drag = {
            kind, prefix: selLd, startSvg: svgPt,
            origMount: { mapX: m.mapX, mapY: m.mapY }, viewCfg,
          };
          return;
        }
        if (kind === "sensor-rotate" && viewCfg.mode === "map") {
          this._drag = { kind, prefix: selLd, viewCfg };
          return;
        }
        if (kind === "demo-target") {
          const tId = Number(targetEl.getAttribute("data-target"));
          this._drag = { kind, prefix: selLd, tId, viewCfg };
          return;
        }
      }

      if (kind === "room-move" || kind === "room-corner") {
        const roomId = targetEl.getAttribute("data-room-id");
        const room = (this._globalPrefs.customRooms || []).find((r) => r.id === roomId);
        if (room) {
          this._drag = {
            kind, roomId, corner: targetEl.getAttribute("data-corner") || "",
            startSvg: svgPt, origRect: { minX: room.minX, minY: room.minY, maxX: room.maxX, maxY: room.maxY }, viewCfg,
          };
          return;
        }
      }
    }

    // Default: start 1-finger pan (or place on tap if movement < 8px)
    const curVb = this._manualVb ? { ...this._manualVb } : { ...viewCfg.baseVb };
    this._drag = {
      kind: "pan",
      startClientX: e.clientX,
      startClientY: e.clientY,
      startVb: curVb,
      moved: false,
      viewCfg,
    };
  }

  _onPointerMove(e) {
    if (this._activePointers.has(e.pointerId)) {
      this._activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }

    if (this._pinch && this._activePointers.size >= 2) {
      const svg = this.shadowRoot?.querySelector("#floor-svg");
      if (!svg) return;
      const rect = svg.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      const pts = [...this._activePointers.values()];
      const dist = Math.max(10, Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y));
      const mid = { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 };
      const factor = this._pinch.startDist / dist;
      const svb = this._pinch.startVb;
      const newW = clamp(svb.w * factor, this._pinch.baseW / 6, this._pinch.baseW * 1.6);
      const newH = svb.h * (newW / svb.w);

      const fx = clamp((this._pinch.startMid.x - rect.left) / rect.width, 0, 1);
      const fy = clamp((this._pinch.startMid.y - rect.top) / rect.height, 0, 1);
      const panDx = ((mid.x - this._pinch.startMid.x) / rect.width) * newW;
      const panDy = ((mid.y - this._pinch.startMid.y) / rect.height) * newH;

      this._applyManualVb({
        x: svb.x + (svb.w - newW) * fx - panDx,
        y: svb.y + (svb.h - newH) * fy - panDy,
        w: newW,
        h: newH,
      }, this._pinch.viewCtx);
      return;
    }

    if (!this._drag) return;
    const d = this._drag;

    if (d.kind === "pan") {
      const dxPx = e.clientX - d.startClientX;
      const dyPx = e.clientY - d.startClientY;
      if (Math.hypot(dxPx, dyPx) > 6) d.moved = true;
      if (!d.moved) return;
      const svg = this.shadowRoot?.querySelector("#floor-svg");
      if (!svg) return;
      const rect = svg.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const svb = d.startVb;
      const dxSvg = (dxPx / rect.width) * svb.w;
      const dySvg = (dyPx / rect.height) * svb.h;
      this._applyManualVb({ x: svb.x - dxSvg, y: svb.y - dySvg, w: svb.w, h: svb.h }, d.viewCfg?.viewCtx);
      return;
    }

    const viewCfg = d.viewCfg;
    const svgPt = this._clientToWorld(e.clientX, e.clientY);

    if (d.kind === "simple-move") {
      const pref = this._simplePrefs[d.eid];
      if (pref) {
        pref.mapX = Math.round(d.origPos.mapX + (svgPt.x - d.startSvg.x));
        pref.mapY = Math.round(d.origPos.mapY + (svgPt.y - d.startSvg.y));
        this._liveUpdateSimpleSvg(d.eid, viewCfg);
      }
      return;
    }

    if (d.kind === "simple-rotate") {
      const pref = this._simplePrefs[d.eid];
      if (pref) {
        pref.angleDeg = calcPointerAngle(pref.mapX, pref.mapY, svgPt, e.shiftKey);
        this._liveUpdateSimpleSvg(d.eid, viewCfg);
      }
      return;
    }

    if (d.kind === "room-move" || d.kind === "room-corner") {
      const room = (this._globalPrefs.customRooms || []).find((r) => r.id === d.roomId);
      if (room) {
        const o = d.origRect;
        if (d.kind === "room-move") {
          const dx = Math.round(svgPt.x - d.startSvg.x);
          const dy = Math.round(svgPt.y - d.startSvg.y);
          room.minX = o.minX + dx; room.maxX = o.maxX + dx;
          room.minY = o.minY + dy; room.maxY = o.maxY + dy;
        } else {
          let { minX, minY, maxX, maxY } = o;
          if (d.corner.includes("l")) minX = Math.round(svgPt.x);
          if (d.corner.includes("r")) maxX = Math.round(svgPt.x);
          if (d.corner.includes("t")) minY = Math.round(svgPt.y);
          if (d.corner.includes("b")) maxY = Math.round(svgPt.y);
          room.minX = Math.min(minX, maxX - 20); room.maxX = Math.max(maxX, minX + 20);
          room.minY = Math.min(minY, maxY - 20); room.maxY = Math.max(maxY, minY + 20);
        }
        const svgEl = this.shadowRoot?.querySelector("#floor-svg");
        if (svgEl) svgEl.innerHTML = this._buildSvgContent(this._getViewConfig());
      }
      return;
    }

    const prefix = d.prefix;
    const bounds = this._sensors[prefix].bounds;

    if (d.kind === "sensor-move") {
      this._sensorStates[prefix].mount.mapX = Math.round(d.origMount.mapX + (svgPt.x - d.startSvg.x));
      this._sensorStates[prefix].mount.mapY = Math.round(d.origMount.mapY + (svgPt.y - d.startSvg.y));
      this._liveUpdateSvg();
      return;
    }

    if (d.kind === "sensor-rotate") {
      const m = this._sensorStates[prefix].mount;
      m.angleDeg = calcPointerAngle(m.mapX, m.mapY, svgPt, e.shiftKey);
      this._liveUpdateSvg();
      return;
    }

    if (d.kind === "demo-target") {
      const loc = this._svgToLocal(svgPt.x, svgPt.y, prefix, viewCfg);
      const t = this._demoTargets.find((item) => item.id === d.tId);
      if (t) {
        t.lx = clamp(roundInt(loc.x), bounds.xMin, bounds.xMax);
        t.ly = clamp(roundInt(loc.y), bounds.yMin, bounds.yMax);
      }
      this._liveUpdateSvg();
      return;
    }

    const curLocal = this._svgToLocal(svgPt.x, svgPt.y, prefix, viewCfg);
    const z = this._sensorStates[prefix].zones[d.zIdx];
    const stepSnap = (v) => (e.shiftKey ? Math.round(v / 100) * 100 : Math.round(v / 25) * 25);

    if (d.kind === "zone-move") {
      const dlx = curLocal.x - d.startLocal.x;
      const dly = curLocal.y - d.startLocal.y;
      const w = d.origRect.x2 - d.origRect.x1;
      const h = d.origRect.y2 - d.origRect.y1;
      const nx1 = clamp(stepSnap(d.origRect.x1 + dlx), bounds.xMin, bounds.xMax - w);
      const ny1 = clamp(stepSnap(d.origRect.y1 + dly), bounds.yMin, bounds.yMax - h);
      z.x1 = nx1; z.x2 = nx1 + w; z.y1 = ny1; z.y2 = ny1 + h;
      this._liveUpdateSvg();
      return;
    }

    if (d.kind === "zone-corner") {
      const lx = clamp(stepSnap(curLocal.x), bounds.xMin, bounds.xMax);
      const ly = clamp(stepSnap(curLocal.y), bounds.yMin, bounds.yMax);
      let { x1, y1, x2, y2 } = d.origRect;
      if (d.corner.includes("l")) x1 = lx;
      if (d.corner.includes("r")) x2 = lx;
      if (d.corner.includes("b")) y1 = ly;
      if (d.corner.includes("t")) y2 = ly;
      const norm = normalizeRect({ x1, y1, x2, y2 });
      z.x1 = norm.x1; z.y1 = norm.y1; z.x2 = norm.x2; z.y2 = norm.y2;
      this._liveUpdateSvg();
    }
  }

  _onPointerUp(e) {
    this._activePointers.delete(e.pointerId);
    if (this._pinch && this._activePointers.size < 2) {
      const pinchCtx = this._pinch.viewCtx;
      this._pinch = null;
      if (this._manualVb) this._saveManualVb(this._manualVb, pinchCtx);
      return;
    }
    if (!this._drag) return;
    const d = this._drag;
    this._drag = null;

    if (d.kind === "pan") {
      if (!d.moved && this._calMode && d.viewCfg.mode === "map" && e.type === "pointerup") {
        const svgPt = this._clientToWorld(e.clientX, e.clientY);
        const pt = { x: Math.round(svgPt.x * 10) / 10, y: Math.round(svgPt.y * 10) / 10 };
        if (!this._calMode.p1) {
          this._calMode.p1 = pt;
        } else if (!this._calMode.p2) {
          this._calMode.p2 = pt;
        } else {
          this._calMode.p1 = pt;
          this._calMode.p2 = null;
        }
        this._render(true);
        return;
      }
      if (!d.moved && this._placeMode && d.viewCfg.mode === "map" && e.type === "pointerup") {
        const svgPt = this._clientToWorld(e.clientX, e.clientY);
        if (this._placeMode.type === "ld2450" && this._sensorStates[this._placeMode.id]) {
          const pid = this._placeMode.id;
          this._sensorStates[pid].mount.mapX = Math.round(svgPt.x);
          this._sensorStates[pid].mount.mapY = Math.round(svgPt.y);
          this._sensorStates[pid].visible = true;
          this._placeMode = null;
    this._calMode = null;
          this._saveSensorLocal(pid);
          this._setStatus(this._t("st_ld_placed"));
          this._render(true);
          return;
        }
        if (this._placeMode.type === "simple" && this._simplePrefs[this._placeMode.id]) {
          const eid = this._placeMode.id;
          this._simplePrefs[eid].mapX = Math.round(svgPt.x);
          this._simplePrefs[eid].mapY = Math.round(svgPt.y);
          this._simplePrefs[eid].visible = true;
          this._placeMode = null;
    this._calMode = null;
          this._saveSimplePrefs();
          this._setStatus(this._t("st_simple_placed"));
          this._render(true);
          return;
        }
      }
      if (d.moved && this._manualVb) {
        this._saveManualVb(this._manualVb, d.viewCfg?.viewCtx);
      }
      return;
    }

    if (d.kind === "room-move" || d.kind === "room-corner") {
      this._saveGlobalPrefs();
      this._render(true);
      return;
    }

    if (d.kind === "simple-move" || d.kind === "simple-rotate") {
      this._saveSimplePrefs();
      this._render(true);
      return;
    }

    if (d.prefix) this._saveSensorLocal(d.prefix);
    this._render(true);
  }

  _liveUpdateSimpleSvg(eid, viewCfgOpt) {
    const svg = this.shadowRoot.querySelector("#floor-svg");
    const pref = this._simplePrefs[eid];
    if (!svg || !pref) return;
    const viewCfg = viewCfgOpt || this._getViewConfig();
    const safeId = eid.replace(/[^a-zA-Z0-9_-]/g, "_");
    const rPx = (pref.rangeMm || 0) * viewCfg.scalePxPerMm;
    const beamEl = svg.querySelector(`#simple-beam-${safeId}`);
    if (beamEl) {
      if (beamEl.tagName.toLowerCase() === "circle") {
        beamEl.setAttribute("cx", pref.mapX);
        beamEl.setAttribute("cy", pref.mapY);
        beamEl.setAttribute("r", rPx.toFixed(1));
      } else {
        beamEl.setAttribute("points", _buildBeamPoints(pref.mapX, pref.mapY, pref.angleDeg, pref.fovDeg, rPx));
      }
    }
    const grp = svg.querySelector(`#simple-grp-${safeId}`);
    if (grp) grp.setAttribute("transform", `translate(${pref.mapX}, ${pref.mapY})`);

    const rotGrp = svg.querySelector(`#simple-rot-${safeId}`);
    if (rotGrp) {
      const hLen = Math.max(24, rPx * 0.55);
      const rad = ((pref.angleDeg || 0) * Math.PI) / 180;
      const hx = pref.mapX + Math.sin(rad) * hLen;
      const hy = pref.mapY - Math.cos(rad) * hLen;
      const ln = rotGrp.querySelector(".srot-line");
      const hdl = rotGrp.querySelector(".srot-handle");
      if (ln) {
        ln.setAttribute("x1", pref.mapX); ln.setAttribute("y1", pref.mapY);
        ln.setAttribute("x2", hx.toFixed(1)); ln.setAttribute("y2", hy.toFixed(1));
      }
      if (hdl) {
        hdl.setAttribute("cx", hx.toFixed(1)); hdl.setAttribute("cy", hy.toFixed(1));
      }
    }

    const angleSlider = this.shadowRoot.querySelector("#inp-simple-angle");
    const angleVal = this.shadowRoot.querySelector("#val-simple-angle");
    if (angleSlider) angleSlider.value = roundInt(pref.angleDeg);
    if (angleVal) angleVal.textContent = `${roundInt(pref.angleDeg)}°`;
  }

  _zoneSvgCorners(z, prefix, vc) {
    const c1 = this._localToSvg(z.x1, z.y1, prefix, vc);
    const c2 = this._localToSvg(z.x2, z.y1, prefix, vc);
    const c3 = this._localToSvg(z.x2, z.y2, prefix, vc);
    const c4 = this._localToSvg(z.x1, z.y2, prefix, vc);
    const ctr = this._localToSvg((z.x1 + z.x2) / 2, (z.y1 + z.y2) / 2, prefix, vc);
    return { pts: [c1, c2, c3, c4], ctr };
  }

  _fovPts(prefix, vc, rMm, step, withOrigin) {
    const pts = withOrigin ? [this._localToSvg(0, 0, prefix, vc)] : [];
    for (let a = -60; a <= 60; a += step) {
      const ar = (a * Math.PI) / 180;
      pts.push(this._localToSvg(Math.sin(ar) * rMm, Math.cos(ar) * rMm, prefix, vc));
    }
    return pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
  }

  _liveUpdateSvg() {
    const svg = this.shadowRoot.querySelector("#floor-svg");
    const prefix = this._getSelectedLdPrefix();
    if (!svg || !prefix) return;
    const vc = this._getViewConfig();
    const draft = this._sensorStates[prefix];
    const s = this._sensors[prefix];
    const f = (v) => Number(v).toFixed(1);
    const p2s = (pts) => pts.map((p) => `${f(p.x)},${f(p.y)}`).join(" ");
    const g = (q) => svg.querySelector(q);
    const sa = (el, k, v) => el && el.setAttribute(k, v);

    sa(g(`#fov-${prefix}`), "points", this._fovPts(prefix, vc, 6000, 10, true));

    for (const rMm of [2000, 4000, 6000]) {
      sa(g(`#ring-${prefix}-${rMm}`), "points", this._fovPts(prefix, vc, rMm, 6, false));
    }

    const pinG = g(`#pin-${prefix}`);
    if (pinG && vc.mode === "map") {
      const m = draft.mount;
      const pinCircle = pinG.querySelector(".pin-body");
      const pinLabel = pinG.querySelector(".pin-label");
      const rotLine = pinG.querySelector(".rot-line");
      const rotHandle = pinG.querySelector(".rot-handle");
      const rotPt = this._localToSvg(0, 1400, prefix, vc);
      if (pinCircle) { sa(pinCircle, "cx", m.mapX); sa(pinCircle, "cy", m.mapY); }
      if (pinLabel) {
        sa(pinLabel, "x", m.mapX); sa(pinLabel, "y", m.mapY - 14);
        if (vc.rotate90) sa(pinLabel, "transform", `rotate(-90 ${m.mapX} ${m.mapY - 14})`);
      }
      if (rotLine) {
        sa(rotLine, "x1", m.mapX); sa(rotLine, "y1", m.mapY);
        sa(rotLine, "x2", f(rotPt.x)); sa(rotLine, "y2", f(rotPt.y));
      }
      if (rotHandle) { sa(rotHandle, "cx", f(rotPt.x)); sa(rotHandle, "cy", f(rotPt.y)); }
    }

    for (const idx of s.zoneIndices) {
      const z = draft.zones[idx];
      const poly = g(`#zone-poly-${prefix}-${idx}`);
      const lbl = g(`#zone-lbl-${prefix}-${idx}`);
      if (poly) {
        const { pts, ctr } = this._zoneSvgCorners(z, prefix, vc);
        sa(poly, "points", p2s(pts));
        if (lbl) {
          sa(lbl, "x", f(ctr.x)); sa(lbl, "y", f(ctr.y));
          if (vc.rotate90) sa(lbl, "transform", `rotate(-90 ${f(ctr.x)} ${f(ctr.y)})`);
        }
        for (const [i, ck] of ["bl", "br", "tr", "tl"].entries()) {
          const ch = g(`#corner-${prefix}-${idx}-${ck}`);
          if (ch) { sa(ch, "cx", f(pts[i].x)); sa(ch, "cy", f(pts[i].y)); }
        }
      }
    }

    for (const t of this._getActiveTargets(prefix)) {
      const pt = this._localToSvg(t.lx, t.ly, prefix, vc);
      for (const el of [g(`#target-ring-${prefix}-${t.id}`), g(`#target-${prefix}-${t.id}`)]) {
        if (el) { sa(el, "cx", f(pt.x)); sa(el, "cy", f(pt.y)); }
      }
      const tl = g(`#target-lbl-${prefix}-${t.id}`);
      if (tl) {
        sa(tl, "x", f(pt.x)); sa(tl, "y", f(pt.y - 11));
        if (vc.rotate90) sa(tl, "transform", `rotate(-90 ${f(pt.x)} ${f(pt.y - 11)})`);
      }
    }

    const az = draft.zones[this._selectedZoneIdx];
    if (az) {
      for (const k of ["x1", "y1", "x2", "y2"]) {
        const inp = this.shadowRoot.querySelector(`#inp-zone-${k}`);
        if (inp) inp.value = az[k];
      }
    }
    const aSl = this.shadowRoot.querySelector("#inp-angle");
    const aVal = this.shadowRoot.querySelector("#val-angle");
    if (aSl) aSl.value = draft.mount.angleDeg;
    if (aVal) aVal.textContent = `${roundInt(draft.mount.angleDeg)}°`;
  }

  _buildSvgContent(vc) {
    const isMap = vc.mode === "map";
    const rot90 = Boolean(vc.rotate90);
    const scale = vc.scalePxPerMm;
    const minDim = Math.min(vc.baseVb.w, vc.baseVb.h);
    const hR = isMap ? Math.max(6, minDim * 0.011) : 130;
    const tR = isMap ? Math.max(6.5, minDim * 0.012) : 150;
    const pR = isMap ? Math.max(7.5, minDim * 0.0135) : 165;
    const fSz = isMap ? Math.max(10, minDim * 0.019) : 260;
    const su = isMap ? Math.max(1.4, minDim * 0.0026) : 28;
    const f = (v) => Number(v).toFixed(1);
    const p2s = (pts) => pts.map((p) => `${f(p.x)},${f(p.y)}`).join(" ");
    const txtRot = (x, y) => (rot90 ? ` transform="rotate(-90 ${f(x)} ${f(y)})"` : "");

    const selLd = this._getSelectedLdPrefix();
    const selSimpleId = this._getSelectedSimpleId();
    const showBeams = this._globalPrefs.showBeams !== false;

    let defsSvg = `<defs><style>@keyframes pulseGlow { 0%, 100% { opacity: 0.6; } 50% { opacity: 0.16; } } .pulse-ring { animation: pulseGlow 1.7s ease-in-out infinite; }</style></defs>`;
    defsSvg += `<rect x="${vc.vb.x - 2000}" y="${vc.vb.y - 2000}" width="${vc.vb.w + 4000}" height="${vc.vb.h + 4000}" fill="#0b1120" />`;

    let bgSvg = "";
    if (isMap) {
      const cbg = vc.customBg;
      if (cbg) {
        bgSvg += `<g opacity="${cbg.opacity}"><rect x="${vc.vb.x - 2000}" y="${vc.vb.y - 2000}" width="${vc.vb.w + 4000}" height="${vc.vb.h + 4000}" fill="${escHtml(cbg.bgColor)}" /><image x="${cbg.x}" y="${cbg.y}" width="${cbg.w}" height="${cbg.h}" href="${escHtml(cbg.url)}" preserveAspectRatio="none" /></g>`;
      } else if (vc.isStandalone) {
        const imgInfo = this._imgCache[vc.map.pictureUrl];
        const picUrl = escHtml(vc.map.pictureUrl);
        const bgCol = safeColor(this._config?.background_bg, "#0b1120");
        const bgOp = typeof this._config?.background_opacity === "number" ? clamp(this._config.background_opacity, 0.2, 1) : this._globalPrefs.mapOpacity;
        bgSvg += `<rect x="${vc.vb.x - 2000}" y="${vc.vb.y - 2000}" width="${vc.vb.w + 4000}" height="${vc.vb.h + 4000}" fill="${escHtml(bgCol)}" />`;
        if (!imgInfo || !imgInfo.error) {
          bgSvg += `<image x="0" y="0" width="${vc.natW}" height="${vc.natH}" href="${picUrl}" preserveAspectRatio="none" opacity="${bgOp}" />`;
        }
      } else {
        const imgInfo = this._imgCache[vc.map.pictureUrl];
        const picUrl = escHtml(vc.map.pictureUrl);
        if (imgInfo && !imgInfo.error) {
          bgSvg += `<image x="0" y="0" width="${vc.natW}" height="${vc.natH}" href="${picUrl}" preserveAspectRatio="none" opacity="${this._globalPrefs.mapOpacity}" />`;
        }
      }
      for (const r of vc.rooms || []) {
        const act = this._globalPrefs.zoomRoomId === r.id;
        const isEditRoom = this._showRoomMgr && r.source === "custom" && this._editingRoomId === r.id;
        const rMinY = cbg ? Math.max(r.minY, cbg.y) : r.minY;
        if (!cbg || act || r.source === "custom") {
          const strokeCol = isEditRoom ? "#38bdf8" : (act ? "rgba(56,189,248,0.65)" : (r.source === "custom" ? "rgba(56,189,248,0.35)" : "rgba(148,163,184,0.18)"));
          const fillCol = isEditRoom ? "rgba(56,189,248,0.14)" : "none";
          const dragAttr = isEditRoom ? ` data-drag="room-move" data-room-id="${escHtml(r.id)}" style="cursor:move;"` : ` class="pe0"`;
          bgSvg += `<rect x="${f(r.minX)}" y="${f(rMinY)}" width="${f(r.maxX - r.minX)}" height="${f(r.maxY - rMinY)}" fill="${fillCol}" stroke="${strokeCol}" stroke-width="${su * (isEditRoom ? 1.5 : 0.8)}" stroke-dasharray="${su * 3} ${su * 2}"${dragAttr} />`;
        }
        if (!cbg || !cbg.hideRoomLabels || r.source === "custom") {
          const lx = r.cx;
          const ly = rMinY + fSz * 1.2;
          bgSvg += `<text x="${f(lx)}" y="${f(ly)}"${txtRot(lx, ly)} fill="rgba(226,232,240,0.75)" font-size="${f(fSz * 0.9)}" font-weight="600" text-anchor="middle" dominant-baseline="middle" class="pe0" style="paint-order:stroke;stroke:#0b1120;stroke-width:${su * 2}px;">${escHtml(r.name)}</text>`;
        }
        if (isEditRoom) {
          for (const [cn, cx, cy] of [["tl", r.minX, rMinY], ["tr", r.maxX, rMinY], ["bl", r.minX, r.maxY], ["br", r.maxX, r.maxY]]) {
            bgSvg += `<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(hR)}" fill="#38bdf8" stroke="#ffffff" stroke-width="${su}" data-drag="room-corner" data-room-id="${escHtml(r.id)}" data-corner="${cn}" style="cursor:nwse-resize;" />`;
          }
        }
      }
    } else {
      const refLd = selLd || this._sensorOrder[0] || null;
      const b = refLd ? this._sensors[refLd].bounds : { xMin: -4860, xMax: 4860, yMin: 0, yMax: 7560 };
      for (let gx = -4000; gx <= 4000; gx += 1000) {
        const p1 = this._localToSvg(gx, b.yMin, refLd, vc);
        const p2 = this._localToSvg(gx, b.yMax, refLd, vc);
        bgSvg += `<line x1="${p1.x}" y1="${p1.y}" x2="${p2.x}" y2="${p2.y}" stroke="rgba(148,163,184,0.14)" stroke-width="18" />`;
      }
      for (let gy = 0; gy <= 7000; gy += 1000) {
        const p1 = this._localToSvg(b.xMin, gy, refLd, vc);
        const p2 = this._localToSvg(b.xMax, gy, refLd, vc);
        bgSvg += `<line x1="${p1.x}" y1="${p1.y}" x2="${p2.x}" y2="${p2.y}" stroke="rgba(148,163,184,0.14)" stroke-width="18" />`;
      }
    }

    let simpleBeamsSvg = "";
    let simplePinsSvg = "";
    if (isMap) {
      const bh = Math.max(7.2, minDim * 0.012);
      for (const eid of this._simpleOrder) {
        const info = this._simpleSensors[eid];
        const pref = this._simplePrefs[eid];
        if (!pref || !pref.visible) continue;
        const safeId = eid.replace(/[^a-zA-Z0-9_-]/g, "_");
        const isSel = eid === selSimpleId;
        const isOn = info.state === "on";
        const isOff = info.state === "off";
        const isUn = !isOn && !isOff;
        const accent = info.kind === "motion" ? "#f59e0b" : "#22c55e";
        const beamCol = isUn ? "#64748b" : accent;
        const fillCol = isOn ? accent : (isOff ? "#334155" : "#475569");
        const borderCol = isSel ? "#ffffff" : beamCol;
        const rPx = (pref.rangeMm || 0) * scale;
        const fillOp = isOn ? "0.28" : (isOff ? "0.07" : "0.05");
        const strokeOp = isOn ? "0.85" : (isOff ? "0.28" : "0.22");
        const dashAttr = isUn ? ` stroke-dasharray="${su * 2} ${su * 2}"` : "";

        const isCircle = pref.shape === "circle" || (pref.fovDeg || 100) >= 355;
        if (showBeams && rPx > 2) {
          if (isCircle) {
            simpleBeamsSvg += `<circle id="simple-beam-${safeId}" cx="${pref.mapX}" cy="${pref.mapY}" r="${f(rPx)}" fill="${beamCol}" fill-opacity="${fillOp}" stroke="${beamCol}" stroke-opacity="${strokeOp}" stroke-width="${isSel ? su * 1.4 : su * 0.9}"${dashAttr} class="pe0" />`;
          } else {
            const bPts = _buildBeamPoints(pref.mapX, pref.mapY, pref.angleDeg, pref.fovDeg, rPx);
            simpleBeamsSvg += `<polygon id="simple-beam-${safeId}" points="${bPts}" fill="${beamCol}" fill-opacity="${fillOp}" stroke="${beamCol}" stroke-opacity="${strokeOp}" stroke-width="${isSel ? su * 1.4 : su * 0.9}"${dashAttr} class="pe0" />`;
          }
        }

        const dragAttr = isSel ? ` data-drag="simple-move" data-simple-id="${escHtml(eid)}" style="cursor:move;"` : ` class="pe0"`;
        simplePinsSvg += `<g id="simple-grp-${safeId}" transform="translate(${pref.mapX}, ${pref.mapY})"${dragAttr}>`;
        if (isSel) simplePinsSvg += `<circle cx="0" cy="0" r="${f(bh * 2.1)}" fill="transparent" />`;
        if (isOn) {
          simplePinsSvg += `<circle class="pulse-ring" cx="0" cy="0" r="${f(bh * 1.9)}" fill="none" stroke="${accent}" stroke-width="${su * 1.5}" />`;
        }
        simplePinsSvg += `<rect x="${f(-bh)}" y="${f(-bh)}" width="${f(bh * 2)}" height="${f(bh * 2)}" rx="${f(bh * 0.38)}" transform="rotate(45)" fill="${fillCol}" stroke="${borderCol}" stroke-width="${isSel ? su * 1.8 : su * 1.1}"${dashAttr} />`;
        simplePinsSvg += `<g${rot90 ? ` transform="rotate(-90)"` : ""}>`;
        simplePinsSvg += `<text x="0" y="0" fill="#f8fafc" font-size="${f(bh * 1.15)}" font-weight="800" text-anchor="middle" dominant-baseline="middle" class="pe0">${info.kind === "motion" ? this._t("pin_motion_glyph") : "P"}</text>`;
        if (pref.label) {
          simplePinsSvg += `<text x="0" y="${f(bh * 2.05)}" fill="${isOn ? accent : "#cbd5e1"}" font-size="${f(fSz * 0.72)}" font-weight="600" text-anchor="middle" class="pe0" style="paint-order:stroke;stroke:#0b1120;stroke-width:${su * 1.9}px;">${escHtml(pref.label)}</text>`;
        }
        simplePinsSvg += `</g></g>`;

        if (isSel && showBeams && pref.shape !== "circle") {
          const hLen = Math.max(24, rPx * 0.55);
          const rad = ((pref.angleDeg || 0) * Math.PI) / 180;
          const hx = pref.mapX + Math.sin(rad) * hLen;
          const hy = pref.mapY - Math.cos(rad) * hLen;
          simplePinsSvg += `<g id="simple-rot-${safeId}">`;
          simplePinsSvg += `<line class="srot-line" x1="${pref.mapX}" y1="${pref.mapY}" x2="${f(hx)}" y2="${f(hy)}" stroke="${accent}" stroke-width="${su * 1.3}" stroke-dasharray="${su * 2.5} ${su * 1.5}" />`;
          simplePinsSvg += `<circle class="srot-handle" cx="${f(hx)}" cy="${f(hy)}" r="${f(hR * 1.15)}" fill="${accent}" stroke="#ffffff" stroke-width="${su}" data-drag="simple-rotate" data-simple-id="${escHtml(eid)}" style="cursor:grab;" />`;
          simplePinsSvg += `</g>`;
        }
      }
    }

    let zonesAndFovSvg = "";
    let targetsSvg = "";
    let ldPinsSvg = "";
    const pe = `class="pe0"`;
    const ordered = this._sensorOrder.slice().sort((a, b) => (a === selLd ? 1 : b === selLd ? -1 : 0));

    for (const prefix of ordered) {
      const isSel = prefix === selLd;
      if (!isMap && !isSel) continue;
      const s = this._sensors[prefix];
      const draft = this._sensorStates[prefix];
      if (isMap && draft.visible === false) continue;
      const targets = this._getActiveTargets(prefix, isSel);

      const online = this._isSensorOnline(prefix);
      const haPres = this._hass?.states[`binary_sensor.${prefix}_presence`]?.state === "on";
      if (showBeams) {
        zonesAndFovSvg += `<polygon id="fov-${prefix}" points="${this._fovPts(prefix, vc, 6000, 10, true)}" fill="${isSel || haPres ? "rgba(56,189,248,0.12)" : "rgba(56,189,248,0.05)"}" stroke="${isSel ? "rgba(56,189,248,0.55)" : "rgba(56,189,248,0.22)"}" stroke-width="${su * 0.8}" ${pe} />`;
      }

      if (showBeams && isSel) {
        for (const rMm of [2000, 4000, 6000]) {
          zonesAndFovSvg += `<polyline id="ring-${prefix}-${rMm}" points="${this._fovPts(prefix, vc, rMm, 6, false)}" fill="none" stroke="rgba(56,189,248,0.25)" stroke-width="${su * 0.6}" stroke-dasharray="${su * 3} ${su * 2}" ${pe} />`;
        }
      }

      const ztState = s.zoneTypeEntityId ? (this._hass?.states?.[s.zoneTypeEntityId]?.state || "") : "";
      const isDeadzone = /filter|exclus|dead|interfer/i.test(ztState);
      for (const idx of s.zoneIndices) {
        const z = draft.zones[idx];
        if (isZoneEmpty(z)) continue;
        const { pts, ctr: center } = this._zoneSvgCorners(z, prefix, vc);
        const cNum = z.counterEntityId ? parseFloat(this._hass?.states?.[z.counterEntityId]?.state) : 0;
        const hit = !isDeadzone && (targets.some((t) => this._pointInZone(t.lx, t.ly, z)) || (Number.isFinite(cNum) && cNum > 0));
        const zoneSel = isSel && idx === this._selectedZoneIdx;
        const zFill = isDeadzone ? "#ef4444" : z.color;
        const zStroke = isDeadzone ? "#ef4444" : z.color;
        const fillOp = isDeadzone ? (zoneSel ? "0.24" : "0.14") : (isSel ? (hit ? "0.34" : zoneSel ? "0.24" : "0.15") : (hit ? "0.28" : "0.12"));
        const strokeW = isSel ? (zoneSel ? su * 1.9 : su * 1.2) : su;
        const zDash = isDeadzone ? ` stroke-dasharray="${su * 4} ${su * 2.5}"` : "";
        const zoneInt = isSel ? `data-drag="zone-move" data-zone="${idx}" style="cursor:move;"` : pe;

        zonesAndFovSvg += `<polygon id="zone-poly-${prefix}-${idx}" points="${p2s(pts)}" fill="${zFill}" fill-opacity="${fillOp}" stroke="${zStroke}" stroke-width="${strokeW}"${zDash} ${zoneInt} />`;
        zonesAndFovSvg += `<text id="zone-lbl-${prefix}-${idx}" x="${f(center.x)}" y="${f(center.y)}"${txtRot(center.x, center.y)} fill="#f8fafc" font-size="${f(isSel ? fSz : fSz * 0.85)}" font-weight="700" text-anchor="middle" dominant-baseline="middle" ${pe} style="paint-order:stroke;stroke:#0f172a;stroke-width:${su * 2.1}px;">${isDeadzone ? "🚫 " : ""}${escHtml(z.name)}${hit ? " ●" : ""}</text>`;

        if (zoneSel) {
          for (const [i, k] of ["bl", "br", "tr", "tl"].entries()) {
            zonesAndFovSvg += `<circle id="corner-${prefix}-${idx}-${k}" cx="${f(pts[i].x)}" cy="${f(pts[i].y)}" r="${f(hR)}" fill="#ffffff" stroke="${z.color}" stroke-width="${su * 1.3}" data-drag="zone-corner" data-zone="${idx}" data-corner="${k}" style="cursor:pointer;" />`;
          }
        }
      }

      for (const t of targets) {
        const pt = this._localToSvg(t.lx, t.ly, prefix, vc);
        const col = t.demo ? "#facc15" : "#22c55e";
        targetsSvg += `<circle id="target-ring-${prefix}-${t.id}" class="pulse-ring" cx="${f(pt.x)}" cy="${f(pt.y)}" r="${f(tR * 1.85)}" fill="none" stroke="${col}" stroke-width="${su * 1.2}" />`;
        targetsSvg += `<circle id="target-${prefix}-${t.id}" cx="${f(pt.x)}" cy="${f(pt.y)}" r="${f(tR)}" fill="${col}" stroke="#0f172a" stroke-width="${su}" ${t.demo && isSel ? `data-drag="demo-target" data-target="${t.id}" style="cursor:grab;"` : pe} />`;
        const tly = pt.y - tR * 1.4;
        targetsSvg += `<text id="target-lbl-${prefix}-${t.id}" x="${f(pt.x)}" y="${f(tly)}"${txtRot(pt.x, tly)} fill="${col}" font-size="${f(fSz * 0.85)}" font-weight="700" text-anchor="middle" ${pe}>${t.demo ? `Demo ${t.id}` : `T${t.id}`}</text>`;
      }

      const pinPt = this._localToSvg(0, 0, prefix, vc);
      const rotPt = this._localToSvg(0, 1400, prefix, vc);
      const pinColor = isSel ? "#38bdf8" : (haPres ? "#22c55e" : "#64748b");
      if (isMap) {
        ldPinsSvg += `<g id="pin-${prefix}">`;
        if (haPres) {
          ldPinsSvg += `<circle class="pulse-ring" cx="${f(pinPt.x)}" cy="${f(pinPt.y)}" r="${f(pR * 1.9)}" fill="none" stroke="#22c55e" stroke-width="${su * 1.4}" />`;
        }
        if (isSel) {
          ldPinsSvg += `<line class="rot-line" x1="${f(pinPt.x)}" y1="${f(pinPt.y)}" x2="${f(rotPt.x)}" y2="${f(rotPt.y)}" stroke="#38bdf8" stroke-width="${su * 1.3}" stroke-dasharray="${su * 2.5} ${su * 1.5}" />`;
          ldPinsSvg += `<circle class="rot-handle" cx="${f(rotPt.x)}" cy="${f(rotPt.y)}" r="${f(hR * 1.15)}" fill="#0ea5e9" stroke="#ffffff" stroke-width="${su}" data-drag="sensor-rotate" style="cursor:grab;" />`;
        }
        const pinDrag = isSel ? `data-drag="sensor-move" data-sensor="${prefix}" style="cursor:move;"` : pe;
        ldPinsSvg += `<circle class="pin-body" cx="${f(pinPt.x)}" cy="${f(pinPt.y)}" r="${f(pR)}" fill="${pinColor}" stroke="${isSel ? "#ffffff" : "#0f172a"}" stroke-width="${su * 1.4}" ${pinDrag} />`;
        const ply = pinPt.y - pR * 1.55;
        const ldMapLabel = typeof draft.mapLabel === "string" ? draft.mapLabel : s.label;
        const ldPinText = ldMapLabel ? `${ldMapLabel}${online ? "" : " (off)"}` : (online ? "" : "(off)");
        if (ldPinText) {
          ldPinsSvg += `<text class="pin-label" x="${f(pinPt.x)}" y="${f(ply)}"${txtRot(pinPt.x, ply)} fill="#f8fafc" font-size="${f(fSz * 0.85)}" font-weight="700" text-anchor="middle" style="paint-order:stroke;stroke:#0f172a;stroke-width:${su * 2}px;">${escHtml(ldPinText)}</text>`;
        }
        ldPinsSvg += `</g>`;
      } else {
        ldPinsSvg += `<circle cx="${f(pinPt.x)}" cy="${f(pinPt.y)}" r="${pR}" fill="#38bdf8" stroke="#0f172a" stroke-width="${su}" />`;
      }
    }

    let calSvg = "";
    if (isMap && this._calMode) {
      const { p1, p2 } = this._calMode;
      if (p1 && p2) {
        const pxDist = Math.round(Math.hypot(p2.x - p1.x, p2.y - p1.y));
        const mx = (p1.x + p2.x) / 2;
        const my = (p1.y + p2.y) / 2;
        calSvg += `<line id="cal-line" x1="${f(p1.x)}" y1="${f(p1.y)}" x2="${f(p2.x)}" y2="${f(p2.y)}" stroke="#f59e0b" stroke-width="${su * 2}" stroke-dasharray="${su * 4} ${su * 2.5}" class="pe0" />`;
        calSvg += `<text x="${f(mx)}" y="${f(my - fSz * 0.7)}"${txtRot(mx, my - fSz * 0.7)} fill="#fde68a" font-size="${f(fSz * 0.9)}" font-weight="700" text-anchor="middle" class="pe0" style="paint-order:stroke;stroke:#0b1120;stroke-width:${su * 2.5}px;">${pxDist} px</text>`;
      }
      if (p1) calSvg += `<circle id="cal-p1" cx="${f(p1.x)}" cy="${f(p1.y)}" r="${f(hR * 1.15)}" fill="#f59e0b" stroke="#ffffff" stroke-width="${su * 1.3}" class="pe0" />`;
      if (p2) calSvg += `<circle id="cal-p2" cx="${f(p2.x)}" cy="${f(p2.y)}" r="${f(hR * 1.15)}" fill="#f59e0b" stroke="#ffffff" stroke-width="${su * 1.3}" class="pe0" />`;
    }

    const wgTransform = rot90 ? ` transform="rotate(90 ${f(vc.rotCx)} ${f(vc.rotCy)})"` : "";
    return `${defsSvg}<g id="world-group"${wgTransform}>${bgSvg}${simpleBeamsSvg}${zonesAndFovSvg}${targetsSvg}${simplePinsSvg}${ldPinsSvg}${calSvg}</g>`;
  }

  _toggleSidebar() {
    this._sidebarHidden = !this._sidebarHidden;
    this._globalPrefs.sidebarHidden = this._sidebarHidden;
    this._saveGlobalPrefs();
    this._render(true);
  }

  _render(force) {
    if (!this.shadowRoot) return;
    this._pendingHassRender = false;
    try {
      const title = this._config.title || this._t("default_title");
      if (!this._sensorOrder.length && !this._simpleOrder.length) {
        this.shadowRoot.innerHTML = `<style>ha-card{padding:16px;background:var(--card-background-color,#111827);color:var(--primary-text-color,#e5e7eb);font-family:system-ui,sans-serif;}</style><ha-card><h2 style="margin:0 0 8px 0;">${escHtml(title)}</h2><div style="color:#94a3b8;">${escHtml(this._t("empty_sensors"))}</div></ha-card>`;
        return;
      }

      const selKey = this._getSelectedKey();
      const selLd = this._getSelectedLdPrefix();
      const selSimpleId = this._getSelectedSimpleId();
      const s = selLd ? this._sensors[selLd] : null;
      const draft = selLd ? this._sensorStates[selLd] : null;
      if (s && !s.zones[this._selectedZoneIdx]) {
        this._selectedZoneIdx = s.zoneIndices[0] || 1;
      }
      const az = s && draft ? draft.zones[this._selectedZoneIdx] : null;
      const online = selLd ? this._isSensorOnline(selLd) : false;

      const viewCfg = this._getViewConfig();
      const hasMap = this._mapOrder.length > 0;
      const curMap = this._activeMapId ? this._maps[this._activeMapId] : null;
      const targets = selLd ? this._getActiveTargets(selLd) : [];
      const anyTargetPresence = targets.length > 0;
      const haPresence = selLd ? this._hass?.states[`binary_sensor.${selLd}_presence`]?.state : null;
      const timeoutState = s?.timeoutEntityId ? this._hass?.states[s.timeoutEntityId]?.state : null;
      const btState = s?.bluetoothEntityId ? this._hass?.states[s.bluetoothEntityId]?.state : null;

      const haZones = selLd && this._hass?.states ? this._readHaZones(selLd, this._hass.states) : {};
      const dirty = Boolean(s && draft && s.zoneIndices.some((idx) => {
        const ha = haZones[idx];
        if (!ha) return false;
        const d = normalizeRect(draft.zones[idx]);
        return ha.x1 !== d.x1 || ha.y1 !== d.y1 || ha.x2 !== d.x2 || ha.y2 !== d.y2;
      }));

      const activeSimpleCount = this._simpleOrder.filter((eid) => this._simpleSensors[eid]?.state === "on").length;
      const activeLdCount = this._sensorOrder.filter((p) => this._hass?.states[`binary_sensor.${p}_presence`]?.state === "on").length;
      const totalActiveCount = activeSimpleCount + activeLdCount;
      const totalCount = this._simpleOrder.length + this._sensorOrder.length;
      const mapVisibleSimple = this._simpleOrder.filter((eid) => Boolean(this._simplePrefs[eid]?.visible));
      const mapVisibleLd = this._sensorOrder.filter((p) => this._sensorStates[p]?.visible !== false);
      const mapActiveCount = mapVisibleSimple.filter((eid) => this._simpleSensors[eid]?.state === "on").length
        + mapVisibleLd.filter((p) => this._hass?.states[`binary_sensor.${p}_presence`]?.state === "on").length;
      const mapTotalCount = mapVisibleSimple.length + mapVisibleLd.length;

      const selSimple = selSimpleId ? this._simpleSensors[selSimpleId] : null;
      const selSimplePref = selSimpleId ? this._simplePrefs[selSimpleId] : null;

      const counterChoices = s ? [
        { id: "", label: this._t("counter_none") },
        ...s.counterEntityIds.map((id) => ({ id, label: `${niceCounterName(id, selLd)} (${id})` })),
      ] : [];
      if (s && this._hass?.states) {
        for (const [eid, st] of Object.entries(this._hass.states)) {
          if (eid.startsWith("sensor.") && eid.endsWith("_target_count") && !s.counterEntityIds.includes(eid)) {
            counterChoices.push({ id: eid, label: `${st.attributes?.friendly_name || eid} (${eid})` });
          }
        }
      }

      const svgInner = this._buildSvgContent(viewCfg);

      let placeLabel = "";
      if (this._placeMode) {
        placeLabel = this._placeMode.type === "ld2450"
          ? (this._sensors[this._placeMode.id]?.label || this._placeMode.id)
          : (this._simpleSensors[this._placeMode.id]?.defaultLabel || this._placeMode.id);
      }

      const visibleSimpleList = this._simpleOrder.filter((eid) => {
        const info = this._simpleSensors[eid];
        const pref = this._simplePrefs[eid];
        if (this._overviewFilter === "on") return info.state === "on";
        if (this._overviewFilter === "map") return Boolean(pref?.visible);
        return true;
      });

      const prevList = this.shadowRoot.querySelector(".simple-list");
      if (prevList && prevList.scrollTop > 0) this._overviewScrollTop = prevList.scrollTop;

      this.shadowRoot.innerHTML = `${CARD_STYLES}
        <ha-card>
          <div class="header">
            <div class="title-row">
              <svg class="card-logo" viewBox="0 0 64 64" aria-hidden="true"><rect x="2" y="2" width="60" height="60" rx="14" fill="#0b1929" stroke="#1e3a5f" stroke-width="2"/><circle cx="32" cy="34" r="17" fill="none" stroke="#0891b2" stroke-width="1.5" opacity="0.7"/><circle cx="32" cy="34" r="12" fill="none" stroke="#06b6d4" stroke-width="1.5" stroke-dasharray="3 2.5" opacity="0.8"/><circle cx="32" cy="34" r="6" fill="none" stroke="#22d3ee" stroke-width="1.8"/><path d="M13 28 L32 13 L51 28 M18 24 V50 H46 V24 M18 34 H26 M38 34 H46 M32 40 V50" fill="none" stroke="#f8fafc" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="32" cy="34" r="2.6" fill="#ffffff" stroke="#06b6d4" stroke-width="1.6"/><circle cx="32" cy="13" r="2.2" fill="#00e5ff"/><circle cx="18" cy="50" r="2.2" fill="#00e5ff"/><circle cx="46" cy="50" r="2.2" fill="#00e5ff"/></svg>
              <h2 class="title">${escHtml(title)}</h2>
              <span class="badge badge-simple">${escHtml(this._t("badge_active", { active: mapActiveCount, total: mapTotalCount }))}</span>
              ${s ? `<span class="badge ${online ? "badge-online" : "badge-offline"}">${escHtml(online ? this._t("badge_online") : this._t("badge_offline"))}</span>` : ""}
              ${dirty ? `<span class="badge badge-dirty">${escHtml(this._t("badge_dirty"))}</span>` : ""}
            </div>
            <button id="btn-toggle-sidebar" class="sh0" title="${escHtml(this._t("sidebar_toggle_title"))}">${escHtml(this._sidebarHidden ? this._t("sidebar_show") : this._t("sidebar_hide"))}</button>
          </div>

          ${this._statusMsg ? `<div id="status-toast" class="toast ${this._statusMsg.isError ? "err" : ""}">${escHtml(this._statusMsg.text)}</div>` : ""}

          <div class="layout${this._sidebarHidden ? " no-sidebar" : ""}">
            <div class="canvas-panel">
              <div class="subbar">
                ${hasMap ? `
                  <button id="btn-toggle-orient" class="${viewCfg.rotate90 ? "active" : ""}">${escHtml(viewCfg.rotate90 ? this._t("orient_portrait") : this._t("orient_landscape"))}</button>
                  <button id="btn-toggle-beams" class="${this._globalPrefs.showBeams ? "active" : ""}">${escHtml(this._globalPrefs.showBeams ? this._t("beams_on") : this._t("beams_off"))}</button>
                  <button id="btn-zoom-in" title="${escHtml(this._t("zoom_in"))}">＋</button>
                  <button id="btn-zoom-out" title="${escHtml(this._t("zoom_out"))}">－</button>
                  <button id="btn-zoom-reset" title="${escHtml(this._t("zoom_reset"))}">100%</button>
                  ${viewCfg.canCalibrate ? `<button id="btn-calibrate" class="${this._calMode ? "active" : ""}">${escHtml(this._t("cal_btn"))}</button>` : ""}
                  ${this._mapOrder.length > 1 ? `
                    <select id="sel-map" style="flex:1 1 140px;min-width:0;max-width:100%;">${this._mapOrder.map((mid) => `<option value="${escHtml(mid)}" ${mid === this._activeMapId ? "selected" : ""}>${escHtml(this._maps[mid].friendlyName)}</option>`).join("")}</select>
                  ` : ""}
                ` : `<span id="map-fallback-hint" style="font-size:0.78rem;color:${this._mapConfigWarning ? "var(--warning-color,#d97706)" : "var(--secondary-text-color,#94a3b8)"};">${escHtml(this._mapConfigWarning ? this._t(this._mapConfigWarning.key, { entityId: this._mapConfigWarning.entityId }) : this._t("no_map_hint"))}</span>`}
              </div>

              ${(viewCfg.rooms || []).length > 0 ? `
                <div class="room-bar">
                  <button class="room-btn ${this._globalPrefs.zoomRoomId === "all" ? "active" : ""}" data-room="all">${escHtml(this._t("all_rooms"))}</button>
                  ${viewCfg.rooms.map((r) => `<button class="room-btn ${this._globalPrefs.zoomRoomId === r.id ? "active" : ""}" data-room="${escHtml(r.id)}">${escHtml(r.name)}</button>`).join("")}
                </div>
              ` : ""}

              ${viewCfg.isUncalibrated && !this._calMode && !this._placeMode ? `
                <div id="uncal-banner" class="uncal-banner">
                  <span>${escHtml(this._t("map_uncal_hint"))}</span>
                  <button id="btn-cal-quick" class="active sh0">${escHtml(this._t("cal_btn"))}</button>
                </div>
              ` : ""}

              ${this._calMode && viewCfg.mode === "map" ? (() => {
                const { p1, p2 } = this._calMode;
                if (!p1) {
                  return `<div id="cal-banner" class="place-banner">
                    <span>${escHtml(this._t("cal_step1"))}</span>
                    ${this._globalPrefs.floorplanCal ? `<button id="btn-cal-reset" class="warn">${escHtml(this._t("cal_reset"))}</button>` : ""}
                    <button id="btn-cal-cancel">${escHtml(this._t("cancel"))}</button>
                  </div>`;
                }
                if (!p2) {
                  return `<div id="cal-banner" class="place-banner">
                    <span>${escHtml(this._t("cal_step2"))}</span>
                    <button id="btn-cal-cancel">${escHtml(this._t("cancel"))}</button>
                  </div>`;
                }
                const pxDist = Math.round(Math.hypot(p2.x - p1.x, p2.y - p1.y));
                return `<div id="cal-banner" class="place-banner" style="flex-wrap:wrap;">
                  <span>${escHtml(this._t("cal_step3", { px: pxDist }))}</span>
                  <div class="rf">
                    <input id="inp-cal-dist" type="text" inputmode="decimal" style="width:76px;" placeholder="${escHtml(this._t("cal_dist_ph"))}" value="${escHtml(this._calMode.distVal || "")}" />
                    <select id="sel-cal-unit" style="width:auto;"><option value="m" ${this._calMode.unit !== "cm" ? "selected" : ""}>m</option><option value="cm" ${this._calMode.unit === "cm" ? "selected" : ""}>cm</option></select>
                    <button id="btn-cal-apply" class="primary">${escHtml(this._t("cal_apply"))}</button>
                    <button id="btn-cal-repick">${escHtml(this._t("cal_repick"))}</button>
                    <button id="btn-cal-cancel">${escHtml(this._t("cancel"))}</button>
                  </div>
                </div>`;
              })() : ""}

              ${this._placeMode && viewCfg.mode === "map" ? `
                <div class="place-banner">
                  <span>${escHtml(this._t("place_banner_pre"))} <strong>${escHtml(placeLabel)}</strong> ${escHtml(this._t("place_banner_post"))}</span>
                  <button id="btn-cancel-place">${escHtml(this._t("cancel"))}</button>
                </div>
              ` : ""}

              <svg id="floor-svg" class="${this._placeMode || this._calMode ? "placing" : ""}" viewBox="${viewCfg.viewBox}" preserveAspectRatio="xMidYMid meet" style="aspect-ratio:${viewCfg.baseVb.w.toFixed(1)}/${viewCfg.baseVb.h.toFixed(1)};">
                ${svgInner}
              </svg>

              <div class="hint">
                <span>${escHtml(this._selected
                  ? (selLd ? this._t("hint_ld") : this._t("hint_simple"))
                  : this._t("hint_view"))}</span>
                <span>${s ? `Radar: ${escHtml(this._demoMode ? (anyTargetPresence ? this._t("radar_demo_hit") : this._t("radar_demo")) : (haPresence || "off"))}` : (this._config?.background_image && this._imgCache[this._config.background_image]?.error ? escHtml(this._t("img_error", { url: this._config.background_image })) : "")}</span>
              </div>
            </div>

            ${this._sidebarHidden ? "" : `<div class="sidebar">
              ${s ? this._renderLdSidebar(s, draft, az, viewCfg, targets, counterChoices, timeoutState, btState)
                : (selSimple && selSimplePref ? this._renderSimpleSidebar(selSimple, selSimplePref, viewCfg)
                  : this._renderOverviewSidebar(viewCfg, curMap, visibleSimpleList, totalCount, totalActiveCount))}
            </div>`}
          </div>
        </ha-card>`;

      const restoreScroll = () => {
        const l = this.shadowRoot?.querySelector(".simple-list");
        if (l && this._overviewScrollTop > 0) l.scrollTop = this._overviewScrollTop;
      };
      restoreScroll();
      if (typeof requestAnimationFrame === "function") requestAnimationFrame(restoreScroll);

      this._wireEvents();
    } catch (err) {
      this._renderError("render", err);
    }
  }

  _renderLdSidebar(s, draft, az, viewCfg, targets, counterChoices, timeoutState, btState) {
    const zt = s.zoneTypeEntityId ? this._hass?.states?.[s.zoneTypeEntityId] : null;
    const ztOpts = zt && Array.isArray(zt.attributes?.options) ? zt.attributes.options : [];
    const lblMap = { Disabled: this._t("zt_disabled"), Detection: this._t("zt_detection"), Filter: this._t("zt_filter") };
    return `
      <div class="box">
        <h3>${escHtml(this._t("edit_ld_title", { label: s.label }))}</h3>
        <div class="rf mb8">
          ${viewCfg.mode === "map" ? `<button id="btn-place-sel" class="${this._placeMode ? "active" : ""}">${escHtml(this._placeMode ? this._t("cancel") : this._t("place_btn"))}</button>` : ""}
          <button id="btn-demo" class="${this._demoMode ? "active" : ""}">${escHtml(this._demoMode ? this._t("demo_on") : this._t("demo_off"))}</button>
          <button id="btn-reload">${escHtml(this._t("load_btn"))}</button>
          <button id="btn-upload" class="primary">${escHtml(this._t("save_btn"))}</button>
          <button id="btn-ignore-sel" class="warn" title="${escHtml(this._t("ignore_title"))}">${escHtml(this._t("ignore_btn"))}</button>
          <button id="btn-back-view" class="mla">${escHtml(this._t("back_btn"))}</button>
        </div>
        <div class="field"><label>${escHtml(this._t("map_name_lbl"))}</label><input id="inp-ld-label" type="text" value="${escHtml(typeof draft.mapLabel === "string" ? draft.mapLabel : s.label)}" placeholder="${escHtml(this._t("map_name_ph"))}" /></div>
        ${viewCfg.mode === "map" ? `
          <div class="field">
            <label>${escHtml(this._t("beam_dir_lbl"))} <span id="val-angle">${roundInt(draft.mount.angleDeg)}°</span></label>
            <input id="inp-angle" type="range" min="0" max="359" step="1" value="${roundInt(draft.mount.angleDeg)}" />
          </div>
          <div class="rf">
            <button data-rot="-90">-90°</button><button data-rot="-15">-15°</button><button data-rot="15">+15°</button><button data-rot="90">+90°</button>
            <label class="fl mla"><input id="chk-mirror" type="checkbox" ${draft.mount.mirrorX ? "checked" : ""} /> ${escHtml(this._t("mirror_x"))}</label>
          </div>
        ` : ""}
        <div class="rf" style="margin-top:6px;">
          <label class="fl"><input id="chk-ld-sel-vis" type="checkbox" ${draft.visible !== false ? "checked" : ""} /> ${escHtml(this._t("show_on_map"))}</label>
        </div>
        <div class="m-id" style="margin-top:6px;">${escHtml(this._t("entity_lbl"))} <code>binary_sensor.${escHtml(s.prefix)}_presence</code></div>
      </div>

      <div class="box">
        <h3>${escHtml(this._t("zones_heading", { count: s.zoneIndices.length }))}</h3>
        <div class="zone-tabs">
          ${s.zoneIndices.map((idx) => {
            const z = draft.zones[idx];
            const hitCount = targets.filter((t) => this._pointInZone(t.lx, t.ly, z)).length;
            const cState = z.counterEntityId ? this._hass?.states?.[z.counterEntityId]?.state : null;
            const empty = isZoneEmpty(z);
            return `<button class="zone-tab ${idx === this._selectedZoneIdx ? "selected" : ""}" data-select-zone="${idx}">
              <span class="sr-l"><span class="dot" style="background:${escHtml(z.color)};"></span><span class="el" style="font-weight:600;">${idx}. ${escHtml(z.name)}</span></span>
              <span class="m7 nw">${empty ? escHtml(this._t("zone_inactive")) : `${z.x2 - z.x1}×${z.y2 - z.y1} mm`}${this._demoMode ? ` · ${hitCount}` : (cState && cState !== "unavailable" ? ` · ${cState}` : "")}</span>
            </button>`;
          }).join("")}
        </div>
        <div class="field"><label>${escHtml(this._t("zone_name_lbl"))}</label><input id="inp-zone-name" type="text" value="${escHtml(az.name)}" /></div>
        <div class="field"><label>${escHtml(this._t("counter_entity_lbl"))}</label><select id="sel-zone-counter">${counterChoices.map((c) => `<option value="${escHtml(c.id)}" ${c.id === az.counterEntityId ? "selected" : ""}>${escHtml(c.label)}</option>`).join("")}</select></div>
        <div class="field"><label>${escHtml(this._t("color_lbl"))}</label><div class="swatches">${ZONE_PALETTE.map((col) => `<button class="swatch ${az.color === col ? "active" : ""}" data-color="${col}" style="background:${col};"></button>`).join("")}</div></div>
        <div class="grid-2">
          <div class="field"><label>X1 (mm)</label><input id="inp-zone-x1" type="number" step="50" min="${s.bounds.xMin}" max="${s.bounds.xMax}" value="${az.x1}" /></div>
          <div class="field"><label>X2 (mm)</label><input id="inp-zone-x2" type="number" step="50" min="${s.bounds.xMin}" max="${s.bounds.xMax}" value="${az.x2}" /></div>
          <div class="field"><label>Y1 (mm)</label><input id="inp-zone-y1" type="number" step="50" min="${s.bounds.yMin}" max="${s.bounds.yMax}" value="${az.y1}" /></div>
          <div class="field"><label>Y2 (mm)</label><input id="inp-zone-y2" type="number" step="50" min="${s.bounds.yMin}" max="${s.bounds.yMax}" value="${az.y2}" /></div>
        </div>
        <div class="rf">
          <button id="btn-reset-zone">${escHtml(this._t("default_box_btn"))}</button>
          <button id="btn-clear-zone" class="warn">${escHtml(this._t("clear_zone_btn"))}</button>
        </div>
      </div>

      <div class="box">
        <h3>${escHtml(this._t("hardware_heading"))}</h3>
        ${zt ? `<div class="field"><label>${escHtml(this._t("zone_mode_lbl"))}</label><select id="sel-zone-type">${ztOpts.map((o) => `<option value="${escHtml(o)}" ${o === zt.state ? "selected" : ""}>${escHtml(lblMap[o] || o)}</option>`).join("")}</select></div>` : ""}
        <div class="rf">
          ${s.timeoutEntityId ? `<label class="fl" style="color:#94a3b8;">Timeout <input id="inp-timeout" type="number" min="0" max="3600" style="width:68px;" value="${timeoutState && timeoutState !== "unavailable" ? timeoutState : ""}" placeholder="off" /><button id="btn-timeout">${escHtml(this._t("set_btn"))}</button></label>` : ""}
          ${s.bluetoothEntityId ? `<button id="btn-bt">BT: ${btState || "off"}</button>` : ""}
          ${s.restartEntityId ? `<button id="btn-restart" class="warn">${escHtml(this._t("restart_ld_btn"))}</button>` : ""}
        </div>
      </div>`;
  }

  _renderSimpleSidebar(selSimple, selSimplePref, viewCfg) {
    const rMeta = this._getSimpleRangeMeta(selSimple.entityId);
    const ctrls = selSimple.controls || [];
    const kindLbl = selSimple.kind === "motion" ? this._t("kind_motion") : this._t("kind_presence");
    return `
      <div class="box">
        <h3>${escHtml(this._t("edit_sensor_title", { kind: kindLbl }))}</h3>
        <div class="rf mb8">
          ${viewCfg.mode === "map" ? `<button id="btn-place-sel" class="${this._placeMode ? "active" : ""}">${escHtml(this._placeMode ? this._t("cancel") : this._t("place_btn"))}</button>` : ""}
          <button id="btn-ignore-sel" class="warn" title="${escHtml(this._t("ignore_title"))}">${escHtml(this._t("ignore_btn"))}</button>
          <button id="btn-back-view" class="mla">${escHtml(this._t("back_overview_btn"))}</button>
        </div>
        <div class="field"><label>${escHtml(this._t("map_name_lbl"))}</label><input id="inp-simple-label" type="text" value="${escHtml(selSimplePref.label)}" placeholder="${escHtml(this._t("map_name_ph"))}" /></div>
        <div class="field">
          <label>${escHtml(this._t("map_shape_lbl"))}</label>
          <div style="display:flex;gap:6px;">
            <button data-sshape="beam" class="${selSimplePref.shape !== "circle" ? "active" : ""}" style="flex:1;">${escHtml(this._t("shape_beam"))}</button>
            <button data-sshape="circle" class="${selSimplePref.shape === "circle" ? "active" : ""}" style="flex:1;">${escHtml(this._t("shape_circle"))}</button>
          </div>
        </div>
        ${selSimplePref.shape !== "circle" ? `
          <div class="field">
            <label>${escHtml(this._t("beam_dir_lbl"))} <span id="val-simple-angle">${roundInt(selSimplePref.angleDeg)}°</span></label>
            <input id="inp-simple-angle" type="range" min="0" max="359" step="1" value="${roundInt(selSimplePref.angleDeg)}" />
          </div>
          <div class="rf mb8">
            <button data-srot="-90">-90°</button><button data-srot="-15">-15°</button><button data-srot="15">+15°</button><button data-srot="90">+90°</button>
          </div>
          <div class="field">
            <label>${escHtml(this._t("fov_lbl", { deg: roundInt(selSimplePref.fovDeg) }))}</label>
            <input id="inp-simple-fov" type="range" min="30" max="350" step="10" value="${roundInt(selSimplePref.fovDeg)}" />
          </div>
        ` : ""}
        <div class="field">
          <label>${escHtml(selSimplePref.shape === "circle" ? this._t("radius_circle_lbl") : this._t("range_beam_lbl"))}: ${roundInt(selSimplePref.rangeMm)} mm ${rMeta ? `<span style="color:#38bdf8;">(↔ ${escHtml(this._t("hardware_heading"))})</span>` : ""}</label>
          <input id="inp-simple-range" type="range" min="${rMeta ? rMeta.minMm : 0}" max="${rMeta ? rMeta.maxMm : 6000}" step="${rMeta ? rMeta.stepMm : 100}" value="${roundInt(selSimplePref.rangeMm)}" />
        </div>
        <div class="rf" style="margin-bottom:6px;">
          <label class="fl"><input id="chk-simple-sel-vis" type="checkbox" ${selSimplePref.visible ? "checked" : ""} /> ${escHtml(this._t("show_on_map"))}</label>
        </div>
        <div class="m-id"><code>${escHtml(selSimple.entityId)}</code> · <strong>${escHtml(selSimple.state)}</strong></div>
      </div>
      ${ctrls.length ? `
        <div class="box">
          <h3>${escHtml(this._t("dev_settings_heading", { count: ctrls.length }))}</h3>
          <div style="display:flex;flex-direction:column;gap:7px;">
            ${ctrls.map((c) => {
              const cur = this._hass?.states?.[c.entityId]?.state ?? c.state;
              if (c.domain === "switch") {
                const isOn = cur === "on";
                return `<div class="rf" style="justify-content:space-between;"><span class="m7 el">${escHtml(c.label)}</span><button data-dev-switch="${escHtml(c.entityId)}" class="${isOn ? "active" : ""} sh0">${escHtml(isOn ? this._t("sw_on") : (cur === "off" ? this._t("sw_off") : this._t("sw_toggle")))}</button></div>`;
              }
              if (c.domain === "select") {
                return `<div class="field" style="margin-bottom:2px;"><label>${escHtml(c.label)}</label><select data-dev-select="${escHtml(c.entityId)}">${c.options.map((o) => `<option value="${escHtml(o)}" ${o === cur ? "selected" : ""}>${escHtml(o)}</option>`).join("")}</select></div>`;
              }
              if (c.domain === "number") {
                const numVal = Number.isFinite(parseFloat(cur)) ? parseFloat(cur) : "";
                return `<div class="field" style="margin-bottom:2px;"><label>${escHtml(c.label)}${c.unit ? ` (${escHtml(c.unit)})` : ""}</label><div class="rf"><input type="number" data-dev-num="${escHtml(c.entityId)}" ${c.min !== null ? `min="${c.min}"` : ""} ${c.max !== null ? `max="${c.max}"` : ""} ${c.step !== null ? `step="${c.step}"` : ""} value="${numVal}" placeholder="${cur === "unknown" ? escHtml(this._t("unknown_val")) : ""}" style="flex:1;min-width:64px;" /><button data-dev-num-set="${escHtml(c.entityId)}" class="sh0">${escHtml(this._t("set_btn"))}</button></div></div>`;
              }
              return `<button data-dev-btn="${escHtml(c.entityId)}">${escHtml(c.label)}</button>`;
            }).join("")}
          </div>
        </div>
      ` : ""}`;
  }

  _renderRoomMgr(viewCfg, curMap) {
    const areas = this._getSuggestedAreas();
    const effRooms = viewCfg.rooms || [];
    const vacHiddenCount = (this._globalPrefs.hiddenRooms || []).length;
    const useVac = this._useVacuumRooms();
    return `
      <div id="room-mgr-panel" class="tr-box">
        ${curMap?.rooms?.length ? `
          <div class="rf mb8" style="justify-content:space-between;">
            <span class="m7">${escHtml(this._t("vac_rooms_lbl", { count: curMap.rooms.length }))}</span>
            <div class="rf">
              <button id="btn-vac-rooms-on" class="${useVac ? "active" : ""}">${escHtml(this._t("vac_import"))}</button>
              <button id="btn-vac-rooms-off" class="${!useVac ? "active" : ""}">${escHtml(this._t("vac_none"))}</button>
            </div>
          </div>
        ` : ""}
        <div class="field">
          <label>${escHtml(this._t("custom_room_lbl"))}</label>
          ${areas.length ? `<select id="sel-new-room-area" style="margin-bottom:4px;"><option value="">${escHtml(this._t("select_area_opt"))}</option>${areas.map((a) => `<option value="${escHtml(a.id)}">${a.fromSensor ? "★ " : ""}${escHtml(a.name)}</option>`).join("")}</select>` : ""}
          <div class="rf">
            <input id="inp-new-room-name" type="text" placeholder="${escHtml(this._t("room_name_ph"))}" style="flex:1;" />
            <button id="btn-add-room" class="primary sh0">${escHtml(this._t("add_room_btn"))}</button>
          </div>
        </div>
        ${effRooms.length ? `<div class="zone-tabs" style="max-height:140px;overflow-y:auto;margin:0;">${effRooms.map((r) => `
          <div class="simple-row" style="padding:4px 7px;">
            <span class="el m7" style="flex:1;">${r.source === "custom" ? "✏️ " : "🤖 "}${escHtml(r.name)}</span>
            ${r.source === "custom"
              ? `<button data-edit-room="${escHtml(r.id)}" class="${this._editingRoomId === r.id ? "active" : ""} sh0">${escHtml(this._t("map_room_btn"))}</button><button data-del-room="${escHtml(r.id)}" class="warn sh0">✕</button>`
              : `<button data-hide-room="${escHtml(r.id)}" class="warn sh0" title="${escHtml(this._t("hide_title"))}">✕</button>`}
          </div>`).join("")}</div>` : `<div class="m7">${escHtml(this._t("no_active_rooms"))}</div>`}
        ${vacHiddenCount > 0 ? `<button id="btn-restore-rooms" style="margin-top:6px;">${escHtml(this._t("restore_rooms_btn", { count: vacHiddenCount }))}</button>` : ""}
      </div>`;
  }

  _renderTransferPanel() {
    return `
      <div id="transfer-panel" class="tr-box">
        <div id="sync-status-box" class="simple-row mb8" style="padding:6px 8px;">
          <div class="mw0" style="flex:1;">
            <div class="sr-t">${escHtml(this._t("sync_lbl"))}</div>
            <div class="m7 el">${escHtml(this._getSyncStatusText())}</div>
          </div>
          <button id="btn-sync-now" class="sh0">${escHtml(this._t("sync_now_btn"))}</button>
        </div>
        <div class="field">
          <label>${escHtml(this._t("export_lbl"))}</label>
          <textarea id="txt-export" readonly rows="3" class="tr-ta">${escHtml(this._exportSettingsJson())}</textarea>
          <div class="rf" style="margin-top:4px;">
            <button id="btn-export-copy" class="primary">${escHtml(this._t("copy_btn"))}</button>
            <button id="btn-export-file">${escHtml(this._t("file_json_btn"))}</button>
          </div>
        </div>
        <div class="field" style="margin-top:8px;margin-bottom:0;">
          <label>${escHtml(this._t("import_lbl"))}</label>
          <textarea id="txt-import" rows="3" class="tr-ta" placeholder="${escHtml(this._t("import_ph"))}">${escHtml(this._importDraft || "")}</textarea>
          <div class="rf" style="margin-top:4px;">
            <button id="btn-import-apply" class="active">${escHtml(this._t("import_btn"))}</button>
            <button id="btn-import-file">${escHtml(this._t("load_file_btn"))}</button>
            <input id="inp-import-file" type="file" accept=".json,application/json" style="display:none;" />
            <button id="btn-transfer-close" class="mla">${escHtml(this._t("close_btn"))}</button>
          </div>
        </div>
      </div>`;
  }

  _renderOverviewSidebar(viewCfg, curMap, visibleSimpleList, totalCount, totalActiveCount) {
    return `
      <div class="box overview-box">
        <div class="rf mb8" style="justify-content:space-between;">
          <h3 style="margin:0;">${escHtml(this._t("overview_heading"))}</h3>
          <div class="rf">
            <button id="btn-toggle-rooms" class="${this._showRoomMgr ? "active" : ""} sh0">${escHtml(this._t("rooms_btn"))}</button>
            <button id="btn-toggle-transfer" class="${this._showTransfer ? "active" : ""} sh0">${escHtml(this._t("transfer_btn"))}</button>
          </div>
        </div>
        ${this._showRoomMgr ? this._renderRoomMgr(viewCfg, curMap) : ""}
        ${this._showTransfer ? this._renderTransferPanel() : ""}
        <div class="rf mb8">
          <button data-ofilter="all" class="${this._overviewFilter === "all" ? "active" : ""}">${escHtml(this._t("filter_all", { count: totalCount }))}</button>
          <button data-ofilter="on" class="${this._overviewFilter === "on" ? "active" : ""}">${escHtml(this._t("filter_on", { count: totalActiveCount }))}</button>
          <button data-ofilter="map" class="${this._overviewFilter === "map" ? "active" : ""}">${escHtml(this._t("filter_map"))}</button>
          ${(this._globalPrefs.ignoredEntities?.length || 0) > 0 ? `<button id="btn-restore-ignored" class="mla">${escHtml(this._t("ignored_btn", { count: this._globalPrefs.ignoredEntities.length }))}</button>` : ""}
        </div>
        <div class="simple-list">
          ${this._sensorOrder.filter((p) => {
            const on = this._hass?.states[`binary_sensor.${p}_presence`]?.state === "on";
            if (this._overviewFilter === "on") return on;
            if (this._overviewFilter === "map") return this._sensorStates[p]?.visible !== false;
            return true;
          }).map((p) => {
            const on = this._hass?.states[`binary_sensor.${p}_presence`]?.state === "on";
            const offl = !this._isSensorOnline(p);
            const ldDraft = this._sensorStates[p];
            const ldMapLbl = ldDraft && typeof ldDraft.mapLabel === "string" ? ldDraft.mapLabel : this._sensors[p].label;
            const ldVis = ldDraft?.visible !== false;
            return `<div class="simple-row">
              <div class="sr-l">
                <span class="dot" style="background:${on ? "#38bdf8" : (offl ? "#fbbf24" : "#64748b")};"></span>
                <div class="mw0">
                  <div class="el sr-t">${escHtml(this._sensors[p].label)} ${escHtml(this._t("zones_suffix"))}</div>
                  <div class="m-sub">${escHtml(on ? this._t("presence_detected") : (offl ? this._t("state_offline") : this._t("state_clear")))}${ldMapLbl !== this._sensors[p].label ? ` · ${escHtml(this._t("map_prefix"))} ${escHtml(ldMapLbl || this._t("no_text"))}` : ""}</div>
                  <div class="el sr-e">binary_sensor.${escHtml(p)}_presence</div>
                </div>
              </div>
              <label class="vis-lbl"><input type="checkbox" class="chk-ld-vis" data-ld-vis="${escHtml(p)}" ${ldVis ? "checked" : ""} /> ${escHtml(this._t("map_chk"))}</label>
              <button data-pick="ld2450:${escHtml(p)}" class="sh0">${escHtml(this._t("edit_btn"))}</button>
            </div>`;
          }).join("")}
          ${visibleSimpleList.map((eid) => {
            const info = this._simpleSensors[eid];
            const pref = this._simplePrefs[eid];
            const isOn = info.state === "on";
            const isOff = info.state === "off";
            const dotCol = isOn ? (info.kind === "motion" ? "#f59e0b" : "#22c55e") : (isOff ? "#64748b" : "#ef4444");
            const kindLbl = info.kind === "motion" ? this._t("kind_motion") : this._t("kind_presence");
            const stLbl = isOn ? this._t("state_active") : (isOff ? this._t("state_clear") : this._t("state_offline"));
            return `<div class="simple-row">
              <div class="sr-l">
                <span class="dot" style="background:${dotCol};"></span>
                <div class="mw0">
                  <div class="el sr-t">${escHtml(info.defaultLabel)}</div>
                  <div class="m-sub">${escHtml(kindLbl)} · ${escHtml(stLbl)}${pref.label !== info.defaultLabel ? ` · ${escHtml(this._t("map_prefix"))} ${escHtml(pref.label || this._t("no_text"))}` : ""}</div>
                  <div class="el sr-e">${escHtml(info.entityId)}</div>
                </div>
              </div>
              <label class="vis-lbl"><input type="checkbox" class="chk-simple-vis" data-vis-id="${escHtml(eid)}" ${pref.visible ? "checked" : ""} /> ${escHtml(this._t("map_chk"))}</label>
              <button data-pick="simple:${escHtml(eid)}" class="sh0">${escHtml(this._t("edit_btn"))}</button>
            </div>`;
          }).join("")}
        </div>
      </div>`;
  }

  _wireEvents() {
    try {
      const root = this.shadowRoot;
      const $ = (q) => root.querySelector(q);
      const $$ = (q) => root.querySelectorAll(q);
      const on = (q, ev, fn, opt) => $(q)?.addEventListener(ev, fn, opt);
      const onAll = (q, ev, fn) => $$(q).forEach((el) => el.addEventListener(ev, (e) => fn(el, e)));
      const selLd = this._getSelectedLdPrefix();
      const selSimpleId = this._getSelectedSimpleId();
      const draft = selLd ? this._sensorStates[selLd] : null;
      const s = selLd ? this._sensors[selLd] : null;
      const az = s && draft ? draft.zones[this._selectedZoneIdx] : null;

      on("#floor-svg", "pointerdown", (e) => this._onPointerDownSvg(e));
      on("#floor-svg", "wheel", (e) => {
        e.preventDefault();
        this._zoomAt(e.deltaY > 0 ? 1.15 : 0.87, e.clientX, e.clientY);
      }, { passive: false });

      on("#btn-toggle-sidebar", "click", () => this._toggleSidebar());
      on("#btn-ignore-sel", "click", () => this._ignoreEntity(selSimpleId || (selLd ? `binary_sensor.${selLd}_presence` : "")));
      on("#btn-restore-ignored", "click", () => this._restoreIgnoredEntities());
      onAll("[data-pick]", "click", (b) => this._selectByKey(b.getAttribute("data-pick")));
      on("#btn-back-view", "click", () => this._selectByKey(""));

      on("#btn-place-sel", "click", () => {
        if (!this._selected) return;
        this._calMode = null;
        this._placeMode = this._placeMode ? null : { type: this._selected.type, id: this._selected.id };
        this._render(true);
      });
      on("#btn-cancel-place", "click", () => { this._placeMode = null; this._render(true); });
      on("#btn-calibrate", "click", () => {
        this._placeMode = null;
        this._calMode = this._calMode ? null : { p1: null, p2: null, distVal: "", unit: "m" };
        this._render(true);
      });
      on("#btn-cal-quick", "click", () => {
        this._placeMode = null;
        this._calMode = { p1: null, p2: null, distVal: "", unit: "m" };
        this._render(true);
      });
      on("#btn-cal-cancel", "click", () => { this._calMode = null; this._render(true); });
      on("#btn-cal-repick", "click", () => {
        if (!this._calMode) return;
        this._calMode = { p1: null, p2: null, distVal: this._calMode.distVal || "", unit: this._calMode.unit || "m" };
        this._render(true);
      });
      on("#btn-cal-reset", "click", () => this._resetFloorplanCalibration());
      on("#inp-cal-dist", "input", (e) => { if (this._calMode) this._calMode.distVal = e.target.value; });
      on("#inp-cal-dist", "keydown", (e) => {
        if (e.key === "Enter" && this._calMode) {
          this._applyFloorplanCalibration(this._calMode.p1, this._calMode.p2, e.target.value, this._calMode.unit || "m");
        }
      });
      on("#sel-cal-unit", "change", (e) => { if (this._calMode) this._calMode.unit = e.target.value; });
      on("#btn-cal-apply", "click", () => {
        if (!this._calMode) return;
        const val = $("#inp-cal-dist")?.value ?? this._calMode.distVal;
        const unit = $("#sel-cal-unit")?.value ?? this._calMode.unit ?? "m";
        this._applyFloorplanCalibration(this._calMode.p1, this._calMode.p2, val, unit);
      });
      on("#btn-demo", "click", () => { this._demoMode = !this._demoMode; this._render(true); });
      on("#btn-reload", "click", () => this._loadFromSensor());
      on("#btn-upload", "click", () => this._uploadToSensor());

      on("#btn-toggle-beams", "click", () => {
        this._globalPrefs.showBeams = !this._globalPrefs.showBeams;
        this._saveGlobalPrefs(); this._render(true);
      });
      on("#btn-toggle-orient", "click", () => {
        this._globalPrefs.orientation = this._getViewConfig().rotate90 ? "landscape" : "portrait";
        this._clearSavedManualVb(this._getViewConfig().viewCtx);
        this._manualVb = null; this._saveGlobalPrefs(); this._render(true);
      });

      on("#btn-zoom-in", "click", () => this._zoomAt(0.75));
      on("#btn-zoom-out", "click", () => this._zoomAt(1.33));
      on("#btn-zoom-reset", "click", () => this._resetZoom());

      on("#sel-map", "change", (e) => {
        this._activeMapId = e.target.value;
        this._globalPrefs.mapEntityId = e.target.value;
        this._globalPrefs.zoomRoomId = "all";
        this._manualVb = null; this._saveGlobalPrefs(); this._render(true);
      });
      onAll("[data-room]", "click", (b) => {
        this._globalPrefs.zoomRoomId = b.getAttribute("data-room");
        this._clearSavedManualVb(this._getViewConfig().viewCtx);
        this._manualVb = null; this._saveGlobalPrefs(); this._render(true);
      });

      if (s && draft && az) {
        on("#inp-ld-label", "change", (e) => { draft.mapLabel = e.target.value.trim(); this._saveSensorLocal(selLd); this._render(true); });
        on("#inp-angle", "input", (e) => { draft.mount.angleDeg = Number(e.target.value) || 0; this._liveUpdateSvg(); });
        on("#inp-angle", "change", () => this._saveSensorLocal(selLd));
        onAll("[data-rot]", "click", (b) => {
          draft.mount.angleDeg = (roundInt(draft.mount.angleDeg + Number(b.getAttribute("data-rot"))) + 360) % 360;
          this._saveSensorLocal(selLd); this._render(true);
        });
        on("#chk-mirror", "change", (e) => { draft.mount.mirrorX = e.target.checked; this._saveSensorLocal(selLd); this._render(true); });
        onAll("[data-select-zone]", "click", (b) => { this._selectedZoneIdx = Number(b.getAttribute("data-select-zone")); this._render(true); });
        on("#inp-zone-name", "change", (e) => { az.name = e.target.value.trim() || `Zone ${this._selectedZoneIdx}`; this._saveSensorLocal(selLd); this._render(true); });
        on("#sel-zone-counter", "change", (e) => { az.counterEntityId = e.target.value; this._saveSensorLocal(selLd); this._render(true); });
        onAll("[data-color]", "click", (b) => { az.color = b.getAttribute("data-color"); this._saveSensorLocal(selLd); this._render(true); });
        for (const k of ["x1", "x2", "y1", "y2"]) {
          on(`#inp-zone-${k}`, "change", (e) => {
            const min = k.startsWith("x") ? s.bounds.xMin : s.bounds.yMin;
            const max = k.startsWith("x") ? s.bounds.xMax : s.bounds.yMax;
            az[k] = clamp(roundInt(e.target.value), min, max);
            Object.assign(az, normalizeRect(az));
            this._saveSensorLocal(selLd); this._render(true);
          });
        }
        on("#btn-reset-zone", "click", () => { Object.assign(az, { x1: -1000, y1: 1000, x2: 1000, y2: 3000 }); this._saveSensorLocal(selLd); this._render(true); });
        on("#btn-clear-zone", "click", () => { Object.assign(az, { x1: 0, y1: 0, x2: 0, y2: 0 }); this._saveSensorLocal(selLd); this._render(true); });
        on("#chk-ld-sel-vis", "change", (e) => { draft.visible = e.target.checked; this._saveSensorLocal(selLd); this._render(true); });
        on("#sel-zone-type", "change", (e) => { if (s.zoneTypeEntityId) this._selectOption(s.zoneTypeEntityId, e.target.value); });
        on("#btn-timeout", "click", () => { const v = $("#inp-timeout")?.value; if (v !== "" && s.timeoutEntityId) this._setNumberEntity(s.timeoutEntityId, v); });
        on("#btn-bt", "click", () => this._toggleSwitch(s.bluetoothEntityId));
        on("#btn-restart", "click", () => this._pressButton(s.restartEntityId));
      }

      if (selSimpleId && this._simplePrefs[selSimpleId]) {
        const sp = this._simplePrefs[selSimpleId];
        on("#inp-simple-label", "change", (e) => { sp.label = e.target.value.trim(); this._saveSimplePrefs(); this._render(true); });
        onAll("[data-sshape]", "click", (b) => { sp.shape = b.getAttribute("data-sshape"); this._saveSimplePrefs(); this._render(true); });
        on("#inp-simple-angle", "input", (e) => { sp.angleDeg = Number(e.target.value) || 0; this._liveUpdateSimpleSvg(selSimpleId); });
        on("#inp-simple-angle", "change", () => this._saveSimplePrefs());
        onAll("[data-srot]", "click", (b) => {
          sp.angleDeg = (roundInt((sp.angleDeg || 0) + Number(b.getAttribute("data-srot"))) + 360) % 360;
          this._saveSimplePrefs(); this._render(true);
        });
        on("#inp-simple-fov", "input", (e) => { sp.fovDeg = roundInt(e.target.value); this._liveUpdateSimpleSvg(selSimpleId); });
        on("#inp-simple-fov", "change", () => { this._saveSimplePrefs(); this._render(true); });
        on("#inp-simple-range", "input", (e) => { sp.rangeMm = roundInt(e.target.value); this._liveUpdateSimpleSvg(selSimpleId); });
        on("#inp-simple-range", "change", () => {
          this._saveSimplePrefs();
          const rMeta = this._getSimpleRangeMeta(selSimpleId);
          if (rMeta) {
            const raw = clamp(sp.rangeMm / rMeta.factor, rMeta.hwMin, rMeta.hwMax);
            const snapped = rMeta.hwStep > 0 ? Math.round(raw / rMeta.hwStep) * rMeta.hwStep : raw;
            this._setNumberEntity(rMeta.entityId, Number(clamp(snapped, rMeta.hwMin, rMeta.hwMax).toFixed(3)));
          }
        });
        on("#chk-simple-sel-vis", "change", (e) => { sp.visible = e.target.checked; this._saveSimplePrefs(); this._render(true); });
        onAll("[data-dev-switch]", "click", (b) => this._toggleSwitch(b.getAttribute("data-dev-switch")));
        onAll("[data-dev-select]", "change", (sel) => this._selectOption(sel.getAttribute("data-dev-select"), sel.value));
        onAll("[data-dev-num-set]", "click", (b) => {
          const eid = b.getAttribute("data-dev-num-set");
          const inp = [...$$("[data-dev-num]")].find((el) => el.getAttribute("data-dev-num") === eid);
          if (inp && inp.value !== "") this._setNumberEntity(eid, inp.value);
        });
        onAll("[data-dev-btn]", "click", (b) => this._pressButton(b.getAttribute("data-dev-btn")));
      }

      onAll("[data-ofilter]", "click", (b) => { this._overviewFilter = b.getAttribute("data-ofilter"); this._overviewScrollTop = 0; this._render(true); });
      on(".simple-list", "scroll", (e) => { this._overviewScrollTop = e.target.scrollTop; }, { passive: true });
      on("#btn-toggle-rooms", "click", () => { this._showRoomMgr = !this._showRoomMgr; if (!this._showRoomMgr) this._editingRoomId = null; this._render(true); });
      on("#btn-vac-rooms-on", "click", () => this._setUseVacuumRooms(true));
      on("#btn-vac-rooms-off", "click", () => this._setUseVacuumRooms(false));
      on("#sel-new-room-area", "change", (e) => {
        const opt = e.target.selectedOptions?.[0];
        const inp = $("#inp-new-room-name");
        if (inp && opt && e.target.value) inp.value = opt.textContent.replace(/^★\s*/, "").trim();
      });
      on("#btn-add-room", "click", () => {
        const name = $("#inp-new-room-name")?.value || "";
        const areaId = $("#sel-new-room-area")?.value || "";
        this._addCustomRoom(name, areaId);
      });
      onAll("[data-edit-room]", "click", (b) => {
        const rid = b.getAttribute("data-edit-room");
        this._editingRoomId = this._editingRoomId === rid ? null : rid;
        this._render(true);
      });
      onAll("[data-del-room]", "click", (b) => this._deleteCustomRoom(b.getAttribute("data-del-room")));
      onAll("[data-hide-room]", "click", (b) => this._hideVacuumRoom(b.getAttribute("data-hide-room")));
      on("#btn-restore-rooms", "click", () => this._restoreHiddenRooms());
      on("#btn-toggle-transfer", "click", () => { this._showTransfer = !this._showTransfer; this._render(true); });
      on("#btn-transfer-close", "click", () => { this._showTransfer = false; this._render(true); });
      on("#btn-sync-now", "click", () => this._manualSyncNow());
      on("#btn-export-copy", "click", () => this._copyExportText());
      on("#btn-export-file", "click", () => this._downloadExportFile());
      on("#txt-import", "input", (e) => { this._importDraft = e.target.value; });
      on("#btn-import-apply", "click", () => this._importSettingsJson($("#txt-import")?.value ?? this._importDraft));
      on("#btn-import-file", "click", () => $("#inp-import-file")?.click());
      on("#inp-import-file", "change", (e) => {
        const file = e.target.files?.[0];
        if (!file || typeof FileReader === "undefined") return;
        const r = new FileReader();
        r.onload = () => { this._importDraft = String(r.result || ""); this._importSettingsJson(this._importDraft); };
        r.readAsText(file);
      });

      onAll(".chk-ld-vis", "change", (chk, e) => {
        const p = chk.getAttribute("data-ld-vis");
        if (p && this._sensorStates[p]) { this._sensorStates[p].visible = e.target.checked; this._saveSensorLocal(p); this._render(true); }
      });
      onAll(".chk-simple-vis", "change", (chk, e) => {
        const eid = chk.getAttribute("data-vis-id");
        if (eid && this._simplePrefs[eid]) { this._simplePrefs[eid].visible = e.target.checked; this._saveSimplePrefs(); this._render(true); }
      });
    } catch (err) {
      this._renderError("wireEvents", err);
    }
  }
}

if (!customElements.get(CARD_TAG)) {
  customElements.define(CARD_TAG, PresenceZoneStudioCard);
}

window.customCards = window.customCards || [];
if (!window.customCards.some((c) => c.type === CARD_TAG)) {
  window.customCards.push({
    type: CARD_TAG,
    name: "Presence & Zone Studio",
    description: "Interactive 2D presence, beam & zone planning for mmWave, presence & motion sensors",
    preview: false,
  });
}

if (typeof console !== "undefined" && typeof console.info === "function") {
  console.info(
    `%c PRESENCE-ZONE-STUDIO-CARD %c v${CARD_VERSION} `,
    "color:#0f172a;background:#38bdf8;font-weight:700;padding:2px 6px;border-radius:4px 0 0 4px;",
    "color:#e2e8f0;background:#1e293b;font-weight:600;padding:2px 6px;border-radius:0 4px 4px 0;"
  );
}
