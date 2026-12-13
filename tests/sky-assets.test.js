const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');

async function testAssets() {
  const T = await import('three');
  const { createAssets } = await import('../public/screen/engine/assets.mjs');
  const base = 'https://game.test/screen/';
  const root = '/assets/';
  const plane = root + 'models/planes/kirlangic-mk2.glb';
  const binary = await fs.readFile(path.join(__dirname, '../screen/public', plane));
  const hdr = new Uint8Array([...new TextEncoder().encode('#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n-Y 1 +X 1\n'),
    128, 64, 32, 129]);
  const requests = [];
  let closed = 0;
  const nativeFetch = global.fetch;
  global.self = globalThis;
  let embedded = 0;
  global.createImageBitmap = async (blob) => ({
    close() {
      if (blob.type === 'image/jpeg') embedded++;
      else closed++;
    },
  });
  global.fetch = async (url, options) => {
    if (String(url.url || url).startsWith('blob:')) return nativeFetch(url, options);
    const { signal } = options;
    requests.push(url);
    if (url.endsWith('pending')) {
      return new Promise((resolve, reject) => {
        signal.addEventListener('abort', () => reject(signal.reason), { once: true });
      });
    }
    if (url.endsWith('missing')) return new Response(null, { status: 404 });
    if (url.endsWith('.hdr')) return new Response(hdr);
    if (url.endsWith('.gltf')) return Response.json({
      asset: { version: '2.0' }, scenes: [{ nodes: [0] }], nodes: [{ name: 'Test' }],
    });
    return new Response(binary);
  };

  const assets = createAssets(base);
  const models = await Promise.all(Array.from({ length: 8 }, (_, i) =>
    assets.model(i % 2 ? plane : new URL(plane + '#test', base))));
  assert(models.every((model) => model === models[0]));
  assert.equal(requests.length, 1);
  assert((await assets.model('/assets/simple.gltf')).getObjectByName('Test'));
  assert.throws(() => assets.model('https://other.test/assets/model.glb'));
  assert.throws(() => assets.model('/assets/../outside.glb'));
  const url = new URL('/assets/rock.jpg', base);
  const [color, again, data] = await Promise.all([
    assets.texture(url, true), assets.texture(new URL(url), true), assets.texture(url),
  ]);
  assert.equal(requests.filter((u) => u === url.href).length, 1);
  assert.equal(color, again);
  assert.notEqual(color, data);
  assert.equal(color.colorSpace, T.SRGBColorSpace);
  assert.equal(data.colorSpace, T.NoColorSpace);
  assert.equal(color.image, data.image);

  const world = new T.Scene();
  world.environment = await assets.environment('/assets/sky.hdr');
  assert.equal(world.environment.mapping, T.EquirectangularReflectionMapping);
  assert.equal(world.environment.type, T.HalfFloatType);
  assert.equal(world.environment.image.data.length, 4);
  let decodes = 0;
  const context = { sampleRate: 48000, async decodeAudioData(bytes) { decodes++; return bytes; } };
  const buffers = await Promise.all([assets.audio('/assets/sound.wav', context),
    assets.audio('/assets/sound.wav', context)]);
  assert.equal(buffers[0], buffers[1]);
  assert.equal(decodes, 1);

  const progress = [];
  const warn = console.warn;
  let warnings = 0;
  console.warn = () => { warnings++; };
  try {
    const pack = await assets.batch({
      model: { load: () => assets.model('/assets/missing'), fallback: () => assets.model(plane) },
      normal: { load: () => assets.texture(url) },
    }, (done, total) => progress.push([done, total]));
    assert.equal(pack.model, models[0]);
    assert.equal(pack.normal, data);
    assert.deepEqual(progress, [[0, 2], [1, 2], [2, 2]]);
    assert.equal(warnings, 1);
    await assert.rejects(assets.batch({ plane: { load: () => assets.model('/assets/missing') } }), /404/);
  } finally {
    console.warn = warn;
  }

  const body = models[0].getObjectByName('Body');
  world.add(new T.Mesh(new T.PlaneGeometry(), new T.MeshBasicMaterial({ map: color })));
  world.add(models[0].clone(), models[0].clone());
  const watched = [world.environment, color, data, body.geometry, body.material];
  const disposed = watched.map(() => 0);
  watched.forEach((item, i) => item.addEventListener('dispose', () => disposed[i]++));
  const pending = assets.batch({ plane: {
    load: () => assets.model('/assets/pending'),
    fallback: () => assert.fail('Kapanışta yedek istenmemeli'),
  } });
  assets.dispose(world);
  assets.dispose(world);
  await assert.rejects(pending, { name: 'AbortError' });
  assert.deepEqual(disposed, [1, 1, 1, 1, 1]);
  assert.equal(closed, 1);
  assert.equal(embedded, 3);
  assert.equal(world.children.length, 0);
  assert.throws(() => assets.model(plane), { name: 'AbortError' });

  // İptal edilemeyen piksel çözme işlemi maçtan sonra biterse görüntüyü yine bırak.
  const next = createAssets(base);
  let finish;
  global.createImageBitmap = () => new Promise((resolve) => { finish = resolve; });
  const late = next.texture(url);
  await new Promise((resolve) => setImmediate(resolve));
  next.dispose();
  finish({ close() { closed++; } });
  await assert.rejects(late, { name: 'AbortError' });
  assert.equal(closed, 2);
  console.log('OK sky-assets.test');
}

testAssets().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
