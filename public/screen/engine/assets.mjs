import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// Bir oturum bütün kopyaların ömrünü yönetir. Pilot ayrıldığında ortak tamponlar korunur.
export function createAssets(base = document.baseURI) {
  const cache = new Map(), owned = new Set(), released = new WeakSet();
  const controller = new AbortController();
  const { signal } = controller;

  function release(item) {
    if (!item || released.has(item)) return;
    released.add(item);
    if (item.isObject3D) {
      if (item.isScene) {
        release(item.environment);
        if (item.background?.isTexture) release(item.background);
      }
      item.traverse((node) => {
        if (node.isInstancedMesh) node.dispose();
        release(node.shadow);
        release(node.skeleton);
        release(node.geometry);
        if (node.material) for (const mat of [node.material].flat()) release(mat);
      });
      item.clear();
    } else {
      if (item.isMaterial) {
        for (const prop of Object.values(item)) if (prop?.isTexture) release(prop);
        for (const { value } of Object.values(item.uniforms || {})) if (value?.isTexture) release(value);
      }
      if (item.isTexture && item.image?.close) release(item.image);
      if (item.close) item.close();
      else item.dispose();
    }
  }

  function own(item) {
    if (signal.aborted) release(item);
    else owned.add(item);
    return item;
  }

  function address(path) {
    const url = new URL(path, base);
    if (url.origin !== new URL(base).origin || !url.pathname.startsWith('/assets/')) {
      throw new Error('Varlık yolu geçersiz.');
    }
    url.hash = '';
    return url.href;
  }

  function share(type, path, load) {
    signal.throwIfAborted();
    const url = address(path), key = type + ':' + url;
    if (!cache.has(key)) {
      cache.set(key, load(url).then((value) => {
        signal.throwIfAborted();
        return value;
      }));
    }
    return cache.get(key);
  }

  async function read(url) {
    const response = await fetch(url, { signal });
    if (!response.ok) throw new Error('Varlık yüklenemedi (' + response.status + ') ' + url);
    return response;
  }

  function model(path) {
    return share('model', path, async (url) => {
      const bytes = await (await read(url)).arrayBuffer();
      signal.throwIfAborted();
      const manager = new T.LoadingManager();
      manager.setURLModifier((ref) => /^(data|blob):/.test(ref) ? ref : address(ref));
      let missing = false;
      manager.onError = () => { missing = true; };
      const abort = () => manager.abort();
      signal.addEventListener('abort', abort, { once: true });
      try {
        const gltf = await new GLTFLoader(manager).parseAsync(bytes, new URL('.', url).href);
        for (const root of gltf.scenes) own(root);
        if (!gltf.scene || missing) throw new Error('Model veya bağlı dosyaları eksik.');
        return gltf.scene;
      } finally {
        signal.removeEventListener('abort', abort);
      }
    });
  }

  function texture(path, color = false) {
    return share(color ? 'srgb' : 'data', path, async (url) => {
      // Renk ve veri dokularının ayarları bağımsız, piksel verileri ortaktır.
      const bitmap = await share('bitmap', url, async (src) => {
        const blob = await (await read(src)).blob();
        return own(await createImageBitmap(blob, { colorSpaceConversion: 'none' }));
      });
      const tex = own(new T.Texture(bitmap));
      if (color) tex.colorSpace = T.SRGBColorSpace;
      tex.wrapS = tex.wrapT = T.RepeatWrapping;
      tex.needsUpdate = true;
      return tex;
    });
  }

  function environment(path) {
    return share('hdr', path, async (url) => {
      const [bytes, { HDRLoader }] = await Promise.all([
        read(url).then((res) => res.arrayBuffer()), import('three/addons/loaders/HDRLoader.js'),
      ]);
      signal.throwIfAborted();
      const hdr = new HDRLoader().parse(bytes);
      if (!hdr?.data) throw new Error('HDR ortamı okunamadı.');
      const tex = own(new T.DataTexture(hdr.data, hdr.width, hdr.height, T.RGBAFormat, hdr.type));
      tex.mapping = T.EquirectangularReflectionMapping;
      tex.colorSpace = T.LinearSRGBColorSpace;
      tex.minFilter = tex.magFilter = T.LinearFilter;
      tex.flipY = true;
      tex.needsUpdate = true;
      return tex;
    });
  }

  // Bağlamı ses sistemi açıp kapatır. AudioBuffer yalnız örnekleme hızına bağlıdır.
  function audio(path, context) {
    return share('audio-' + context.sampleRate, path, async (url) => {
      const bytes = await (await read(url)).arrayBuffer();
      signal.throwIfAborted();
      return context.decodeAudioData(bytes);
    });
  }

  async function batch(entries, progress = () => {}) {
    signal.throwIfAborted();
    const jobs = Object.entries(entries);
    let done = 0;
    progress(done, jobs.length);
    const results = await Promise.all(jobs.map(async ([name, { load, fallback }]) => {
      let value;
      try {
        value = await load();
      } catch (error) {
        signal.throwIfAborted();
        if (!fallback) throw error;
        console.warn('Yedek varlık kullanılacak · ' + name, error);
        value = await fallback();
      }
      signal.throwIfAborted();
      progress(++done, jobs.length);
      return [name, value];
    }));
    return Object.fromEntries(results);
  }

  function dispose(scene) {
    if (signal.aborted) return;
    controller.abort();
    cache.clear();
    release(scene);
    for (const item of owned) release(item);
    owned.clear();
  }

  return { model, texture, environment, audio, batch, dispose };
}
