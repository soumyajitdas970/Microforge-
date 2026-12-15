// MicroForge – browser IDE & flasher. 100% client-side, no backend.
import { ESPLoader, Transport } from "https://esm.sh/esptool-js@0.5.4";

/* ================= Boards & templates ================= */
const BOARDS = {
  esp32: {
    name: "ESP32 (Arduino C++)", lang: "cpp", main: "sketch.ino", baud: 115200, flash: "esptool", offset: "0x10000",
    help: "Compile your sketch to a .bin (Arduino IDE → Sketch → Export Compiled Binary, PlatformIO, or the GitHub Actions file). Drop the app .bin here (offset 0x10000). If you have a *.merged.bin, use offset 0x0.",
    cli: (n) => `esptool.py --chip esp32 --port COM3 write_flash 0x10000 ${n}.bin`,
    pins: [["GPIO2", "Onboard LED (most dev boards)"], ["GPIO0", "BOOT button / strapping pin"], ["GPIO1/3", "UART0 TX/RX (USB serial)"], ["GPIO21/22", "I2C SDA / SCL"], ["GPIO18/19/23/5", "SPI SCK / MISO / MOSI / SS"], ["GPIO34–39", "Input only, no pull-ups"], ["GPIO6–11", "Connected to flash – do not use"], ["ADC2", "Unusable while WiFi is on"], ["3V3 / GND / VIN", "Power – GPIOs are 3.3 V only!"]],
  },
  uno: {
    name: "Arduino Uno (Arduino C++)", lang: "cpp", main: "sketch.ino", baud: 9600, flash: "avr",
    help: "Compile your sketch to a .hex file (Arduino IDE → Sketch → Export Compiled Binary, or the GitHub Actions file) and drop it here.",
    cli: (n) => `avrdude -v -p atmega328p -c arduino -P COM3 -b115200 -D -U flash:w:${n}.hex:i`,
    pins: [["D13", "Onboard LED / SPI SCK"], ["D0/D1", "UART RX / TX (USB serial)"], ["D2/D3", "External interrupts"], ["D3,5,6,9,10,11", "PWM outputs"], ["D10–D13", "SPI SS / MOSI / MISO / SCK"], ["A4/A5", "I2C SDA / SCL"], ["A0–A5", "10-bit analog inputs"], ["5V / 3V3 / GND", "Power – GPIOs are 5 V"]],
  },
  pico: {
    name: "Raspberry Pi Pico (MicroPython)", lang: "python", main: "main.py", baud: 115200, flash: "micropython",
    help: "Your Pico must already run MicroPython (hold BOOTSEL, plug in, copy the .uf2 from micropython.org once). This IDE then uploads your .py files over USB – no compile step.",
    cli: () => `mpremote connect auto cp main.py :main.py + reset`,
    pins: [["GP25", "Onboard LED (Pico) – use 'LED' on Pico W"], ["GP0/GP1", "UART0 TX / RX"], ["GP4/GP5", "I2C0 SDA / SCL"], ["GP16–19", "SPI0 RX/CS/SCK/TX"], ["GP26–28", "ADC0–2"], ["VBUS/VSYS/3V3", "Power – GPIOs are 3.3 V only"]],
  },
  rpi: {
    name: "Raspberry Pi 3/4/5 (Python)", lang: "python", main: "main.py", baud: 115200, flash: "download",
    help: "A full Raspberry Pi runs Linux, so there is nothing to flash over USB from a browser. Download the script and copy it over SSH (see the Tools tab for a ready-made command).",
    cli: () => `scp main.py pi@raspberrypi.local:~/ && ssh pi@raspberrypi.local python3 main.py`,
    pins: [["GPIO17", "Common LED / relay pin"], ["GPIO2/3", "I2C SDA / SCL"], ["GPIO14/15", "UART TX / RX"], ["GPIO10/9/11/8", "SPI MOSI / MISO / SCLK / CE0"], ["GPIO18", "Hardware PWM0"], ["5V / 3V3 / GND", "Power – GPIOs are 3.3 V only"]],
  },
};

const TEMPLATES = {
  esp32: [
    ["Blink", `#define LED_PIN 2

void setup() {
  pinMode(LED_PIN, OUTPUT);
  Serial.begin(115200);
}

void loop() {
  digitalWrite(LED_PIN, HIGH);
  Serial.println("LED on");
  delay(500);
  digitalWrite(LED_PIN, LOW);
  delay(500);
}
`],
    ["WiFi scanner", `#include <WiFi.h>

void setup() {
  Serial.begin(115200);
  WiFi.mode(WIFI_STA);
  WiFi.disconnect();
}

void loop() {
  int n = WiFi.scanNetworks();
  Serial.printf("%d networks found\\n", n);
  for (int i = 0; i < n; i++) {
    Serial.printf("%s (%d dBm)\\n", WiFi.SSID(i).c_str(), WiFi.RSSI(i));
  }
  delay(5000);
}
`],
    ["Web server LED", `#include <WiFi.h>
#include <WebServer.h>

const char* ssid = "YOUR_WIFI";
const char* pass = "YOUR_PASSWORD";
WebServer server(80);
bool ledOn = false;

void handleRoot() {
  server.send(200, "text/html",
    String("<h1>ESP32</h1><a href='/toggle'>Toggle LED (now ") + (ledOn ? "ON" : "OFF") + ")</a>");
}
void handleToggle() {
  ledOn = !ledOn;
  digitalWrite(2, ledOn);
  server.sendHeader("Location", "/");
  server.send(303);
}

void setup() {
  pinMode(2, OUTPUT);
  Serial.begin(115200);
  WiFi.begin(ssid, pass);
  while (WiFi.status() != WL_CONNECTED) { delay(300); Serial.print("."); }
  Serial.println(WiFi.localIP());
  server.on("/", handleRoot);
  server.on("/toggle", handleToggle);
  server.begin();
}

void loop() { server.handleClient(); }
`],
    ["Sensor plotter", `// Prints a number each loop – open the Plotter tab to see a graph
void setup() {
  Serial.begin(115200);
}

void loop() {
  int v = analogRead(34);
  Serial.println(v);
  delay(50);
}
`],
  ],
  uno: [
    ["Blink", `void setup() {
  pinMode(LED_BUILTIN, OUTPUT);
}

void loop() {
  digitalWrite(LED_BUILTIN, HIGH);
  delay(1000);
  digitalWrite(LED_BUILTIN, LOW);
  delay(1000);
}
`],
    ["Analog read", `void setup() {
  Serial.begin(9600);
}

void loop() {
  int v = analogRead(A0);
  Serial.print("A0 = ");
  Serial.println(v);
  delay(200);
}
`],
    ["Button + LED", `const int BTN = 2;

void setup() {
  pinMode(BTN, INPUT_PULLUP);
  pinMode(LED_BUILTIN, OUTPUT);
}

void loop() {
  digitalWrite(LED_BUILTIN, digitalRead(BTN) == LOW);
}
`],
    ["Servo sweep", `#include <Servo.h>

Servo myServo;

void setup() {
  myServo.attach(9);
}

void loop() {
  for (int a = 0; a <= 180; a += 2) { myServo.write(a); delay(15); }
  for (int a = 180; a >= 0; a -= 2) { myServo.write(a); delay(15); }
}
`],
  ],
  pico: [
    ["Blink", `from machine import Pin
from time import sleep

led = Pin("LED", Pin.OUT)  # use Pin(25, Pin.OUT) on the original Pico

while True:
    led.toggle()
    print("tick")
    sleep(0.5)
`],
    ["Temperature sensor", `from machine import ADC
from time import sleep

sensor = ADC(4)

while True:
    v = sensor.read_u16() * 3.3 / 65535
    print("Temp: %.1f C" % (27 - (v - 0.706) / 0.001721))
    sleep(1)
`],
  ],
  rpi: [
    ["Blink (gpiozero)", `from gpiozero import LED
from time import sleep

led = LED(17)

while True:
    led.toggle()
    sleep(0.5)
`],
    ["System info", `import platform, os

print("Python", platform.python_version())
print("CPU temp:", open("/sys/class/thermal/thermal_zone0/temp").read().strip())
print("Load:", os.getloadavg())
`],
  ],
};

/* ================= Helpers / storage ================= */
const $ = (id) => document.getElementById(id);
const LS = {
  get: (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
  set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { toast("Storage full – export a Backup and delete old projects"); return false; } },
};
const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
const langFor = (n) => (/\.py$/i.test(n) ? "python" : /\.md$/i.test(n) ? "markdown" : /\.json$/i.test(n) ? "json" : /\.(ino|c|cpp|h|hpp)$/i.test(n) ? "cpp" : "plaintext");
const LANG_LABEL = { python: "Python", markdown: "Markdown", json: "JSON", cpp: "C++ (Arduino)", plaintext: "Text" };
const clone = (files) => files.map((f) => ({ name: f.name, code: f.code }));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let projects = LS.get("mf.projects", []);
let snaps = LS.get("mf.snaps", []);
let curId = LS.get("mf.current", null);
let counter = LS.get("mf.counter", 0);
let editor, diffEditor, monaco, fw = null, savedKey = "", viewSnap = null;

// migrate older single-file data
projects.forEach((p) => {
  if (!p.files) { p.files = [{ name: BOARDS[p.board].main, code: p.code || "" }]; p.active = 0; delete p.code; }
  if (!p.num) p.num = ++counter;
  counter = Math.max(counter, p.num);
});
snaps.forEach((s) => { if (!s.files) { s.files = [{ name: BOARDS[s.board]?.main || "sketch.ino", code: s.code || "" }]; delete s.code; } });

const persist = () => { LS.set("mf.projects", projects); LS.set("mf.snaps", snaps); LS.set("mf.current", curId); LS.set("mf.counter", counter); };
const cur = () => projects.find((p) => p.id === curId);

// firmware blobs in IndexedDB so "re-upload an old version" works offline
const idb = (() => {
  const open = () => new Promise((res, rej) => { const r = indexedDB.open("microforge", 1); r.onupgradeneeded = () => r.result.createObjectStore("fw"); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  const tx = async (mode, fn) => { const db = await open(); return new Promise((res, rej) => { const t = db.transaction("fw", mode); const rq = fn(t.objectStore("fw")); t.oncomplete = () => res(rq?.result); t.onerror = () => rej(t.error); }); };
  return { put: (k, v) => tx("readwrite", (s) => s.put(v, k)), get: (k) => tx("readonly", (s) => s.get(k)) };
})();

function toast(msg) { const t = $("toast"); t.textContent = msg; t.classList.add("show"); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove("show"), 2400); }
function log(msg, cls = "") { const el = $("log"); const s = document.createElement("span"); if (cls) s.className = cls; s.textContent = msg + "\n"; el.appendChild(s); el.scrollTop = el.scrollHeight; }
const fmtTime = (t) => new Date(t).toLocaleString([], { dateStyle: "medium", timeStyle: "short" });
const download = (name, data, type = "text/plain") => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([data], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); };
const safe = (s) => (s || "project").replace(/[^\w\-]+/g, "_");

/* ---- tiny ZIP writer (store, no compression) ---- */
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = (u) => { let c = -1; for (let i = 0; i < u.length; i++) c = CRC[(c ^ u[i]) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
function makeZip(files) {
  const enc = new TextEncoder(), parts = [], central = []; let off = 0;
  const d = new Date(), time = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1), date = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
  files.forEach((f) => {
    const name = enc.encode(f.name), data = enc.encode(f.code), crc = crc32(data);
    const lh = new DataView(new ArrayBuffer(30)); lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true); lh.setUint16(8, 0, true); lh.setUint16(10, time, true); lh.setUint16(12, date, true); lh.setUint32(14, crc, true); lh.setUint32(18, data.length, true); lh.setUint32(22, data.length, true); lh.setUint16(26, name.length, true); lh.setUint16(28, 0, true);
    parts.push(new Uint8Array(lh.buffer), name, data);
    const ch = new DataView(new ArrayBuffer(46)); ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, 0x0800, true); ch.setUint16(10, 0, true); ch.setUint16(12, time, true); ch.setUint16(14, date, true); ch.setUint32(16, crc, true); ch.setUint32(20, data.length, true); ch.setUint32(24, data.length, true); ch.setUint16(28, name.length, true); ch.setUint32(42, off, true);
    central.push(new Uint8Array(ch.buffer), name);
    off += 30 + name.length + data.length;
  });
  const csize = central.reduce((a, b) => a + b.length, 0);
  const end = new DataView(new ArrayBuffer(22)); end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true); end.setUint32(12, csize, true); end.setUint32(16, off, true);
  return new Blob([...parts, ...central, new Uint8Array(end.buffer)], { type: "application/zip" });
}
const downloadZip = (name, files) => download(name, makeZip(files), "application/zip");

/* ================= Project / file logic ================= */
function syncCurrent() { const p = cur(); if (p && editor && p.files[p.active]) p.files[p.active].code = editor.getValue(); }
const filesKey = () => JSON.stringify(cur()?.files || []);
function updateDirty() { syncCurrent(); $("dirty").textContent = filesKey() !== savedKey ? "● unsaved changes" : ""; }
const mainFile = (p) => p.files.find((f) => !/\.md$/i.test(f.name) && (BOARDS[p.board].lang === "python" ? /\.py$/i.test(f.name) : /\.ino$/i.test(f.name))) || p.files.find((f) => !/\.md$/i.test(f.name)) || p.files[0];
const codeFiles = (p) => p.files.filter((f) => !/\.md$/i.test(f.name));

function newProject(o = {}) {
  if (cur()) syncCurrent();
  const num = ++counter; // numbers never go back, even after deleting
  const board = o.board || cur()?.board || "esp32";
  const files = o.files || [{ name: BOARDS[board].main, code: (o.tpl ?? TEMPLATES[board][0][1]) }];
  const p = { id: uid(), num, name: (o.name || "").trim() || `Project ${num}`, board, files: clone(files), active: 0, updated: Date.now() };
  const rd = buildReadme(p); if (rd) p.files.push({ name: "README.md", code: rd });
  projects.unshift(p); persist(); openProject(p.id);
  snapshot("save", { label: "Project created" });
  return p;
}

function openProject(id) {
  if (cur()) syncCurrent();
  curId = id; const p = cur(); if (!p) return;
  closeDiff(); fw = null; $("fwInfo").textContent = "";
  $("projName").value = p.name; $("projNum").textContent = "#" + p.num; $("boardSel").value = p.board;
  loadFile(Math.min(p.active || 0, p.files.length - 1));
  savedKey = filesKey(); updateDirty();
  renderBoardInfo(); renderProjects(); renderHistory(); renderTemplates(); persist();
}

function loadFile(i) {
  const p = cur(); p.active = i; const f = p.files[i];
  closeDiff(true);
  editor.setValue(f.code);
  const lang = langFor(f.name); monaco.editor.setModelLanguage(editor.getModel(), lang);
  $("langBadge").textContent = LANG_LABEL[lang];
  renderTabs();
}
function renderTabs() {
  const p = cur(); const box = $("fileTabs"); box.innerHTML = "";
  p.files.forEach((f, i) => {
    const b = document.createElement("button"); b.className = "ftab" + (i === p.active ? " active" : "");
    b.innerHTML = `<span></span><i title="Delete file">×</i>`; b.firstChild.textContent = f.name;
    b.title = "Double-click to rename";
    b.onclick = (e) => { if (e.target.tagName === "I") delFile(i); else if (i !== p.active) { syncCurrent(); loadFile(i); } };
    b.ondblclick = () => renameFile(i);
    box.appendChild(b);
  });
}
function addFile(name, code = "") {
  const p = cur(); syncCurrent();
  name = (name || "").trim().replace(/[\\/]/g, "_"); if (!name) return;
  const ex = p.files.findIndex((f) => f.name === name);
  if (ex >= 0) { p.files[ex].code = code; loadFile(ex); return; }
  p.files.push({ name, code }); loadFile(p.files.length - 1); updateDirty();
}
function delFile(i) {
  const p = cur(); if (p.files.length < 2) return toast("A project needs at least one file");
  if (!confirm(`Delete ${p.files[i].name}? (older versions stay in History)`)) return;
  syncCurrent(); p.files.splice(i, 1); loadFile(Math.min(p.active, p.files.length - 1)); updateDirty();
}
function renameFile(i) {
  const p = cur(); const n = prompt("New file name", p.files[i].name); if (!n || n === p.files[i].name) return;
  if (p.files.some((f, j) => j !== i && f.name === n)) return toast("Name already used");
  syncCurrent(); p.files[i].name = n.trim(); loadFile(i); updateDirty();
}

async function readFiles(fileList) {
  const out = [];
  for (const f of fileList) {
    if (/\.(bin|hex|uf2|elf)$/i.test(f.name)) { setFw(f); out.push({ firmware: true }); continue; }
    if (f.size > 2_000_000) { toast(f.name + " is too big"); continue; }
    out.push({ name: f.name, code: await f.text() });
  }
  return out.filter((x) => !x.firmware);
}
async function uploadIntoProject(fileList) {
  const items = await readFiles(fileList); if (!items.length) return;
  const p = cur(); syncCurrent();
  const replaced = items.filter((it) => p.files.some((f) => f.name === it.name));
  if (replaced.length) snapshot("save", { label: "Before re-upload of " + replaced.map((r) => r.name).join(", ") });
  items.forEach((it) => { const ex = p.files.find((f) => f.name === it.name); if (ex) ex.code = it.code; else p.files.push({ name: it.name, code: it.code }); });
  const first = p.files.findIndex((f) => f.name === items[0].name); loadFile(first); updateDirty();
  toast(`${items.length} file(s) added${replaced.length ? ` (${replaced.length} replaced)` : ""}`);
}
async function newProjectFromFiles(fileList) {
  if (fileList.length === 1 && /\.json$/i.test(fileList[0].name)) {
    try {
      const d = JSON.parse(await fileList[0].text()); const ids = new Set(projects.map((p) => p.id)); const sids = new Set(snaps.map((s) => s.id));
      (d.projects || []).forEach((p) => !ids.has(p.id) && projects.push(p)); (d.snaps || []).forEach((s) => !sids.has(s.id) && snaps.push(s));
      counter = Math.max(counter, d.counter || 0, ...projects.map((p) => p.num || 0)); persist(); renderProjects(); return toast("Backup imported");
    } catch { /* not a backup – treat as code */ }
  }
  const items = await readFiles(fileList); if (!items.length) return;
  const py = items.some((i) => /\.py$/i.test(i.name));
  newProject({ board: py ? (cur()?.board === "rpi" ? "rpi" : "pico") : (cur()?.board === "uno" ? "uno" : "esp32"), files: items });
}

/* ---- project list ---- */
function renderProjects() {
  const q = $("projFilter").value.toLowerCase(); const ul = $("projList"); ul.innerHTML = "";
  projects.filter((p) => p.name.toLowerCase().includes(q)).forEach((p) => {
    const li = document.createElement("li"); if (p.id === curId) li.classList.add("active");
    li.innerHTML = `<div class="t"><span></span><span class="pill"></span></div><div class="s"></div><div class="acts"><button data-a="dup">Duplicate</button><button data-a="zip">Zip</button><button data-a="del">Delete</button></div>`;
    li.querySelector(".t span").textContent = `#${p.num} ${p.name}`; li.querySelector(".pill").textContent = p.board;
    li.querySelector(".s").textContent = `${p.files.length} file(s) · edited ${fmtTime(p.updated)}`;
    li.onclick = (e) => {
      const a = e.target.dataset.a;
      if (a === "dup") { e.stopPropagation(); if (p.id === curId) syncCurrent(); newProject({ board: p.board, files: p.files.filter((f) => f.name !== "README.md"), name: "" }); toast("Duplicated as a new numbered project"); }
      else if (a === "zip") { e.stopPropagation(); downloadZip(safe(p.name) + ".zip", p.files); }
      else if (a === "del") { e.stopPropagation(); if (confirm(`Delete "${p.name}" and all its history?`)) { projects = projects.filter((x) => x.id !== p.id); snaps = snaps.filter((s) => s.pid !== p.id); if (!projects.length) { curId = null; newProject({ board: p.board }); } else openProject(projects[0].id); persist(); } }
      else { openProject(p.id); closeSidebar(); }
    };
    ul.appendChild(li);
  });
}

/* ================= History ================= */
function snapshot(kind = "save", extra = {}) {
  const p = cur(); syncCurrent();
  if (kind !== "upload" && $("autoReadme").checked) refreshReadme(true);
  p.updated = Date.now(); savedKey = filesKey();
  const s = { id: uid(), pid: p.id, time: Date.now(), kind, board: p.board, files: clone(p.files), ...extra };
  snaps.unshift(s); persist(); updateDirty(); renderHistory(); renderProjects(); return s;
}
function renderHistory() {
  const ul = $("histList"); ul.innerHTML = ""; const list = snaps.filter((s) => s.pid === curId);
  if (!list.length) { ul.innerHTML = `<li class="s" style="cursor:default">No versions yet. Press Save or Upload.</li>`; return; }
  list.forEach((s, i) => {
    const li = document.createElement("li"); if (viewSnap?.id === s.id) li.classList.add("active");
    const res = s.kind === "upload" ? `<span class="pill ${s.ok ? "ok" : "err"}">${s.ok ? "uploaded" : "failed"}</span>` : `<span class="pill">saved</span>`;
    li.innerHTML = `<div class="t"><span>v${list.length - i}</span>${res}</div><div class="s"></div><div class="acts"><button data-a="restore">Restore</button><button data-a="reup">Re-upload</button><button data-a="zip">Zip</button></div>`;
    li.querySelector(".s").textContent = (s.label ? s.label + " · " : "") + fmtTime(s.time) + (s.fwName ? ` · ${s.fwName}` : "") + ` · ${s.files.length} file(s)`;
    li.onclick = async (e) => {
      const a = e.target.dataset.a;
      if (a === "restore") { e.stopPropagation(); restoreSnap(s); }
      else if (a === "reup") { e.stopPropagation(); await reupload(s); }
      else if (a === "zip") { e.stopPropagation(); downloadZip(`${safe(cur().name)}_v${list.length - i}.zip`, s.files); }
      else showDiff(s);
    };
    ul.appendChild(li);
  });
}
function restoreSnap(s) {
  snapshot("save", { label: "Before restoring an older version" });
  const p = cur(); p.files = clone(s.files); p.active = 0; loadFile(0); updateDirty(); toast("Version restored – press Save to keep it");
}
async function reupload(s) {
  const flashType = BOARDS[s.board].flash;
  if (!s.fwKey && (flashType === "esptool" || flashType === "avr")) return toast("No firmware was stored for that version");
  const p = cur(); if (p.board !== s.board) { p.board = s.board; $("boardSel").value = s.board; renderBoardInfo(); }
  p.files = clone(s.files); p.active = 0; loadFile(0);
  if (s.fwKey) { const buf = await idb.get(s.fwKey); if (buf) { fw = { name: s.fwName, buf }; $("fwInfo").textContent = `${s.fwName} (${buf.byteLength} B)`; if (s.offset) $("fwOffset").value = s.offset; } }
  flash();
}
function showDiff(s) {
  syncCurrent(); const p = cur(); const name = p.files[p.active].name;
  viewSnap = s; $("editor").hidden = true; $("diff").hidden = false; $("btnCloseDiff").hidden = false; $("btnRestore").hidden = false;
  if (!diffEditor) diffEditor = monaco.editor.createDiffEditor($("diff"), { automaticLayout: true, readOnly: true, renderSideBySide: window.innerWidth > 900, theme: monacoTheme() });
  const old = s.files.find((f) => f.name === name); const lang = langFor(name);
  diffEditor.setModel({ original: monaco.editor.createModel(old ? old.code : "", lang), modified: monaco.editor.createModel(p.files[p.active].code, lang) });
  $("dirty").textContent = old ? `Comparing ${name} with v${snaps.filter((x) => x.pid === curId).length - snaps.filter((x) => x.pid === curId).indexOf(s)}` : `${name} did not exist in that version`;
  renderHistory();
}
function closeDiff(quiet) { viewSnap = null; $("diff").hidden = true; $("editor").hidden = false; $("btnCloseDiff").hidden = true; $("btnRestore").hidden = true; if (!quiet) { renderHistory(); updateDirty(); } editor?.layout(); }

/* ================= Templates / board info ================= */
function renderTemplates() {
  const ul = $("tplList"); ul.innerHTML = "";
  TEMPLATES[cur().board].forEach(([name, code]) => {
    const li = document.createElement("li"); li.innerHTML = `<div class="t"><span></span></div><div class="s">Open as a new project</div>`;
    li.querySelector("span").textContent = name; li.onclick = () => { newProject({ board: cur().board, tpl: code }); closeSidebar(); };
    ul.appendChild(li);
  });
}
function renderBoardInfo() {
  const b = BOARDS[cur().board];
  $("fwHelp").textContent = b.help; $("serBaud").value = String(b.baud);
  $("offsetWrap").style.display = b.flash === "esptool" ? "" : "none";
  if (b.flash === "esptool") $("fwOffset").value = b.offset;
  $("drop").style.display = b.flash === "esptool" || b.flash === "avr" ? "" : "none";
  $("btnFlash").textContent = b.flash === "download" ? "⬇ Get on Pi" : "⚡ Upload";
  $("pinBody").innerHTML = `<table class="pins"><tr><th>Pin</th><th>Notes</th></tr>${b.pins.map(([a, c]) => `<tr><td>${a}</td><td>${c}</td></tr>`).join("")}</table>`;
}

/* ================= Auto README (rule-based, not AI) ================= */
const README_MARK = "<!-- auto-generated by MicroForge. Delete this line to stop automatic updates. -->";
const CPP_LIBS = {
  "WiFi.h": "Connects the board to WiFi", "WebServer.h": "Runs a small web server on the board", "HTTPClient.h": "Sends requests to websites / APIs",
  "WiFiClientSecure.h": "Secure (HTTPS) connections", "PubSubClient.h": "MQTT messages – install the library “PubSubClient”", "Wire.h": "I2C communication with sensors and displays (built in)",
  "SPI.h": "SPI communication (built in)", "Servo.h": "Controls servo motors (on ESP32 install “ESP32Servo”)", "DHT.h": "DHT11/DHT22 temperature + humidity sensor – install “DHT sensor library” (Adafruit)",
  "LiquidCrystal.h": "Text LCD screen (built in)", "LiquidCrystal_I2C.h": "I2C text LCD – install “LiquidCrystal I2C”", "Adafruit_SSD1306.h": "OLED screen – install “Adafruit SSD1306” and “Adafruit GFX”",
  "Adafruit_GFX.h": "Graphics for screens – install “Adafruit GFX Library”", "Adafruit_NeoPixel.h": "Colour LED strips – install “Adafruit NeoPixel”", "EEPROM.h": "Saves small data that survives power-off",
  "Preferences.h": "Saves settings in flash memory (ESP32)", "BluetoothSerial.h": "Classic Bluetooth serial (ESP32)", "ArduinoJson.h": "Reads and writes JSON – install “ArduinoJson”",
  "SoftwareSerial.h": "Extra serial ports on any pins (Uno)", "ESPAsyncWebServer.h": "Fast web server – install “ESP Async WebServer”", "time.h": "Time / internet clock functions",
};
const PY_LIBS = {
  machine: "Controls pins, ADC, PWM, I2C on MicroPython boards", time: "Delays and clocks", utime: "Delays and clocks (MicroPython)", network: "WiFi on MicroPython boards", urequests: "Sends HTTP requests (MicroPython)",
  requests: "Sends HTTP requests", gpiozero: "Easy GPIO on Raspberry Pi", "RPi.GPIO": "Classic GPIO on Raspberry Pi", dht: "DHT temperature sensor (MicroPython)", neopixel: "Colour LED strips", ssd1306: "OLED screen driver",
  json: "Reads and writes JSON", ujson: "Reads and writes JSON (MicroPython)", socket: "Network sockets", random: "Random numbers", os: "Files and system info", platform: "System info", bluetooth: "Bluetooth Low Energy",
};

function bodyOf(code, re) {
  const m = re.exec(code); if (!m) return null; let i = m.index + m[0].length, d = 1, s = i;
  for (; i < code.length && d > 0; i++) { if (code[i] === "{") d++; else if (code[i] === "}") d--; }
  return code.slice(s, i - 1);
}
function stripCpp(code) { return code.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, " ")).replace(/\/\/[^\n]*/g, ""); }

function explainCpp(line, defs) {
  let m; const pn = (x) => { x = x.trim(); const v = defs[x]; return v !== undefined ? `${x} (pin ${v})` : /^\d+$/.test(x) ? `pin ${x}` : x; };
  line = line.trim();
  if ((m = line.match(/pinMode\s*\(\s*(\w+)\s*,\s*(\w+)/))) return `Sets ${pn(m[1])} as ${m[2] === "OUTPUT" ? "an output" : m[2] === "INPUT_PULLUP" ? "an input with a pull-up resistor" : "an input"}`;
  if ((m = line.match(/digitalWrite\s*\(\s*(\w+)\s*,\s*([^)]+)\)/))) return m[2].trim() === "HIGH" ? `Turns ${pn(m[1])} ON` : m[2].trim() === "LOW" ? `Turns ${pn(m[1])} OFF` : `Sets ${pn(m[1])} to ${m[2].trim()}`;
  if ((m = line.match(/(?:(\w+)\s*=\s*)?digitalRead\s*\(\s*(\w+)/))) return `Reads the ON/OFF state of ${pn(m[2])}${m[1] ? ` into “${m[1]}”` : ""}`;
  if ((m = line.match(/(?:(\w+)\s*=\s*)?analogRead\s*\(\s*(\w+)/))) return `Reads the analog value on ${pn(m[2])}${m[1] ? ` into “${m[1]}”` : ""}`;
  if ((m = line.match(/(?:analogWrite|ledcWrite)\s*\(\s*(\w+)\s*,\s*([^)]+)\)/))) return `Sets PWM (brightness/speed) on ${pn(m[1])} to ${m[2].trim()}`;
  if ((m = line.match(/delay\s*\(\s*([^)]+)\)/))) return `Waits ${m[1].trim()} ms`;
  if ((m = line.match(/delayMicroseconds\s*\(\s*([^)]+)\)/))) return `Waits ${m[1].trim()} µs`;
  if ((m = line.match(/Serial\.begin\s*\(\s*(\d+)/))) return `Starts the serial connection at ${m[1]} baud`;
  if ((m = line.match(/Serial\.(?:print|println|printf)\s*\(\s*"([^"]*)"/))) return `Prints “${m[1].replace(/\\n/g, "").trim()}” to the Serial Monitor`;
  if ((m = line.match(/Serial\.(?:print|println)\s*\(\s*([^;]+)\)\s*;/))) return `Prints ${m[1].trim()} to the Serial Monitor`;
  if (/Serial\.read|Serial\.available/.test(line)) return "Reads data sent from the computer over serial";
  if (/WiFi\.begin/.test(line)) return "Connects to the WiFi network";
  if (/WiFi\.mode/.test(line)) return "Chooses the WiFi mode";
  if ((m = line.match(/\w+\.on\s*\(\s*"([^"]*)"/))) return `Adds the web page “${m[1]}”`;
  if (/\.begin\s*\(\s*\)\s*;/.test(line) && /server/i.test(line)) return "Starts the web server";
  if (/handleClient/.test(line)) return "Answers incoming web requests";
  if (/Wire\.begin/.test(line)) return "Starts I2C";
  if ((m = line.match(/(\w+)\.attach\s*\(\s*(\w+)/))) return `Connects ${m[1]} to ${pn(m[2])}`;
  if ((m = line.match(/(\w+)\.write\s*\(\s*([^)]+)\)/)) && /servo|myServo/i.test(m[1])) return `Moves ${m[1]} to ${m[2].trim()}°`;
  if ((m = line.match(/^if\s*\((.*)\)/))) return `Checks if ${m[1].trim()}`;
  if ((m = line.match(/^while\s*\((.*)\)/))) return `Repeats while ${m[1].trim()}`;
  if (/^for\s*\(/.test(line)) return "Repeats a block of code several times";
  if (/esp_deep_sleep_start|ESP\.deepSleep/.test(line)) return "Puts the board into deep sleep";
  return null;
}
function explainPy(line) {
  let m; line = line.trim();
  if ((m = line.match(/(?:time\.|utime\.)?sleep(?:_ms)?\s*\(\s*([^)]+)\)/))) return `Waits ${m[1].trim()}${/sleep_ms/.test(line) ? " ms" : " s"}`;
  if ((m = line.match(/(\w+)\.toggle\s*\(/))) return `Flips ${m[1]} (ON↔OFF)`;
  if ((m = line.match(/(\w+)\.on\s*\(/))) return `Turns ${m[1]} ON`;
  if ((m = line.match(/(\w+)\.off\s*\(/))) return `Turns ${m[1]} OFF`;
  if ((m = line.match(/(\w+)\.value\s*\(\s*([^)]+)\)/))) return `Sets ${m[1]} to ${m[2].trim()}`;
  if ((m = line.match(/(?:(\w+)\s*=\s*)?(\w+)\.read_u16\s*\(/))) return `Reads the analog value from ${m[2]}${m[1] ? ` into “${m[1]}”` : ""}`;
  if ((m = line.match(/^print\s*\(\s*(.*)\)\s*$/))) return `Prints ${m[1].trim()}`;
  if (/\.connect\s*\(/.test(line)) return "Connects (WiFi / network)";
  if ((m = line.match(/^if\s+(.*):/))) return `Checks if ${m[1]}`;
  if ((m = line.match(/^for\s+(.*):/))) return `Repeats: for ${m[1]}`;
  if ((m = line.match(/GPIO\.output\s*\(\s*(\w+)\s*,\s*([^)]+)\)/))) return `Sets pin ${m[1]} to ${m[2].trim()}`;
  return null;
}

function analyzeProject(p) {
  const py = BOARDS[p.board].lang === "python";
  const files = codeFiles(p).filter((f) => (py ? /\.py$/i.test(f.name) : /\.(ino|c|cpp|h|hpp)$/i.test(f.name)));
  const all = files.map((f) => (py ? f.code : stripCpp(f.code))).join("\n");
  const raw = files.map((f) => f.code).join("\n");
  const A = { py, files, lines: raw.split("\n").length, libs: [], pins: {}, funcs: [], feats: [], routes: [], baud: null, steps: { setup: [], loop: [] }, warn: [], defs: {} };

  if (!py) {
    for (const m of all.matchAll(/#define\s+(\w+)\s+(\w+)/g)) A.defs[m[1]] = m[2];
    for (const m of all.matchAll(/(?:const\s+|constexpr\s+)?(?:int|byte|uint8_t)\s+(\w+)\s*=\s*(\d+)\s*;/g)) if (!(m[1] in A.defs)) A.defs[m[1]] = m[2];
    for (const m of all.matchAll(/#include\s*[<"]([^>"]+)[>"]/g)) A.libs.push([m[1], CPP_LIBS[m[1]] || "See this library's documentation"]);
    const role = { pinMode: null, digitalWrite: "output", digitalRead: "input", analogRead: "analog input", analogWrite: "PWM output", ledcWrite: "PWM output", tone: "sound output" };
    for (const m of all.matchAll(/\b(pinMode|digitalWrite|digitalRead|analogRead|analogWrite|ledcWrite|tone)\s*\(\s*(\w+)\s*(?:,\s*(\w+))?/g)) {
      let r = role[m[1]]; if (m[1] === "pinMode") r = m[3] === "OUTPUT" ? "output" : m[3] === "INPUT_PULLUP" ? "input (pull-up)" : "input";
      const key = m[2] in A.defs ? `${m[2]} (pin ${A.defs[m[2]]})` : /^\d+$/.test(m[2]) ? `Pin ${m[2]}` : m[2];
      (A.pins[key] ||= new Set()).add(r);
    }
    for (const m of all.matchAll(/^[ \t]*(?:void|int|float|bool|long|String|char|byte|double|unsigned\s+\w+|uint\d+_t)\s+(\w+)\s*\(([^)]*)\)\s*\{/gm)) {
      if (["setup", "loop"].includes(m[1])) continue;
      const before = all.slice(0, m.index).split("\n"); const rawBefore = raw.split("\n"); let note = "";
      const idx = raw.indexOf(m[0].trim()); if (idx > 0) { const prev = raw.slice(0, idx).trimEnd().split("\n").pop().trim(); if (prev.startsWith("//")) note = prev.replace(/^\/\/\s*/, ""); }
      A.funcs.push([m[1], m[2].trim(), note]);
    }
    const sb = bodyOf(all, /\bvoid\s+setup\s*\(\s*(?:void)?\s*\)\s*\{/), lb = bodyOf(all, /\bvoid\s+loop\s*\(\s*(?:void)?\s*\)\s*\{/);
    A.hasSetup = sb !== null; A.hasLoop = lb !== null;
    const toSteps = (b) => (b || "").split(/;|\{|\}/).map((l) => explainCpp(l, A.defs)).filter(Boolean);
    A.steps.setup = toSteps(sb); A.steps.loop = toSteps(lb); A.loopBody = lb || "";
    const baud = all.match(/Serial\.begin\s*\(\s*(\d+)/); if (baud) A.baud = +baud[1];
    for (const m of all.matchAll(/\.on\s*\(\s*"([^"]*)"/g)) A.routes.push(m[1]);
    const t = all;
    if (/WiFi\.begin|WiFi\.softAP/.test(t)) A.feats.push("connects to WiFi");
    if (/WebServer|ESPAsyncWebServer/.test(t)) A.feats.push(`runs a web server${A.routes.length ? " with " + A.routes.length + " page(s)" : ""}`);
    if (/HTTPClient/.test(t)) A.feats.push("sends HTTP requests");
    if (/PubSubClient/.test(t)) A.feats.push("sends/receives MQTT messages");
    if (/BluetoothSerial|BLEDevice/.test(t)) A.feats.push("uses Bluetooth");
    if (/Servo/.test(t)) A.feats.push("moves a servo motor");
    if (/DHT/.test(t)) A.feats.push("reads a DHT temperature/humidity sensor");
    if (/SSD1306|LiquidCrystal/.test(t)) A.feats.push("shows text on a screen");
    if (/NeoPixel/.test(t)) A.feats.push("controls colour LEDs");
    if (/attachInterrupt/.test(t)) A.feats.push("reacts to pin interrupts");
    if (/deepSleep|deep_sleep/.test(t)) A.feats.push("uses deep sleep to save power");
    if (/Serial\.(read|available)/.test(t)) A.feats.push("accepts commands over serial");
    if (/analogRead/.test(t)) A.feats.push("reads analog sensor values");
    if (/digitalWrite[^;]*HIGH/.test(t) && /digitalWrite[^;]*LOW/.test(t) && /delay\s*\(/.test(lb || "")) A.feats.unshift("blinks an output");
    // warnings
    if (!A.hasSetup || !A.hasLoop) A.warn.push("A sketch needs both setup() and loop(). One or both are missing.");
    if (/delay\s*\(\s*\d{4,}/.test(lb || "") && !/millis\s*\(/.test(t)) A.warn.push("delay() stops everything while it waits. Long delays make buttons and web pages feel slow. millis() is better for multitasking.");
    if (/Serial\.(print|println|printf)/.test(t) && !/Serial\.begin/.test(t)) A.warn.push("Serial is used but Serial.begin(...) is missing, so nothing will show in the Serial Monitor.");
    if (/WiFi\.begin\s*\(\s*"/.test(raw) || /pass(word)?\s*=\s*"(?!YOUR)/i.test(raw)) A.warn.push("A WiFi password may be written in the code. Do not share this project publicly with a real password inside.");
    if (p.board === "esp32") {
      if (Object.keys(A.pins).some((k) => /\b(6|7|8|9|10|11)\b\)?$/.test(k.replace(/^Pin /, "")) && /pin (6|7|8|9|10|11)\)|^Pin (6|7|8|9|10|11)$/.test(k))) A.warn.push("GPIO 6–11 are used by the ESP32 flash chip. Using them can crash the board.");
      if (/WiFi\.begin/.test(t) && /analogRead\s*\(\s*(0|2|4|12|13|14|15|25|26|27)\b/.test(t)) A.warn.push("ADC2 pins do not work while WiFi is on.");
      A.warn.push("ESP32 pins are 3.3 V only. 5 V signals can damage them.");
    }
    if (p.board === "uno" && /\bString\b/.test(t)) A.warn.push("The String class can use up the Uno's small memory (2 KB) over time. Plain char arrays are safer.");
    if (A.baud && A.baud !== BOARDS[p.board].baud) A.warn.push(`Serial speed is ${A.baud}, set the Serial Monitor to the same number.`);
  } else {
    for (const m of all.matchAll(/^\s*(?:import\s+([\w.]+)|from\s+([\w.]+)\s+import)/gm)) { const n = (m[1] || m[2]).split(".")[0]; const full = (m[1] || m[2]); const k = PY_LIBS[full] ? full : n; if (!A.libs.some((l) => l[0] === k)) A.libs.push([k, PY_LIBS[k] || "See this module's documentation"]); }
    const add = (k, r) => (A.pins[k] ||= new Set()).add(r);
    for (const m of all.matchAll(/Pin\s*\(\s*("?\w+"?)\s*(?:,\s*Pin\.(OUT|IN)(?:,\s*Pin\.(PULL_UP))?)?/g)) add(`Pin ${m[1].replace(/"/g, "")}`, m[2] === "OUT" ? "output" : m[2] === "IN" ? (m[3] ? "input (pull-up)" : "input") : "pin");
    for (const m of all.matchAll(/\b(LED|Button|Buzzer|Servo|Motor|PWMLED|MotionSensor|DistanceSensor)\s*\(\s*(\d+)/g)) add(`GPIO${m[2]} (${m[1]})`, m[1] === "Button" || m[1] === "MotionSensor" ? "input" : "output");
    for (const m of all.matchAll(/GPIO\.setup\s*\(\s*(\w+)\s*,\s*GPIO\.(OUT|IN)/g)) add(`GPIO${m[1]}`, m[2] === "OUT" ? "output" : "input");
    for (const m of all.matchAll(/\bADC\s*\(\s*(?:Pin\s*\(\s*)?(\d+)/g)) add(`ADC ${m[1]}`, "analog input");
    for (const m of all.matchAll(/^def\s+(\w+)\s*\(([^)]*)\)\s*:\s*\n?\s*(?:"""([^"]*)"""|#\s*(.*))?/gm)) A.funcs.push([m[1], m[2].trim(), (m[3] || m[4] || "").trim()]);
    const lines = all.split("\n"); const wi = lines.findIndex((l) => /^while\s+True\s*:/.test(l));
    const pre = lines.slice(0, wi >= 0 ? wi : lines.length).filter((l) => l && !/^\s/.test(l) && !/^(import|from|def|class|#|@)/.test(l));
    A.steps.setup = pre.map(explainPy).filter(Boolean);
    if (wi >= 0) { const body = []; for (let i = wi + 1; i < lines.length; i++) { if (lines[i].trim() === "") continue; if (!/^\s/.test(lines[i])) break; body.push(lines[i]); } A.steps.loop = body.map(explainPy).filter(Boolean); A.loopBody = body.join("\n"); A.hasLoop = true; } else A.hasLoop = false;
    const t = all;
    if (/network\.WLAN|wlan\.connect/.test(t)) A.feats.push("connects to WiFi");
    if (/urequests|requests\./.test(t)) A.feats.push("sends HTTP requests");
    if (/socket\./.test(t)) A.feats.push("uses network sockets");
    if (/\.toggle\(|\.on\(\)|\.off\(\)/.test(t) && /sleep/.test(t)) A.feats.unshift("blinks or switches an output");
    if (/ADC|read_u16/.test(t)) A.feats.push("reads analog values");
    if (/PWM/.test(t)) A.feats.push("uses PWM (dimming / motor speed)");
    if (/I2C/.test(t)) A.feats.push("talks to I2C devices");
    if (/print\s*\(/.test(t)) A.feats.push("prints messages you can read in the serial console");
    if (A.loopBody !== undefined && /sleep\s*\(\s*(\d{2,}|[3-9])\s*\)/.test(A.loopBody)) A.warn.push("Long sleep() calls freeze the program. Use timers or time.ticks_ms() if the program must react quickly.");
    if (/ssid|password/i.test(raw) && /connect\s*\(\s*"/.test(raw)) A.warn.push("A WiFi password may be written in the code. Do not share this project publicly with a real password inside.");
    if (p.board === "pico" || p.board === "rpi") A.warn.push("Pins are 3.3 V only. 5 V signals can damage them.");
    if (!A.hasLoop) A.warn.push("No “while True:” loop found, so the program runs once and stops.");
  }
  return A;
}

function buildReadme(p) {
  const A = analyzeProject(p); if (!A.files.length) return null;
  const b = BOARDS[p.board]; const out = [README_MARK, "", `# ${p.name}`, ""];
  out.push(`**Board:** ${b.name} · **Files:** ${A.files.map((f) => f.name).join(", ")} · **Lines of code:** ${A.lines} · **Updated:** ${new Date().toLocaleDateString()}`, "");
  out.push("## What it does", "");
  const pins = Object.entries(A.pins);
  const outs = pins.filter(([, r]) => [...r].some((x) => /output|PWM|sound/.test(x))).length, ins = pins.filter(([, r]) => [...r].some((x) => /input/.test(x))).length;
  const bits = [...A.feats]; if (outs && !bits.some((x) => /blink/.test(x))) bits.unshift(`controls ${outs} output pin${outs > 1 ? "s" : ""}`); if (ins && !bits.includes("reads analog sensor values") && !bits.includes("reads analog values")) bits.push(`reads ${ins} input pin${ins > 1 ? "s" : ""}`);
  if (A.baud) bits.push(`prints to the Serial Monitor at ${A.baud} baud`);
  out.push(bits.length ? `This ${A.py ? "program" : "sketch"} ${bits.join(", ").replace(/, ([^,]*)$/, " and $1")}.` : `A basic ${A.py ? "Python program" : "sketch"}. No special hardware features were detected.`, "");
  if (pins.length) { out.push("## Pins used", "", "| Pin | Used as |", "|---|---|"); pins.forEach(([k, r]) => out.push(`| ${k} | ${[...r].join(", ")} |`)); out.push(""); }
  if (A.libs.length) { out.push("## Libraries / modules", ""); A.libs.forEach(([n, d]) => out.push(`- **${n}** – ${d}`)); out.push(""); }
  if (A.routes.length) { out.push("## Web pages", ""); [...new Set(A.routes)].forEach((r) => out.push(`- \`${r}\``)); out.push(""); }
  out.push("## How it works", "");
  const sec = (title, steps) => { if (!steps.length) return; out.push(`**${title}**`, ""); steps.slice(0, 14).forEach((s, i) => out.push(`${i + 1}. ${s}`)); if (steps.length > 14) out.push(`… and ${steps.length - 14} more step(s)`); out.push(""); };
  if (A.py) { sec("At start (runs once)", A.steps.setup); sec("Main loop (repeats forever)", A.steps.loop); }
  else { sec("setup() – runs once at power-on", A.steps.setup); sec("loop() – repeats forever", A.steps.loop); }
  if (!A.steps.setup.length && !A.steps.loop.length) out.push("_No simple steps could be detected automatically._", "");
  if (A.funcs.length) { out.push("## Functions", ""); A.funcs.forEach(([n, a, d]) => out.push(`- \`${n}(${a})\`${d ? " – " + d : ""}`)); out.push(""); }
  out.push("## How to upload", "", ...(b.flash === "esptool" || b.flash === "avr" ? [`1. Compile the sketch to a ${b.flash === "avr" ? ".hex" : ".bin"} file (Arduino IDE → Sketch → Export Compiled Binary).`, "2. Open MicroForge → Firmware tab → drop the file.", "3. Press **Upload** and choose the USB port."] : b.flash === "micropython" ? ["1. Make sure MicroPython is on the Pico.", "2. Press **Upload** in MicroForge and choose the USB port."] : [`Copy the file to your Pi and run it:`, "", "```", b.cli("main"), "```"]), "");
  if (A.warn.length) { out.push("## Things to watch out for", ""); A.warn.forEach((w) => out.push(`- ${w}`)); out.push(""); }
  out.push("---", "_This README was written by simple automatic rules, not by AI. It can be incomplete – check it against your code._", "");
  return out.join("\n");
}
function refreshReadme(onlyIfAuto) {
  const p = cur(); const i = p.files.findIndex((f) => f.name === "README.md");
  if (onlyIfAuto && i >= 0 && !p.files[i].code.includes(README_MARK)) return;
  const rd = buildReadme(p); if (!rd) return;
  if (i >= 0) { p.files[i].code = rd; if (p.active === i) { editor.setValue(rd); } } else p.files.push({ name: "README.md", code: rd });
  renderTabs();
}
function generateReadmeNow() {
  syncCurrent(); const p = cur(); const i = p.files.findIndex((f) => f.name === "README.md");
  if (i >= 0 && !p.files[i].code.includes(README_MARK) && !confirm("README.md was edited by you. Replace it with a new automatic one?")) return;
  refreshReadme(false); const j = p.files.findIndex((f) => f.name === "README.md"); loadFile(j); updateDirty(); toast("README.md written");
}

/* ================= Quick check (not a compiler) ================= */
function quickCheck() {
  syncCurrent(); const p = cur(); const A = analyzeProject(p); const issues = []; const py = A.py;
  A.files.forEach((f) => {
    const code = py ? f.code.replace(/#[^\n]*/g, "") : stripCpp(f.code);
    const clean = code.replace(/"(\\.|[^"\\])*"|'(\\.|[^'\\])*'/g, '""');
    const st = []; const pairs = { ")": "(", "]": "[", "}": "{" }; let line = 1;
    for (const ch of clean) { if (ch === "\n") line++; else if ("([{".includes(ch)) st.push([ch, line]); else if (")]}".includes(ch)) { const t = st.pop(); if (!t || t[0] !== pairs[ch]) { issues.push(`${f.name}:${line}  Unexpected “${ch}”`); break; } } }
    st.forEach(([c, l]) => issues.push(`${f.name}:${l}  “${c}” is never closed`));
    if (py) {
      f.code.split("\n").forEach((l, i) => { if (/^\s*print\s+[^(=\s]/.test(l)) issues.push(`${f.name}:${i + 1}  print needs brackets in Python 3`); if (/^\t+ +|^ +\t/.test(l)) issues.push(`${f.name}:${i + 1}  Tabs and spaces are mixed`); if (/^\s*(if|elif|else|for|while|def|class)\b[^#]*[^:\s#]\s*(#.*)?$/.test(l) && !/[,(\[{\\]\s*$/.test(l) && !/:/.test(l)) issues.push(`${f.name}:${i + 1}  Missing “:” at the end?`); });
    } else {
      code.split("\n").forEach((l, i) => {
        const t = l.trim();
        const call = /^(Serial\.\w+|digitalWrite|pinMode|delay|delayMicroseconds|analogWrite|ledcWrite|WiFi\.\w+|server\.\w+|\w+\.(?:begin|attach|write|print|println))\s*\(.*\)\s*$/.test(t);
        const decl = /^(int|float|bool|long|char|byte|double|String|const\s+\w+)\s+\w+\s*=\s*[^;{}(]*$/.test(t) && !/[,(]\s*$/.test(t);
        if (call || decl) issues.push(`${f.name}:${i + 1}  Missing “;” at the end?`);
      });
    }
  });
  if (!py && !A.hasSetup) issues.push("No setup() function found");
  if (!py && !A.hasLoop) issues.push("No loop() function found");
  showPanel("log"); $("log").textContent = "";
  if (!issues.length) { log("✓ Quick check found no simple mistakes.", "l-ok"); log("This is NOT a real compile. Errors about libraries or types only show up in Arduino IDE / PlatformIO.", "l-info"); }
  else { log(`Found ${issues.length} possible problem(s):`, "l-err"); issues.slice(0, 30).forEach((i) => log("  • " + i)); log("Some may be false alarms. This is a simple check, not a compiler.", "l-info"); }
  A.warn.forEach((w) => log("  ! " + w, "l-info"));
}

/* ================= Share ================= */
async function pack(obj) { const s = new Blob([JSON.stringify(obj)]).stream().pipeThrough(new CompressionStream("gzip")); const b = new Uint8Array(await new Response(s).arrayBuffer()); let r = ""; b.forEach((c) => (r += String.fromCharCode(c))); return btoa(r).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); }
async function unpack(str) { const bin = atob(str.replace(/-/g, "+").replace(/_/g, "/")); const b = Uint8Array.from(bin, (c) => c.charCodeAt(0)); const s = new Blob([b]).stream().pipeThrough(new DecompressionStream("gzip")); return JSON.parse(await new Response(s).text()); }
/* ---- hide private info when sharing (simple rules, not AI) ---- */
const placeholder = (k) => (/ssid/i.test(k) ? "YOUR_WIFI" : /pass|pwd/i.test(k) ? "YOUR_PASSWORD" : "YOUR_SECRET");
function redactCode(code, file, hits) {
  const note = (off, kind) => hits.push({ file, line: code.slice(0, off).split("\n").length, kind });
  const keep = (v) => !v || /^YOUR_/i.test(v);
  const Q = `["']([^"'\\n]*)["']`;
  code = code.replace(new RegExp(`\\b(WiFi\\.begin|WiFi\\.softAP|\\w+\\.connect)(\\s*\\(\\s*)${Q}(\\s*,\\s*)${Q}`, "g"), (m, f, o, a, c, b, off) => {
    if (keep(a) && keep(b)) return m; note(off, "WiFi name + password"); return `${f}${o}"YOUR_WIFI"${c}"YOUR_PASSWORD"`;
  });
  code = code.replace(new RegExp(`\\b(WiFi\\.begin)(\\s*\\(\\s*)${Q}(\\s*\\))`, "g"), (m, f, o, a, c, off) => (keep(a) ? m : (note(off, "WiFi name"), `${f}${o}"YOUR_WIFI"${c}`)));
  code = code.replace(new RegExp(`(\\b\\w*ssid\\w*\\s*(?:\\[\\s*\\])?\\s*=\\s*)${Q}`, "gi"), (m, p, v, off) => (keep(v) ? m : (note(off, "WiFi name"), `${p}"YOUR_WIFI"`)));
  code = code.replace(new RegExp(`(\\b\\w*(?:pass(?:word|wd)?|pwd|secret|token|api_?key)\\w*\\s*(?:\\[\\s*\\])?\\s*=\\s*)${Q}`, "gi"), (m, p, v, off) => (keep(v) ? m : (note(off, "password / secret"), `${p}"${placeholder(p)}"`)));
  code = code.replace(new RegExp(`(\\b\\w+_key\\s*(?:\\[\\s*\\])?\\s*=\\s*)${Q}`, "gi"), (m, p, v, off) => (keep(v) ? m : (note(off, "key"), `${p}"YOUR_SECRET"`)));
  code = code.replace(new RegExp(`(#define\\s+\\w*(?:PASS|PWD|SECRET|TOKEN|KEY|SSID)\\w*\\s+)${Q}`, "gi"), (m, p, v, off) => (keep(v) ? m : (note(off, "password / secret"), `${p}"${placeholder(p)}"`)));
  code = code.replace(/([?&](?:key|token|apikey|api_key|access_token)=)([^&"'\s]+)/gi, (m, p, v, off) => (keep(v) ? m : (note(off, "key inside a web address"), p + "YOUR_SECRET")));
  code = code.replace(/["']([A-Za-z0-9_\-]{32,})["']/g, (m, v, off) => (keep(v) ? m : (note(off, "long secret-looking text"), '"YOUR_SECRET"')));
  return code;
}
function redactFiles(files) { const hits = []; return { files: files.map((f) => ({ name: f.name, code: redactCode(f.code, f.name, hits) })), hits }; }

function share() {
  syncCurrent(); const p = cur(); const { hits } = redactFiles(p.files);
  $("shareMsg").textContent = hits.length ? `Found ${hits.length} private-looking item(s):` : "No private info found.";
  const ul = $("shareList"); ul.innerHTML = ""; hits.slice(0, 12).forEach((h) => { const li = document.createElement("li"); li.textContent = `${h.file}, line ${h.line}: ${h.kind}`; ul.appendChild(li); });
  $("shareHide").checked = hits.length > 0; $("dlgShare").showModal();
}
async function doShare() {
  syncCurrent(); const p = cur(); const files = $("shareHide").checked ? redactFiles(p.files).files : p.files;
  const hash = await pack({ n: p.name, b: p.board, f: files.map((f) => [f.name, f.code]) });
  const url = `${location.origin}${location.pathname}#s=${hash}`;
  if (url.length > 60000) toast("Project is big – the link may not work everywhere");
  try { await navigator.clipboard.writeText(url); toast($("shareHide").checked ? "Link copied (private info hidden)" : "Share link copied"); } catch { prompt("Copy this link:", url); }
}
async function loadFromHash() {
  const m = location.hash.match(/^#s=(.+)$/); if (!m) return false;
  try { const d = await unpack(m[1]); if (BOARDS[d.b]) { const files = d.f ? d.f.map(([name, code]) => ({ name, code })) : [{ name: BOARDS[d.b].main, code: d.c }]; newProject({ board: d.b, files: files.filter((f) => f.name !== "README.md"), name: d.n ? d.n + " (shared)" : "" }); history.replaceState(null, "", location.pathname); toast("Shared project opened"); return true; } } catch { toast("Bad share link"); }
  return false;
}

/* ================= Serial monitor + plotter ================= */
let mon = { port: null, reader: null, writer: null, buf: "" };
const plot = { series: {}, order: [], max: 300 };
async function serConnect() {
  if (mon.port) { await serDisconnect(); return; }
  if (!guardSerial()) return;
  try {
    mon.port = await navigator.serial.requestPort();
    await mon.port.open({ baudRate: +$("serBaud").value });
    $("btnSerConnect").textContent = "Disconnect";
    const dec = new TextDecoderStream(); mon.port.readable.pipeTo(dec.writable).catch(() => {});
    mon.reader = dec.readable.getReader(); mon.writer = mon.port.writable.getWriter();
    (async () => { try { while (true) { const { value, done } = await mon.reader.read(); if (done) break; serWrite(value); } } catch {} })();
  } catch (e) { toast("Serial: " + (e.message || e)); mon.port = null; }
}
async function serDisconnect() {
  try { await mon.reader?.cancel(); } catch {} try { mon.writer?.releaseLock(); } catch {} try { await mon.port?.close(); } catch {}
  mon = { port: null, reader: null, writer: null, buf: "" }; $("btnSerConnect").textContent = "Connect";
}
function serWrite(text) {
  mon.buf += text; const lines = mon.buf.split(/\r?\n/); mon.buf = lines.pop();
  const out = $("serOut"); const ts = $("serTime").checked;
  lines.forEach((l) => { out.append((ts ? `[${new Date().toLocaleTimeString()}] ` : "") + l + "\n"); plotPush(l); });
  if (out.textContent.length > 200000) out.textContent = out.textContent.slice(-100000);
  if ($("serAuto").checked) out.scrollTop = out.scrollHeight;
  if ($("p-plot").classList.contains("active")) drawPlot();
}
function plotPush(line) {
  const toks = line.trim().split(/[\s,;\t]+/).filter(Boolean); if (!toks.length || toks.length > 8) return;
  const vals = []; for (const t of toks) { const m = t.match(/^(?:([A-Za-z_]\w*)[:=])?(-?\d+(?:\.\d+)?)$/); if (!m) return; vals.push([m[1], +m[2]]); }
  vals.forEach(([n, v], i) => { const k = n || "v" + (i + 1); if (!plot.series[k]) { plot.series[k] = []; plot.order.push(k); } const s = plot.series[k]; s.push(v); if (s.length > plot.max) s.shift(); });
}
function drawPlot() {
  const c = $("plot"); const r = c.getBoundingClientRect(); if (!r.width) return; const dpr = devicePixelRatio || 1; c.width = r.width * dpr; c.height = r.height * dpr;
  const g = c.getContext("2d"); g.scale(dpr, dpr); const W = r.width, H = r.height; g.clearRect(0, 0, W, H);
  const keys = plot.order.slice(0, 6); if (!keys.length) { g.fillStyle = "#8da0b6"; g.font = "13px sans-serif"; g.fillText("No numbers received yet", 12, 22); return; }
  let lo = Infinity, hi = -Infinity; keys.forEach((k) => plot.series[k].forEach((v) => { lo = Math.min(lo, v); hi = Math.max(hi, v); })); if (lo === hi) { lo -= 1; hi += 1; }
  const cols = ["#2dd4bf", "#38bdf8", "#f59e0b", "#f87171", "#a78bfa", "#4ade80"];
  g.strokeStyle = "#27364a"; g.fillStyle = "#8da0b6"; g.font = "11px sans-serif";
  for (let i = 0; i <= 4; i++) { const y = 8 + ((H - 16) * i) / 4; g.beginPath(); g.moveTo(40, y); g.lineTo(W, y); g.stroke(); g.fillText((hi - ((hi - lo) * i) / 4).toFixed(1), 2, y + 4); }
  keys.forEach((k, ci) => { const s = plot.series[k]; g.strokeStyle = cols[ci]; g.lineWidth = 1.6; g.beginPath(); s.forEach((v, i) => { const x = 40 + ((W - 44) * i) / (plot.max - 1); const y = 8 + (H - 16) * (1 - (v - lo) / (hi - lo)); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.stroke(); });
  $("plotLegend").textContent = keys.map((k, i) => `${["🟦", "🟦", "🟧", "🟥", "🟪", "🟩"][i]} ${k}=${plot.series[k].at(-1)}`).join("   ");
}

/* ================= Flashing ================= */
const bin2str = (buf) => { const u = new Uint8Array(buf); let s = ""; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return s; };
function guardSerial() { if (!("serial" in navigator)) { log("Web Serial is not supported here. Use Chrome / Edge on desktop or Android (HTTPS required).", "l-err"); toast("Use Chrome or Edge"); return false; } return true; }

async function flash() {
  syncCurrent(); const p = cur(); const b = BOARDS[p.board];
  showPanel("log"); $("log").textContent = "";
  if (b.flash === "download") {
    const files = codeFiles(p);
    if (files.length === 1) download(files[0].name, files[0].code); else downloadZip(safe(p.name) + ".zip", p.files);
    log(`Downloaded. Run on your Pi:\n${b.cli(safe(p.name))}`, "l-info"); snapshot("upload", { ok: true }); return;
  }
  if (!guardSerial()) return;
  if (mon.port) await serDisconnect();
  let ok = false, extra = {};
  try {
    if (b.flash === "esptool") extra = await flashEsp();
    else if (b.flash === "avr") extra = await flashAvr();
    else if (b.flash === "micropython") extra = await flashPico(codeFiles(p).filter((f) => /\.py$/i.test(f.name)));
    ok = true; log("✔ Done.", "l-ok"); toast("Upload complete");
  } catch (e) { log("✖ " + (e.message || e), "l-err"); toast("Upload failed"); }
  const s = snapshot("upload", { ok, ...extra });
  if (ok && fw && extra.fwName) { s.fwKey = uid(); await idb.put(s.fwKey, fw.buf); persist(); renderHistory(); }
}
function needFw() { if (!fw) { showPanel("firmware"); throw new Error("Drop a compiled firmware file first (Firmware tab)."); } }

const prog = { last: 0 };
async function flashEsp() {
  needFw(); const offset = parseInt($("fwOffset").value, 16) || 0x10000;
  log("Select the ESP32 serial port… (hold BOOT if it won't connect)", "l-info");
  const port = await navigator.serial.requestPort(); const transport = new Transport(port, true);
  const loader = new ESPLoader({ transport, baudrate: 460800, romBaudrate: 115200, terminal: { clean() {}, writeLine: (l) => log(l), write: (l) => log(l) } });
  try {
    const chip = await loader.main(); log("Connected: " + chip, "l-ok");
    await loader.writeFlash({ fileArray: [{ data: bin2str(fw.buf), address: offset }], flashSize: "keep", flashMode: "keep", flashFreq: "keep", eraseAll: false, compress: true,
      reportProgress: (i, w, t) => { if (w / t - prog.last > 0.1 || w === t) { prog.last = w / t; log(`Writing… ${Math.round((w / t) * 100)}%`); } } });
    await loader.after("hard_reset");
  } finally { prog.last = 0; try { await transport.disconnect(); } catch {} }
  return { fwName: fw.name, offset: "0x" + offset.toString(16) };
}
async function flashAvr() {
  needFw(); log("Loading AVR flasher…", "l-info");
  if (!window.AvrgirlArduino) await new Promise((res, rej) => { const s = document.createElement("script"); s.src = "https://cdn.jsdelivr.net/npm/avrgirl-arduino@5.0.1/dist/avrgirl-arduino.global.js"; s.onload = res; s.onerror = () => rej(new Error("Could not load avrgirl-arduino (offline?)")); document.head.appendChild(s); });
  log("Select the Arduino Uno port…", "l-info");
  const avr = new window.AvrgirlArduino({ board: "uno", debug: false });
  await new Promise((res, rej) => avr.flash(fw.buf, (err) => (err ? rej(err) : res())));
  return { fwName: fw.name };
}
async function flashPico(pyFiles) {
  if (!pyFiles.length) throw new Error("Add at least one .py file.");
  log("Select the Pico serial port…", "l-info");
  const port = await navigator.serial.requestPort(); await port.open({ baudRate: 115200 });
  const w = port.writable.getWriter(); const dec = new TextDecoderStream(); port.readable.pipeTo(dec.writable).catch(() => {}); const r = dec.readable.getReader();
  const enc = new TextEncoder(); const send = (s) => w.write(enc.encode(s));
  let rx = ""; (async () => { try { while (true) { const { value, done } = await r.read(); if (done) break; rx += value; } } catch {} })();
  const waitFor = async (str, ms = 4000) => { const t = Date.now(); while (!rx.includes(str)) { if (Date.now() - t > ms) throw new Error(`Pico did not answer (expected "${str}"). Is MicroPython installed?`); await sleep(30); } };
  const hasMain = pyFiles.some((f) => f.name === "main.py");
  try {
    await send("\x03\x03"); await sleep(150); rx = ""; await send("\x01"); await waitFor("raw REPL");
    for (const [idx, f] of pyFiles.entries()) {
      const target = !hasMain && idx === 0 ? "main.py" : f.name; log(`Writing ${target}…`);
      const b64 = btoa(String.fromCharCode(...enc.encode(f.code)));
      const cmds = ["import binascii", `f=open('${target}','wb')`, ...(b64.match(/.{1,256}/g) || []).map((c) => `f.write(binascii.a2b_base64('${c}'))`), "f.close()"];
      for (const c of cmds) { rx = ""; await send(c + "\x04"); await waitFor("OK"); if (rx.includes("Traceback")) throw new Error("MicroPython error:\n" + rx); }
    }
    await send("\x02"); await sleep(100); await send("\x04"); log("Board soft-reset – main.py is running.", "l-ok");
  } finally { try { await r.cancel(); } catch {} try { w.releaseLock(); } catch {} try { await port.close(); } catch {} }
  return {};
}
function setFw(file) { const rd = new FileReader(); rd.onload = () => { fw = { name: file.name, buf: rd.result }; $("fwInfo").textContent = `${file.name} (${rd.result.byteLength.toLocaleString()} bytes)`; toast("Firmware loaded"); }; rd.readAsArrayBuffer(file); }

/* ================= Panels / sidebar ================= */
function showPanel(n) { document.querySelectorAll("#panelTabs button").forEach((x) => x.classList.toggle("active", x.dataset.p === n)); document.querySelectorAll(".ppane").forEach((x) => x.classList.toggle("active", x.id === "p-" + n)); if (n === "plot") drawPlot(); }
const openSidebar = () => { $("sidebar").classList.add("open"); $("scrim").hidden = false; };
const closeSidebar = () => { $("sidebar").classList.remove("open"); $("scrim").hidden = true; };
const monacoTheme = () => (document.documentElement.dataset.theme === "light" ? "vs" : "vs-dark");

function fillTpl() {
  const b = $("newBoard").value; $("newTpl").innerHTML = "";
  TEMPLATES[b].forEach(([n], i) => { const o = document.createElement("option"); o.value = i; o.textContent = n; $("newTpl").appendChild(o); });
  const e = document.createElement("option"); e.value = "empty"; e.textContent = "Empty file"; $("newTpl").appendChild(e);
}
function openNewDialog() {
  $("newName").value = ""; $("newName").placeholder = `Project ${counter + 1}`; $("newBoard").value = cur()?.board || "esp32"; fillTpl(); $("dlgNew").showModal(); setTimeout(() => $("newName").focus(), 50);
}

/* ================= Init ================= */
async function init() {
  Object.entries(BOARDS).forEach(([k, v]) => { for (const id of ["boardSel", "newBoard"]) { const o = document.createElement("option"); o.value = k; o.textContent = v.name; $(id).appendChild(o); } });
  if (LS.get("mf.theme", "dark") === "light") document.documentElement.dataset.theme = "light";
  $("autoReadme").checked = LS.get("mf.autoReadme", true);

  editor = monaco.editor.create($("editor"), { value: "", language: "cpp", theme: monacoTheme(), automaticLayout: true, minimap: { enabled: window.innerWidth > 900 }, fontSize: 14, scrollBeyondLastLine: false, tabSize: 2 });
  editor.onDidChangeModelContent(updateDirty);
  editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS, () => { snapshot("save"); toast("Version saved"); });

  $("btnSave").onclick = () => { snapshot("save"); toast("Version saved"); };
  $("btnCheck").onclick = quickCheck;
  $("shareCancel").onclick = () => $("dlgShare").close(); $("formShare").onsubmit = () => { doShare(); };
  $("btnShare").onclick = share; $("btnFlash").onclick = flash;
  $("btnNew").onclick = openNewDialog;
  $("newBoard").onchange = fillTpl; $("newCancel").onclick = () => $("dlgNew").close();
  $("formNew").onsubmit = () => {
    const board = $("newBoard").value, t = $("newTpl").value;
    newProject({ board, name: $("newName").value, tpl: t === "empty" ? "" : TEMPLATES[board][+t][1] }); closeSidebar();
  };
  $("btnTheme").onclick = () => { const l = document.documentElement.dataset.theme !== "light"; document.documentElement.dataset.theme = l ? "light" : "dark"; LS.set("mf.theme", l ? "light" : "dark"); monaco.editor.setTheme(monacoTheme()); };
  $("btnMenu").onclick = openSidebar; $("scrim").onclick = closeSidebar;
  $("btnCloseDiff").onclick = () => closeDiff(); $("btnRestore").onclick = () => viewSnap && restoreSnap(viewSnap);
  $("btnAddFile").onclick = () => { const n = prompt("New file name", BOARDS[cur().board].lang === "python" ? "helper.py" : "helpers.h"); if (n) addFile(n); };
  $("btnUploadFiles").onclick = () => $("fileAdd").click();
  $("fileAdd").onchange = async (e) => { await uploadIntoProject([...e.target.files]); e.target.value = ""; };
  $("btnReadme").onclick = generateReadmeNow;
  $("btnZip").onclick = () => { syncCurrent(); downloadZip(safe(cur().name) + ".zip", cur().files); };
  $("projName").onchange = (e) => { cur().name = e.target.value.trim() || `Project ${cur().num}`; e.target.value = cur().name; persist(); renderProjects(); };
  $("projFilter").oninput = renderProjects;
  $("boardSel").onchange = (e) => { const p = cur(); p.board = e.target.value; renderBoardInfo(); renderTemplates(); persist(); renderProjects(); };
  $("autoReadme").onchange = (e) => LS.set("mf.autoReadme", e.target.checked);
  document.querySelectorAll("#sideTabs button").forEach((b) => (b.onclick = () => { document.querySelectorAll("#sideTabs button").forEach((x) => x.classList.toggle("active", x === b)); document.querySelectorAll(".tabpane").forEach((x) => x.classList.toggle("active", x.id === "tab-" + b.dataset.tab)); }));
  document.querySelectorAll("#panelTabs button").forEach((b) => (b.onclick = () => showPanel(b.dataset.p)));

  $("btnSerConnect").onclick = serConnect; $("btnSerClear").onclick = () => ($("serOut").textContent = "");
  $("btnPlotClear").onclick = () => { plot.series = {}; plot.order = []; drawPlot(); };
  $("serForm").onsubmit = async (e) => { e.preventDefault(); if (!mon.writer) return toast("Connect first"); await mon.writer.write(new TextEncoder().encode($("serIn").value + $("serEol").value)); $("serIn").value = ""; };

  const drop = $("drop"); drop.onclick = () => $("fwFile").click(); $("fwFile").onchange = (e) => e.target.files[0] && setFw(e.target.files[0]);
  drop.ondragover = (e) => { e.preventDefault(); drop.classList.add("over"); }; drop.ondragleave = () => drop.classList.remove("over");
  drop.ondrop = (e) => { e.preventDefault(); drop.classList.remove("over"); e.dataTransfer.files[0] && setFw(e.dataTransfer.files[0]); };
  $("editor").addEventListener("dragover", (e) => e.preventDefault());
  $("editor").addEventListener("drop", (e) => { if (e.dataTransfer.files.length) { e.preventDefault(); uploadIntoProject([...e.dataTransfer.files]); } });

  $("btnExport").onclick = () => { syncCurrent(); download("microforge-backup.json", JSON.stringify({ projects, snaps, counter }), "application/json"); };
  $("btnImport").onclick = () => $("fileImport").click();
  $("fileImport").onchange = async (e) => { await newProjectFromFiles([...e.target.files]); e.target.value = ""; closeSidebar(); };

  $("btnLines").onclick = () => { syncCurrent(); const p = cur(); const A = analyzeProject(p); $("toolOut").textContent = `Project #${p.num}\nFiles: ${p.files.length}\nLines of code: ${A.lines}\nFunctions: ${A.funcs.length}\nPins used: ${Object.keys(A.pins).length}\nVersions saved: ${snaps.filter((s) => s.pid === curId).length}`; };
  $("btnFormat").onclick = () => editor.getAction("editor.action.formatDocument")?.run();
  $("btnCopyCmd").onclick = async () => { const t = BOARDS[cur().board].cli(safe(cur().name)); $("toolOut").textContent = t; try { await navigator.clipboard.writeText(t); toast("Command copied"); } catch {} };

  window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); const b = $("btnInstall"); b.hidden = false; b.onclick = () => e.prompt(); });
  window.addEventListener("beforeunload", (e) => { updateDirty(); if (filesKey() !== savedKey) { e.preventDefault(); e.returnValue = ""; } });
  window.addEventListener("resize", () => $("p-plot").classList.contains("active") && drawPlot());
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});

  if (!(await loadFromHash())) { if (!projects.length) newProject({ board: "esp32" }); else openProject(projects.find((p) => p.id === curId)?.id || projects[0].id); }
  log("Ready. Create a project, write code, press Check, then Upload.", "l-info");
  if (!("serial" in navigator)) log("Note: this browser has no Web Serial – editing, history, README and sharing still work.", "l-err");
}

require.config({ paths: { vs: "https://cdn.jsdelivr.net/npm/monaco-editor@0.52.0/min/vs" } });
require(["vs/editor/editor.main"], (m) => { monaco = m; init(); });
