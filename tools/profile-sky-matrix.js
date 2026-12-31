// Ekranın lobisinde Chrome DevTools → Sources → Snippets. Canlı odaya pilot eklemez.
(async function matrix({ counts = [2, 4, 6, 8], levels = [0, 1, 2, 3], frames = 90 } = {}) {
  if (document.hidden || document.querySelector('.sky-scene')) throw new Error('Görünür lobide başlat.');
  const { open } = await import('/screen/engine/webgl.mjs');
  const base = '/screen/games/sky-combat/';
  const { loadDynamics } = await import(base + 'fdm/engine.mjs');
  await loadDynamics();
  const { makeScene } = await import(base + 'scene.mjs');
  const { presets } = await import(base + 'quality.mjs');
  const next = () => new Promise((resolve) => requestAnimationFrame(resolve));
  const mean = (a) => a.length ? +(a.reduce((sum, v) => sum+v, 0)/a.length).toFixed(3) : null;
  const results = [];
  for (const count of counts) for (const level of levels) {
    const host = document.createElement('div'), overlay = document.createElement('div');
    host.className = 'sky-scene';
    host.style.cssText = 'position:fixed;z-index:9999;background:#012';
    overlay.className = 'sky-views';
    host.append(overlay);
    document.body.append(host);
    const start = performance.now();
    const engine = open(host, { antialias: level > 0 && presets[level].smoothing === undefined });
    const { assets, renderer } = engine;
    const gl = renderer.getContext(), timer = gl.getExtension('EXT_disjoint_timer_query_webgl2');
    const queries = [];
    let game;
    try {
      const path = '/assets/textures/terrain/rock-face-03/rock-';
      const [model, color, normal] = await Promise.all([
        assets.model('/assets/models/planes/kirlangic-mk2.glb'),
        assets.texture(path+'Diffuse.jpg', true), assets.texture(path+'nor_gl.jpg'),
      ]);
      const assetMs = Math.round(performance.now()-start);
      game = makeScene(engine, model, overlay, null, null, [color, normal]);
      game.quality(level);
      const pilots = Array.from({ length: count }, (_, slot) => ({
        id: slot+1, slot, connected: true, name: { textContent: 'Pilot '+(slot+1) },
        status: {}, row: { dataset: {} }, color: '#ed634a',
      }));
      game.configure(pilots, true);
      const m = game.match;
      m.phase = 'active';
      game.draw(0);
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
      const loadMs = Math.round(performance.now()-start);
      for (const scene of ['flight', 'forest', 'cloud', 'combat']) {
        const combat = scene === 'combat';
        for (const p of pilots) {
          const f = p.flight, x = (p.slot-(count-1)/2)*68;
          if (scene === 'forest') Object.assign(f.state, { x: 2300+x, y: 790, z: 3070, yaw: .16, pitch: -.22 });
          if (scene === 'cloud') Object.assign(f.state, { x, y: 2310, z: 2080, yaw: -.7, pitch: .49 });
          if (combat) Object.assign(f.state, { x, y: 2390, z: 1980, yaw: 0, pitch: 0 });
          Object.assign(f.state, { bank: combat ? .86 : 0, speed: combat ? 166 : 111 });
          f.relocate({ ...f.state, alpha: 0 });
          p.shield = combat ? 0 : 10;
          p.hp = combat && p.slot % 2 ? 35 : 100;
        }
        const times = [], cpu = [], gpu = [], calls = [], triangles = [], particles = [];
        function collect() {
          if (!timer) return;
          const disjoint = gl.getParameter(timer.GPU_DISJOINT_EXT);
          while (queries.length && (disjoint || gl.getQueryParameter(queries[0], gl.QUERY_RESULT_AVAILABLE))) {
            const q = queries.shift();
            if (!disjoint) gpu.push(gl.getQueryParameter(q, gl.QUERY_RESULT)/1e6);
            gl.deleteQuery(q);
          }
        }
        let last;
        for (let i = -18; i <= frames; i++) {
          await next();
          const now = performance.now();
          if (document.hidden || gl.isContextLost()) throw new Error('Ölçüm kesildi.');
          if (i > 0) times.push(now-last);
          last = now;
          collect();
          if (i === frames) break;
          const q = timer && i >= 0 ? gl.createQuery() : null;
          if (q) gl.beginQuery(timer.TIME_ELAPSED_EXT, q);
          const t = performance.now();
          for (const p of pilots) m.input(p, {
            life: p.life, throttle: combat ? 1 : .62, boost: +combat,
            keys: combat ? (i === 0 ? 5 : 1) : 0, roll: combat ? .86 : 0,
            pitch: scene === 'cloud' ? .62 : scene === 'forest' ? -.28 : 0,
          });
          game.draw(1/60);
          const duration = performance.now()-t;
          if (q) {
            gl.endQuery(timer.TIME_ELAPSED_EXT);
            queries.push(q);
          }
          if (i >= 0) {
            cpu.push(duration);
            calls.push(renderer.info.render.calls);
            triangles.push(renderer.info.render.triangles);
            particles.push(game.particles);
          }
        }
        for (let n = 0; n < 8 && queries.length; n++) { await next(); collect(); }
        for (const q of queries.splice(0)) gl.deleteQuery(q);
        times.sort((a,b) => a-b);
        const percentile = (p) => +times[Math.ceil(times.length*p)-1].toFixed(2);
        const row = {
          count, level, scene, width: gl.drawingBufferWidth, height: gl.drawingBufferHeight,
          fps: +(1000/mean(times)).toFixed(2), frame: mean(times), p50: percentile(.5),
          p95: percentile(.95), p99: percentile(.99), cpu: mean(cpu), gpu: mean(gpu), samples: gpu.length,
          calls: Math.round(mean(calls)), triangles: Math.round(mean(triangles)), particles: Math.round(mean(particles)),
          ...renderer.info.memory, heapMiB: performance.memory ? Math.round(performance.memory.usedJSHeapSize/1048576) : null,
          assetMs, loadMs, frames,
        };
        results.push(row);
        console.log('Sky', JSON.stringify(row));
      }
    } finally {
      for (const q of queries) gl.deleteQuery(q);
      game?.dispose();
      engine.dispose();
      host.remove();
    }
  }
  return results;
})()
