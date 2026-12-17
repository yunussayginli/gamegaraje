const assert = require('node:assert/strict');

async function main() {
  const { compass, radarPoint, standings, timer } = await import('../public/screen/games/sky-combat/instruments.mjs');
  assert.equal(compass(0), 'N · 000 · NE');
  assert.equal(compass(Math.PI / 2), 'W · 270 · NW');
  assert.equal(compass(-Math.PI / 2), 'E · 090 · SE');
  assert.equal(compass(4 * Math.PI), compass(0));
  assert.equal(timer({ remaining: 149.3 }), 'HERKES TEK   02:30');
  const pilot = { yaw: 0, x: 10, z: 20 };
  const ahead = { x: 10, z: -30 };
  const dot = {};
  assert.deepEqual(radarPoint(pilot, ahead, 100, dot), { x: 50, y: 27 });
  pilot.yaw = Math.PI / 2;
  assert.deepEqual(radarPoint(pilot, ahead, 100, dot), { x: 73, y: 50 });
  assert.deepEqual(radarPoint(pilot, { x: -990, z: 20 }, 100, dot), { x: 50, y: 4 });
  const pilots = [
    { id: 1, connected: true, kills: 2, deaths: 2 },
    { id: 2, connected: true, kills: 2, deaths: 1 },
    { id: 3, connected: false, kills: 5, deaths: 1 },
    { id: 4, connected: true, kills: 2, deaths: 1 },
  ];
  assert.deepEqual(standings(pilots).map(({ pilot, rank }) => [pilot.id, rank]), [[2, 1], [4, 1], [1, 3]]);
  assert.equal(pilots[0].id, 1);
  console.log('OK sky-instruments.test');
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
