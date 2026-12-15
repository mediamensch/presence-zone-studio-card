const fs = require("fs");
const path = require("path");

const SRC_FILE = path.join(__dirname, "..", "src", "presence-zone-studio-card.js");
const OUT_FILE = path.join(__dirname, "..", "dist", "presence-zone-studio-card.js");

let code = fs.readFileSync(SRC_FILE, "utf8");

const verMatch = code.match(/const CARD_VERSION = "([^"]+)";/);
if (!verMatch) throw new Error("Missing CARD_VERSION in src/presence-zone-studio-card.js");
const cardVersion = verMatch[1];

const PKG_FILE = path.join(__dirname, "..", "package.json");
const pkg = JSON.parse(fs.readFileSync(PKG_FILE, "utf8"));
if (pkg.version !== cardVersion) {
  throw new Error(`Version mismatch: package.json=${pkg.version} vs CARD_VERSION=${cardVersion}`);
}

const README_FILE = path.join(__dirname, "..", "README.md");
if (fs.existsSync(README_FILE)) {
  const readmeOrig = fs.readFileSync(README_FILE, "utf8");
  const badgeVersion = cardVersion.replace(/-/g, "--");
  const readmeNext = readmeOrig.replace(
    /badge\/release-v[0-9]+\.[0-9]+\.[0-9]+(?:--?[0-9A-Za-z.-]+)?-blue/g,
    `badge/release-v${badgeVersion}-blue`
  );
  if (readmeNext !== readmeOrig) {
    fs.writeFileSync(README_FILE, readmeNext, "utf8");
  }
}

function minifyJs(src) {
  const out = [];
  const tplStack = [];
  let inTpl = false;
  let lastTok = "";
  let prevOut = "";
  let pendingWs = false;
  let pendingNl = false;
  const isId = (c) => /[A-Za-z0-9_$]/.test(c);
  const canStartRegex = () =>
    !lastTok ||
    "([{,;:=!?&|^~+-*%<>".includes(lastTok) ||
    /^(return|case|throw|in|of|typeof|void|delete|else|do)$/.test(lastTok);

  const flushWs = (nextCh) => {
    if (!pendingWs && !pendingNl) return;
    if (prevOut && nextCh) {
      const needSpace =
        (isId(prevOut) && isId(nextCh)) ||
        (prevOut === "+" && nextCh === "+") ||
        (prevOut === "-" && nextCh === "-") ||
        prevOut === "/" ||
        nextCh === "/";
      if (needSpace) {
        out.push(pendingNl ? "\n" : " ");
        prevOut = pendingNl ? "\n" : " ";
      } else if (pendingNl && !"{;,([?:=+-*/%&|^~<>!".includes(prevOut) && !"}]);,.:?".includes(nextCh)) {
        out.push("\n");
        prevOut = "\n";
      }
    }
    pendingWs = false;
    pendingNl = false;
  };

  let i = 0;
  const n = src.length;
  while (i < n) {
    const ch = src[i];
    if (inTpl) {
      if (ch === "\\" && i + 1 < n) {
        out.push(ch, src[i + 1]);
        i += 2;
        continue;
      }
      if (ch === "`") {
        out.push(ch);
        inTpl = false;
        lastTok = "`";
        prevOut = "`";
        i++;
        continue;
      }
      if (ch === "$" && src[i + 1] === "{") {
        out.push("${");
        tplStack.push(0);
        inTpl = false;
        lastTok = "{";
        prevOut = "{";
        i += 2;
        continue;
      }
      if (ch === "\r" || ch === "\n") {
        let j = i;
        while (j < n && (src[j] === "\r" || src[j] === "\n" || src[j] === " " || src[j] === "\t")) j++;
        const prevT = out.length ? out[out.length - 1] : "";
        const nextT = j < n ? src[j] : "";
        if (!((prevT.endsWith(">") && nextT === "<") || prevT.endsWith(">") || nextT === "<")) {
          out.push(" ");
        }
        i = j;
        continue;
      }
      out.push(ch);
      i++;
      continue;
    }

    if (ch === " " || ch === "\t" || ch === "\r" || ch === "\n") {
      if (ch === "\n") pendingNl = true;
      else pendingWs = true;
      i++;
      continue;
    }

    if (ch === "/" && src[i + 1] === "/") {
      while (i < n && src[i] !== "\n") i++;
      pendingNl = true;
      continue;
    }
    if (ch === "/" && src[i + 1] === "*") {
      i += 2;
      while (i < n && !(src[i] === "*" && src[i + 1] === "/")) i++;
      i += 2;
      pendingWs = true;
      continue;
    }

    if (ch === "'" || ch === '"') {
      flushWs(ch);
      const q = ch;
      let s = q;
      i++;
      while (i < n) {
        const c = src[i];
        s += c;
        i++;
        if (c === "\\" && i < n) { s += src[i]; i++; continue; }
        if (c === q) break;
      }
      out.push(s);
      lastTok = q;
      prevOut = q;
      continue;
    }

    if (ch === "`") {
      flushWs(ch);
      out.push(ch);
      inTpl = true;
      prevOut = "`";
      i++;
      continue;
    }

    if (ch === "/" && canStartRegex()) {
      flushWs(ch);
      let s = "/";
      let inCls = false;
      i++;
      while (i < n) {
        const c = src[i];
        s += c;
        i++;
        if (c === "\\" && i < n) { s += src[i]; i++; continue; }
        if (c === "[") inCls = true;
        else if (c === "]") inCls = false;
        else if (c === "/" && !inCls) break;
      }
      while (i < n && /[a-z]/i.test(src[i])) { s += src[i]; i++; }
      out.push(s);
      lastTok = "/";
      prevOut = s[s.length - 1];
      continue;
    }

    if (ch === "{" && tplStack.length > 0) {
      tplStack[tplStack.length - 1]++;
    } else if (ch === "}" && tplStack.length > 0) {
      if (tplStack[tplStack.length - 1] === 0) {
        tplStack.pop();
        flushWs("}");
        out.push("}");
        inTpl = true;
        prevOut = "}";
        i++;
        continue;
      }
      tplStack[tplStack.length - 1]--;
    }

    if (isId(ch)) {
      let id = "";
      while (i < n && isId(src[i])) { id += src[i]; i++; }
      flushWs(id[0]);
      out.push(id);
      lastTok = id;
      prevOut = id[id.length - 1];
      continue;
    }

    flushWs(ch);
    out.push(ch);
    lastTok = ch;
    prevOut = ch;
    i++;
  }
  return out.join("").replace(/>\s+</g, "><");
}

code = minifyJs(code);

// Convert to 100% pure ASCII
let asciiCode = "";
for (let i = 0; i < code.length; i++) {
  const cp = code.codePointAt(i);
  if (cp <= 0x7f) {
    asciiCode += code[i];
  } else if (cp <= 0xffff) {
    asciiCode += "\\u" + cp.toString(16).padStart(4, "0");
  } else {
    asciiCode += "\\u{" + cp.toString(16) + "}";
    i++;
  }
}

fs.writeFileSync(OUT_FILE, asciiCode, "utf8");

const nonAsciiLeft = asciiCode.replace(/[\x00-\x7F]/g, "").length;
const b64Len = Buffer.from(asciiCode, "utf8").toString("base64").length;
console.log("Raw ASCII bytes:", asciiCode.length);
console.log("Base64 bytes:", b64Len);
console.log("Non-ASCII chars remaining:", nonAsciiLeft);
if (nonAsciiLeft !== 0) throw new Error("Expected 0 non-ASCII characters");
if (asciiCode.length >= 512000) throw new Error(`Expected < 512KB, got ${asciiCode.length}`);

function makeHass() {
  return {
    entities: {
      "binary_sensor.bewegungsmelder_bad_occupancy": { area_id: "bad" },
    },
    devices: {},
    areas: { bad: { name: "Bad" } },
    states: {
      "number.demo_radar_zone_1_x1": { state: "unavailable", attributes: { min: -4860, max: 4860 } },
      "number.demo_radar_zone_1_y1": { state: "unavailable", attributes: { min: 0, max: 7560 } },
      "number.demo_radar_zone_1_x2": { state: "unavailable", attributes: { min: -4860, max: 4860 } },
      "number.demo_radar_zone_1_y2": { state: "unavailable", attributes: { min: 0, max: 7560 } },
      "binary_sensor.demo_radar_presence": { state: "unavailable", attributes: { device_class: "occupancy", friendly_name: "Wohnzimmerpräsenz Presence" } },
      "binary_sensor.bewegungsmelder_bad_occupancy": { state: "off", attributes: { device_class: "occupancy", friendly_name: "Bewegungsmelder Belegung" } },
      "binary_sensor.presence_schlafzimmer_occupancy": { state: "off", attributes: { device_class: "occupancy", friendly_name: "Presence Schlafzimmer Belegung" } },
      "binary_sensor.bewegungsmelder_flur_occupancy": { state: "on", attributes: { device_class: "occupancy", friendly_name: "Bewegungsmelder Belegung" } },
      "binary_sensor.echo_wohnzimmer_bewegung": { state: "off", attributes: { device_class: "motion", friendly_name: "Echo Wohnzimmer Bewegung" } },
      "image.demo_vacuum_map": {
        state: "2026-12-02",
        attributes: {
          entity_picture: "/api/image_proxy/image.demo_vacuum_map?token=demo",
          calibration_points: [
            { vacuum: { x: 20000, y: 20000 }, map: { x: 1000, y: 1000 } },
            { vacuum: { x: 30000, y: 20000 }, map: { x: 1800, y: 1000 } },
            { vacuum: { x: 20000, y: 30000 }, map: { x: 1000, y: 200 } }
          ],
          rooms: {
            "1": { x0: 12000, y0: 21000, x1: 20000, y1: 26000, name: "Wohnzimmer" },
            "2": { x0: 20000, y0: 21000, x1: 24000, y1: 25000, name: "Schlafzimmer" },
            "3": { x0: 20000, y0: 18000, x1: 24000, y1: 21000, name: "Badezimmer" }
          }
        }
      }
    }
  };
}

async function runCardTests() {
  const defs = {};
  global.HTMLElement = class {
    constructor() { this.shadowRoot = null; }
    attachShadow() {
      this.shadowRoot = { innerHTML: "", querySelector: () => null, querySelectorAll: () => [] };
      return this.shadowRoot;
    }
  };
  global.customElements = { get: (k) => defs[k], define: (k, v) => { defs[k] = v; } };
  global.window = { innerWidth: 1200, addEventListener: () => {}, removeEventListener: () => {} };
  global.localStorage = { getItem: () => null, setItem: () => {} };
  global.Image = class { set src(v) {} };

  new Function(asciiCode)();
  const Cls = defs["presence-zone-studio-card"];
  if (!Cls) throw new Error("Custom element not registered");

  // 1. Default view (_selected === null): zones visible (read-only), motion=circle, presence=beam, clean header without top selector/place
  const el = new Cls();
  el.setConfig({ type: "custom:presence-zone-studio-card", title: "Test" });
  el.hass = makeHass();
  let html = el.shadowRoot.innerHTML;
  if (el._selected !== null) throw new Error("Expected _selected === null on startup");
  for (const forbidden of ['data-drag="sensor-move"', 'data-drag="simple-move"', 'data-drag="zone-move"', 'data-drag="zone-corner"', 'data-drag="sensor-rotate"', 'data-drag="simple-rotate"', 'rot-handle', 'btn-toggle-map', 'btn-toggle-clean', '.room-bar { flex-wrap: nowrap;', 'sel-edit-target', 'btn-place-sel']) {
    if (html.includes(forbidden)) throw new Error(`Default view must NOT contain ${forbidden}`);
  }
  if (!html.includes('id="btn-toggle-beams"')) throw new Error("Missing btn-toggle-beams");
  if (!html.includes('grid-template-columns: minmax(0, 1fr)')) throw new Error("Missing responsive minmax(0, 1fr) layout rule");
  if (!html.includes('binary_sensor.bewegungsmelder_bad_occupancy') || !html.includes('binary_sensor.demo_radar_presence')) {
    throw new Error("Live-Uebersicht must display standard entity IDs");
  }
  if (!html.includes('id="zone-poly-demo_radar-1"')) throw new Error("Default view MUST always display zones read-only");
  if (!html.includes('<circle id="simple-beam-binary_sensor_bewegungsmelder_bad_occupancy"')) throw new Error("Motion sensor must default to circle");
  if (!html.includes('<polygon id="simple-beam-binary_sensor_presence_schlafzimmer_occupancy"')) throw new Error("Presence sensor must default to beam");
  console.log("Assertion 1 (Default view read-only zones + motion circle + presence beam + clean header + entity IDs): PASSED");

  // 2. Selected LD2450 + editable minimalist mapLabel vs standard overview name
  el._selectByKey("ld2450:demo_radar");
  html = el.shadowRoot.innerHTML;
  for (const required of ["rot-handle", "zone-poly-demo_radar-1", 'data-drag="zone-move"', 'data-drag="zone-corner"', 'data-drag="sensor-move"', 'data-drag="sensor-rotate"', 'id="btn-place-sel"', 'id="btn-back-view"', 'id="inp-ld-label"']) {
    if (!html.includes(required)) throw new Error(`LD2450 selected view missing ${required}`);
  }
  for (const forbidden of ['data-drag="simple-move"', 'data-drag="simple-rotate"', 'sel-edit-target']) {
    if (html.includes(forbidden)) throw new Error(`LD2450 selected view must NOT contain ${forbidden}`);
  }
  el._sensorStates["demo_radar"].mapLabel = "WZ";
  el._render(true);
  html = el.shadowRoot.innerHTML;
  if (!html.includes('>WZ (off)</text>')) throw new Error("LD2450 SVG did not render custom mapLabel WZ");
  el._selectByKey("");
  html = el.shadowRoot.innerHTML;
  if (!html.includes('>WZ (off)</text>') || !html.includes('Wohnzimmerpräsenz (Zones)') || !html.includes('binary_sensor.demo_radar_presence')) {
    throw new Error("Overview must keep standard LD2450 name/entity while SVG shows custom mapLabel");
  }
  console.log("Assertion 2 (Selected LD2450 edit panel, bottom Platzieren, & minimalist mapLabel): PASSED");

  // 3. Selected simple sensor: motion (circle -> no rotate handle), switch to beam -> rotate handle + polygon, custom map name
  el._selectByKey("simple:binary_sensor.bewegungsmelder_bad_occupancy");
  html = el.shadowRoot.innerHTML;
  if (!html.includes('data-drag="simple-move"') || !html.includes('id="btn-place-sel"') || !html.includes('id="btn-back-view"')) {
    throw new Error("Missing simple-move / btn-place-sel / btn-back-view on selected motion sensor");
  }
  if (html.includes('data-drag="simple-rotate"')) throw new Error("Circle mode must NOT show simple-rotate");
  if (html.includes('data-drag="zone-move"') || html.includes('data-drag="sensor-move"')) {
    throw new Error("Simple selected view must NOT make LD2450 zones/pins draggable");
  }
  el._simplePrefs["binary_sensor.bewegungsmelder_bad_occupancy"].shape = "beam";
  el._simplePrefs["binary_sensor.bewegungsmelder_bad_occupancy"].label = "Bad";
  el._render(true);
  html = el.shadowRoot.innerHTML;
  if (!html.includes('<polygon id="simple-beam-binary_sensor_bewegungsmelder_bad_occupancy"') || !html.includes('data-drag="simple-rotate"')) {
    throw new Error("Switching simple sensor to beam must render polygon & simple-rotate");
  }
  el._selectByKey("");
  html = el.shadowRoot.innerHTML;
  if (!html.includes('>Bad</text>') || !html.includes('Bewegungsmelder (Bad)') || !html.includes('binary_sensor.bewegungsmelder_bad_occupancy')) {
    throw new Error("Overview must keep standard name & entity_id while SVG shows custom label Bad");
  }
  console.log("Assertion 3 (Per-sensor circle/beam switch, bottom Platzieren, & custom map name vs standard entity): PASSED");

  // 4. Portrait rotation (orientation = "portrait")
  el._selectByKey("");
  el._globalPrefs.orientation = "portrait";
  el._render(true);
  html = el.shadowRoot.innerHTML;
  if (!html.includes('<g id="world-group" transform="rotate(90')) {
    throw new Error("Portrait mode did not apply rotate(90) on #world-group");
  }
  const vbMatch = html.match(/id="floor-svg"[^>]*viewBox="([^"]+)"/);
  if (!vbMatch) throw new Error("Missing floor-svg viewBox");
  const [,, vbw, vbh] = vbMatch[1].split(" ").map(Number);
  if (!(vbh > vbw)) throw new Error(`Expected portrait viewBox h > w, got w=${vbw} h=${vbh}`);
  console.log(`Assertion 4 (Portrait rotation w=${vbw} h=${vbh}): PASSED`);

  // 5. Beams: AUS hides ONLY beams & circles while keeping all sensors & zones visible with status
  el._selectByKey("");
  el._globalPrefs.showBeams = false;
  el._render(true);
  html = el.shadowRoot.innerHTML;
  for (const forbidden of ['id="simple-beam-', 'id="fov-demo_radar"', 'id="ring-demo_radar-']) {
    if (html.includes(forbidden)) throw new Error(`Beams: AUS must hide ${forbidden}`);
  }
  for (const required of [
    'id="simple-grp-binary_sensor_bewegungsmelder_bad_occupancy"',
    'id="simple-grp-binary_sensor_bewegungsmelder_flur_occupancy"',
    'class="pulse-ring"',
    'id="pin-demo_radar"',
    'id="zone-poly-demo_radar-1"',
  ]) {
    if (!html.includes(required)) throw new Error(`Beams: AUS must keep ${required}`);
  }
  console.log("Assertion 5 (Beams AUS hides beams/circles but keeps sensor pins, status & zones): PASSED");

  // 6. Export / Import round-trip + UI panel + invalid JSON guard
  const store = {};
  global.localStorage = {
    get length() { return Object.keys(store).length; },
    key(i) { return Object.keys(store)[i] ?? null; },
    getItem(k) { return Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null; },
    setItem(k, v) { store[k] = String(v); },
  };
  el._showTransfer = true;
  el._sensorStates["demo_radar"].mount = { mapX: 1337, mapY: 777, angleDeg: 135, mirrorX: true };
  el._sensorStates["demo_radar"].mapLabel = "Wohnzimmer Radar";
  el._sensorStates["demo_radar"].zones[1].name = "Sofa";
  el._simplePrefs["binary_sensor.bewegungsmelder_bad_occupancy"].mapX = 2100;
  el._simplePrefs["binary_sensor.bewegungsmelder_bad_occupancy"].mapY = 900;
  el._render(true);
  html = el.shadowRoot.innerHTML;
  for (const required of ['id="btn-toggle-transfer"', 'id="transfer-panel"', 'id="txt-export"', 'id="txt-import"', 'id="btn-export-copy"', 'id="btn-export-file"', 'id="btn-import-apply"', 'id="btn-import-file"']) {
    if (!html.includes(required)) throw new Error(`Transfer panel missing ${required}`);
  }
  const exportedJson = el._exportSettingsJson();

  const el2 = new Cls();
  el2.setConfig({ type: "custom:presence-zone-studio-card", title: "PC" });
  el2.hass = makeHass();
  if (el2._importSettingsJson("{bad json") !== false) throw new Error("Invalid JSON must return false");
  if (!el2._statusMsg?.isError) throw new Error("Invalid JSON must set error status");
  if (el2._importSettingsJson(exportedJson) !== true) throw new Error("Valid JSON import failed");
  if (el2._sensorStates["demo_radar"].mount.mapX !== 1337 || el2._sensorStates["demo_radar"].mount.angleDeg !== 135 || el2._sensorStates["demo_radar"].mount.mirrorX !== true) {
    throw new Error("Imported LD2450 mount mismatch");
  }
  if (el2._sensorStates["demo_radar"].mapLabel !== "Wohnzimmer Radar" || el2._sensorStates["demo_radar"].zones[1].name !== "Sofa") {
    throw new Error("Imported LD2450 label/zone mismatch");
  }
  if (el2._simplePrefs["binary_sensor.bewegungsmelder_bad_occupancy"].mapX !== 2100 || el2._simplePrefs["binary_sensor.bewegungsmelder_bad_occupancy"].label !== "Bad" || el2._simplePrefs["binary_sensor.bewegungsmelder_bad_occupancy"].shape !== "beam") {
    throw new Error("Imported simple sensor prefs mismatch");
  }
  if (el2._globalPrefs.showBeams !== false || el2._globalPrefs.orientation !== "portrait") {
    throw new Error("Imported global prefs mismatch");
  }
  if (!store["presence_zone_studio_v1:demo_radar"] || !store["presence_zone_studio_simple_v1"] || !store["presence_zone_studio_global_v1"]) {
    throw new Error("Import must persist all three storage keys");
  }
  console.log("Assertion 6 (Export/Import panel, JSON validation, round-trip & localStorage persistence): PASSED");

  // 7. Custom background_image + background_rect preserves old map calibration/coords & clamps Wohnzimmer glare
  global.localStorage = {
    getItem: (k) => (k === "presence_zone_studio_global_v1" ? JSON.stringify({ mapOpacity: 0.15 }) : null),
    setItem: () => {},
  };
  const el3 = new Cls();
  el3.setConfig({
    type: "custom:presence-zone-studio-card",
    title: "CustomBG",
    background_image: "data:image/jpeg;base64,TEST",
    background_rect: { x: 300, y: 400, w: 1000, h: 600 },
    background_bg: "#f4f1ee",
    hide_room_labels: true,
  });
  el3.hass = makeHass();
  if (el3._globalPrefs.mapOpacity !== 0.85) throw new Error(`Expected stale mapOpacity 0.15 reset to 0.85, got ${el3._globalPrefs.mapOpacity}`);
  const vc3 = el3._getViewConfig();
  if (Math.abs(vc3.scalePxPerMm - 0.08) > 1e-6) throw new Error(`Expected scalePxPerMm=0.08, got ${vc3.scalePxPerMm}`);
  if (vc3.baseVb.y < 300) throw new Error(`Expected clamped Wohnzimmer glare in baseVb.y, got ${vc3.baseVb.y}`);
  html = el3.shadowRoot.innerHTML;
  if (!html.includes('<g opacity="0.92"><rect')) throw new Error("Custom background must render with opacity 0.92");
  if (!html.includes('<image x="300" y="400" width="1000" height="600" href="data:image/jpeg;base64,TEST"')) {
    throw new Error("Missing calibrated custom background <image>");
  }
  if (html.includes('>Wohnzimmer</text>')) throw new Error("Custom background with hide_room_labels should hide duplicate room SVG text");
  el3._imgCache["data:image/jpeg;base64,TEST"] = { loaded: false, loading: false, error: true, width: 1000, height: 800 };
  el3._render(true);
  html = el3.shadowRoot.innerHTML;
  if (!html.includes('/api/image_proxy/image.demo_vacuum_map?token=demo') || html.includes('href="data:image/jpeg;base64,TEST"') || !html.includes('Image error: data:image/jpeg;base64,TEST')) {
    throw new Error("Expected fallback to Roborock map when custom background fails to load");
  }
  console.log("Assertion 7 (Custom background image calibrated to old map coords + glare clamp + fallback): PASSED");

  // 8. Zone-1/2/3 counter healing, HA registry name sync, live targets in Overview, & LD2450 map visibility toggle
  const store8 = {
    "presence_zone_studio_v1:living_radar": JSON.stringify({
      mount: { mapX: 900, mapY: 500, angleDeg: 270, mirrorX: false },
      mapLabel: "Präsenz",
      zones: {
        1: { name: "Alt-1", color: "#38bdf8", counterEntityId: "sensor.living_radar_deleted_old_count", x1: -2400, y1: 3000, x2: -1200, y2: 6000 },
        2: { name: "Schreibtisch", color: "#34d399", counterEntityId: "sensor.living_radar_deleted2_count", x1: -800, y1: 2500, x2: 1000, y2: 4800 },
        3: { name: "Sofa", color: "#f59e0b", counterEntityId: "sensor.living_radar_zone_3_all_target_count", x1: -800, y1: 0, x2: 1000, y2: 2500 },
      },
    }),
  };
  global.localStorage = {
    get length() { return Object.keys(store8).length; },
    key(i) { return Object.keys(store8)[i] ?? null; },
    getItem(k) { return Object.prototype.hasOwnProperty.call(store8, k) ? store8[k] : null; },
    setItem(k, v) { store8[k] = String(v); },
  };
  const h8 = {
    entities: {
      "sensor.living_radar_zone_1_all_target_count": { name: "Küche All Target Count" },
      "sensor.living_radar_zone_2_all_target_count": { name: "" },
      "sensor.living_radar_zone_3_all_target_count": { name: "Sofa All Target Count" },
    },
    devices: {}, areas: {},
    states: {
      "number.living_radar_zone_1_x1": { state: "-2400.0", attributes: { min: -4860, max: 4860 } },
      "number.living_radar_zone_1_x2": { state: "-1200.0", attributes: { min: -4860, max: 4860 } },
      "number.living_radar_zone_1_y1": { state: "3000.0", attributes: { min: 0, max: 7560 } },
      "number.living_radar_zone_1_y2": { state: "6000.0", attributes: { min: 0, max: 7560 } },
      "number.living_radar_zone_2_x1": { state: "-800.0", attributes: { min: -4860, max: 4860 } },
      "number.living_radar_zone_2_x2": { state: "1000.0", attributes: { min: -4860, max: 4860 } },
      "number.living_radar_zone_2_y1": { state: "2500.0", attributes: { min: 0, max: 7560 } },
      "number.living_radar_zone_2_y2": { state: "4800.0", attributes: { min: 0, max: 7560 } },
      "number.living_radar_zone_3_x1": { state: "-800.0", attributes: { min: -4860, max: 4860 } },
      "number.living_radar_zone_3_x2": { state: "1000.0", attributes: { min: -4860, max: 4860 } },
      "number.living_radar_zone_3_y1": { state: "0.0", attributes: { min: 0, max: 7560 } },
      "number.living_radar_zone_3_y2": { state: "2500.0", attributes: { min: 0, max: 7560 } },
      "binary_sensor.living_radar_presence": { state: "on", attributes: { device_class: "occupancy", friendly_name: "Präsenz Presence" } },
      "sensor.living_radar_target_1_x": { state: "-74.0" },
      "sensor.living_radar_target_1_y": { state: "3541.0" },
      "sensor.living_radar_zone_1_all_target_count": { state: "0.0", attributes: { friendly_name: "Präsenz Küche All Target Count" } },
      "sensor.living_radar_zone_1_moving_target_count": { state: "0.0" },
      "sensor.living_radar_zone_1_still_target_count": { state: "0.0" },
      "sensor.living_radar_zone_2_all_target_count": { state: "1.0", attributes: { friendly_name: "Präsenz Zone-2 All Target Count" } },
      "sensor.living_radar_zone_2_moving_target_count": { state: "0.0" },
      "sensor.living_radar_zone_2_still_target_count": { state: "1.0" },
      "sensor.living_radar_zone_3_all_target_count": { state: "0.0", attributes: { friendly_name: "Präsenz Sofa All Target Count" } },
      "sensor.living_radar_zone_3_moving_target_count": { state: "0.0" },
      "sensor.living_radar_zone_3_still_target_count": { state: "0.0" },
      "image.demo_vacuum_map": makeHass().states["image.demo_vacuum_map"],
    },
    callLog: [],
    wsLog: [],
    inFlight: 0,
    maxInFlight: 0,
    async callService(domain, service, data) {
      this.inFlight++;
      this.maxInFlight = Math.max(this.maxInFlight, this.inFlight);
      await new Promise((r) => setTimeout(r, 5));
      this.callLog.push({ domain, service, ...data });
      this.inFlight--;
    },
    async callWS(msg) {
      this.wsLog.push(msg);
    },
  };
  const el4 = new Cls();
  el4.setConfig({ type: "custom:presence-zone-studio-card", title: "LiveOverview" });
  el4.hass = h8;
  const wz = el4._sensorStates["living_radar"];
  if (!wz || wz.visible !== true) throw new Error(`Expected visible=true default, got ${wz?.visible}`);
  if (wz.zones[1].name !== "Küche" || wz.zones[1].counterEntityId !== "sensor.living_radar_zone_1_all_target_count") {
    throw new Error(`Zone 1 heal/HA name mismatch: ${JSON.stringify(wz.zones[1])}`);
  }
  if (wz.zones[2].name !== "Schreibtisch" || wz.zones[2].counterEntityId !== "sensor.living_radar_zone_2_all_target_count") {
    throw new Error(`Zone 2 generic Zone-2 must keep Schreibtisch & heal counter: ${JSON.stringify(wz.zones[2])}`);
  }
  if (wz.zones[3].name !== "Sofa") throw new Error(`Zone 3 HA name mismatch: ${wz.zones[3].name}`);

  // Default overview (_selected === null) must render live target T1 and LD2450 visibility checkbox
  html = el4.shadowRoot.innerHTML;
  if (!html.includes('id="target-living_radar-1"') || html.includes('data-drag="demo-target"')) {
    throw new Error("Expected live target #target-living_radar-1 in Overview mode");
  }
  if (!html.includes('class="chk-ld-vis" data-ld-vis="living_radar"')) {
    throw new Error("Expected LD2450 Karte checkbox in Overview list");
  }
  const prevSig = el4._renderedSignature;
  el4.hass = { ...h8, states: { ...h8.states, "sensor.living_radar_target_1_x": { state: "120.0" } } };
  if (el4._renderedSignature === prevSig) {
    throw new Error("Expected set hass signature to update when live target moves in Overview mode");
  }

  // Toggle visible = false hides pin/zones/targets on map and filters under Auf Karte
  wz.visible = false;
  el4._overviewFilter = "map";
  el4._render(true);
  html = el4.shadowRoot.innerHTML;
  for (const hidden of ['id="pin-living_radar"', 'id="zone-poly-living_radar-1"', 'id="target-living_radar-1"', 'data-pick="ld2450:living_radar"']) {
    if (html.includes(hidden)) throw new Error(`Hidden LD2450 must NOT render ${hidden}`);
  }
  const exp4 = el4._exportSettingsJson();
  wz.visible = true;
  el4._importSettingsJson(exp4);
  if (el4._sensorStates["living_radar"].visible !== false) throw new Error("Expected visible=false to round-trip via export/import");

  // Upload sequentially + sync HA entity names via callWS
  const wz2 = el4._sensorStates["living_radar"];
  wz2.visible = true;
  el4.hass = h8;
  el4._selectByKey("ld2450:living_radar");
  if (!el4.shadowRoot.innerHTML.includes('id="chk-ld-sel-vis"')) throw new Error("Edit panel missing chk-ld-sel-vis");
  wz2.zones[1].x1 = -2300;
  wz2.zones[2].y2 = 4900;
  await el4._uploadToSensor();
  if (h8.maxInFlight !== 1) throw new Error(`Expected sequential _uploadToSensor (maxInFlight=1), got ${h8.maxInFlight}`);
  if (h8.callLog.length !== 2 || h8.callLog[0].entity_id !== "number.living_radar_zone_1_x1" || h8.callLog[1].entity_id !== "number.living_radar_zone_2_y2") {
    throw new Error(`Expected only 2 changed coordinates written, got ${JSON.stringify(h8.callLog)}`);
  }
  const renameWsCalls = h8.wsLog.filter((w) => w.type === "config/entity_registry/update");
  if (renameWsCalls.length !== 7) {
    throw new Error(`Expected 7 entity registry renames (2+3+2, skipping unchanged Z1 All & Z3 All), got ${renameWsCalls.length}: ${JSON.stringify(renameWsCalls)}`);
  }
  if (!renameWsCalls.some((w) => w.entity_id === "sensor.living_radar_zone_2_all_target_count" && w.name === "Schreibtisch All Target Count")) {
    throw new Error("Expected Zone 2 All Target Count rename to Schreibtisch All Target Count");
  }
  console.log("Assertion 8 (Zone-1/2/3 auto-heal, HA rename via WS, live targets in Overview, & LD2450 visibility toggle): PASSED");

  // 9. Installable card metadata: getConfigForm(), getStubConfig(), window.customCards, & no personal hardcoded strings
  const form = Cls.getConfigForm();
  if (!form || !Array.isArray(form.schema) || form.schema.length < 5 || typeof form.computeLabel !== "function") {
    throw new Error("Expected valid getConfigForm() schema & computeLabel");
  }
  const stub = Cls.getStubConfig();
  if (!stub || !stub.title) throw new Error("Expected valid getStubConfig()");
  const reg = global.window.customCards.find((c) => c.type === "presence-zone-studio-card");
  if (!reg || reg.preview !== false) throw new Error("Expected window.customCards entry with preview: false");
  if (/192\.168\.|homeassistant\.local|token=/i.test(asciiCode)) throw new Error("Personal data must not remain in dist output");
  console.log("Assertion 9 (Installable card metadata, UI config form, customCards registration, & clean dist): PASSED");

  // 10. eMotion Air device controls, hardware range sync, & Deadzone (Filter) mode
  const h10 = {
    entities: {
      "binary_sensor.demo_switch_bad_occupancy": { device_id: "dev_bad", area_id: "bad" },
      "switch.demo_switch_bad_radar_enable": { device_id: "dev_bad" },
      "number.demo_switch_bad_absence_timeout": { device_id: "dev_bad" },
      "number.demo_switch_bad_trith": { device_id: "dev_bad" },
      "number.demo_switch_bad_freq": { device_id: "dev_bad" },
      "binary_sensor.radar_test_presence": { device_id: "dev_radar" },
      "number.radar_test_max_distance": { device_id: "dev_radar" },
    },
    devices: {},
    areas: { bad: { name: "Bad" } },
    calls: [],
    async callService(domain, service, data) {
      this.calls.push({ domain, service, data });
    },
    states: {
      ...h8.states,
      "select.living_radar_zone_type": { state: "Disabled", attributes: { options: ["Disabled", "Detection", "Filter"] } },
      "binary_sensor.demo_switch_bad_occupancy": { state: "off", attributes: { device_class: "occupancy", friendly_name: "Demo Switch Belegung" } },
      "switch.demo_switch_bad_radar_enable": { state: "unknown", attributes: { friendly_name: "Demo Switch Radar enable" } },
      "number.demo_switch_bad_absence_timeout": { state: "30", attributes: { min: 0, max: 510, step: 2, unit_of_measurement: "s", friendly_name: "Demo Switch Absence timeout" } },
      "number.demo_switch_bad_trith": { state: "unknown", attributes: { min: 1, max: 10, step: 1, friendly_name: "Demo Switch Trith" } },
      "number.demo_switch_bad_freq": { state: "unknown", attributes: { min: 0, max: 4, step: 1, friendly_name: "Demo Switch Freq" } },
      "binary_sensor.radar_test_presence": { state: "on", attributes: { device_class: "presence", friendly_name: "Radar Test" } },
      "number.radar_test_max_distance": { state: "3.5", attributes: { min: 0.5, max: 6.0, step: 0.1, unit_of_measurement: "m", friendly_name: "Radar Test Max distance" } },
    },
  };
  const el5 = new Cls();
  el5.setConfig({ type: "custom:presence-zone-studio-card", title: "DevTest" });
  el5.hass = h10;

  // 10a. Hardware range sync on simple sensor
  if (el5._simplePrefs["binary_sensor.radar_test_presence"].rangeMm !== 3500) {
    throw new Error(`Expected synced rangeMm=3500, got ${el5._simplePrefs["binary_sensor.radar_test_presence"].rangeMm}`);
  }
  el5._selectByKey("simple:binary_sensor.radar_test_presence");
  html = el5.shadowRoot.innerHTML;
  if (!html.includes("Hardware") || !html.includes('min="500" max="6000"')) {
    throw new Error("Expected hardware-coupled range slider metadata");
  }
  const rMeta = el5._getSimpleRangeMeta("binary_sensor.radar_test_presence");
  await el5._setNumberEntity(rMeta.entityId, 4.2);

  // 10b. eMotion Air device controls discovery & rendering
  el5._selectByKey("simple:binary_sensor.demo_switch_bad_occupancy");
  html = el5.shadowRoot.innerHTML;
  for (const req of ["Device settings (4)", "Absence timeout", "Trith", "Freq", "Radar enable", 'data-dev-switch="switch.demo_switch_bad_radar_enable"', 'data-dev-num="number.demo_switch_bad_absence_timeout"']) {
    if (!html.includes(req)) throw new Error(`eMotion Air edit panel missing ${req}`);
  }
  await el5._toggleSwitch("switch.demo_switch_bad_radar_enable");
  await el5._setNumberEntity("number.demo_switch_bad_trith", 5);

  // 10c. Deadzones (Filter mode) UI + red dashed polygon + select_option
  el5._selectByKey("ld2450:living_radar");
  html = el5.shadowRoot.innerHTML;
  if (!html.includes('id="sel-zone-type"') || !html.includes("Filter (Deadzone / Exclusion)")) {
    throw new Error("Expected #sel-zone-type Deadzone selector in LD2450 panel");
  }
  await el5._selectOption("select.living_radar_zone_type", "Filter");
  el5.hass = { ...h10, states: { ...h10.states, "select.living_radar_zone_type": { state: "Filter", attributes: { options: ["Disabled", "Detection", "Filter"] } } } };
  html = el5.shadowRoot.innerHTML;
  if (!html.includes('stroke="#ef4444"') || !html.includes("🚫 ")) {
    throw new Error("Expected red dashed Deadzone polygon and 🚫 label prefix when Filter mode is active");
  }
  if (!h10.calls.some((c) => c.domain === "select" && c.service === "select_option" && c.data.option === "Filter")) {
    throw new Error("Expected select.select_option call for Deadzone Filter mode");
  }
  console.log("Assertion 10 (eMotion Air device controls, hardware range sync, & Deadzone Filter mode): PASSED");

  // 11. Overview .simple-list scrollTop is preserved across live re-renders
  const mockListOld = { scrollTop: 142, addEventListener: () => {} };
  const mockListNew = { scrollTop: 0, addEventListener: () => {} };
  let qCount = 0;
  el5._selectByKey("");
  el5.shadowRoot.querySelector = (sel) => {
    if (sel !== ".simple-list") return null;
    qCount++;
    return qCount === 1 ? mockListOld : mockListNew;
  };
  el5._render(false);
  if (el5._overviewScrollTop !== 142 || mockListNew.scrollTop !== 142) {
    throw new Error(`Expected .simple-list scrollTop=142 preserved, got saved=${el5._overviewScrollTop}, restored=${mockListNew.scrollTop}`);
  }
  console.log("Assertion 11 (Overview .simple-list scroll position preserved across re-renders): PASSED");

  // 12. Focused form fields defer live hass re-renders until blur/render
  el5.shadowRoot.innerHTML = "KEEP_SENTINEL";
  el5.shadowRoot.activeElement = { tagName: "INPUT", type: "text", id: "inp-simple-label" };
  el5.hass = {
    ...h10,
    states: {
      ...h10.states,
      "binary_sensor.radar_test_presence": { state: "off", attributes: { device_class: "presence", friendly_name: "Radar Test" } },
      "sensor.living_radar_target_1_x": { state: "250.0" },
    },
  };
  if (el5.shadowRoot.innerHTML !== "KEEP_SENTINEL" || el5._pendingHassRender !== true) {
    throw new Error("Expected live hass update to defer re-render while text input is focused");
  }
  el5.shadowRoot.activeElement = null;
  el5._render(false);
  if (el5._pendingHassRender !== false || el5.shadowRoot.innerHTML === "KEEP_SENTINEL") {
    throw new Error("Expected deferred render to clear _pendingHassRender and update DOM after blur");
  }
  console.log("Assertion 12 (Focused input defers live hass re-render without losing focus): PASSED");

  // 13. Live target-only hass updates patch #floor-svg without rebuilding shadowRoot.innerHTML
  el5._selectByKey("");
  const mockSvg = { innerHTML: "" };
  el5.shadowRoot.innerHTML = "DOM_INTACT_SENTINEL";
  el5.shadowRoot.querySelector = (sel) => (sel === "#floor-svg" ? mockSvg : null);
  el5.hass = {
    ...el5._hass,
    states: {
      ...el5._hass.states,
      "sensor.living_radar_target_1_x": { state: "480.0" },
    },
  };
  if (el5.shadowRoot.innerHTML !== "DOM_INTACT_SENTINEL" || !mockSvg.innerHTML.includes('id="target-living_radar-1"')) {
    throw new Error("Expected target-only hass update to patch #floor-svg without replacing shadowRoot.innerHTML");
  }
  console.log("Assertion 13 (Live target-only hass update patches SVG without destroying scroll container): PASSED");

  // 14. Security hardening: escHtml single quotes, prototype-pollution import guard, safe image URLs & colors
  const secEl = new Cls();
  secEl.setConfig({
    type: "custom:presence-zone-studio-card",
    title: "O'Reilly <script>",
    background_image: "javascript:alert(1)",
    background_rect: { x: 0, y: 0, w: 100, h: 100 },
    background_bg: "red;expression(1)",
  });
  secEl.hass = makeHass();
  if (!secEl.shadowRoot.innerHTML.includes("O&#39;Reilly &lt;script&gt;")) {
    throw new Error("Expected escHtml to escape single quotes and angle brackets");
  }
  if (secEl._getCustomBgConfig() !== null) {
    throw new Error("Expected javascript: background_image URL to be rejected");
  }
  secEl.setConfig({
    type: "custom:presence-zone-studio-card",
    title: "SafeURL",
    background_image: "data:image/svg+xml;base64,PHN2Zy8+",
    background_rect: { x: 0, y: 0, w: 100, h: 100 },
  });
  if (secEl._getCustomBgConfig() !== null) {
    throw new Error("Expected data:image/svg+xml background_image URL to be rejected");
  }
  secEl.setConfig({
    type: "custom:presence-zone-studio-card",
    title: "SafeBgFallback",
    background_image: "/local/floorplan.png",
    background_rect: { x: 0, y: 0, w: 100, h: 100 },
    background_bg: "red;expression(1)",
  });
  if (secEl._getCustomBgConfig()?.bgColor !== "#f4f1ee") {
    throw new Error("Expected invalid background_bg to fall back to #f4f1ee");
  }
  const maliciousImport = '{"simple":{"__proto__":{"polluted":true},"constructor":{"polluted":true}},"sensors":{"demo_radar":{"zones":{"__proto__":{"polluted":true},"1":{"name":"Z1","color":"red;url(javascript:alert(1))","x1":0,"y1":0,"x2":100,"y2":100}}}}}';
  if (secEl._importSettingsJson(maliciousImport) !== true) {
    throw new Error("Expected sanitized import to succeed");
  }
  if (({}).polluted !== undefined || Object.prototype.hasOwnProperty.call(secEl._simplePrefs, "__proto__") || Object.prototype.hasOwnProperty.call(secEl._simplePrefs, "constructor")) {
    throw new Error("Expected __proto__/constructor keys to be blocked in JSON import");
  }
  if (!/^#[0-9a-f]{3,8}$/i.test(secEl._sensorStates["demo_radar"]?.zones?.[1]?.color || "")) {
    throw new Error("Expected invalid zone color in JSON import to fall back to hex color");
  }
  console.log("Assertion 14 (Security hardenings: quote escaping, prototype-pollution guard, & safe URL/color): PASSED");

  // 15. Issue #1: hide_sidebar config & live header toggle
  if (!form.schema.some((f) => f.name === "hide_sidebar")) {
    throw new Error("Expected hide_sidebar in getConfigForm().schema");
  }
  const sbEl = new Cls();
  sbEl.setConfig({ type: "custom:presence-zone-studio-card", title: "FullWidth", hide_sidebar: true });
  sbEl.hass = makeHass();
  let sbHtml = sbEl.shadowRoot.innerHTML;
  if (!sbHtml.includes('class="layout no-sidebar"') || sbHtml.includes('<div class="sidebar">') || !sbHtml.includes('id="btn-toggle-sidebar"')) {
    throw new Error("Expected hide_sidebar: true to hide sidebar and expand layout");
  }
  sbEl._toggleSidebar();
  sbHtml = sbEl.shadowRoot.innerHTML;
  if (sbHtml.includes('class="layout no-sidebar"') || !sbHtml.includes('<div class="sidebar">')) {
    throw new Error("Expected _toggleSidebar() to restore sidebar");
  }
  console.log("Assertion 15 (Issue #1: hide_sidebar config & live sidebar toggle): PASSED");

  // 16. Issue #2: exclude_entities config & UI ignore/restore
  if (!form.schema.some((f) => f.name === "exclude_entities")) {
    throw new Error("Expected exclude_entities in getConfigForm().schema");
  }
  const exEl = new Cls();
  exEl.setConfig({
    type: "custom:presence-zone-studio-card",
    title: "ExcludeTest",
    exclude_entities: ["binary_sensor.echo_wohnzimmer_bewegung"],
  });
  exEl.hass = makeHass();
  if (exEl._simpleOrder.includes("binary_sensor.echo_wohnzimmer_bewegung") || exEl.shadowRoot.innerHTML.includes("binary_sensor.echo_wohnzimmer_bewegung")) {
    throw new Error("Expected exclude_entities to remove sensor from discovery and DOM");
  }
  exEl._selectByKey("simple:binary_sensor.bewegungsmelder_bad_occupancy");
  if (!exEl.shadowRoot.innerHTML.includes('id="btn-ignore-sel"')) {
    throw new Error("Expected Ignorieren button in sensor edit panel");
  }
  exEl._ignoreEntity("binary_sensor.bewegungsmelder_bad_occupancy");
  if (exEl._simpleOrder.includes("binary_sensor.bewegungsmelder_bad_occupancy") || exEl._selected !== null) {
    throw new Error("Expected _ignoreEntity() to remove sensor and return to overview");
  }
  if (!exEl.shadowRoot.innerHTML.includes('id="btn-restore-ignored"') || !exEl.shadowRoot.innerHTML.includes("Ignored (1)")) {
    throw new Error("Expected restore ignored button with count 1");
  }
  exEl._restoreIgnoredEntities();
  if (!exEl._simpleOrder.includes("binary_sensor.bewegungsmelder_bad_occupancy") || exEl._simpleOrder.includes("binary_sensor.echo_wohnzimmer_bewegung")) {
    throw new Error("Expected _restoreIgnoredEntities() to restore UI-ignored sensor while keeping config-excluded sensor hidden");
  }
  console.log("Assertion 16 (Issue #2: exclude_entities config & UI ignore/restore): PASSED");

  // 17. Issue #3: header Active badge counts only map-visible sensors
  const cntEl = new Cls();
  cntEl.setConfig({ type: "custom:presence-zone-studio-card", title: "CountTest" });
  cntEl.hass = makeHass();
  if (!cntEl.shadowRoot.innerHTML.includes("Active: 1 / 5")) {
    throw new Error("Expected initial header badge Active: 1 / 5");
  }
  cntEl._simplePrefs["binary_sensor.bewegungsmelder_flur_occupancy"].visible = false;
  cntEl._simplePrefs["binary_sensor.bewegungsmelder_bad_occupancy"].visible = false;
  cntEl._render(true);
  const cntHtml = cntEl.shadowRoot.innerHTML;
  if (!cntHtml.includes("Active: 0 / 3") || !cntHtml.includes("All (5)") || !cntHtml.includes("Active (1)")) {
    throw new Error("Expected header badge Active: 0 / 3 while sidebar tabs retain All (5) and Active (1)");
  }
  console.log("Assertion 17 (Issue #3: header Active badge counts only map-visible sensors): PASSED");

  // 18. Issue #4: custom room management, HA area suggestions, optional vacuum room import & hiding rooms
  if (!form.schema.some((f) => f.name === "import_vacuum_rooms")) {
    throw new Error("Expected import_vacuum_rooms in getConfigForm().schema");
  }
  const rmEl = new Cls();
  rmEl.setConfig({ type: "custom:presence-zone-studio-card", title: "RoomMgrTest" });
  rmEl.hass = makeHass();
  rmEl._hideVacuumRoom("3");
  if (rmEl.shadowRoot.innerHTML.includes('data-room="3"')) {
    throw new Error("Expected _hideVacuumRoom('3') to remove room 3 from room bar");
  }
  rmEl._showRoomMgr = true;
  rmEl._render(true);
  if (!rmEl.shadowRoot.innerHTML.includes('id="btn-restore-rooms"')) {
    throw new Error("Expected restore rooms button when vacuum rooms are hidden");
  }
  rmEl._restoreHiddenRooms();
  if (!rmEl.shadowRoot.innerHTML.includes('data-room="3"')) {
    throw new Error("Expected _restoreHiddenRooms() to restore room 3");
  }
  rmEl._setUseVacuumRooms(false);
  if (rmEl.shadowRoot.innerHTML.includes('data-room="1"')) {
    throw new Error("Expected _setUseVacuumRooms(false) to remove vacuum rooms from room bar");
  }
  const sugAreas = rmEl._getSuggestedAreas();
  if (!sugAreas.some((a) => a.name === "Bad" && a.fromSensor === true)) {
    throw new Error("Expected _getSuggestedAreas() to prioritize sensor-detected area Bad");
  }
  const addedRoom = rmEl._addCustomRoom("Büro", "buero");
  if (!addedRoom || !rmEl.shadowRoot.innerHTML.includes(`data-room="${addedRoom.id}"`) || !rmEl.shadowRoot.innerHTML.includes(`data-drag="room-move"`)) {
    throw new Error("Expected _addCustomRoom() to add custom room to room bar and editable SVG");
  }
  rmEl._deleteCustomRoom(addedRoom.id);
  if (rmEl.shadowRoot.innerHTML.includes(`data-room="${addedRoom.id}"`)) {
    throw new Error("Expected _deleteCustomRoom() to remove custom room");
  }
  console.log("Assertion 18 (Issue #4: custom rooms, HA area suggestions, optional vacuum import & hide rooms): PASSED");

  // 19. Discovery cache invalidation, live state refresh, & disconnectedCallback cleanup
  const dcEl = new Cls();
  dcEl.setConfig({ type: "custom:presence-zone-studio-card", title: "CacheTest" });
  const baseH = makeHass();
  dcEl.hass = baseH;
  const cachedKey = dcEl._discoveryKey;
  if (!cachedKey) throw new Error("Expected _discoveryKey to be populated");
  dcEl.hass = {
    ...baseH,
    states: {
      ...baseH.states,
      "binary_sensor.bewegungsmelder_bad_occupancy": { state: "on", attributes: { device_class: "occupancy", friendly_name: "Bewegungsmelder Belegung" } },
    },
  };
  if (dcEl._simpleSensors["binary_sensor.bewegungsmelder_bad_occupancy"].state !== "on" || !dcEl.shadowRoot.innerHTML.includes("Active: 2 / 5")) {
    throw new Error("Expected cached hass update to refresh live binary_sensor state");
  }
  dcEl.hass = {
    ...baseH,
    states: {
      ...baseH.states,
      "binary_sensor.neu_kueche_motion": { state: "on", attributes: { device_class: "motion", friendly_name: "Küche Bewegung" } },
    },
  };
  if (!dcEl._simpleOrder.includes("binary_sensor.neu_kueche_motion")) {
    throw new Error("Expected new binary_sensor entity to invalidate discovery cache");
  }
  dcEl._activePointers.set(1, { x: 10, y: 20 });
  dcEl._drag = { kind: "pan" };
  dcEl._pinch = { startDist: 100 };
  dcEl.disconnectedCallback();
  if (dcEl._activePointers.size !== 0 || dcEl._drag !== null || dcEl._pinch !== null) {
    throw new Error("Expected disconnectedCallback() to clear activePointers, _drag, and _pinch");
  }
  console.log("Assertion 19 (Discovery cache invalidation, live refresh, & disconnectedCallback cleanup): PASSED");

  // 20. Issue #5: Persist collapsed sidebar state across page reloads
  const store20 = {};
  global.localStorage = {
    get length() { return Object.keys(store20).length; },
    key(i) { return Object.keys(store20)[i] ?? null; },
    getItem(k) { return Object.prototype.hasOwnProperty.call(store20, k) ? store20[k] : null; },
    setItem(k, v) { store20[k] = String(v); },
  };
  const sb20a = new Cls();
  sb20a.setConfig({ type: "custom:presence-zone-studio-card", title: "PersistTest" });
  sb20a.hass = makeHass();
  if (sb20a.shadowRoot.innerHTML.includes('class="layout no-sidebar"')) {
    throw new Error("Expected sidebar to be visible initially when hide_sidebar is unset");
  }
  sb20a._toggleSidebar();
  if (!sb20a.shadowRoot.innerHTML.includes('class="layout no-sidebar"') || sb20a._globalPrefs.sidebarHidden !== true) {
    throw new Error("Expected _toggleSidebar() to collapse sidebar and persist sidebarHidden: true");
  }
  // Simulate page reload with default config
  const sb20b = new Cls();
  sb20b.setConfig({ type: "custom:presence-zone-studio-card", title: "PersistTest" });
  sb20b.hass = makeHass();
  if (!sb20b.shadowRoot.innerHTML.includes('class="layout no-sidebar"') || sb20b.shadowRoot.innerHTML.includes('<div class="sidebar">')) {
    throw new Error("Expected collapsed sidebar state to persist across reload");
  }
  // Toggle back to expanded on a card configured with hide_sidebar: true and reload
  const sb20c = new Cls();
  sb20c.setConfig({ type: "custom:presence-zone-studio-card", title: "PersistTest", hide_sidebar: true });
  sb20c.hass = makeHass();
  sb20c._toggleSidebar();
  if (sb20c._globalPrefs.sidebarHidden !== false || sb20c.shadowRoot.innerHTML.includes('class="layout no-sidebar"')) {
    throw new Error("Expected _toggleSidebar() to persist sidebarHidden: false over hide_sidebar: true");
  }
  const sb20d = new Cls();
  sb20d.setConfig({ type: "custom:presence-zone-studio-card", title: "PersistTest", hide_sidebar: true });
  sb20d.hass = makeHass();
  if (sb20d.shadowRoot.innerHTML.includes('class="layout no-sidebar"') || !sb20d.shadowRoot.innerHTML.includes('<div class="sidebar">')) {
    throw new Error("Expected expanded sidebar state to persist across reload even with hide_sidebar: true");
  }
  // Explicit change to hide_sidebar in editor resets persisted override
  sb20d.setConfig({ type: "custom:presence-zone-studio-card", title: "PersistTest", hide_sidebar: false });
  sb20d.setConfig({ type: "custom:presence-zone-studio-card", title: "PersistTest", hide_sidebar: true });
  if (!sb20d.shadowRoot.innerHTML.includes('class="layout no-sidebar"') || sb20d._globalPrefs.sidebarHidden !== null) {
    throw new Error("Expected explicit hide_sidebar change to override persisted toggle and reset sidebarHidden to null");
  }
  // Export/import round-trip preserves sidebarHidden
  sb20d._toggleSidebar(); // sets sidebarHidden: false
  const exported20 = sb20d._exportSettingsJson();
  const sb20e = new Cls();
  sb20e.setConfig({ type: "custom:presence-zone-studio-card", title: "ImportTest", hide_sidebar: true });
  sb20e.hass = makeHass();
  if (!sb20e._importSettingsJson(exported20) || sb20e._globalPrefs.sidebarHidden !== false || sb20e._sidebarHidden !== false) {
    throw new Error("Expected export/import round-trip to preserve sidebarHidden");
  }
  console.log("Assertion 20 (Issue #5: Persist collapsed sidebar state across page reloads): PASSED");

  // 21. Issue #8: i18n EN/DE auto-detection, config language override, & getConfigForm
  const i18nEl = new Cls();
  i18nEl.setConfig({ type: "custom:presence-zone-studio-card" });
  const baseI18nHass = makeHass();
  i18nEl.hass = baseI18nHass;
  let i18nHtml = i18nEl.shadowRoot.innerHTML;
  for (const req of ["Active: 1 / 5", "Live Overview (View mode)", "🏠 Rooms", "All rooms"]) {
    if (!i18nHtml.includes(req)) throw new Error(`Expected English default fallback to include '${req}'`);
  }
  i18nEl.hass = { ...baseI18nHass, language: "de" };
  i18nHtml = i18nEl.shadowRoot.innerHTML;
  for (const req of ["Aktiv: 1 / 5", "Live-Übersicht (Ansichtsmodus)", "🏠 Räume", "Alle Räume"]) {
    if (!i18nHtml.includes(req)) throw new Error(`Expected hass.language='de' to render '${req}'`);
  }
  i18nEl.hass = { ...baseI18nHass, locale: { language: "de-DE" } };
  if (!i18nEl.shadowRoot.innerHTML.includes("Live-Übersicht (Ansichtsmodus)")) {
    throw new Error("Expected hass.locale.language='de-DE' to render German UI");
  }
  i18nEl.hass = { ...baseI18nHass, locale: { language: "en-US" } };
  if (!i18nEl.shadowRoot.innerHTML.includes("Live Overview (View mode)")) {
    throw new Error("Expected live switch to hass.locale.language='en-US' to re-render English UI");
  }
  i18nEl.setConfig({ type: "custom:presence-zone-studio-card", language: "de" });
  if (!i18nEl.shadowRoot.innerHTML.includes("Live-Übersicht (Ansichtsmodus)")) {
    throw new Error("Expected config.language='de' to override hass.locale.language='en-US'");
  }
  i18nEl.hass = { ...baseI18nHass, language: "de" };
  i18nEl.setConfig({ type: "custom:presence-zone-studio-card", language: "en" });
  if (!i18nEl.shadowRoot.innerHTML.includes("Live Overview (View mode)")) {
    throw new Error("Expected config.language='en' to override hass.language='de'");
  }
  if (!form.schema.some((f) => f.name === "language")) {
    throw new Error("Expected 'language' field in getConfigForm().schema");
  }
  const titleSchema = form.schema.find((f) => f.name === "title");
  if (form.computeLabel(titleSchema, { language: "en" }) !== "Card title" || form.computeLabel(titleSchema, { language: "de" }) !== "Kartentitel") {
    throw new Error("Expected getConfigForm().computeLabel to return EN/DE labels");
  }
  console.log("Assertion 21 (Issue #8: i18n EN/DE auto-detection, config override, & getConfigForm): PASSED");

  // 22. Issue #6: Standalone floorplan mode with interactive 2-point scale calibration + EN/DE i18n
  const store22 = {};
  global.localStorage = {
    get length() { return Object.keys(store22).length; },
    key(i) { return Object.keys(store22)[i] ?? null; },
    getItem(k) { return Object.prototype.hasOwnProperty.call(store22, k) ? store22[k] : null; },
    setItem(k, v) { store22[k] = String(v); },
  };
  const noVacHass = makeHass();
  delete noVacHass.states["image.demo_vacuum_map"];

  const fpEl = new Cls();
  fpEl.setConfig({
    type: "custom:presence-zone-studio-card",
    background_image: "/local/floorplan.png",
    floorplan_width_m: 10,
  });
  fpEl.hass = noVacHass;
  const fpVc1 = fpEl._getViewConfig();
  if (fpVc1.mode !== "map" || !fpVc1.isStandalone || Math.abs(fpVc1.scalePxPerMm - 0.1) > 1e-6) {
    throw new Error(`Expected standalone map mode with floorplan_width_m=10 scale=0.1, got mode=${fpVc1.mode} standalone=${fpVc1.isStandalone} scale=${fpVc1.scalePxPerMm}`);
  }
  const fpHtml1 = fpEl.shadowRoot.innerHTML;
  if (!fpHtml1.includes("<image ") || !fpHtml1.includes('href="/local/floorplan.png"') || !fpHtml1.includes('id="btn-calibrate"') || !fpHtml1.includes("📏 Calibrate")) {
    throw new Error("Standalone floorplan EN view missing image or Calibrate button");
  }

  // German i18n for standalone calibration UI
  fpEl.hass = { ...noVacHass, language: "de" };
  fpEl._calMode = { p1: null, p2: null, distVal: "", unit: "m" };
  fpEl._render(true);
  let fpHtmlDe = fpEl.shadowRoot.innerHTML;
  if (!fpHtmlDe.includes("📏 Kalibrieren") || !fpHtmlDe.includes("📏 Kalibrierung (1/2)")) {
    throw new Error("Standalone floorplan DE view missing German calibration UI strings");
  }
  fpEl._calMode = { p1: { x: 100, y: 100 }, p2: { x: 500, y: 100 }, distVal: "4", unit: "m" };
  fpEl._render(true);
  fpHtmlDe = fpEl.shadowRoot.innerHTML;
  if (!fpHtmlDe.includes('id="cal-line"') || !fpHtmlDe.includes('id="cal-p1"') || !fpHtmlDe.includes('id="cal-p2"') || !fpHtmlDe.includes("400 px")) {
    throw new Error("Expected SVG calibration line, markers, and 400 px label");
  }

  // Apply 2-point calibration (400px / 4m = 0.1 px/mm, and test 5m = 0.08 px/mm overriding floorplan_width_m)
  if (!fpEl._applyFloorplanCalibration({ x: 100, y: 100 }, { x: 500, y: 100 }, "5", "m")) {
    throw new Error("Expected _applyFloorplanCalibration to succeed");
  }
  const fpVc2 = fpEl._getViewConfig();
  if (Math.abs(fpVc2.scalePxPerMm - 0.08) > 1e-6) {
    throw new Error(`Expected calibrated scalePxPerMm=0.08, got ${fpVc2.scalePxPerMm}`);
  }

  // Reload persistence overrides floorplan_width_m
  const fpReload = new Cls();
  fpReload.setConfig({
    type: "custom:presence-zone-studio-card",
    background_image: "/local/floorplan.png",
    floorplan_width_m: 10,
  });
  fpReload.hass = noVacHass;
  if (Math.abs(fpReload._getViewConfig().scalePxPerMm - 0.08) > 1e-6) {
    throw new Error("Expected calibrated scalePxPerMm to persist across reload and override floorplan_width_m");
  }

  // Custom room in standalone mode must not shrink viewBox below image dimensions
  fpReload._addCustomRoom("Office", "");
  const fpVbAfterRoom = fpReload._getViewConfig().baseVb;
  if (fpVbAfterRoom.w < 1000 || fpVbAfterRoom.h < 800) {
    throw new Error(`Expected standalone viewBox to cover full image, got ${fpVbAfterRoom.w}x${fpVbAfterRoom.h}`);
  }

  // Export/Import round-trip preserves floorplanCal
  const fpExported = fpReload._exportSettingsJson();
  const fpImp = new Cls();
  fpImp.setConfig({ type: "custom:presence-zone-studio-card", background_image: "/local/floorplan.png" });
  fpImp.hass = noVacHass;
  fpImp._resetFloorplanCalibration();
  if (!fpImp._importSettingsJson(fpExported) || Math.abs(fpImp._getViewConfig().scalePxPerMm - 0.08) > 1e-6) {
    throw new Error("Expected export/import round-trip to restore floorplanCal");
  }

  // getConfigForm includes floorplan_width_m with EN/DE labels
  const fwSchema = form.schema.find((f) => f.name === "floorplan_width_m");
  if (!fwSchema || form.computeLabel(fwSchema, { language: "en" }) !== "Floorplan width (m, optional)" || form.computeLabel(fwSchema, { language: "de" }) !== "Grundrissbreite (m, optional)") {
    throw new Error("Expected floorplan_width_m in getConfigForm() with EN/DE labels");
  }

  // Existing vacuum map + background_rect continues to use customBg overlay
  const vacBgEl = new Cls();
  vacBgEl.setConfig({
    type: "custom:presence-zone-studio-card",
    map_entity: "image.demo_vacuum_map",
    background_image: "/local/overlay.png",
    background_rect: { x: 10, y: 20, w: 500, h: 400 },
  });
  vacBgEl.hass = makeHass();
  const vacBgVc = vacBgEl._getViewConfig();
  if (vacBgVc.isStandalone || !vacBgVc.customBg || vacBgVc.customBg.url !== "/local/overlay.png") {
    throw new Error("Expected vacuum map + background_rect to preserve customBg overlay behavior");
  }
  console.log("Assertion 22 (Issue #6: Standalone floorplan mode, 2-point calibration, EN/DE i18n, & persistence): PASSED");

  // 23. Issue #7: Home Assistant cross-device sync (migration, remote load, conflict safety, subscribeMessage, local mode, EN/DE i18n)
  const syncStore = {};
  global.localStorage = {
    get length() { return Object.keys(syncStore).length; },
    key(i) { return Object.keys(syncStore)[i] ?? null; },
    getItem(k) { return Object.prototype.hasOwnProperty.call(syncStore, k) ? syncStore[k] : null; },
    setItem(k, v) { syncStore[k] = String(v); },
  };
  const clearSyncStore = () => { for (const k of Object.keys(syncStore)) delete syncStore[k]; };
  const haUserData = {};
  const wsCalls = [];
  const subListeners = {};
  const makeSyncHass = (lang = "en") => ({
    ...makeHass(),
    language: lang,
    callWS: async (msg) => {
      wsCalls.push(msg);
      if (msg.type === "frontend/get_user_data") {
        return { value: Object.prototype.hasOwnProperty.call(haUserData, msg.key) ? haUserData[msg.key] : null };
      }
      if (msg.type === "frontend/set_user_data") {
        haUserData[msg.key] = JSON.parse(JSON.stringify(msg.value));
        if (subListeners[msg.key]) {
          for (const cb of subListeners[msg.key]) cb({ value: haUserData[msg.key] });
        }
        return {};
      }
      return {};
    },
    connection: {
      subscribeMessage: async (cb, msg) => {
        wsCalls.push(msg);
        if (msg.type === "frontend/subscribe_user_data") {
          subListeners[msg.key] = subListeners[msg.key] || [];
          subListeners[msg.key].push(cb);
          const initial = Object.prototype.hasOwnProperty.call(haUserData, msg.key) ? haUserData[msg.key] : null;
          cb({ value: initial });
          return () => {
            subListeners[msg.key] = (subListeners[msg.key] || []).filter((fn) => fn !== cb);
          };
        }
        return () => {};
      },
    },
  });
  const flushMicrotasks = async () => {
    for (let i = 0; i < 6; i++) await Promise.resolve();
  };

  // 23a. Seed localStorage and verify automatic migration to HA user_data
  syncStore["presence_zone_studio_global_v1"] = JSON.stringify({ orientation: "portrait", mapOpacity: 0.72, showBeams: false });
  syncStore["presence_zone_studio_simple_v1"] = JSON.stringify({
    "binary_sensor.bewegungsmelder_bad_occupancy": { mapX: 1650, mapY: 820, visible: true, label: "Bad Sync", shape: "beam", angleDeg: 90, fovDeg: 110, rangeMm: 2500 },
  });
  syncStore["presence_zone_studio_v1:demo_radar"] = JSON.stringify({
    mount: { mapX: 1444, mapY: 666, angleDeg: 45, mirrorX: false },
    mapLabel: "Synced Radar",
    visible: true,
    zones: { "1": { name: "Couch", color: "#38bdf8", counterEntityId: "", x1: -500, y1: 500, x2: 500, y2: 1500 } },
  });

  const syncEl1 = new Cls();
  syncEl1.setConfig({ type: "custom:presence-zone-studio-card", title: "Desktop" });
  syncEl1.hass = makeSyncHass("en");
  await flushMicrotasks();

  const migrated = haUserData["presence_zone_studio_v1"];
  if (!migrated || migrated.app !== "presence-zone-studio-card" || typeof migrated.updatedAt !== "number" || !migrated.clientId) {
    throw new Error("Expected automatic migration to HA frontend/set_user_data with updatedAt & clientId");
  }
  if (migrated.global?.orientation !== "portrait" || migrated.sensors?.demo_radar?.mapLabel !== "Synced Radar" || migrated.simple?.["binary_sensor.bewegungsmelder_bad_occupancy"]?.label !== "Bad Sync") {
    throw new Error("Migrated HA payload missing expected global/simple/sensor fields");
  }

  // 23b. Fresh device (empty localStorage) loads config from HA
  clearSyncStore();
  const syncEl2 = new Cls();
  syncEl2.setConfig({ type: "custom:presence-zone-studio-card", title: "Mobile" });
  syncEl2.hass = makeSyncHass("de");
  await flushMicrotasks();

  if (syncEl2._globalPrefs.orientation !== "portrait" || syncEl2._sensorStates["demo_radar"]?.mapLabel !== "Synced Radar" || syncEl2._simplePrefs["binary_sensor.bewegungsmelder_bad_occupancy"]?.label !== "Bad Sync") {
    throw new Error("Fresh device did not load configuration from HA user data");
  }
  if (!syncStore["presence_zone_studio_global_v1"]) {
    throw new Error("Expected fresh device to populate localStorage cache after loading from HA");
  }

  // 23c. Conflict safety: older remote must NOT overwrite newer local, and pushes newer local instead
  const wsBeforeConflict = wsCalls.length;
  syncEl2._sensorStates["demo_radar"].mapLabel = "Newer Local";
  syncEl2._saveSensorLocal("demo_radar");
  const newerLocalAt = JSON.parse(syncStore["presence_zone_studio_sync_v1:presence_zone_studio_v1"]).updatedAt;
  const olderRemote = JSON.parse(JSON.stringify(migrated));
  olderRemote.updatedAt = newerLocalAt - 5000;
  olderRemote.clientId = "other_client";
  olderRemote.sensors.demo_radar.mapLabel = "Stale Remote";
  await syncEl2._handleRemoteSyncData(olderRemote);
  if (syncEl2._sensorStates["demo_radar"].mapLabel !== "Newer Local") {
    throw new Error("Older remote payload must NOT overwrite newer local configuration");
  }
  if (haUserData["presence_zone_studio_v1"].sensors.demo_radar.mapLabel !== "Newer Local") {
    throw new Error("Expected conflict handler to push newer local configuration to HA");
  }

  // 23d. Newer remote update pushed via subscribeMessage updates device 1 without echo loop
  const setCountBeforePush = wsCalls.filter((c) => c.type === "frontend/set_user_data").length;
  const pushUpdate = JSON.parse(JSON.stringify(haUserData["presence_zone_studio_v1"]));
  pushUpdate.updatedAt = newerLocalAt + 5000;
  pushUpdate.clientId = "mobile_other";
  pushUpdate.sensors.demo_radar.mapLabel = "Tablet Update";
  for (const cb of subListeners["presence_zone_studio_v1"] || []) cb({ value: pushUpdate });
  await flushMicrotasks();
  if (syncEl1._sensorStates["demo_radar"].mapLabel !== "Tablet Update") {
    throw new Error("Expected live subscribeMessage update to apply newer remote configuration");
  }
  const setCountAfterPush = wsCalls.filter((c) => c.type === "frontend/set_user_data").length;
  if (setCountAfterPush !== setCountBeforePush) {
    throw new Error("Applying remote sync update must NOT trigger an echo set_user_data write-back");
  }

  // 23e. Custom storage_key & sync_storage: "local"
  clearSyncStore();
  const wsBeforeLocal = wsCalls.length;
  const localOnlyEl = new Cls();
  localOnlyEl.setConfig({ type: "custom:presence-zone-studio-card", sync_storage: "local", storage_key: "upper floor!" });
  if (localOnlyEl._getHaStorageKey() !== "presence_zone_studio_v1:upper_floor_") {
    throw new Error(`Expected sanitized storage_key, got ${localOnlyEl._getHaStorageKey()}`);
  }
  localOnlyEl.hass = makeSyncHass("en");
  await flushMicrotasks();
  if (wsCalls.length !== wsBeforeLocal) {
    throw new Error("sync_storage: 'local' must NOT make any Home Assistant WebSocket calls");
  }

  // 23f. UI & EN/DE i18n checks
  syncEl1._showTransfer = true;
  syncEl1._render(true);
  const trEn = syncEl1.shadowRoot.innerHTML;
  if (!trEn.includes('id="sync-status-box"') || !trEn.includes('id="btn-sync-now"') || !trEn.includes("Home Assistant Sync") || !trEn.includes("Sync now")) {
    throw new Error("Transfer panel missing EN sync status box or Sync now button");
  }
  syncEl2._showTransfer = true;
  syncEl2._render(true);
  const trDe = syncEl2.shadowRoot.innerHTML;
  if (!trDe.includes('id="sync-status-box"') || !trDe.includes('id="btn-sync-now"') || !trDe.includes("Jetzt synchronisieren")) {
    throw new Error("Transfer panel missing DE sync status box or Jetzt synchronisieren button");
  }
  const syncStorageSchema = form.schema.find((f) => f.name === "sync_storage");
  const storageKeySchema = form.schema.find((f) => f.name === "storage_key");
  if (!syncStorageSchema || !storageKeySchema
    || form.computeLabel(syncStorageSchema, { language: "en" }) !== "Configuration sync"
    || form.computeLabel(syncStorageSchema, { language: "de" }) !== "Konfigurations-Sync"
    || form.computeLabel(storageKeySchema, { language: "en" }) !== "Sync profile key (optional)"
    || form.computeLabel(storageKeySchema, { language: "de" }) !== "Sync-Profilschlüssel (optional)") {
    throw new Error("getConfigForm() missing sync_storage/storage_key or EN/DE labels");
  }

  syncEl1.disconnectedCallback();
  syncEl2.disconnectedCallback();
  localOnlyEl.disconnectedCallback();
  console.log("Assertion 23 (Issue #7: Home Assistant cross-device sync, migration, conflict safety, local mode, & EN/DE i18n): PASSED");

  // 24. Issue #9: Stale LD2450 ghost target filtering, last_updated ranking, presence/count zeroing, discovery & SVG fast-path
  const ghostHassBase = {
    entities: {},
    devices: {},
    areas: {},
    states: {
      "number.ghost_radar_zone_1_x1": { state: "-1500.0", attributes: { min: -4860, max: 4860 } },
      "number.ghost_radar_zone_1_x2": { state: "0.0", attributes: { min: -4860, max: 4860 } },
      "number.ghost_radar_zone_1_y1": { state: "500.0", attributes: { min: 0, max: 7560 } },
      "number.ghost_radar_zone_1_y2": { state: "2500.0", attributes: { min: 0, max: 7560 } },
      "number.ghost_radar_zone_3_x1": { state: "200.0", attributes: { min: -4860, max: 4860 } },
      "number.ghost_radar_zone_3_x2": { state: "2200.0", attributes: { min: -4860, max: 4860 } },
      "number.ghost_radar_zone_3_y1": { state: "500.0", attributes: { min: 0, max: 7560 } },
      "number.ghost_radar_zone_3_y2": { state: "2500.0", attributes: { min: 0, max: 7560 } },
      "binary_sensor.ghost_radar_presence": { state: "on", attributes: { device_class: "occupancy", friendly_name: "Ghost Radar Presence" } },
      "sensor.ghost_radar_presence_target_count": { state: "1.0" },
      "sensor.ghost_radar_zone_1_all_target_count": { state: "1.0" },
      "sensor.ghost_radar_zone_3_all_target_count": { state: "0.0" },
      "sensor.ghost_radar_target_1_x": { state: "-700.0", last_updated: "2026-12-14T10:15:00.000Z" },
      "sensor.ghost_radar_target_1_y": { state: "1500.0", last_updated: "2026-12-14T10:15:00.000Z" },
      "sensor.ghost_radar_target_1_distance": { state: "1655.0", last_updated: "2026-12-14T10:15:00.000Z" },
      "sensor.ghost_radar_target_2_x": { state: "1000.0", last_updated: "2026-12-14T10:00:00.000Z" },
      "sensor.ghost_radar_target_2_y": { state: "1500.0", last_updated: "2026-12-14T10:00:00.000Z" },
      "sensor.ghost_radar_target_2_distance": { state: "1803.0", last_updated: "2026-12-14T10:00:00.000Z" },
      "sensor.ghost_radar_target_3_x": { state: "1500.0", last_updated: "2026-12-14T09:45:00.000Z" },
      "sensor.ghost_radar_target_3_y": { state: "1800.0", last_updated: "2026-12-14T09:45:00.000Z" },
      "sensor.ghost_radar_target_3_distance": { state: "unavailable", last_updated: "2026-12-14T10:20:00.000Z" },
      "image.demo_vacuum_map": makeHass().states["image.demo_vacuum_map"],
    },
  };

  const ghostEl = new Cls();
  ghostEl.setConfig({ type: "custom:presence-zone-studio-card", title: "GhostTest" });
  ghostEl.hass = ghostHassBase;

  if (ghostEl._sensors["ghost_radar"]?.targetCountEntityId !== "sensor.ghost_radar_presence_target_count") {
    throw new Error("Expected _discoverSensors to track targetCountEntityId");
  }
  const active1 = ghostEl._getActiveTargets("ghost_radar", false);
  if (active1.length !== 1 || active1[0].id !== 1) {
    throw new Error(`Expected only active T1 when count=1, got ${JSON.stringify(active1)}`);
  }
  const ghostHtml1 = ghostEl.shadowRoot.innerHTML;
  if (!ghostHtml1.includes('id="target-ghost_radar-1"') || ghostHtml1.includes('id="target-ghost_radar-2"') || ghostHtml1.includes('id="target-ghost_radar-3"')) {
    throw new Error("Expected stale T2 and T3 ghost targets to be hidden on SVG");
  }
  if (ghostHtml1.includes('Zone 3 ●')) {
    throw new Error("Stale ghost targets in Zone 3 must NOT falsely highlight Zone 3");
  }

  // Slot 2 stays active via newer distance last_updated while T3 has newer 'unavailable' distance (must ignore invalid distance timestamp)
  ghostEl.hass = {
    ...ghostHassBase,
    states: {
      ...ghostHassBase.states,
      "sensor.ghost_radar_presence_target_count": { state: "2.0" },
      "sensor.ghost_radar_target_2_distance": { state: "1810.0", last_updated: "2026-12-14T10:16:00.000Z" },
    },
  };
  const active2 = ghostEl._getActiveTargets("ghost_radar", false);
  if (active2.length !== 2 || active2[0].id !== 1 || active2[1].id !== 2) {
    throw new Error(`Expected [T1, T2] when count=2 and T3 distance is unavailable, got ${JSON.stringify(active2)}`);
  }

  // SVG fast-path updates #floor-svg when ONLY presence_target_count drops from 2 -> 1
  const ghostMockSvg = { innerHTML: "" };
  ghostEl.shadowRoot.innerHTML = "GHOST_DOM_INTACT";
  ghostEl.shadowRoot.querySelector = (sel) => (sel === "#floor-svg" ? ghostMockSvg : null);
  ghostEl.hass = {
    ...ghostEl._hass,
    states: {
      ...ghostEl._hass.states,
      "sensor.ghost_radar_presence_target_count": { state: "1.0" },
    },
  };
  if (ghostEl.shadowRoot.innerHTML !== "GHOST_DOM_INTACT" || ghostMockSvg.innerHTML.includes('id="target-ghost_radar-1"') || !ghostMockSvg.innerHTML.includes('id="target-ghost_radar-2"')) {
    throw new Error("Expected presence_target_count change (2 -> 1) to patch #floor-svg via fast-path and keep newest slot T2");
  }

  // Target last_updated-only update flips active slot from T2 -> T1 via SVG fast-path
  ghostEl.hass = {
    ...ghostEl._hass,
    states: {
      ...ghostEl._hass.states,
      "sensor.ghost_radar_target_1_x": { state: "-700.0", last_updated: "2026-12-14T10:17:00.000Z" },
    },
  };
  if (ghostEl.shadowRoot.innerHTML !== "GHOST_DOM_INTACT" || !ghostMockSvg.innerHTML.includes('id="target-ghost_radar-1"') || ghostMockSvg.innerHTML.includes('id="target-ghost_radar-2"')) {
    throw new Error("Expected last_updated-only update on T1 to flip SVG fast-path from T2 to T1");
  }

  // Count = 0 clears targets immediately via SVG fast-path even while binary_sensor.<prefix>_presence stays 'on' (presence_timeout hold)
  ghostEl.hass = {
    ...ghostEl._hass,
    states: {
      ...ghostEl._hass.states,
      "sensor.ghost_radar_presence_target_count": { state: "0" },
    },
  };
  if (ghostEl._getActiveTargets("ghost_radar", false).length !== 0 || ghostMockSvg.innerHTML.includes('id="target-ghost_radar-')) {
    throw new Error("Expected presence_target_count=0 to clear all targets via SVG fast-path even while presence=on");
  }
  ghostEl.shadowRoot.querySelector = () => null;

  // binary_sensor.<prefix>_presence = 'off' clears targets even if count is still > 0
  ghostEl.hass = {
    ...ghostEl._hass,
    states: {
      ...ghostEl._hass.states,
      "binary_sensor.ghost_radar_presence": { state: "off", attributes: { device_class: "occupancy", friendly_name: "Ghost Radar Presence" } },
      "sensor.ghost_radar_presence_target_count": { state: "1" },
    },
  };
  if (ghostEl._getActiveTargets("ghost_radar", false).length !== 0) {
    throw new Error("Expected binary_sensor.<prefix>_presence='off' to return []");
  }

  // Demo mode stays functional even when presence='off' and count='0'
  ghostEl._demoMode = true;
  if (ghostEl._getActiveTargets("ghost_radar", true).length !== 2) {
    throw new Error("Expected demo mode targets to remain active when presence='off'");
  }
  ghostEl._demoMode = false;

  // Discovery cache invalidates if targetCountEntityId appears later even with identical state key count
  const noCountStates = { ...ghostHassBase.states, "sensor.unrelated_temp": { state: "21" } };
  delete noCountStates["sensor.ghost_radar_presence_target_count"];
  const discGhostEl = new Cls();
  discGhostEl.setConfig({ type: "custom:presence-zone-studio-card", title: "DiscGhost" });
  discGhostEl.hass = { ...ghostHassBase, states: noCountStates };
  if (discGhostEl._sensors["ghost_radar"].targetCountEntityId !== null) {
    throw new Error("Expected targetCountEntityId=null when sensor is absent");
  }
  const withCountSameLen = { ...ghostHassBase.states };
  discGhostEl.hass = { ...ghostHassBase, states: withCountSameLen };
  if (discGhostEl._sensors["ghost_radar"].targetCountEntityId !== "sensor.ghost_radar_presence_target_count") {
    throw new Error("Expected _buildDiscoveryKey to invalidate and discover targetCountEntityId even when total entity count is unchanged");
  }

  ghostEl.disconnectedCallback();
  discGhostEl.disconnectedCallback();
  console.log("Assertion 24 (Issue #9: LD2450 ghost target suppression, last_updated ranking, & discovery/fast-path): PASSED");

  // 25. Persisted map zoom & pan position across card reloads + reset + validation
  const origLs = global.localStorage;
  const viewMem = new Map();
  global.localStorage = {
    getItem: (k) => (viewMem.has(k) ? viewMem.get(k) : null),
    setItem: (k, v) => { viewMem.set(k, String(v)); },
    removeItem: (k) => { viewMem.delete(k); },
    get length() { return viewMem.size; },
    key: (i) => Array.from(viewMem.keys())[i] || null,
  };
  try {
    const mockSvgRect = { left: 0, top: 0, width: 800, height: 600 };
    const attachMockSvg = (inst) => {
      const mockSvg = {
        attrs: {},
        getBoundingClientRect: () => mockSvgRect,
        querySelector: () => null,
        getScreenCTM: () => null,
        setAttribute(k, v) { this.attrs[k] = v; },
      };
      inst.shadowRoot.querySelector = (sel) => (sel === "#floor-svg" ? mockSvg : null);
      return mockSvg;
    };

    const vp1 = new Cls();
    vp1.setConfig({ type: "custom:presence-zone-studio-card", title: "ViewPersist" });
    vp1.hass = makeHass();
    attachMockSvg(vp1);
    const baseCfg = vp1._getViewConfig();
    vp1._zoomAt(0.75, 400, 300);
    const zoomedVb = { ...vp1._manualVb };
    if (!(zoomedVb.w < baseCfg.baseVb.w * 0.8)) {
      throw new Error("Expected _zoomAt(0.75) to shrink viewBox width");
    }

    // Simulate pan drag on empty map area
    const panTarget = { closest: () => null };
    vp1._onPointerDownSvg({ pointerId: 1, button: 0, clientX: 200, clientY: 200, target: panTarget, preventDefault: () => {} });
    vp1._onPointerMove({ pointerId: 1, clientX: 280, clientY: 250 });
    vp1._onPointerUp({ pointerId: 1, type: "pointerup", clientX: 280, clientY: 250 });
    const pannedVb = { ...vp1._manualVb };
    if (Math.abs(pannedVb.x - zoomedVb.x) < 1 || Math.abs(pannedVb.y - zoomedVb.y) < 1) {
      throw new Error("Expected pan drag to move manual viewBox");
    }
    if (!viewMem.has("presence_zone_studio_view_v1")) {
      throw new Error("Expected zoom & pan viewBox to be persisted in localStorage");
    }

    // Reload: fresh card instance must restore persisted zoom & pan position
    const vp2 = new Cls();
    vp2.setConfig({ type: "custom:presence-zone-studio-card", title: "ViewPersist" });
    vp2.hass = makeHass();
    const restoredCfg = vp2._getViewConfig();
    if (Math.abs(restoredCfg.vb.x - pannedVb.x) > 0.1 || Math.abs(restoredCfg.vb.y - pannedVb.y) > 0.1
      || Math.abs(restoredCfg.vb.w - pannedVb.w) > 0.1 || Math.abs(restoredCfg.vb.h - pannedVb.h) > 0.1) {
      throw new Error(`Expected reloaded card to restore viewBox ${JSON.stringify(pannedVb)}, got ${JSON.stringify(restoredCfg.vb)}`);
    }

    // Reset zoom clears persisted view so next reload starts at baseVb
    vp2._resetZoom();
    const vp3 = new Cls();
    vp3.setConfig({ type: "custom:presence-zone-studio-card", title: "ViewPersist" });
    vp3.hass = makeHass();
    const resetCfg = vp3._getViewConfig();
    if (Math.abs(resetCfg.vb.x - resetCfg.baseVb.x) > 0.1 || Math.abs(resetCfg.vb.w - resetCfg.baseVb.w) > 0.1) {
      throw new Error("Expected _resetZoom to clear persisted viewBox");
    }

    // Corrupt / out-of-bounds stored viewBox is ignored safely
    viewMem.set("presence_zone_studio_view_v1", JSON.stringify({
      [resetCfg.viewCtx]: { x: 999999, y: 999999, w: 500, h: 500 },
    }));
    const vp4 = new Cls();
    vp4.setConfig({ type: "custom:presence-zone-studio-card", title: "ViewPersist" });
    vp4.hass = makeHass();
    const safeCfg = vp4._getViewConfig();
    if (Math.abs(safeCfg.vb.x - safeCfg.baseVb.x) > 0.1) {
      throw new Error("Expected out-of-bounds persisted viewBox to be rejected safely");
    }

    vp1.disconnectedCallback();
    vp2.disconnectedCallback();
    vp3.disconnectedCallback();
    vp4.disconnectedCallback();
  } finally {
    global.localStorage = origLs;
  }
  console.log("Assertion 25 (Issue #10: Persisted map zoom & pan position across reloads + reset + validation): PASSED");

  // 26. Issue #11: Uncalibrated HA Core Roborock map discovery, token-safe calibration, YAML calibration_points, & missing/unavailable hints (EN & DE)
  const store26 = {};
  global.localStorage = {
    get length() { return Object.keys(store26).length; },
    key(i) { return Object.keys(store26)[i] ?? null; },
    getItem(k) { return Object.prototype.hasOwnProperty.call(store26, k) ? store26[k] : null; },
    setItem(k, v) { store26[k] = String(v); },
  };
  const coreRoboHass = makeHass();
  delete coreRoboHass.states["image.demo_vacuum_map"];
  coreRoboHass.states["image.roborock_s8_downstairs"] = {
    state: "2026-12-15T12:00:00Z",
    attributes: {
      friendly_name: "Roborock S8 Downstairs",
      entity_picture: "/api/image_proxy/image.roborock_s8_downstairs?token=abc1",
    },
  };

  // 26a. Auto-discovery of uncalibrated Core Roborock map + EN/DE uncalibrated hint banner
  const roboEl = new Cls();
  roboEl.setConfig({ type: "custom:presence-zone-studio-card", title: "CoreRoborock" });
  roboEl.hass = coreRoboHass;
  const roboVc1 = roboEl._getViewConfig();
  if (roboVc1.mode !== "map" || !roboVc1.canCalibrate || !roboVc1.isUncalibrated || roboEl._activeMapId !== "image.roborock_s8_downstairs") {
    throw new Error(`Expected uncalibrated Core Roborock map mode, got ${JSON.stringify({ mode: roboVc1.mode, canCalibrate: roboVc1.canCalibrate, isUncalibrated: roboVc1.isUncalibrated, active: roboEl._activeMapId })}`);
  }
  const roboHtmlEn = roboEl.shadowRoot.innerHTML;
  if (!roboHtmlEn.includes('id="uncal-banner"') || !roboHtmlEn.includes('id="btn-calibrate"') || !roboHtmlEn.includes('id="btn-cal-quick"') || !roboHtmlEn.includes("no automatic calibration data")) {
    throw new Error("Expected EN uncalibrated map banner and Calibrate buttons for Core Roborock map");
  }
  roboEl.hass = { ...coreRoboHass, language: "de" };
  const roboHtmlDe = roboEl.shadowRoot.innerHTML;
  if (!roboHtmlDe.includes("keine automatischen Kalibrierungsdaten") || !roboHtmlDe.includes("📏 Kalibrieren")) {
    throw new Error("Expected DE uncalibrated map banner for Core Roborock map");
  }

  // 26b. Interactive 2-point calibration hides uncal banner and survives rotating HA access_token
  if (!roboEl._applyFloorplanCalibration({ x: 100, y: 100 }, { x: 500, y: 100 }, "4", "m")) {
    throw new Error("Expected 2-point calibration on Core Roborock map to succeed");
  }
  if (roboEl.shadowRoot.innerHTML.includes('id="uncal-banner"')) {
    throw new Error("Expected uncal-banner to disappear after manual calibration");
  }
  const rotatedHass = {
    ...coreRoboHass,
    states: {
      ...coreRoboHass.states,
      "image.roborock_s8_downstairs": {
        state: "2026-12-15T12:05:00Z",
        attributes: {
          friendly_name: "Roborock S8 Downstairs",
          entity_picture: "/api/image_proxy/image.roborock_s8_downstairs?token=xyz999_rotated",
        },
      },
    },
  };
  const roboReload = new Cls();
  roboReload.setConfig({ type: "custom:presence-zone-studio-card", map_entity: "image.roborock_s8_downstairs" });
  roboReload.hass = rotatedHass;
  const roboVcRot = roboReload._getViewConfig();
  if (roboVcRot.isUncalibrated || Math.abs(roboVcRot.scalePxPerMm - 0.1) > 1e-6) {
    throw new Error(`Expected calibration to survive HA entity_picture token rotation, got isUncalibrated=${roboVcRot.isUncalibrated} scale=${roboVcRot.scalePxPerMm}`);
  }

  // 26c. Optional manual calibration_points in YAML config calibrates Core Roborock map directly
  const roboYamlEl = new Cls();
  roboYamlEl.setConfig({
    type: "custom:presence-zone-studio-card",
    map_entity: "image.roborock_s8_downstairs",
    calibration_points: [
      { vacuum: { x: 20000, y: 20000 }, map: { x: 100, y: 100 } },
      { vacuum: { x: 30000, y: 20000 }, map: { x: 600, y: 100 } },
      { vacuum: { x: 20000, y: 30000 }, map: { x: 100, y: 600 } },
    ],
  });
  roboYamlEl.hass = coreRoboHass;
  const roboYamlVc = roboYamlEl._getViewConfig();
  if (roboYamlVc.isUncalibrated || Math.abs(roboYamlVc.scalePxPerMm - 0.05) > 1e-6) {
    throw new Error(`Expected YAML calibration_points to calibrate map directly (scale=0.05), got scale=${roboYamlVc.scalePxPerMm}`);
  }

  // 26d. Missing or unavailable configured map_entity displays clear EN & DE warning
  const noMapHass = makeHass();
  delete noMapHass.states["image.demo_vacuum_map"];
  noMapHass.states["image.roborock_offline"] = { state: "unavailable", attributes: { friendly_name: "Offline Map" } };
  const missEl = new Cls();
  missEl.setConfig({ type: "custom:presence-zone-studio-card", map_entity: "image.does_not_exist" });
  missEl.hass = noMapHass;
  if (!missEl.shadowRoot.innerHTML.includes('id="map-fallback-hint"') || !missEl.shadowRoot.innerHTML.includes("image.does_not_exist") || !missEl.shadowRoot.innerHTML.includes("was not found")) {
    throw new Error("Expected EN missing map_entity warning in #map-fallback-hint");
  }
  missEl.setConfig({ type: "custom:presence-zone-studio-card", map_entity: "image.roborock_offline", language: "de" });
  if (!missEl.shadowRoot.innerHTML.includes("nicht verfügbar oder liefert kein Bild")) {
    throw new Error("Expected DE unavailable map_entity warning in #map-fallback-hint");
  }
  roboEl.disconnectedCallback();
  roboReload.disconnectedCallback();
  roboYamlEl.disconnectedCallback();
  missEl.disconnectedCallback();
  console.log("Assertion 26 (Issue #11: Uncalibrated Core Roborock map, token-safe calibration, YAML points, & EN/DE feedback): PASSED");

  // 27. Issues #12 & #13: Light-mode contrast tokens & desktop overview sensor list height matching map panel
  const uiEl = new Cls();
  uiEl.setConfig({ type: "custom:presence-zone-studio-card", title: "ContrastAndLayout" });
  uiEl.hass = makeHass();
  const uiHtml = uiEl.shadowRoot.innerHTML;
  for (const badColor of ["color:#e0f2fe", "color:#6ee7b7", "color:#fde68a", "color:#fca5a5", "color:#93c5fd"]) {
    if (uiHtml.includes(badColor)) {
      throw new Error(`Found unreadable Light-Mode hardcoded text color '${badColor}' in rendered HTML`);
    }
  }
  if (!uiHtml.includes(".place-banner{") || !uiHtml.includes("color:var(--primary-text-color")) {
    throw new Error("Expected theme-adaptive var(--primary-text-color) on banners and toasts");
  }
  if (!uiHtml.includes('class="box overview-box"') || !uiHtml.includes("@media (min-width: 981px)") || !uiHtml.includes(".layout:has(.overview-box)") || !uiHtml.includes("max-height:none;")) {
    throw new Error("Expected desktop overview-box layout rules to stretch sensor list to map panel height");
  }
  uiEl.disconnectedCallback();
  console.log("Assertion 27 (Issues #12 & #13: Light-mode contrast & desktop overview sensor list height): PASSED");
}

runCardTests().catch((err) => { console.error(err); process.exit(1); });