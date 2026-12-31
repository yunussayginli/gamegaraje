const assert = require('node:assert/strict');

async function main() {
  const T = await import('three');
  const base = '../public/screen/games/sky-combat/';
  const { buildValley } = await import(base + 'valley.mjs');
  const { sequence } = await import(base + 'terrain.mjs');
  const { Deathmatch } = await import(base + 'deathmatch.mjs');
  const { Flight, step } = await import(base + 'flight.mjs');
  const { createAssets } = await import('../public/screen/engine/assets.mjs');
  const world = new T.Scene();
  const valley = buildValley(world);
  const { heightAt } = valley;
  const tiles = world.getObjectByName('ValleyTiles').children;
  const random = sequence(137);
  const ray = new T.Raycaster();
  ray.ray.direction.set(0, -1, 0);
  const position = tiles[0].geometry.attributes.position;
  assert(tiles.every((m) => m.geometry.attributes.position === position && m.material === tiles[0].material));
  // Görünür karoların gerçek indekslerini hem ortak kenarlarda hem içte sına.
  function check(x, z) {
    ray.ray.origin.set(x, 6000, z);
    const hits = ray.intersectObjects(tiles);
    assert(hits.length);
    for (const hit of hits) assert(Math.abs(hit.point.y - heightAt(x, z)) < .001);
  }
  for (const tile of tiles) {
    const { min, max } = tile.geometry.boundingBox;
    check(min.x, min.z);
    check(max.x, max.z);
    check(max.x, (min.z + max.z) / 2);
    check((min.x + max.x) / 2, min.z);
    for (let i = 0; i < 4; i++) {
      check(min.x + random()*(max.x-min.x), min.z + random()*(max.z-min.z));
    }
  }
  assert(heightAt(-1380, 2250) > 30 && heightAt(-1620, 2390) < 0);
  assert(heightAt(420, -400) > 2100);
  for (let i = 0; i < position.count; i++) {
    if (Math.hypot(position.getX(i), position.getZ(i)) <= 6700) assert(position.getY(i) < 2800);
  }

  const origin = new T.Vector3(), eye = new T.Vector3(), point = new T.Vector3();
  for (let i = 0; i < 600; i++) {
    const x = 13000*random()-6500, z = 13000*random()-6500;
    origin.set(x, Math.max(0, heightAt(x, z)) + 5, z);
    eye.set(x + 270*random()-135, origin.y - 20, z + 270*random()-135);
    valley.clearCamera(origin, eye);
    for (let j = 1; j <= 100; j++) {
      point.lerpVectors(origin, eye, j / 100);
      assert(point.y >= Math.max(0, heightAt(point.x, point.z)) + 2.999);
    }
  }
  const flight = new Flight(0);
  flight.manual = true;
  for (const [x, z, y, impact] of [[6696, 0, 2800, false], [6699, 0, 2800, true],
    [0, 2370, 4, true], [0, 2370, 8, false], [420, -400, heightAt(420, -400) - 1, true]]) {
    flight.relocate({ x, y, z, yaw: -Math.PI/2 });
    assert.equal(flight.update(step, heightAt, true), impact);
  }
  for (const [x, z] of [[0, 2370], [2300, 3070]]) {
    flight.relocate({ x, z, y: Math.max(0, heightAt(x, z)) + 5.4, bank: 1.3 });
    assert(flight.update(step, heightAt, true), 'Yatışta kanat teması');
  }
  flight.dispose();

  for (const n of [2, 4, 6, 8]) {
    const match = new Deathmatch(heightAt, () => {}, { countdown: step, respawn: step, shield: 0 });
    const players = Array.from({ length: n }, (_, slot) => ({
      id: slot + 1, slot, name: { textContent: String(slot) }, connected: true, flight: new Flight(slot),
    }));
    match.sync(players);
    match.tick(step);
    let tick = 1;
    for (const p of players) {
      const s = p.flight.state;
      assert(s.y >= heightAt(s.x, s.z) + 300);
      const life = p.life;
      p.flight.relocate({ x: 420, y: 2000, z: -400 });
      match.tick(++tick * step);
      assert.equal(p.hp, 0);
      assert.equal(p.deaths, 1);
      match.tick(++tick * step);
      assert.equal(p.life, life + 1);
      assert.equal(p.hp, 100);
      assert(Math.hypot(s.x, s.z) < 6700 && s.y <= 2800);
      for (let t = 0; t <= 340; t += 5) {
        assert(s.y > heightAt(s.x - t*Math.sin(s.yaw), s.z - t*Math.cos(s.yaw)) + 250);
      }
    }
  }
  const trees = world.getObjectByName('AlpineForest').children;
  assert(trees.every((m) => m.isInstancedMesh && m.geometry === trees[0].geometry));
  const camera = new T.PerspectiveCamera(59, 1, .4, 16000);
  camera.position.set(13000, 1000, 13000);
  valley.prepare(camera);
  assert(tiles.some((m) => m.visible) && tiles.some((m) => !m.visible));
  assert(trees.every((m) => !m.visible));
  const material = tiles[0].material;
  const resources = [material, material.map, material.aoMap, trees[0].material.map, trees[0].geometry, ...trees];
  let released = 0;
  for (const resource of resources) resource.addEventListener('dispose', () => released++);
  const assets = createAssets('http://localhost/');
  assets.dispose(world);
  assets.dispose(world);
  assert.equal(released, resources.length);
  console.log('OK sky-valley.test');
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
