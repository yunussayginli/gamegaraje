// Sahne, uçak ve geometri testleri. WebGL çizimi ayrıca tarayıcıda sınanır.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');

async function testScene() {
  const T = await import('three');
  const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
  const { layout, makeScene } = await import('../public/screen/games/sky-combat/scene.mjs');
  const { aircraft, sockets } = await import('../public/screen/games/sky-combat/aircraft.mjs');
  const { chaseCamera } = await import('../public/screen/games/sky-combat/chase.mjs');
  const { radius, route, step } = await import('../public/screen/games/sky-combat/flight.mjs');
  const { createTerrain } = await import('../public/screen/games/sky-combat/valley.mjs');

  const binary = await fs.readFile(path.join(__dirname, '../screen/public/assets/models/planes/kirlangic-mk2.glb'));
  // Node'da tarayıcı görüntü çözücüsü yok. Gerçek piksel ve renk kontrolü Chrome'da yapılır.
  global.self = globalThis;
  global.createImageBitmap = async (blob) => {
    assert.equal(blob.type, 'image/jpeg');
    assert(blob.size > 1000);
    return {};
  };
  const { scene } = await new GLTFLoader().parseAsync(Uint8Array.from(binary).buffer, '');
  assert(scene.getObjectByName('Pilot').isMesh);
  assert(scene.getObjectByName('Body').material.isMeshStandardMaterial);
  const size = new T.Box3().setFromObject(scene).getSize(new T.Vector3());
  assert(Math.abs(size.x - 11.7) < .1 && size.y > 2.7 && Math.abs(size.z - 17.72) < .1);
  const anchors = sockets(scene);
  for (const key of Object.keys(anchors)) assert(scene.getObjectByName(key), key);
  assert(anchors.Chase.z > 15 && anchors.Focus.z < 0 && anchors.Flash.z < 0);
  assert(anchors.TipL.x < -5 && anchors.TipR.x > 5);
  assert(anchors.JetL.x < 0 && anchors.JetR.x > 0 && anchors.JetR.z > 8);
  // Gerçek modelin uç noktaları tono boyunca 16:9 ve çift oyuncu kadrajında kalmalı.
  const preview = new T.Group(), corner = new T.Vector3();
  const pilot = { hp: 100, flight: { resets: 0, state: { speed: 111 } } };
  for (const aspect of [16/9, 8/9]) {
    const chase = chaseCamera(anchors);
    for (let i = 0; i <= 120; i++) {
      preview.rotation.set(0, 0, -i*Math.PI/60, 'YXZ');
      chase.update(pilot, preview, aspect, step, i*step, false, () => {});
      chase.camera.updateMatrixWorld();
      for (const point of [anchors.TipL, anchors.TipR, anchors.JetL, anchors.JetR]) {
        corner.copy(point).applyQuaternion(preview.quaternion).project(chase.camera);
        assert(Math.abs(corner.x) < 1 && Math.abs(corner.y) < 1);
      }
    }
  }
  const bounds = new T.Box3().setFromObject(scene, true);
  assert(bounds.containsPoint(new T.Vector3()) && Math.abs(bounds.min.z + bounds.max.z) < 1);
  const canopy = new T.Box3().setFromObject(scene.getObjectByName('Glass'), true);
  assert(canopy.max.z < 0 && canopy.min.y > 0);
  const probe = aircraft(scene);
  const input = Object.freeze({
    controls: Object.freeze({ aileron: .6, elevator: -.5, rudder: .2 }), throttle: .7, boost: false,
    state: Object.freeze({ speed: 70, yaw: -.01 }), previous: Object.freeze({ yaw: 0 }),
  });
  probe.animate(input, .2, 1);
  for (const side of ['L', 'R']) {
    for (const part of ['Rudder', 'Elevator', 'Aileron', 'Flap']) {
      const mesh = probe.plane.getObjectByName(part + side);
      const axis = new T.Vector3(...mesh.userData.axis);
      assert(mesh.quaternion.angleTo(new T.Quaternion()) > .01);
      assert(axis.distanceTo(axis.clone().applyQuaternion(mesh.quaternion)) < 1e-6);
      assert(mesh.position.equals(scene.getObjectByName(part + side).position));
    }
  }
  assert(probe.plane.getObjectForDistance(30).getObjectByName('Body'));
  const far = probe.plane.getObjectForDistance(1000).getObjectByName('Distant');
  assert(far.geometry.index.count / 3 < 4000);

  assert.deepEqual(layout(0, true), []);
  assert.deepEqual(layout(0, false), []);
  for (let n = 1; n <= 8; n++) {
    assert.equal(layout(n, false).length, 1);
    const rects = layout(n, true);
    assert.equal(rects.length, n);
    assert(Math.abs(rects.reduce((area, r) => area + r.width * r.height, 0) - 1) < 1e-6);
    for (const [i, a] of rects.entries()) {
      assert(a.left >= 0 && a.top >= 0 && a.left + a.width <= 1 && a.top + a.height <= 1);
      for (const b of rects.slice(i + 1)) {
        assert(a.left + a.width <= b.left || a.top + a.height <= b.top);
      }
    }
  }

  // Gerçek model dönüşümlerini çiziciye teslim edildikleri noktada denetle.
  const world = new T.Scene();
  let draws = 0;
  const game = makeScene({
    scene: world,
    renderer: { domElement: { clientWidth: 1280, clientHeight: 720 } },
    render(views) { draws++; assert.equal(views.length, 1); },
  }, scene, { replaceChildren() {}, append() {} });
  const pilots = [0, 1].map((slot) => ({ slot, connected: true, id: slot + 1, name: { textContent: 'Test' },
    color: '#ffeebb', row: { dataset: {} }, status: {} }));
  const elements = [];
  global.document = { createElement() {
    const element = { style: { setProperty() {} }, classList: { add() {}, toggle() {} }, append() {} };
    elements.push(element);
    return element;
  } };
  game.configure(pilots, false);
  const fleet = world.children.filter((obj) => obj.getObjectByName('Pilot'));
  assert.equal(fleet[0].levels.length, 2);
  const body = fleet[0].getObjectByName('Body').material;
  assert(body.normalMap && body.aoMap && body.metalnessMap && body.roughnessMap);
  assert.equal(body.map.colorSpace, T.SRGBColorSpace);
  assert.equal(body.normalMap.colorSpace, T.NoColorSpace);
  assert.equal(body.roughnessMap.colorSpace, T.NoColorSpace);
  assert.equal(body.roughnessMap, body.aoMap);
  assert.equal(body.roughnessMap, body.metalnessMap);
  assert.equal(fleet.length, 8);
  assert.equal(new Set(fleet.map((p) => p.getObjectByName('Body').geometry)).size, 1);
  assert.equal(new Set(fleet.map((p) => p.getObjectByName('Pilot').material)).size, 8);
  assert.equal(fleet[1].getObjectByName('Body').material.map, body.map);
  pilots[0].flight.roll = 1;
  assert.equal(fleet.filter((obj) => obj.visible).length, 2);
  game.match.phase = 'active';
  game.draw(1.5 * step);
  // Sağ yatışta sağ kanatçığın arka kenarı yükselir.
  assert(fleet[0].getObjectByName('AileronL').rotation.x > 0);
  assert(fleet[0].getObjectByName('AileronR').rotation.x < 0);
  for (const { slot, flight } of pilots) {
    for (const axis of ['x', 'y', 'z']) {
      const midpoint = (flight.previous[axis] + flight.state[axis]) / 2;
      assert(Math.abs(fleet[slot].position[axis] - midpoint) < 1e-8);
    }
  }
  // 100 ms yenileme aralığı içinde iki görünürlük değişimi.
  const health = elements.find((el) => el.className === 'air-health');
  const alert = elements.find((el) => el.className === 'air-alert');
  pilots[0].hp = 0;
  pilots[0].wait = 1;
  game.draw(0);
  assert.equal(fleet[0].visible, false);
  assert.match(health.textContent, /%0$/);
  assert.match(alert.textContent, /DÖNÜŞ · 1/);
  pilots[0].hp = game.match.r.health;
  pilots[0].wait = 0;
  game.draw(0);
  assert.equal(fleet[0].visible, true);
  assert.match(health.textContent, /%100$/);
  assert.doesNotMatch(alert.textContent, /DÖNÜŞ/);
  const remaining = pilots[1];
  const previous = remaining.flight;
  const removed = pilots[0].flight.dynamics.exec;
  game.configure([remaining], false);
  assert(removed.isDeleted());
  assert(!fleet[0].visible && fleet[1].visible && remaining.flight === previous);
  game.configure([], false);
  assert.equal(previous.dynamics.exec, null);
  game.draw(step);
  assert.equal(draws, 3);
  const { heightAt, ground } = createTerrain();
  const ray = new T.Raycaster();
  const point = new T.Vector3(), down = new T.Vector3(0, -1, 0);
  for (const [x, z] of [[104, -229.5], [-1800, 87], [2711, 40], [4000, -1210]]) {
    ray.set(point.set(x, 5000, z), down);
    const hit = ray.intersectObject(ground)[0];
    assert(Math.abs(hit.point.y - heightAt(x, z)) < 0.01, 'Yükseklik çizilen üçgenle uyuşmalı');
  }
  for (let t = 0; t < 2 * Math.PI * radius / 111; t += 0.2) {
    for (let i = 0; i < 8; i++) {
      route(t, i, point);
      assert(Number.isFinite(point.yaw));
      assert(point.y > heightAt(point.x, point.z) + 100, 'Önizleme rotası araziyi kesmemeli');
    }
  }
  console.log('OK sky-scene.test');
}

testScene().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
