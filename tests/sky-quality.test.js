const assert = require('node:assert/strict');

async function run() {
  const T = await import('three');
  const base = '../public/screen/games/sky-combat/';
  const { buildValley } = await import(base + 'valley.mjs');
  const { presets, qualityMenu, recommendation } = await import(base + 'quality.mjs');
  const { trails } = await import(base + 'trails.mjs');
  const { Flight } = await import(base + 'flight.mjs');
  const world = new T.Scene(), valley = buildValley(world);
  const tiles = world.getObjectByName('ValleyTiles').children;
  // İki ayrıntı düzeyinde de aynı dış kenarları, yukarı bakan üçgenleri ve kapalı alanı doğrula.
  function boundary(g, start, end) {
    const edges = new Set(), p = g.attributes.position;
    const a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3();
    let area = 0;
    const edge = (u, v) => {
      const key = Math.min(u,v)*p.count + Math.max(u,v);
      if (!edges.delete(key)) edges.add(key);
    };
    for (let i = start; i < end; i += 3) {
      const u = g.index.getX(i), v = g.index.getX(i+1), w = g.index.getX(i+2);
      edge(u, v);
      edge(v, w);
      edge(w, u);
      a.fromBufferAttribute(p, u);
      b.fromBufferAttribute(p, v).sub(a);
      c.fromBufferAttribute(p, w).sub(a);
      const projected = b.cross(c).y * .5;
      assert(projected > 0);
      area += projected;
    }
    const size = g.boundingBox.getSize(a);
    assert(Math.abs(area - size.x*size.z) < .01);
    return edges;
  }
  for (const { geometry: g } of tiles) {
    const full = g.userData.full;
    assert(g.index.count-full < full/3);
    assert.deepEqual(boundary(g, 0, full), boundary(g, full, g.index.count));
  }
  const camera = new T.PerspectiveCamera(65, 1.7, .4, 16000);
  camera.position.set(0, 1600, 3900);
  const pilot = { flight: new Flight(0), connected: true, life: 1 };
  const values = [];
  for (const [index, profile] of presets.entries()) {
    valley.quality(index, profile);
    valley.setViews(8);
    valley.update(0, camera.position);
    valley.prepare(camera);
    const visible = tiles.filter((tile) => tile.visible);
    values.push(visible.reduce((sum, tile) => sum + tile.geometry.drawRange.count, 0));
    const far = visible.find((tile) => tile.geometry.drawRange.start > 0);
    assert(far);
    const center = far.geometry.boundingBox.getCenter(new T.Vector3());
    Object.assign(pilot.flight.state, { x: center.x, z: center.z });
    const height = valley.heightAt(center.x, center.z);
    valley.update(1, camera.position, [pilot]);
    valley.prepare(camera);
    assert.equal(far.geometry.drawRange.start, 0);
    assert.equal(valley.heightAt(center.x, center.z), height);
  }
  assert(values[3] > values[0]);
  // Aynı ateş ve uçuş girdilerini her profil için sabit fizik adımında tekrarla.
  const { Deathmatch } = await import(base + 'deathmatch.mjs');
  function replay(index) {
    const pilots = [0, 1].map((slot) => ({ id: slot+1, slot, connected: true, flight: new Flight(slot) }));
    const match = new Deathmatch(valley.heightAt);
    match.sync(pilots);
    match.phase = 'active';
    valley.quality(index, presets[index]);
    for (let i = 0; i < 490; i++) {
      for (const p of pilots) match.input(p, {
        life: p.life, keys: !p.slot && i > 135 && i < 225 ? 1 : 0,
        roll: 0, pitch: 0, throttle: .62, boost: 0,
      });
      match.tick(i/60);
      valley.update(i/60, camera.position, pilots);
      valley.prepare(camera);
    }
    return pilots.map((p) => [p.hp, p.life, p.kills, p.deaths, p.flight.state]);
  }
  const reference = replay(0);
  assert.equal(reference[0][2], 1);
  assert.equal(reference[1][1], 2);
  for (let i = 1; i < presets.length; i++) assert.deepEqual(replay(i), reference);
  const lines = trails(world), ribbon = world.getObjectByName('Vapor');
  const pos = new T.Vector3();
  for (const profile of [...presets, presets[0]]) {
    lines.limit(profile.trail);
    for (let i = 0; i < 300; i++) {
      lines.sample(0, pilot, pos.set(0, 2000, i), i/120, 1, .8, 1);
    }
    lines.draw(299/120);
    assert(ribbon.count > profile.trail/2 && ribbon.count < profile.trail);
    lines.clear();
  }

  assert.equal(recommendation(2, 78, .19), 1);
  assert.equal(recommendation(2, 78, .04), 2);
  let select, note, changes = 0;
  global.document = { hidden: false, createElement(tag) {
    const element = { append() {}, add() {} };
    if (tag === 'small') note = element;
    if (tag === 'select') select = element;
    return element;
  } };
  global.Option = class {};
  const menu = qualityMenu({ prepend() {} }, () => changes++);
  select.value = '2';
  menu.reset();
  function windowAt(dt) {
    for (let i = 0; i < Math.ceil(5.03/dt); i++) menu.measure(dt);
  }
  windowAt(.025);
  assert.match(note.textContent, /Yüksek/);
  windowAt(.025);
  assert.match(note.textContent, /Orta/);
  windowAt(.012);
  assert.match(note.textContent, /Orta/);
  assert.equal(changes, 0);
  select.onchange();
  assert.equal(changes, 1);
  console.log('OK sky-quality.test');
}
run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
