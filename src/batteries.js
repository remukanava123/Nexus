// Battery levels of controllers, headsets and mice for the overlay. Only what a device really reports: nothing is guessed.
//
// Each provider turns one source's lines into devices:
//   { id, kind, name, pct: 0-100 or null, level: 'empty' | 'low' | 'medium' | 'full' or null, charging: true, false or null }
// To support another vendor, add a reader (src/native-devices.js) and a provider here. The overlay needs no change, except
// an icon if the device is a new kind.
const fs = require('fs');
const path = require('path');
const ps = require('./ps');

const KINDS = { ps4: 'PS4 controller', ps5: 'PS5 controller', xbox360: 'Xbox 360 controller', xbox: 'Xbox controller', controller: 'Controller', mouse: 'Mouse', headset: 'Headset' };
const PS5 = new Set(['0ce6', '0df2']);
const XBOX360 = new Set(['028e', '028f', '0291', '02a1', '0719']);
function padKind(vid, pid) {
  if (vid === '054c') return PS5.has(pid) ? 'ps5' : 'ps4';
  if (vid === '045e') return XBOX360.has(pid) ? 'xbox360' : 'xbox';
  return 'controller';
}

// ---------- Bluetooth: Windows keeps the level of any device that reports one ----------
function bluetooth(rows) {
  const boxes = new Map();
  for (const r of rows) {
    const [box, id = '', cls = '', name = '', battery = '', on = '', hw = ''] = r;
    const d = boxes.get(box) || { id: box, name: '', pct: null, on: null, pad: null, mouse: false, audio: false, keyboard: false };
    if (/^BTH(ENUM|LE)\\DEV_/i.test(id)) d.name = name;
    if (/^\d+$/.test(battery) && Number(battery) <= 100) d.pct = Number(battery);
    if (on) d.on = on === '1';
    if (/HID_DEVICE_UP:0001_U:000[45]\b/i.test(hw) || /IG_\d\d/i.test(id)) {
      const m = id.match(/VID[_&](?:\d{4})?([0-9A-F]{4})[_&]PID[_&]([0-9A-F]{4})/i);
      d.pad = m ? padKind(m[1].toLowerCase(), m[2].toLowerCase()) : 'controller';
    }
    if (/^mouse$/i.test(cls)) d.mouse = true;
    if (/^keyboard$/i.test(cls)) d.keyboard = true;
    if (/\{0000(110b|111e|1108)-/i.test(id)) d.audio = true; // stereo sound, hands-free, headset
    boxes.set(box, d);
  }
  return [...boxes.values()].map((d) => {
    // many keyboards also call themselves a mouse, and headsets have buttons that look like a keyboard
    const kind = d.pad || (d.audio || /head|ear ?bud|buds|airpods/i.test(d.name) ? 'headset' : d.mouse && (!d.keyboard || /mouse/i.test(d.name)) ? 'mouse' : null);
    // the last level stays in Windows after a device disconnects, so only a connected one counts
    return kind && d.pct != null && d.on ? { id: d.id, kind, name: d.name || KINDS[kind], pct: d.pct, level: null, charging: null } : null;
  }).filter(Boolean);
}

// ---------- PlayStation: the status byte of the full input report (layout as in Linux's hid-playstation driver) ----------
function playstation(rows) {
  return rows.map(([vid, pid, len, hex = ''], i) => {
    const b = Buffer.from(hex, 'hex'), kind = padKind(vid, pid), usb = b[0] === 0x01 && Number(len) === 64;
    let pct = null, charging = false;
    if (kind === 'ps5') {
      const at = usb ? 53 : b[0] === 0x31 ? 54 : -1;
      if (at < 0 || b.length <= at) return null; // the short Bluetooth report
      const level = b[at] & 15, state = b[at] >> 4;
      if (state === 0 || state === 1) { pct = Math.min(100, level * 10 + 5); charging = state === 1; } else if (state === 2) { pct = 100; charging = true; }
    } else {
      const at = usb ? 30 : b[0] === 0x11 ? 32 : -1;
      if (at < 0 || b.length <= at + 1) return null;
      if (pid === '0ba0' && b[at + 1] & 4) return null; // Sony's USB adapter with no controller connected to it
      const level = b[at] & 15;
      charging = !!(b[at] & 16);
      if (level <= (charging ? 11 : 15)) pct = level < 10 ? level * 10 + 5 : 100;
    }
    return pct == null ? null : { id: `ps${i}`, kind, name: KINDS[kind], pct, level: null, charging };
  }).filter(Boolean);
}

// ---------- Xbox (XInput): four steps, no percentage, and no word about charging ----------
function xinput(rows) {
  return rows.map(([slot, vid, pid, type, level]) => {
    if (type !== '2' && type !== '3') return null; // 1 = on a cable (or a pretend controller, as DS4Windows makes), 255 = unknown
    const kind = padKind(vid, pid);
    return { id: `x${slot}`, kind, name: KINDS[kind], pct: null, level: ['empty', 'low', 'medium', 'full'][level] || null, charging: null };
  }).filter((d) => d && d.level);
}

const PROVIDERS = { N: bluetooth, H: playstation, X: xinput }; // first letter of a line -> who reads it

function devicesFrom(lines) {
  const rows = {};
  for (const l of lines) { const [tag, ...rest] = l.split('|'); (rows[tag] = rows[tag] || []).push(rest); }
  const found = Object.fromEntries(Object.entries(PROVIDERS).map(([tag, read]) => [tag, read(rows[tag] || [])]));
  // an Xbox controller on Bluetooth is in both lists: the percentage wins over the four steps
  const x = [...found.X];
  for (const d of found.N) { const i = x.findIndex((o) => o.kind === d.kind); if (i >= 0) x.splice(i, 1); }
  return [...found.N, ...found.H, ...x];
}

// ---------- Linux: the kernel lists them itself ----------
const SYS = '/sys/class/power_supply';
function fromLinux(root = SYS) {
  const read = (...p) => { try { return fs.readFileSync(path.join(root, ...p), 'utf8').trim(); } catch { return ''; } };
  let names = [];
  try { names = fs.readdirSync(root); } catch { return []; }
  return names.map((n) => {
    if (read(n, 'scope') !== 'Device') return null; // the PC's own battery or charger
    const m = read(n, 'device', 'uevent').match(/HID_ID=\w+:0*([0-9A-F]{4}):0*([0-9A-F]{4})/i);
    let inputs = [];
    try { inputs = fs.readdirSync(path.join(root, n, 'device', 'input')).flatMap((i) => fs.readdirSync(path.join(root, n, 'device', 'input', i))); } catch {}
    const model = read(n, 'model_name');
    const pad = inputs.some((i) => /^js\d/.test(i)) || (m && ['054c', '045e'].includes(m[1].toLowerCase()) && !inputs.some((i) => /^mouse\d/.test(i)));
    const kind = pad ? padKind(m ? m[1].toLowerCase() : '', m ? m[2].toLowerCase() : '') : inputs.some((i) => /^mouse\d/.test(i)) ? 'mouse' : /head/i.test(model + n) ? 'headset' : null;
    const cap = read(n, 'capacity'), level = { critical: 'empty', low: 'low', normal: 'medium', high: 'full', full: 'full' }[read(n, 'capacity_level').toLowerCase()] || null;
    if (!kind || (!/^\d+$/.test(cap) && !level)) return null;
    return { id: n, kind, name: model || KINDS[kind], pct: /^\d+$/.test(cap) ? Math.min(100, Number(cap)) : null, level: /^\d+$/.test(cap) ? null : level, charging: /^(charging|full)$/i.test(read(n, 'status')) };
  }).filter(Boolean);
}

// Calls onDevices([device]) every half minute. wake: may ask PlayStation controllers for their full Bluetooth report.
function start(onDevices, { wake = false } = {}) {
  if (process.platform === 'linux') {
    const tick = () => onDevices(fromLinux());
    const t = setInterval(tick, 30000);
    tick();
    return { stop() { clearInterval(t); } };
  }
  if (process.platform !== 'win32') return { stop() {} };
  let lines = [];
  const child = ps.run(`${ps.loader()}\n[NXDevices]::Watch(30000, $${!!wake}, [Console]::Out)`, {
    onLine: (l) => { if (l === 'END') { onDevices(devicesFrom(lines)); lines = []; } else lines.push(l); },
  });
  return { stop() { try { child.kill(); } catch {} } };
}

module.exports = { start, devicesFrom, fromLinux, KINDS };
