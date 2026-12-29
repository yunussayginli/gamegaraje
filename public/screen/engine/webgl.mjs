import * as T from 'three';
import { createAssets } from './assets.mjs';

// Her aktif 3D oturum bir WebGL bağlamı ve bir varlık önbelleği kullanır.
export function open(host, { antialias = true } = {}) {
  let renderer;
  try {
    renderer = new T.WebGLRenderer({ antialias, powerPreference: 'high-performance' });
  } catch (firstError) {
    // Yüksek performanslı bağlam açılamazsa varsayılan hafif seçenekle tekrar dene.
    try {
      renderer = new T.WebGLRenderer({ antialias: false, powerPreference: 'default' });
    } catch {
      throw firstError;
    }
  }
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
  let closed = false;
  let scaleLimit = 1, pixelRatio = 2, interval = 1, frame = 0;
  function quality(profile) {
    scaleLimit = profile.scale;
    pixelRatio = profile.dpr;
    renderer.shadowMap.enabled = !!profile.shadow;
    interval = profile.shadow === 512 ? 2 : 1;
    frame = 0;
  }

  function resize(count) {
    const cw = host.clientWidth || 1;
    const ch = host.clientHeight || 1;
    const budget = count > 6 ? 0.75 : count > 4 ? 0.8 : count > 2 ? 0.9 : 1;
    const scale = Math.min(pixelRatio, scaleLimit * (window.devicePixelRatio || 1),
      scaleLimit * budget * 1920 / cw, scaleLimit * budget * 1080 / ch);
    const w = Math.max(1, Math.round(cw * scale));
    const h = Math.max(1, Math.round(ch * scale));
    if (canvas.width !== w || canvas.height !== h) renderer.setSize(w, h, false);
  }

  function render(views, prepare) {
    resize(views.length);
    renderer.info.reset();
    // Görünümler tuvali tamamen kaplar. Her bölge render sırasında bir kez temizlenir.
    renderer.setScissorTest(true);
    renderer.shadowMap.needsUpdate = frame++ % interval === 0;
    for (const { camera, left, top, width, height } of views) {
      const x = Math.round(left * canvas.width);
      const y = Math.round((1 - top - height) * canvas.height);
      const w = Math.round((left + width) * canvas.width) - x;
      const h = Math.round((1 - top) * canvas.height) - y;
      if (camera.aspect !== w / h) {
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
      }
      renderer.setViewport(x, y, w, h);
      renderer.setScissor(x, y, w, h);
      prepare?.(camera);
      renderer.render(scene, camera);
    }
  }

  function dispose() {
    if (closed) return;
    closed = true;
    assets.dispose(scene);
    renderer.dispose();
    if (!renderer.getContext().isContextLost()) renderer.forceContextLoss();
    canvas.remove();
  }

  return { renderer, scene, assets, render, quality, dispose };
}
