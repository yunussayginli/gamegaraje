const assert = require('node:assert/strict');

async function run() {
  const base = '../public/screen/games/sky-combat/';
  const T = await import('three');
  const { aircraft, sockets } = await import(base + 'aircraft.mjs');
  const { chaseCamera } = await import(base + 'chase.mjs');
  const { Flight, step } = await import(base + 'flight.mjs');
  const { effects } = await import(base + 'effects.mjs');
  const { createAssets } = await import('../public/screen/engine/assets.mjs');
  const pilots = Array.from({ length: 8 }, (_, slot) => ({
    id: slot+1, slot, life: 1, connected: true, hp: 100, flight: new Flight(slot),
  }));
  const [a, b] = pilots;
  const f = a.flight;
  const model = new T.Group();
  for (const name of ['Pilot', 'Exhaust']) {
    const mesh = new T.Mesh(new T.BoxGeometry(), new T.MeshStandardMaterial());
    mesh.name = mesh.material.name = name;
    model.add(mesh);
  }
  const { plane, animate } = aircraft(model);
  const engine = plane.getObjectByName('Exhaust').material;
  const initial = { ...f.state };
  f.throttle = .1;
  const idle = animate(f, step, 0);
  const faint = engine.emissiveIntensity;
  f.throttle = 1;
  const rising = animate(f, step, step);
  assert(idle < rising && rising < .68 && engine.emissiveIntensity > faint);
  f.boostPulse = .1;
  assert(animate(f, step, 2*step) > rising);
  f.boostPulse = 0;
  f.boost = true;
  for (let i = 0; i < 40; i++) animate(f, step, i*step);
  assert(engine.emissive.b > .95);
  f.boost = false;
  const falling = animate(f, step, 1);
  assert(falling < 1 && falling > .68);
  assert.deepEqual(f.state, initial);

  const { camera, update } = chaseCamera(sockets());
  let time = 0;
  const follow = (calm = false, clear = () => {}) => update(a, plane, 1.6, step, time += step, calm, clear);
  follow();
  const cruise = camera.fov;
  f.boost = true;
  f.state.speed = 188;
  follow();
  assert(camera.fov > cruise && camera.fov < cruise+1);
  for (let i = 0; i < 60; i++) follow();
  assert(camera.fov > 66 && camera.fov < 67);
  a.hurt = .35;
  plane.rotation.z = 1;
  follow(true);
  const still = camera.position.clone();
  follow(true);
  assert.equal(camera.fov, 59);
  assert(camera.position.equals(still) && Math.abs(camera.up.y-1) < .001);
  a.hp = 0;
  for (let i = 0; i < 60; i++) follow();
  assert(camera.position.z > 80);
  a.hp = 100;
  a.hurt = 0;
  f.resets++;
  plane.position.set(2600, 1200, -1600);
  follow();
  const entry = camera.position.z - plane.position.z;
  assert(entry > 30 && entry < 32 && camera.position.x > 2599);
  for (let i = 0; i < 55; i++) follow();
  assert(camera.position.z - plane.position.z < entry);
  follow(false, (from, to) => {
    assert.equal(from, plane.position);
    to.y = 1300;
  });
  assert.equal(camera.position.y, 1300);

  const scene = new T.Scene();
  const fx = effects(scene);
  const events = [];
  fx.audio.event = (name) => events.push(name);
  const fleet = pilots.map(() => ({ plane: new T.Group(), thrust: .45 }));
  const match = { pilots, shots: [], phase: 'active', r: { health: 100 } };
  const count = (name) => scene.getObjectByName(name).count;
  function frames(n) {
    for (let i = 0; i < n; i++) {
      for (const p of pilots) fleet[p.slot].plane.position.z -= 2;
      fx.draw(match, step, time += step, fleet);
    }
  }
  fx.sync(pilots);
  fx.event('impact', b);
  b.hp = 0;
  for (let i = 0; i < 8; i++) fx.event('destroy', b);
  frames(1);
  assert.deepEqual(events, ['destroy']);
  assert(count('Streaks') && count('Puffs'));
  frames(90);
  assert(count('Puffs') && !count('Streaks'));
  frames(95);
  assert.equal(fx.count, 0);
  b.life++;
  b.hp = 20;
  frames(15);
  assert(count('Puffs') && count('Vapor'));
  assert(scene.getObjectByName('Vapor').instanceMatrix.array[10] < 0);
  fx.event('impact', b);
  frames(1);
  assert.deepEqual(events, ['destroy', 'impact']);
  b.hp = 0;
  fx.event('destroy', b);
  assert.deepEqual(events, ['destroy', 'impact', 'destroy']);
  b.hp = 100;
  b.life++;
  b.flight.resets++;
  frames(1);
  assert.equal(fx.count + count('Vapor'), 0);

  // Yeniden kullanılan füze yuvası eski konuma uzanan bir iz üretmemeli.
  const missile = { active: true, owner: a, ttl: 3, x: 0, y: 1800, z: 0, dx: 0, dy: 0, dz: -1 };
  match.shots.push(missile);
  frames(6);
  assert(count('Vapor') > 0);
  missile.ttl = 5;
  missile.x = 4000;
  frames(1);
  assert.equal(count('Vapor'), 0);

  fx.limit(120);
  match.shots = Array.from({ length: 32 }, (_, i) => ({
    active: true, owner: pilots[i%8], ttl: 5, x: i, y: 2000, z: 0, dx: 0, dy: 0, dz: -1,
  }));
  for (const p of pilots) {
    Object.assign(p.flight.state, { speed: 166, y: 2450, bank: 1 });
    fx.event('fire', p, p === a ? b : a);
    fx.event('hit', p, p === a ? b : a);
    fx.event('launch', p);
    fx.event('flare', p);
  }
  for (let i = 0; i < 200; i++) {
    for (const shot of match.shots) {
      shot.z -= 5;
      shot.ttl -= step;
    }
    frames(1);
    assert(fx.count <= 152 && count('Streaks') >= 32 && count('Vapor') <= 64*47);
  }
  assert(count('Vapor') > 1000);
  for (const mesh of scene.children) assert(mesh.instanceMatrix.array.every(Number.isFinite));
  for (const shot of match.shots) {
    fx.event('puff', shot);
    shot.active = false;
  }
  for (const p of pilots) p.connected = false;
  fx.sync([]);
  assert.equal(fx.count + count('Vapor') + count('JetPlumes'), 0);
  a.connected = true;
  fx.sync([a]);
  frames(6);
  assert(count('JetPlumes') === 2 && count('Vapor') > 0);
  match.phase = 'ended';
  frames(1);
  assert(scene.children.every((mesh) => !mesh.visible));
  fx.dispose();
  fx.dispose();
  const resources = scene.children.flatMap((mesh) => [mesh, mesh.geometry, mesh.material]);
  resources.push(scene.getObjectByName('Puffs').material.uniforms.grains.value);
  let released = 0;
  for (const item of resources) item.addEventListener('dispose', () => released++);
  const assets = createAssets('https://game.test/');
  assets.dispose(scene);
  assets.dispose(scene);
  assert.equal(released, resources.length);
  console.log('OK sky-vfx.test');
}
run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
