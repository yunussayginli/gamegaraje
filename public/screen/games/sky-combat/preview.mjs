import { makeScene } from './scene.mjs';
import { qualityMenu, savedQuality } from './quality.mjs';

export function openPreview(session, graphics) {
  const host = document.createElement('div');
  host.className = 'sky-scene';
  const overlay = document.createElement('div');
  overlay.className = 'sky-views';
  const controls = document.createElement('div');
  controls.className = 'sky-controls';
  const menu = document.createElement('details');
  menu.className = 'sky-options';
  const summary = document.createElement('summary');
  summary.textContent = '☰';
  summary.setAttribute('aria-label', 'Uçuş menüsü');
  summary.title = 'Uçuş menüsü · V görünüm · F3 performans';
  menu.append(summary, controls);
  const toggle = document.createElement('button');
  const back = document.createElement('button');
  back.textContent = 'Lobiye dön';
  back.onclick = () => session.api.returnToLobby();
  controls.append(toggle, back);
  const stats = document.createElement('output');
  stats.className = 'sky-metrics';
  stats.hidden = true;
  host.append(overlay, menu, stats);
  const engine = graphics.open(host, { antialias: savedQuality() > 0 });
  session.panel.prepend(host);
  let scene, frame, last, closed = false, split = true;
  let elapsed = 0, frames = 0;
  let hasPlayers = false;
  const listeners = new AbortController();
  const options = { signal: listeners.signal };
  const quality = qualityMenu(controls, (index) => scene?.quality(index));

  function configure() {
    if (!scene || closed) return;
    const pilots = [];
    for (const p of session.players.values()) {
      if (p.connected) pilots.push(p);
    }
    scene.configure(pilots, split, [...session.players.values()]);
    quality.reset();
    const wasEmpty = !hasPlayers;
    hasPlayers = pilots.length > 0;
    session.panel.classList.toggle('sky-empty', !hasPlayers);
    session.stage.textContent = 'Kumandalar bekleniyor…';
    toggle.hidden = !hasPlayers;
    if (!hasPlayers) {
      pause();
      stats.textContent = '';
      session.hint.textContent = 'Bağlantı kurulunca uçuş devam edecek.';
      return;
    }
    if (wasEmpty) resume();
    toggle.textContent = split ? 'Ortak görünüm' : 'Ekranı böl';
    toggle.setAttribute('aria-pressed', String(split));
    elapsed = frames = 0;
  }

  function switchView() {
    if (!scene || !hasPlayers || session.phase !== 'active') return;
    split = !split;
    configure();
  }

  function tick(now) {
    if (closed || session.phase !== 'active') return;
    try {
      const delta = (now - last) / 1000;
      last = now;
      scene.draw(Math.min(Math.max(delta, 0), 0.2));
      quality.measure(delta);
      if (scene.match.results) {
        session.api.finished(scene.match.results);
        return;
      }
      elapsed += delta;
      frames++;
      if (elapsed >= 0.5) {
        const { render, memory } = engine.renderer.info;
        stats.textContent = [
          (frames / elapsed).toFixed(1) + ' FPS', (elapsed * 1000 / frames).toFixed(1) + ' ms',
          render.calls + ' çizim', render.triangles + ' üçgen',
          memory.geometries + ' geometri', memory.textures + ' doku',
          scene.particles + ' parçacık', engine.renderer.domElement.width + '×' + engine.renderer.domElement.height,
        ].join(' · ');
        elapsed = frames = 0;
      }
      frame = requestAnimationFrame(tick);
    } catch (error) {
      session.unavailable(error);
    }
  }

  function pause() {
    cancelAnimationFrame(frame);
    scene?.pauseAudio(true);
    for (const p of session.players.values()) scene?.match.cancel(p);
  }

  function resume() {
    if (closed || !scene || !hasPlayers || session.phase !== 'active') return;
    pause();
    scene.pauseAudio(false);
    last = performance.now();
    frame = requestAnimationFrame(tick);
  }

  async function start() {
    engine.renderer.domElement.addEventListener('webglcontextlost', () => {
      session.unavailable(new Error('WebGL bağlantısı kesildi'));
    }, options);
    const { assets } = engine;
    const terrain = '/assets/textures/terrain/rock-face-03/';
    async function plane(file) {
      const model = await assets.model('/assets/models/planes/' + file);
      if (!model.getObjectByName('Body')?.isMesh || !model.getObjectByName('Pilot')?.isMesh) {
        throw new Error('Uçak gövdesi veya pilot işareti eksik.');
      }
      return model;
    }
    const { model, color, normal } = await assets.batch({
      model: { load: () => plane('kirlangic-mk2.glb'), fallback: () => plane('kirlangic.glb') },
      color: { load: () => assets.texture(terrain + 'rock-Diffuse.jpg', true), fallback: () => null },
      normal: { load: () => assets.texture(terrain + 'rock-nor_gl.jpg'), fallback: () => null },
    }, (done, total) => {
      session.stage.textContent = done < total ? done + '/' + total + ' · Varlıklar yükleniyor' : 'Vadi hazırlanıyor';
    });
    if (closed) return;
    scene = makeScene(engine, model, overlay, session.api, controls, [color, normal]);
    scene.quality(savedQuality());
    configure();
    session.panel.classList.add('is-ready');
    toggle.onclick = switchView;
    host.addEventListener('pointerdown', (event) => {
      if (!menu.contains(event.target)) menu.open = false;
    }, options);
    controls.addEventListener('click', (event) => {
      if (event.target.tagName === 'BUTTON') menu.open = false;
    }, options);
    window.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') menu.open = false;
      if (event.repeat || event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.code === 'KeyV') switchView();
      if (event.code === 'F3') {
        event.preventDefault();
        stats.hidden = !stats.hidden;
      }
    }, options);
    scene.draw(0);
  }

  function dispose() {
    if (closed) return;
    closed = true;
    pause();
    listeners.abort();
    scene?.dispose();
    engine.dispose();
    host.remove();
    scene = null;
  }
  function input(pilot, data) {
    return scene.match.input(pilot, data);
  }
  return { start, configure, pause, resume, dispose, input };
}
