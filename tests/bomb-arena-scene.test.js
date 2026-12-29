// Bomba Arenası 3D sahne, geometri eşleşmesi ve kaynak temizliği testi
const assert = require('node:assert/strict');

async function testBombArenaScene() {
  const T = await import('three');
  const { OBSTACLES } = await import('../public/screen/games/bomb-arena/arena-data.mjs');
  const { BombArenaSim, FIXED_DT } = await import('../public/screen/games/bomb-arena/sim.mjs');
  const { createArenaScene } = await import('../public/screen/games/bomb-arena/scene.mjs');

  const world = new T.Scene();
  let renderCalls = 0;
  const engine = {
    scene: world,
    renderer: { domElement: { clientWidth: 1280, clientHeight: 720 } },
    render(views) {
      renderCalls += 1;
      assert.equal(views.length, 1, 'Tek ortak kamera çizilmeli');
      assert.equal(views[0].width, 1);
      assert.equal(views[0].height, 1);
    },
  };

  const tags = [];
  const fakeOverlay = {
    append(el) { tags.push(el); },
  };
  global.document = {
    createElement(tag) {
      if (tag === 'canvas') return { width: 0, height: 0, getContext: () => null };
      const cls = new Set();
      return {
        tagName: tag,
        className: '',
        textContent: '',
        style: {},
        classList: {
          toggle(k, force) {
            if (force === undefined) {
              if (cls.has(k)) cls.delete(k); else cls.add(k);
            } else if (force) cls.add(k); else cls.delete(k);
          },
          contains: (k) => cls.has(k),
        },
        remove() {
          const i = tags.indexOf(this);
          if (i >= 0) tags.splice(i, 1);
        },
      };
    },
  };

  const view = createArenaScene(engine, fakeOverlay);

  // Engel sayısı ve konumları arena-data.mjs ile birebir eşleşmeli.
  assert.equal(view.obstacleMeshes.length, OBSTACLES.length);
  for (let i = 0; i < OBSTACLES.length; i++) {
    assert.equal(view.obstacleMeshes[i].position.x, OBSTACLES[i].x);
    assert.equal(view.obstacleMeshes[i].position.z, OBSTACLES[i].z);
  }

  // Yakartop simülasyonuyla sahne güncellemesini doğrula.
  const sim = new BombArenaSim({ mode: 'dodge', seed: 77, rules: { countdownSec: 0.05 } });
  sim.addPlayer({ id: 1, name: 'Ali', color: '#ff4d4d' });
  sim.addPlayer({ id: 2, name: 'Veli', color: '#3da5ff' });
  sim.start();
  for (let i = 0; i < 6; i++) sim.step(FIXED_DT);

  // Top eldeyken nişan çizgisi açık, geri çağırma halkası kapalı olmalı.
  view.update(sim, FIXED_DT, []);
  assert.equal(renderCalls, 1);
  assert.equal(view.aimLine.visible, true);
  assert.equal(view.recallGroup.visible, false);
  assert.equal(tags.length, 2);

  // Top fırlatılıp geri çağırma başlatılınca recallGroup ve tetherLine görünmeli.
  const carrierId = sim.bomb.carrierId;
  sim.onAction(carrierId, { type: 'button', button: 'a', pressed: true });
  sim.onAction(carrierId, { type: 'button', button: 'b', pressed: true });
  view.update(sim, FIXED_DT, [{ type: 'bounce', x: 0, z: 0 }]);
  assert.equal(view.aimLine.visible, false);
  assert.equal(view.recallGroup.visible, true);
  assert.equal(view.tetherLine.visible, true);
  assert(view.partMesh.count > 0 && view.partMesh.count <= 180);

  // Patlama efekti parçacık havuzu sınırını aşmamalı.
  view.update(sim, FIXED_DT, [{ type: 'explode', x: 1, z: 2, ballX: 5, ballZ: 5 }]);
  assert(view.partMesh.count <= 180);

  // Temizlikte etiketler kaldırılmalı.
  view.dispose();
  assert.equal(tags.length, 0);

  console.log('OK bomb-arena-scene.test');
}

testBombArenaScene().catch((err) => {
  console.error(err);
  process.exit(1);
});
