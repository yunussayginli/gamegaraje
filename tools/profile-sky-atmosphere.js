// Açık GameGaraje lobisinde Chrome DevTools → Snippets. Oyun oturumu açmaz.
(async () => {
  if (document.hidden || document.querySelector('.sky-scene')) throw new Error('Önce görünür lobiye dön.');
  const T = await import('three');
  const { open } = await import('/screen/engine/webgl.mjs');
  const { presets } = await import('/screen/games/sky-combat/quality.mjs');
  const { buildValley } = await import('/screen/games/sky-combat/valley.mjs');
  const { aircraft, coat } = await import('/screen/games/sky-combat/aircraft.mjs');
  const host = document.createElement('div');
  host.style = 'position:fixed;inset:0;z-index:100000';
  document.body.append(host);
  const engine = open(host);
  const { scene, renderer, assets } = engine;
  try {
    const root = '/assets/textures/terrain/rock-face-03/rock-';
    const [model, color, normal] = await Promise.all([
      assets.model('/assets/models/planes/kirlangic-mk2.glb'),
      assets.texture(root + 'Diffuse.jpg', true), assets.texture(root + 'nor_gl.jpg'),
    ]);
    const valley = buildValley(scene, [color, normal]);
    valley.setViews(2);
    coat(model);
    const planes = [];
    const views = [0, 1].map((i) => {
      const { plane } = aircraft(model);
      valley.illuminate(plane);
      planes.push(plane);
      scene.add(plane);
      const camera = new T.PerspectiveCamera(59, 1, .4, 16000);
      if (i === 0) {
        plane.position.set(600, 1360, 2480);
        plane.rotation.y = Math.PI/2;
        camera.position.set(628, 1367, 2480);
        camera.lookAt(600, 1364, 2480);
      } else {
        plane.position.set(1170, 2710, 2250);
        plane.rotation.x = .35;
        camera.position.set(1170, 2707, 2278);
        camera.lookAt(1170, 2716, 2250);
      }
      return { left: .5*i, top: 0, width: .5, height: 1, camera };
    });
    const gl = renderer.getContext();
    const timer = gl.getExtension('EXT_disjoint_timer_query_webgl2');
    const uniforms = scene.getObjectByName('Atmosphere').material.uniforms;
    const next = () => new Promise((resolve) => requestAnimationFrame(resolve));
    const results = [];
    // Her satırda aynı konum, çözünürlük, güneş yönü ve rüzgâr.
    for (const [steps, size] of [[0, 1024], [3, 1024], [5, 1024], [7, 1024], [9, 1024],
      [16, 1024], [9, 0], [9, 512], [9, 2048]]) {
      const profile = { ...presets[2], shadow: size, extent: presets.find((p) => p.shadow === size).extent };
      engine.quality(profile);
      valley.quality(2, profile);
      uniforms.steps.value = steps;
      const queries = [];
      let start;
      for (let i = -20; i < 90; i++) {
        const now = await next();
        if (document.hidden) throw new Error('Ölçüm kesildi.');
        if (i === 0) start = now;
        valley.update(2, planes[0].position);
        const query = timer && i >= 0 && gl.createQuery();
        if (query) gl.beginQuery(timer.TIME_ELAPSED_EXT, query);
        engine.render(views, valley.prepare);
        if (query) {
          gl.endQuery(timer.TIME_ELAPSED_EXT);
          queries.push(query);
        }
      }
      gl.flush();
      const end = await next();
      let total = 0;
      for (const query of queries) {
        while (!gl.getQueryParameter(query, gl.QUERY_RESULT_AVAILABLE)) {
          if (performance.now() - end > 3000) throw new Error('GPU zamanlayıcısı yanıt vermedi.');
          if (gl.isContextLost()) throw new Error('WebGL bağlamı kaybedildi.');
          await next();
        }
        total += gl.getQueryParameter(query, gl.QUERY_RESULT);
        gl.deleteQuery(query);
      }
      const gpu = queries.length && !gl.getParameter(timer.GPU_DISJOINT_EXT) ? total / queries.length / 1e6 : null;
      results.push({ steps, size, gpu, frame: (end-start)/90, width: gl.drawingBufferWidth, height: gl.drawingBufferHeight });
    }
    console.table(results);
    return results;
  } finally {
    engine.dispose();
    host.remove();
  }
})();
