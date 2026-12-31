const assert = require('node:assert/strict');
const { Euler, Quaternion, Vector3 } = require('three');
const samples = require('./swift-reference.json');
const raw = { elevator: 0, aileron: 0, rudder: 0, throttle: .62, boost: false };

function near(value, expected, tolerance) {
  assert(Math.abs(value-expected) <= tolerance, `${value} ≈ ${expected} ± ${tolerance}`);
}

async function main() {
  const { Dynamics, step } = await import('../public/screen/games/sky-combat/fdm/engine.mjs');
  const { assist } = await import('../public/screen/games/sky-combat/fdm/assist.mjs');
  const d = new Dynamics(), other = new Dynamics();
  const s = d.reset(), control = {};
  const pilot = { pitch: 0, roll: 0, throttle: .62, boost: false };
  function fly(ticks, overrides = {}, initial) {
    d.reset(initial);
    const input = { ...pilot, ...overrides };
    for (let i = 0; i < ticks; i++) d.advance(assist(s, input, control));
    return { ...s };
  }

  try {
    assert.equal(step, 1/60);
    // Aynı XML, başlangıç ve yüzey komutlarıyla yerel JSBSim 1.2.4 çıktısı.
    for (let tick = 1; tick <= 600; tick++) {
      d.advance({ ...raw, aileron: tick > 60 && tick <= 110 ? .25 : 0,
        elevator: tick > 120 && tick <= 200 ? -.12 : 0 });
      const sample = samples.find((row) => row.tick === tick);
      if (sample) {
        for (const key of ['y', 'speed', 'bank', 'pitch', 'alpha', 'beta', 'nz']) {
          near(s[key], sample[key], key === 'y' || key === 'speed' ? 1e-5 : 1e-7);
        }
      }
    }
    near(d.exec.GetSimTime(), 10, 1e-9);
    const start = { x: 1250, y: 800, z: -2320, yaw: -Math.PI/2, pitch: .2, bank: .3 };
    d.reset(start);
    for (const key of Object.keys(start)) near(s[key], start[key], 1e-5);
    const quat = new Quaternion(s.qx, s.qy, s.qz, s.qw);
    const expected = new Quaternion().setFromEuler(new Euler(.2, -Math.PI/2, -.3, 'YXZ'));
    near(Math.abs(quat.dot(expected)), 1, 1e-10);
    const forward = new Vector3(0, 0, -1).applyQuaternion(quat).multiplyScalar(s.speed);
    near(forward.distanceTo(new Vector3(s.vx, s.vy, s.vz)), 0, 1e-6);
    d.advance(raw);
    assert(s.x > start.x && s.y > start.y);
    const lowDensity = d.reset({ y: 3000 }).density;
    assert(lowDensity < d.reset().density);
    // 2750 kg, 24 m². Seyirde kaldırma ağırlığa, sürükleme itkiye yakın olmalı.
    near(s.lift, 2750*9.81, 100);
    near(s.thrust, s.drag, 50);
    const level = fly(1200);
    near(level.y, 1360, 1);
    near(level.speed, 111, .2);
    near(level.nz, 1, .01);
    const ramp = fly(1, { throttle: 1 });
    assert(ramp.thrust > level.thrust && ramp.thrust < level.thrust + 100);
    const full = fly(360, { throttle: 1 });
    assert(full.speed > 114 && fly(360, { throttle: 0 }).speed < 105);
    assert(fly(360, { throttle: 1, boost: true }).speed > full.speed + 5);
    const up = fly(180, { pitch: 1 }), down = fly(180, { pitch: -1 });
    assert(up.y > 1430 && up.speed < 105 && down.y < 1300 && down.speed > 115);
    const right = fly(180, { roll: 1 });
    assert(right.bank > 1 && right.yaw < -.3 && right.x > 0 && right.nz > 1.8);
    const turn = { ...raw, aileron: .5 };
    d.reset({ speed: 40 });
    for (let i = 0; i < 10; i++) d.advance(turn);
    const slowRate = s.p;
    assert(s.vy < -1 && s.y < 1360 && slowRate > 0);
    d.reset();
    d.advance(turn);
    near(s.bank, 0, 1e-5);
    for (let i = 1; i < 10; i++) d.advance(turn);
    const bank = s.bank;
    assert(s.p > 3*slowRate);
    for (let i = 0; i < 4; i++) d.advance(raw);
    assert(s.bank > bank && s.p > 0);
    const peak = d.reset({ speed: 50, pitch: .23, alpha: .23 }).lift;
    assert(d.reset({ speed: 50, pitch: .32, alpha: .32 }).lift < .8*peak);
    const recovered = fly(360, { throttle: 1 }, { speed: 45, alpha: .3 });
    assert(recovered.speed > 55 && recovered.alpha < .15 && recovered.y < 1360);
    const sustained = fly(1800, { throttle: 0, roll: 1, pitch: 1 });
    assert(sustained.speed < 55 && sustained.alpha < .23 && sustained.bank < .6);
    const snapshot = { ...other.reset() };
    d.reset();
    for (let i = 0; i < 5400; i++) {
      d.advance(assist(s, { ...pilot, roll: Math.sin(i/155), pitch: .25*Math.cos(i/200) }, control));
      near(Math.hypot(s.qx, s.qy, s.qz, s.qw), 1, 1e-10);
      assert(Object.values(s).every(Number.isFinite));
    }
    assert.deepEqual(snapshot, other.state);
    assert.deepEqual(d.reset(), snapshot);
    assert.throws(() => d.reset({ yaw: NaN }), RangeError);
    assert.throws(() => d.reset({ speed: -1 }), RangeError);
    assert.throws(() => d.advance({ ...raw, rudder: Infinity }), TypeError);
    assert.deepEqual(s, snapshot);
    d.dispose();
    assert.throws(() => d.advance(raw), /başlatılmadı/);
    assert(other.advance(raw).z < 0);
    console.log('OK sky-dynamics.test');
  } finally {
    d.dispose();
    other.dispose();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
