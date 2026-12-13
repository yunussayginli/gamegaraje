const assert = require('node:assert/strict');
const store = new Map();
global.localStorage = { getItem: (k) => store.get(k), setItem: (k, v) => store.set(k, v) };
require('../public/controller/sensors.js');
const sensors = global.GGSensors;
const neutral = (axes) => assert.equal(Math.abs(axes.roll) + Math.abs(axes.pitch), 0);

// Fiziksel olarak sağ kenarı indiren ve üst kenarı aşağı iten ayrı hareketler.
for (const [angle, right, forward] of [
  [0, [0, 25], [-25, 0]],
  [90, [25, 0], [0, 25]],
  [180, [0, -25], [25, 0]],
  [270, [-25, 0], [0, -25]],
  [-90, [-25, 0], [0, -25]],
]) {
  global.screen = angle < 0 ? {} : { orientation: { angle } };
  global.orientation = angle;
  const tilt = sensors.createFlightTilt();
  function hold([beta, gamma], sign = 1) {
    for (let i = 0; i < 10; i++) {
      tilt.accept({ alpha: i * 30, beta: sign * beta, gamma: sign * gamma });
    }
    return tilt.read();
  }
  neutral(hold([0, 0]));
  assert(hold(right).roll > 0.5);
  assert(hold(right, -1).roll < -0.5);
  neutral(hold([0, 0]));
  assert(hold(forward).pitch < -0.5);
  assert(hold(forward, -1).pitch > 0.5);
  neutral(hold([0, 0]));
}

global.screen = { orientation: { angle: 90 } };
const tilt = sensors.createFlightTilt();
tilt.accept({ beta: 3, gamma: -32 }, 0);
tilt.accept({ beta: 23, gamma: -53 }, 10);
const normal = tilt.read();
assert(normal.pitch > 0 && normal.roll > 0);
sensors.updateSettings({ invertPitch: true });
assert.deepEqual(tilt.read(), { roll: normal.roll, pitch: -normal.pitch });
sensors.updateSettings({ invertRoll: true });
assert.deepEqual(tilt.read(), { roll: -normal.roll, pitch: -normal.pitch });
tilt.calibrate();
neutral(tilt.read());
tilt.accept({ alpha: 165, beta: 23, gamma: -53 }, 30);
neutral(tilt.read());
global.screen.orientation.angle = 270;
assert(!tilt.accept({ beta: -68, gamma: 70 }, 40));
neutral(tilt.read());
assert(!tilt.accept({ beta: 49, gamma: -47 }, 160));
assert(tilt.accept({ beta: 2, gamma: 36 }, 315));
neutral(tilt.read());
delete require.cache[require.resolve('../public/controller/sensors.js')];
require('../public/controller/sensors.js');
assert.equal(global.GGSensors.settings.invertPitch, true);
assert.equal(global.GGSensors.settings.invertRoll, true);
console.log('OK sky-orientation.test');
