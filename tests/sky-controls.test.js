// Tarayıcısız kumanda testi. Dokunma hedeflerinin tarayıcıdaki yerleşimi ayrıca sınanır.
const assert = require('node:assert/strict');

class Control extends EventTarget {
  style = { setProperty() {} };
  classList = { add() {}, remove() {}, toggle() {} };
  value = '62';
  get valueAsNumber() { return Number(this.value); }
  setAttribute(name, value) { this[name] = value; }
  getBoundingClientRect() { return { left: 0, top: 0, bottom: 200, width: 200, height: 200 }; }
  setPointerCapture() {}
  emit(type, props = {}) { this.dispatchEvent(Object.assign(new Event(type), props)); }
}

global.window = new Control();
global.document = new Control();
require('../public/controller/sensors.js');
require('../public/controller/controller.js');
require('../public/controller/layouts/sky-flight.js');
const elements = new Map();
const root = new Control();
root.querySelector = (key) => {
  if (!elements.has(key)) elements.set(key, new Control());
  return elements.get(key);
};
root.replaceChildren = () => elements.clear();
const get = root.querySelector;
const pad = window.GGC.layouts['flight:planes3d'];
const point = (pointerId, clientX, clientY) => ({ pointerId, clientX, clientY });

async function run() {
  pad.mount(root, window.GGC);
  const stick = get('.sky-stick'), gas = get('.sky-track'), boost = get('.boost');
  stick.emit('pointerdown', point(1, 103, 100));
  assert.equal(pad.readInput().roll, 0);
  stick.emit('pointermove', point(1, 200, 100));
  const left = get('[data-tonneau="-1"]'), right = get('[data-tonneau="1"]');
  left.emit('pointerdown', point(10));
  assert.equal(pad.readInput().tonneau, -1);
  gas.emit('pointerdown', point(2, 100, 150));
  boost.emit('pointerdown', point(3, 100, 100));
  assert.equal(pad.readInput().roll, 1);
  assert.equal(pad.readInput().throttle, 0.25);
  assert.equal(pad.readInput().boost, 1);
  stick.emit('pointermove', point(2, 0, 0));
  assert.equal(pad.readInput().roll, 1);
  stick.emit('pointercancel', point(1));
  boost.emit('lostpointercapture', point(3));
  gas.emit('pointerup', point(2));
  await new Promise((resolve) => setTimeout(resolve, 240));
  assert.deepEqual(pad.readInput(), { roll: 0, pitch: 0, boost: 0, throttle: 0.25 });

  const gyro = get('[data-mode="gyro"]');
  gyro.emit('click');
  assert.equal(gyro['aria-pressed'], 'false');
  window.DeviceOrientationEvent = { requestPermission: async () => 'denied' };
  gyro.emit('click');
  await Promise.resolve();
  assert.equal(gyro['aria-pressed'], 'false');
  stick.emit('pointerdown', point(4, 100, 0));
  assert.equal(pad.readInput().pitch, 1);

  window.DeviceOrientationEvent.requestPermission = async () => 'granted';
  gyro.emit('click');
  await Promise.resolve();
  window.emit('deviceorientation', { beta: 25, gamma: 0 });
  window.emit('deviceorientation', { beta: 48, gamma: 30 });
  assert(pad.readInput().roll > 0 && pad.readInput().pitch > 0);
  const invert = get('[data-invert="invertRoll"]');
  invert.emit('click');
  assert.equal(invert['aria-pressed'], 'true');
  assert(pad.readInput().roll < 0 && pad.readInput().pitch > 0);
  get('[data-invert="invertPitch"]').emit('click');
  assert(pad.readInput().pitch < 0);
  get('.sky-center').emit('click');
  assert.equal(pad.readInput().roll, 0);
  assert.equal(pad.readInput().pitch, 0);
  const fire = get('[data-key="1"]'), missile = get('[data-key="2"]');
  const combat = { life: 1, live: true, hp: 100, score: 0, ammo: 2, lock: 100, heat: 35, flares: 1 };
  pad.onHud({ combat });
  assert(missile.textContent.includes('KİLİTLİ'));
  fire.emit('pointerdown', point(5));
  missile.emit('pointerdown', point(6));
  right.emit('pointerdown', point(10));
  assert.equal(pad.readInput().tonneau, 1);
  assert.equal(pad.readInput().keys, 3);
  fire.emit('pointercancel', point(5));
  assert.equal(pad.readInput().keys, 2);
  window.emit('blur');
  assert.equal(pad.readInput().tonneau, undefined);
  assert.equal(pad.readInput().keys, 0);
  fire.emit('pointerdown', point(7));
  fire.emit('pointerup', point(7));
  await new Promise((resolve) => setTimeout(resolve, 90));
  assert.equal(pad.readInput().keys, 0);
  fire.emit('pointerdown', point(8));
  document.emit('visibilitychange');
  assert.equal(pad.readInput().keys, 0);
  fire.emit('pointerdown', point(9));
  pad.onHud({ combat: { ...combat, live: false } });
  assert(right.disabled && left.disabled);
  right.emit('pointerdown', point(10));
  assert.equal(pad.readInput().tonneau, undefined);
  assert.equal(pad.readInput().keys, 0);
  pad.onHud({ combat: { ...combat, life: 2 } });
  assert.equal(pad.readInput().life, 2);
  assert.equal(pad.readInput().throttle, 0.62);
  pad.unmount();
  window.emit('deviceorientation', { beta: 60, gamma: 10 });
  assert.equal(pad.readInput(), undefined);
  console.log('OK sky-controls.test');
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
