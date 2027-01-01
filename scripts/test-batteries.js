// Checks how battery lines and controller reports are read, without needing the devices.  npm test
const assert = require('assert');
const { devicesFrom } = require('../src/batteries');

const box = 'b1';
const node = (id, { cls = '', name = '', pct = '', on = '', hw = '', c = box } = {}) => `N|${c}|${id}|${cls}|${name}|${pct}|${on}|${hw}`;
const report = (len, bytes) => { const b = Buffer.alloc(64); for (const [i, v] of Object.entries(bytes)) b[i] = v; return `${len}|${b.toString('hex')}`; };
const one = (...lines) => { const d = devicesFrom(lines); assert.equal(d.length, 1, JSON.stringify(d)); return d[0]; };
const none = (...lines) => assert.deepEqual(devicesFrom(lines), []);

// Bluetooth headset: the level sits on one part, the connection on another
const head = [node('BTHENUM\\DEV_AABBCCDDEEFF\\7&1', { name: 'WH-1000XM5', on: '1' }), node('BTHENUM\\{0000111E-0000-1000-8000-00805F9B34FB}_VID&0002\\7&1', { name: 'Hands-Free', pct: '70' })];
assert.deepEqual([one(...head).kind, one(...head).pct, one(...head).name], ['headset', 70, 'WH-1000XM5']);
none(head[0].replace('|1|', '|0|'), head[1]); // switched off: Windows still remembers the level
none(head[0]); // connected, but it doesn't report a level

const le = 'BTHLE\\DEV_112233445566\\8&1';
assert.equal(one(node(le, { name: 'MX Master 3', pct: '55', on: '1' }), node('HID\\X', { cls: 'Mouse' }), node('HID\\Y', { cls: 'Keyboard' }).replace('|b1|', '|b2|')).kind, 'mouse');
none(node(le, { name: 'Keys', pct: '55', on: '1' }), node('HID\\X', { cls: 'Mouse' }), node('HID\\Y', { cls: 'Keyboard' })); // a keyboard
const pad = [node(le, { name: 'Xbox Wireless Controller', pct: '45', on: '1' }), node('HID\\{00001812-0000-1000-8000-00805F9B34FB}&DEV&VID_045E&PID_0B13&REV_0509&IG_00\\9', { hw: 'HID_DEVICE_UP:0001_U:0005' })];
assert.equal(one(...pad).kind, 'xbox');
assert.equal(one(...pad, 'X|0|045e|0b13|3|2').pct, 45); // in both lists: shown once, with the percentage
assert.equal(one(node(le, { name: '8BitDo', pct: '80', on: '1' }), node('HID\\Z&IG_00', { hw: 'HID_DEVICE_UP:0001_U:0005' })).kind, 'controller');

// PlayStation: cable, Bluetooth, charging, full, and the short Bluetooth report that has no battery in it
const ps = (pid, len, bytes) => `H|054c|${pid}|${report(len, bytes)}`;
const as = (d) => [d.kind, d.pct, d.charging];
assert.deepEqual(as(one(ps('09cc', 64, { 0: 1, 30: 0x15 }))), ['ps4', 55, true]);
assert.deepEqual(as(one(ps('05c4', 547, { 0: 0x11, 32: 0x03 }))), ['ps4', 35, false]);
assert.deepEqual(as(one(ps('09cc', 64, { 0: 1, 30: 0x1b }))), ['ps4', 100, true]);
assert.deepEqual(as(one(ps('0ce6', 64, { 0: 1, 53: 0x18 }))), ['ps5', 85, true]);
assert.deepEqual(as(one(ps('0ce6', 78, { 0: 0x31, 54: 0x01 }))), ['ps5', 15, false]);
assert.deepEqual(as(one(ps('0df2', 64, { 0: 1, 53: 0x2a }))), ['ps5', 100, true]);
none(ps('0ce6', 78, { 0: 1 }), ps('09cc', 547, { 0: 1 }), ps('0ce6', 64, { 0: 1, 53: 0xf0 }), ps('0ba0', 64, { 0: 1, 30: 8, 31: 4 }));

// Xbox: steps, never a made-up percentage; on a cable there is nothing to show
assert.deepEqual([one('X|0|045e|0291|2|1').kind, one('X|0|045e|0291|2|1').level, one('X|0|045e|0291|2|1').pct], ['xbox360', 'low', null]);
assert.equal(one('X|1|045e|02ff|3|3').kind, 'xbox');
none('X|0|045e|028e|1|3', 'X|1|045e|02ff|255|0');
none();
console.log('batteries: ok');
