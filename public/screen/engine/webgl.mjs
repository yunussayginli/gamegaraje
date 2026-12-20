import * as T from 'three';
import { edgeFilter } from './edges.mjs';
import { createAssets } from './assets.mjs';

// Her aktif 3D oturum bir WebGL bağlamı ve bir varlık önbelleği kullanır.
export function open(host, { antialias = true } = {}) {
  const renderer = new T.WebGLRenderer({ antialias, powerPreference: 'high-performance' });
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.07;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.info.autoReset = false;
  const canvas = renderer.domElement;
  host.prepend(canvas);
  const scene = new T.Scene();
  const assets = createAssets();
  let closed = false, filter, smoothing = 0;
  scene.matrixWorldAutoUpdate = false;
  let scaleLimit = 1, pixelRatio = 2, interval = 1, frame = 0;
  function quality(profile) {
    scaleLimit = profile.scale;
    pixelRatio = profile.dpr;
    renderer.shadowMap.enabled = !!profile.shadow;
    interval = profile.shadowInterval || 1;
    smoothing = profile.smoothing || 0;
    if (!smoothing && filter) {
      filter.dispose();
      filter = null;
    }
    frame = 0;
  }

  function resize(count) {
    const width = Math.max(1, host.clientWidth), height = Math.max(1, host.clientHeight);
    const budget = count > 6 ? 0.75 : count > 4 ? 0.8 : count > 2 ? 0.9 : 1;
    const scale = Math.min(pixelRatio, scaleLimit * (window.devicePixelRatio || 1),
      scaleLimit * budget * 1920 / width, scaleLimit * budget * 1080 / height);
    const w = Math.max(1, Math.round(width * scale));
    const h = Math.max(1, Math.round(height * scale));
    if (canvas.width !== w || canvas.height !== h) renderer.setSize(w, h, false);
  }

  function render(views, prepare) {
    resize(views.length);
    renderer.info.reset();
    scene.updateMatrixWorld();
    // Görünümler tuvali tamamen kaplar. Her bölge render sırasında bir kez temizlenir.
    renderer.setScissorTest(true);
    renderer.shadowMap.needsUpdate = renderer.shadowMap.enabled && frame++ % interval === 0;
    for (const view of views) {
      const { camera, left, top, width, height } = view;
      const x = Math.round(left * canvas.width);
      const y = Math.round((1 - top - height) * canvas.height);
      const w = Math.round((left + width) * canvas.width) - x;
      const h = Math.round((1 - top) * canvas.height) - y;
      if (smoothing) {
        view.pixels ||= new T.Vector4();
        view.pixels.set(x, y, w, h);
      }
      if (camera.aspect !== w / h) {
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
      }
      renderer.setViewport(x, y, w, h);
      renderer.setScissor(x, y, w, h);
      prepare?.(camera);
      renderer.render(scene, camera);
    }
    if (smoothing) {
      filter ||= edgeFilter(renderer);
      filter.draw(views, smoothing);
    }
  }

  function dispose() {
    if (closed) return;
    closed = true;
    filter?.dispose();
    assets.dispose(scene);
    renderer.dispose();
    if (!renderer.getContext().isContextLost()) renderer.forceContextLoss();
    canvas.remove();
  }

  return { renderer, scene, assets, render, quality, dispose };
}
