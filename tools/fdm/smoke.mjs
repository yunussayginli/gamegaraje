import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createRuntime, createAircraft, paths } from './runtime.mjs';

const module = await createRuntime();
const time = 'simulation/sim-time-sec';
const rpm = 'propulsion/engine/engine-rpm';
const phi = 'attitude/phi-rad';
const a = createAircraft(module);
const b = createAircraft(module);
const initial = a.read();
const keys = Object.keys(initial);
assert.equal(keys.length, 20);
assert.equal(initial[time], 0);
assert.equal(initial['position/h-sl-ft'], 3000);
assert.equal(initial['propulsion/engine/set-running'], 1);
assert.ok(initial[rpm] > 0);
assert.equal(initial[phi], b.read()[phi]);
const profile = [
  [60, [0, 0, 0, 0.65]],
  [60, [0.32, -0.08, 0.12, 0.88]],
  [120, [-0.2, 0.04, -0.05, 0.45]],
  [60, [0, 0, 0, 0.65]]
];
let ticks = 0;
const samples = profile.map(([count, inputs]) => {
  a.input(...inputs);
  for (let i = 0; i < count; i++) {
    a.step();
    assert.ok(Math.abs(a.read()[time] - ++ticks / 60) < 1e-10);
  }
  return a.read();
});
assert.deepEqual(b.read(), initial);
assert.ok(samples[1][phi] > 0.1);
assert.ok(samples[1][rpm] > samples[2][rpm]);
assert.notEqual(samples[3]['position/lat-geod-deg'], initial['position/lat-geod-deg']);
a.reset();
assert.deepEqual(a.read(), initial);

for (const invalid of [[NaN, 0, 0, 1], [0, '1', 0, 0.2], [0, 0, Infinity, 1],
  [2, 0, 0, 1], [0, 0, -1.1, 1], [0.4, 0, 0, -0.1], [0, 0, 0, 1.1], []]) {
  assert.throws(() => a.input(...invalid), RangeError);
}
a.step();
b.step();
assert.deepEqual(a.read(), b.read());
for (const [index, key] of [phi, 'attitude/theta-rad', 'velocities/r-rad_sec', rpm].entries()) {
  a.reset();
  b.reset();
  const values = [0, 0, 0, 0.65];
  values[index] = index === 3 ? 1 : 0.4;
  a.input(...values);
  for (let i = 0; i < 30; i++) {
    a.step();
    b.step();
  }
  assert.ok(Math.abs(a.read()[key] - b.read()[key]) > 0.001, key);
}
a.destroy();
a.destroy();
assert.throws(a.step, /kapalı/);
b.step();
b.destroy();

const base = module.allocatedBytes();
for (let cycle = 0; cycle < 12; cycle++) {
  const fleet = Array.from({ length: 8 }, () => createAircraft(module));
  for (const plane of fleet) {
    plane.step();
    plane.read();
    plane.destroy();
  }
  assert.equal(module.allocatedBytes(), base);
}
console.log('12 × 8 kapanış sonrası etkin WASM tahsisi (bayt)', base);
for (const path of paths) {
  const name = '/' + path;
  const data = module.FS.readFile(name);
  module.FS.unlink(name);
  try {
    assert.throws(() => createAircraft(module), /XML|başlatılamadı|Eksik özellik/);
  } finally {
    module.FS.writeFile(name, data);
  }
  assert.equal(module.allocatedBytes(), base);
}
createAircraft(module).destroy();
console.log('WASM, XML, zaman, girişler, bağımsızlık, sıfırlama ve kapatma geçti.');

const result = spawnSync('python', [fileURLToPath(new URL('native.py', import.meta.url))], {
  encoding: 'utf8', input: JSON.stringify({ keys, profile })
});
assert.equal(result.status, 0, result.stderr || result.error?.message);
const native = JSON.parse(result.stdout);
const tolerance = 1e-6;
let max = 0;
for (const [index, state] of samples.entries()) {
  for (const key of keys) {
    const delta = Math.abs(native[index][key] - state[key]);
    assert.ok(delta < tolerance, key + ' Δ ' + delta);
    max = Math.max(max, delta);
  }
}
console.log('Yerel JSBSim 1.2.4, 4 × 20 değer. En büyük mutlak fark', max);
console.table(samples.map(s => ({
  s: s[time], ft: s['position/h-sl-ft'], fps: s['velocities/vt-fps'], phi: s[phi], rpm: s[rpm]
})));
