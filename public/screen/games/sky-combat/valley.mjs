import * as T from 'three';
import { createTerrain, terrainTiles, span, divisions, step, sequence, noise } from './terrain.mjs';
import { vegetation } from './vegetation.mjs';
import { atmosphere, sunlight, air } from './atmosphere.mjs';
import { strata } from './strata.mjs';

export { createTerrain };
const { smoothstep } = T.MathUtils;

// Su üstündeki küçük dalgalar için mip seviyeli doku.
function detailTexture(size, repeatX, repeatY, strength) {
  const pixels = new Uint8Array(size * size * 4);
  const rand = sequence(632);
  for (let i = 0; i < size * size; i++) {
    const u = (i % size) / size * 256, v = Math.floor(i / size) / size * 256;
    const n = noise(u, v) * 0.56 + noise(2 * u, 2 * v) * 0.22 + rand() * 0.22;
    const value = 255 - strength * (1 - n);
    pixels[4 * i] = pixels[4 * i + 1] = pixels[4 * i + 2] = value;
    pixels[4 * i + 3] = 255;
  }
  const map = new T.DataTexture(pixels, size, size);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.repeat.set(repeatX, repeatY);
  map.generateMipmaps = true;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.magFilter = T.LinearFilter;
  map.needsUpdate = true;
  return map;
}

function river(heightAt, detail, sky) {
  const edge = divisions + 1;
  const depths = new Uint8Array(edge * edge);
  for (let i = 0; i < depths.length; i++) {
    const h = heightAt((i % edge)*step - span/2, Math.floor(i / edge)*step - span/2);
    depths[i] = T.MathUtils.clamp(-h * 10, 0, 255);
  }
  const depth = new T.DataTexture(depths, edge, edge, T.RedFormat);
  depth.minFilter = depth.magFilter = T.LinearFilter;
  depth.needsUpdate = true;
  const material = new T.ShaderMaterial({
    uniforms: { ...sky.uniforms, depthMap: { value: depth }, wave: { value: detailTexture(256,1,1,225) }, time: { value: 0 }, detail },
    vertexShader: `
      varying vec3 world;
      void main(){
        world = (modelMatrix * vec4(position,1.)).xyz;
        gl_Position = projectionMatrix * viewMatrix * vec4(world,1.);
      }`,
    fragmentShader: `
      varying vec3 world;
      ${air}
      uniform float time, detail;
      uniform sampler2D depthMap, wave;
      void main(){
        vec3 view = normalize(cameraPosition - world);
        float d = texture2D(depthMap, world.xz / 16050. + .5).r;
        vec2 uv = world.xz / 330.;
        float x = texture2D(wave, uv + time * .009).r;
        float z = texture2D(wave, uv.yx * 1.4 - time * .012).r;
        vec3 n = normalize(vec3((x-.55)*.31,1.,(z-.55)*.31));
        vec3 r = reflect(-view,n);
        float fresnel = pow(1.-max(dot(n,view),0.), 4.);
        vec3 base = mix(vec3(.16,.48,.47),vec3(.012,.108,.157), smoothstep(0.,.85,d));
        vec3 reflection = detail < .5 ? vec3(.47,.64,.79) : horizon(r,cameraPosition.y);
        if (detail > 1.5) {
          vec2 ripple = texture2D(wave, uv*3.8 - time*.024).rg - .5;
          r = normalize(r + vec3(ripple.x,0.,ripple.y)*.12);
          reflection = horizon(r,cameraPosition.y);
          if (detail > 2.5) {
            vec2 skyUV = (world.xz + wind + r.xz * (3090./max(.22,r.y))) / 10800.;
            reflection = mix(reflection,vec3(.91,.94,1.),texture2D(cloudShade,skyUV).r*.42);
          }
        }
        vec3 col = mix(base,reflection,.11+.83*fresnel);
        if(detail>.5) col += vec3(1.,.88,.62)*pow(max(dot(r,solar),0.),170.)*3.;
        col += .15*(1.-smoothstep(.0,.23,d))*x;
        col = aerial(col * cloudLight(world),world);
        gl_FragColor=vec4(col,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  return new T.Mesh(new T.PlaneGeometry(span, span), material);
}

export function buildValley(scene, textures) {
  const { ground, heightAt } = createTerrain();
  const detail = { value: 2 };
  const { trees, stones, occlusion } = vegetation(heightAt);
  ground.material.aoMap = occlusion;
  const cover = { value: 1 };
  const sky = atmosphere(scene);
  strata(ground.material, textures, detail, cover, sky);
  const water = river(heightAt, detail, sky);
  water.rotation.x = -Math.PI / 2;
  const sun = new T.DirectionalLight(0xffefda, 3.45);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -85, right: 85, top: 85, bottom: -85, near: 2, far: 520 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias = .032;
  sun.shadow.bias = -.00009;
  sun.shadow.radius = 1.6;
  const terrain = terrainTiles(ground);
  // Kutular ve örnek küreleri dünya koordinatlarında. Her görünümde aşağıda bir kez sınanır.
  for (const tile of terrain.children) {
    tile.receiveShadow = true;
    tile.frustumCulled = false;
  }
  for (const group of [trees, stones]) {
    for (const batch of group.children) batch.frustumCulled = false;
  }
  sky.illuminate(trees);
  sky.illuminate(stones);
  const frustum = new T.Frustum(), projection = new T.Matrix4();
  scene.add(terrain, water, trees, stones, new T.HemisphereLight(0xc2ddff, 0x998b7b, 1.16), sun, sun.target);
  let farRange = 4200, density = 1, drawDistance = 4900, richness = 1;
  const check = (origin, eye, t) => {
    const x = origin.x + (eye.x - origin.x) * t;
    const z = origin.z + (eye.z - origin.z) * t;
    const floor = Math.max(0, heightAt(x, z)) + 3;
    eye.y = Math.max(eye.y, origin.y + (floor - origin.y) / t);
  };
  // Uçak ve kamera arasında zemin her üçgen içinde doğrusaldır.
  function cross(origin, eye, a, b) {
    const low = Math.min(a, b), high = Math.max(a, b);
    for (let edge = (Math.floor(low / step) + 1) * step; edge < high; edge += step) {
      const t = (edge - a) / (b - a);
      if (t > .001) check(origin, eye, t);
    }
  }
  return {
    heightAt, illuminate: sky.illuminate,
    clearCamera(origin, eye) {
      if (origin.y > Math.max(0, heightAt(origin.x, origin.z)) + 3) {
        cross(origin, eye, origin.x, eye.x);
        cross(origin, eye, origin.z, eye.z);
        cross(origin, eye, origin.x + origin.z, eye.x + eye.z);
      }
      check(origin, eye, 1);
    },
    quality(level, profile) {
      detail.value = level;
      richness = profile.trees;
      drawDistance = profile.distance;
      farRange = profile.terrain;
      stones.visible = level !== 0;
      sky.quality(level);
      sun.castShadow = !!profile.shadow;
      if (profile.shadow) {
        const texel = 2 * profile.extent / profile.shadow;
        sun.shadow.radius = .265 / texel;
        sun.shadow.normalBias = texel * .19;
      }
      if (!profile.shadow || sun.shadow.mapSize.x !== profile.shadow) {
        sun.shadow.map?.dispose();
        sun.shadow.map = null;
        if (profile.shadow) sun.shadow.mapSize.setScalar(profile.shadow);
      }
      if (profile.extent) {
        const d = profile.extent;
        Object.assign(sun.shadow.camera, { left: -d, right: d, top: d, bottom: -d });
        sun.shadow.camera.updateProjectionMatrix();
      }
      for (const texture of textures || []) {
        if (!texture || texture.anisotropy === Math.min(2, profile.anisotropy)) continue;
        texture.anisotropy = Math.min(2, profile.anisotropy);
        texture.needsUpdate = true;
      }
    },
    setViews(count) {
      sky.setViews(count);
      density = count > 6 ? 0.36 : count > 4 ? 0.5 : count > 2 ? 0.75 : 1;
    },
    prepare(camera) {
      sky.prepare(camera);
      // Uzun ufuk karolarında küre sınırı fazla genişler. Kutular dünya koordinatındadır.
      camera.updateMatrixWorld();
      frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      for (const tile of terrain.children) {
        const g = tile.geometry;
        tile.visible = frustum.intersectsBox(g.boundingBox);
        if (!tile.visible) continue;
        const full = g.userData.full;
        const far = !tile.occupied && g.boundingBox.distanceToPoint(camera.position) > farRange;
        g.setDrawRange(far ? full : 0, far ? g.index.count-full : full);
      }
      cover.value = density * richness;
      const range = drawDistance * (.67 + .33 * density);
      for (const batch of stones.children) {
        if (!stones.visible || !frustum.intersectsSphere(batch.boundingSphere)) {
          batch.visible = false;
          continue;
        }
        const d = camera.position.distanceTo(batch.boundingSphere.center);
        const factor = 1 - smoothstep(d, range * .62, range);
        batch.count = Math.round(batch.instanceMatrix.count * factor);
        batch.visible = batch.count > 0;
      }
      for (const batch of trees.children) {
        if (!frustum.intersectsSphere(batch.boundingSphere)) {
          batch.visible = false;
          continue;
        }
        const d = camera.position.distanceTo(batch.boundingSphere.center);
        const factor = 1 - smoothstep(d, range * .38, range);
        batch.count = Math.round(batch.instanceMatrix.count * factor * cover.value);
        batch.visible = batch.count > 0;
      }
    },
    update(time, center, pilots = []) {
      // Her kamera, diğer uçakların altındaki yüzeyi de tam çözünürlükte görür.
      for (const tile of terrain.children) {
        const { min, max } = tile.geometry.boundingBox;
        tile.occupied = false;
        for (const pilot of pilots) {
          const { x, z } = pilot.flight.state;
          if (x >= min.x-150 && x <= max.x+150 && z >= min.z-150 && z <= max.z+150) {
            tile.occupied = true;
            break;
          }
        }
      }
      sun.target.position.copy(center);
      sun.position.copy(sunlight).multiplyScalar(235).add(center);
      sky.update(time);
      water.material.uniforms.time.value = time;
    },
  };
}
