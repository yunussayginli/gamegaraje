const assert = require('node:assert/strict');

async function run() {
  const base = '../public/screen/games/sky-combat/';
  const T = await import('three');
  const { savedQuality, presets, recommendation } = await import(base + 'quality.mjs');
  const { effects } = await import(base + 'effects.mjs');
  const { buildValley } = await import(base + 'valley.mjs');
  const { Flight } = await import(base + 'flight.mjs');
  assert.equal(savedQuality(), 2);
  global.localStorage = { getItem: () => '3' };
  assert.equal(savedQuality(), 3);
  assert.equal(recommendation(2, 30), 1);
  assert.equal(recommendation(2, 79), 3);
  assert.equal(recommendation(0, 28), 0);
  const world = new T.Scene();
  const valley = buildValley(world);
  const sun = world.children.find((n) => n.isDirectionalLight);
  const original = valley.heightAt(-83, 1945);
  const camera = new T.PerspectiveCamera();
  camera.position.set(106, 1300, 2411);
  valley.setViews(8);
  const counts = [];
  presets.forEach((profile, level) => {
    valley.quality(level, profile);
    valley.prepare(camera);
    assert.equal(valley.heightAt(-83, 1945), original);
    assert.equal(sun.castShadow, !!profile.shadow);
    if (profile.shadow) assert.equal(sun.shadow.mapSize.x, profile.shadow);
    let sum = 0;
    world.traverse((n) => { if (n.isInstancedMesh && n.visible) sum += n.count; });
    counts.push(sum);
  });
  assert(counts.every((n, i) => i === 0 || n > counts[i-1]));
  const fx = effects(world);
  const p = { id: 1, slot: 0, connected: true, hp: 100, flight: new Flight(0) };
  const match = { pilots: [p], shots: [], r: { health: 100 } };
  const fleet = [{ plane: new T.Group(), thrust: .45 }];
  fx.limit(160);
  for (let i = 0; i < 80; i++) fx.event('destroy', p);
  fx.draw(match, .02, 1, fleet);
  assert(fx.count > 0 && fx.count <= 160);
  for (let i = 1; i <= 200; i++) fx.draw(match, .02, 1 + i * .02, fleet);
  assert.equal(fx.count, 0);
  p.flight.state.y = 2400;
  p.flight.state.speed = 156;
  fx.draw(match, .02, 7, fleet);
  assert(fx.count > 0);
  fx.dispose();
  console.log('OK sky-presentation.test');
}
run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
