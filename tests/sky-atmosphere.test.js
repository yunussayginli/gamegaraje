const assert = require('node:assert/strict');

async function main() {
  const T = await import('three');
  const base = '../public/screen/games/sky-combat/';
  const { buildValley } = await import(base + 'valley.mjs');
  const { sunlight } = await import(base + 'atmosphere.mjs');
  const { presets } = await import(base + 'quality.mjs');
  const { createAssets } = await import('../public/screen/engine/assets.mjs');
  const scene = new T.Scene();
  const valley = buildValley(scene);
  const sky = scene.getObjectByName('Atmosphere');
  const sun = scene.children.find((child) => child.isDirectionalLight);
  const { volume, wind, cloudShade, solar, steps } = sky.material.uniforms;
  const panorama = scene.environment;
  assert.equal(panorama.mapping, T.EquirectangularReflectionMapping);
  assert.equal(panorama.colorSpace, T.LinearSRGBColorSpace);
  assert.equal(panorama.type, T.HalfFloatType);
  assert(panorama.image.data.some((v) => T.DataUtils.fromHalfFloat(v) > 1));
  assert.equal(solar.value, sunlight);
  assert(volume.value.isData3DTexture && volume.value.image.data.byteLength <= 2 * 1024 * 1024);
  assert(cloudShade.value.image.data.some((v) => v === 0));
  assert(cloudShade.value.image.data.some((v) => v > 200));
  assert.equal(sky.material.depthWrite, false);
  const original = valley.heightAt(-1300, 2180);
  const center = new T.Vector3(630, 1360, 2480);
  valley.update(2, center);
  assert(sun.position.clone().sub(sun.target.position).normalize().distanceTo(sunlight) < 1e-8);
  const anchor = sun.position.clone();
  const drift = wind.value.clone();
  const camera = new T.PerspectiveCamera(59, 1, .4, 16000);
  for (const n of [1, 2, 4, 6, 8]) {
    valley.setViews(n);
    for (const [index, profile] of presets.entries()) {
      valley.quality(index, profile);
      const budget = n > 4 ? [3, 5, 5, 5] : n > 2 ? [3, 5, 7, 7] : [3, 5, 9, 16];
      assert.equal(steps.value, budget[index]);
      assert.equal(sun.castShadow, !!profile.shadow);
      if (profile.shadow) {
        const texel = 2 * profile.extent / profile.shadow;
        assert(Math.abs(sun.shadow.radius * texel - .265) < 1e-6);
        assert(sun.shadow.normalBias > 0 && sun.shadow.normalBias < texel);
      }
      let density = Infinity;
      for (const y of [20, 1300, 2800]) {
        camera.position.set(n * 100, y, 2400);
        valley.prepare(camera);
        assert(scene.fog.density < density);
        density = scene.fog.density;
        assert(sun.position.equals(anchor));
        assert(wind.value.equals(drift));
        assert.equal(scene.environment, panorama);
        assert.equal(valley.heightAt(-1300, 2180), original);
      }
    }
  }
  const surfaces = scene.getObjectByName('ValleyTiles').children;
  assert(surfaces.every((tile) => tile.receiveShadow));
  for (const mesh of [surfaces[0], scene.getObjectByName('AlpineForest').children[0]]) {
    const shader = { uniforms: {}, vertexShader: '', fragmentShader: '' };
    mesh.material.onBeforeCompile(shader);
    assert.equal(shader.uniforms.wind, wind);
    assert.equal(shader.uniforms.cloudShade, cloudShade);
    assert.equal(shader.uniforms.solar, solar);
  }
  valley.update(3, center);
  assert(!wind.value.equals(drift));
  const resources = [volume.value, cloudShade.value, panorama, sky.geometry, sky.material];
  const assets = createAssets('http://localhost/');
  const released = new Set();
  resources.forEach((item) => item.addEventListener('dispose', () => {
    assert(!released.has(item));
    released.add(item);
  }));
  assets.dispose(scene);
  assets.dispose(scene);
  assert.equal(released.size, resources.length);
  console.log('OK sky-atmosphere.test');
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
