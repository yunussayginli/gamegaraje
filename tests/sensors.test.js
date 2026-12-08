// Node birim testi — GGSensors eksen dönüşümü, işaret tespiti, düz uyarı ve tepki eğrisi
const assert = require('assert');
const path = require('path');

require(path.join(__dirname, '../public/controller/sensors.js'));

const { computeAxes, applyCurve } = global.GGSensors;

function toDeviceAccel(sx, sy, angleDeg) {
  const a = (angleDeg * Math.PI) / 180;
  return {
    x: sx * Math.cos(a) + sy * Math.sin(a),
    y: -sx * Math.sin(a) + sy * Math.cos(a),
    z: 0,
  };
}

// 4 ekran açısı × 2 eksen işareti (Android +1, iOS -1)
const angles = [0, 90, 180, 270];
const signs = [1, -1];
const tiltRad = (30 * Math.PI) / 180;

for (const angle of angles) {
  for (const sign of signs) {
    // Düz dik tutuş: roll ~ 0, otomatik işaret doğru
    const upright = toDeviceAccel(0, 9.8 * sign, angle);
    const r0 = computeAxes(upright, angle, 0);
    assert.strictEqual(r0.sign, sign, `angle=${angle} sign=${sign} otomatik tespit`);
    assert.strictEqual(r0.flat, false);
    assert(Math.abs(r0.roll) < 0.01, `angle=${angle} sign=${sign} düz roll=${r0.roll}`);

    // Sağa 30° çevirme -> roll > 0 (+30)
    const rightVec = toDeviceAccel(-9.8 * Math.sin(tiltRad) * sign, 9.8 * Math.cos(tiltRad) * sign, angle);
    const rr = computeAxes(rightVec, angle, 0);
    assert(rr.roll > 29 && rr.roll < 31, `angle=${angle} sign=${sign} sağa roll=${rr.roll}`);

    // Sola 30° çevirme -> roll < 0 (-30)
    const leftVec = toDeviceAccel(9.8 * Math.sin(tiltRad) * sign, 9.8 * Math.cos(tiltRad) * sign, angle);
    const rl = computeAxes(leftVec, angle, 0);
    assert(rl.roll < -29 && rl.roll > -31, `angle=${angle} sign=${sign} sola roll=${rl.roll}`);
  }
}

// Telefon tamamen düz yatırılınca belirsizlik bayrağı
const flatRes = computeAxes({ x: 0.2, y: 0.1, z: 9.8 }, 90, 1);
assert.strictEqual(flatRes.flat, true, 'Düz telefonda flatWarning=true olmalı');
assert.strictEqual(flatRes.roll, null, 'Düz telefonda yeni roll üretilmemeli');

// Tepki eğrisi (ölü bölge, üs, kırpma)
assert.strictEqual(applyCurve(2.5, 35, 3, 1.25), 0, 'Ölü bölge içi 0 olmalı');
assert.strictEqual(applyCurve(-2.9, 35, 3, 1.25), 0);
const mid = applyCurve(19, 35, 3, 1.25); // (16/32)^1.25 = 0.5^1.25 ~ 0.4204
assert(mid > 0.41 && mid < 0.43, `Orta eğri beklenenden farklı: ${mid}`);
assert.strictEqual(applyCurve(45, 35, 3, 1.25), 1, 'maxAngle üstü +1 kırpılmalı');
assert.strictEqual(applyCurve(-45, 35, 3, 1.25), -1, 'maxAngle altı -1 kırpılmalı');

console.log('OK sensors.test');
