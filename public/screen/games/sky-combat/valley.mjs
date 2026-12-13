import * as T from 'three';
import { createTerrain, terrainTiles, span, divisions, step, noiseData, sequence, noise } from './terrain.mjs';
import { vegetation } from './vegetation.mjs';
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

function sky(detail) {
  const texture = new T.DataTexture(noiseData, 256, 256, T.RedFormat);
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  texture.magFilter = texture.minFilter = T.LinearFilter;
  texture.needsUpdate = true;
  const material = new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false,
    uniforms: { field: { value: texture }, time: { value: 0 }, detail },
    vertexShader: `
      varying vec3 ray;
      void main() {
        ray = position;
        gl_Position = (projectionMatrix * vec4(mat3(viewMatrix) * position, 1.)).xyww;
      }`,
    fragmentShader: `
      varying vec3 ray;
      uniform sampler2D field;
      uniform float time, detail;
      float n(vec2 uv) { return texture2D(field, uv / 256.).r; }
      float cloudField(vec2 uv) {
        float v = n(uv) * .52 + n(uv * 2.13) * .25 + n(uv * 4.4) * .13;
        if (detail > .5) v += n(uv * 9.1) * .067 + n(uv * 18.) * .033;
        else v += .05;
        return v;
      }
      void main() {
        vec3 d = normalize(ray);
        float t = max(d.y, 0.);
        vec3 sun = normalize(vec3(-1., .87, -.52));
        float alignment = max(0., dot(d, sun));
        float altitude = smoothstep(200.,3000.,cameraPosition.y);
        vec3 haze = mix(vec3(.53,.66,.72),vec3(.35,.52,.65),altitude);
        vec3 zenith = mix(vec3(.046,.17,.32),vec3(.015,.06,.175),altitude);
        vec3 col = mix(haze,zenith,1.-exp(-t*5.2));
        col += vec3(1.,.81,.58) * (.21 * pow(alignment, 6.) + 2. * pow(alignment, 180.) + 14. * pow(alignment, 4200.));
        // Aynı dünya düzlemini her kameranın konumundan örnekle.
        vec2 uv = (cameraPosition.xz + d.xz * (3360.-cameraPosition.y) / max(.04,t)
          + vec2(14.,6.)*time) / 1730.;
        float f = cloudField(uv);
        float shade = detail > 1.5 ? clamp(.48 + (f-cloudField(uv+sun.xz*.15))*3.,0.,1.) : f;
        vec3 cloud = mix(vec3(.30,.41,.53), vec3(1.95,1.83,1.65), shade);
        float rim = smoothstep(.4,.56,f) * (1.-smoothstep(.56,.67,f));
        cloud += vec3(1.,.87,.67) * rim * (.16 + pow(alignment,5.));
        if (detail > 1.5) {
          float veil = cloudField(uv * vec2(.45, 1.8) + vec2(52.,time*.004));
          col += .13 * smoothstep(.44,.68,veil) * smoothstep(.04,.3,t);
        }
        if (detail > 2.5) {
          float tower = cloudField(uv * .83 + vec2(.75, .14));
          col = mix(col, vec3(1.3,1.26,1.2), smoothstep(.57,.75,tower) * smoothstep(.04,.3,t) * .44);
        }
        col = mix(col, cloud, .84 * smoothstep(.46,.67,f) * smoothstep(.02,.21,t));
        gl_FragColor = vec4(col,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const dome = new T.Mesh(new T.SphereGeometry(1, 32, 16), material);
  dome.frustumCulled = false;
  // Derinliği 1 olan arka planı en son çiz. Dağların örttüğü pikseller elenir.
  dome.renderOrder = 1;
  return dome;
}

// Küçük doğrusal HDR ortamı yalnız yansıma ve dolaylı ışık için kullanılır.
function reflection() {
  const buffer = new Uint16Array(256 * 128 * 4);
  const color = new T.Color(), horizon = new T.Color(.61,.77,.9);
  const ground = new T.Color(.055,.085,.075), blue = new T.Color(.05,.18,.36);
  const sun = new T.Vector3(-1,.87,-.52).normalize(), dir = new T.Vector3();
  for (let k = 0; k < 256 * 128; k++) {
    const lat = (Math.floor(k / 256) / 127 - .5) * Math.PI;
    const lon = ((k % 256) / 256 - .5) * Math.PI * 2;
    dir.set(Math.cos(lat)*Math.cos(lon), Math.sin(lat), Math.cos(lat)*Math.sin(lon));
    color.copy(horizon).lerp(lat < 0 ? ground : blue, Math.min(1, Math.abs(lat)*2.6));
    color.addScalar(8 * Math.pow(Math.max(0, dir.dot(sun)), 160));
    const half = T.DataUtils.toHalfFloat;
    buffer[k*4] = half(color.r);
    buffer[k*4+1] = half(color.g);
    buffer[k*4+2] = half(color.b);
    buffer[k*4+3] = half(1);
  }
  const map = new T.DataTexture(buffer, 256, 128, T.RGBAFormat, T.HalfFloatType);
  map.mapping = T.EquirectangularReflectionMapping;
  map.needsUpdate = true;
  return map;
}

function river(heightAt, detail) {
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
    uniforms: { depthMap: { value: depth }, wave: { value: detailTexture(256,1,1,225) }, time: { value: 0 }, detail },
    vertexShader: `
      varying vec3 world;
      void main(){
        world = (modelMatrix * vec4(position,1.)).xyz;
        gl_Position = projectionMatrix * viewMatrix * vec4(world,1.);
      }`,
    fragmentShader: `
      varying vec3 world;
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
        vec3 col = mix(base,vec3(.49,.68,.78),.11+.83*fresnel);
        if(detail>.5) col += vec3(1.,.88,.62)*pow(max(dot(r,normalize(vec3(-1.,.87,-.52))),0.),170.)*3.;
        col += .15*(1.-smoothstep(.0,.23,d))*x;
        col = mix(col,vec3(.39,.54,.67),smoothstep(1700.,7500.,distance(cameraPosition,world)));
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
  strata(ground.material, textures, detail, cover);
  const dome = sky(detail);
  const water = river(heightAt, detail);
  scene.environment = reflection();
  scene.environmentIntensity = .45;
  water.rotation.x = -Math.PI / 2;
  scene.fog = new T.FogExp2(0x98b5c4, 0.000186);
  const sun = new T.DirectionalLight(0xffead0, 3.05);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -85, right: 85, top: 85, bottom: -85, near: 2, far: 520 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias = 0.045;
  sun.shadow.bias = -.00012;
  sun.shadow.radius = 2;
  const terrain = terrainTiles(ground);
  const frustum = new T.Frustum(), projection = new T.Matrix4();
  scene.add(dome, terrain, water, trees, stones, new T.HemisphereLight(0xd2e6ff, 0x928477, 1.5), sun, sun.target);
  let density = 1, drawDistance = 4900, richness = 1;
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
    heightAt,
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
      stones.visible = level !== 0;
      scene.environmentIntensity = [.22,.32,.45,.55][level];
      sun.castShadow = !!profile.shadow;
      if (profile.shadow && sun.shadow.mapSize.x !== profile.shadow) {
        sun.shadow.map?.dispose();
        sun.shadow.map = null;
        sun.shadow.mapSize.setScalar(profile.shadow);
      }
      if (profile.extent) {
        const d = profile.extent;
        Object.assign(sun.shadow.camera, { left: -d, right: d, top: d, bottom: -d });
        sun.shadow.camera.updateProjectionMatrix();
      }
      for (const texture of textures || []) {
        if (!texture) continue;
        texture.anisotropy = Math.min(2, profile.anisotropy);
        texture.needsUpdate = true;
      }
    },
    setViews(count) {
      density = count > 6 ? 0.36 : count > 4 ? 0.5 : count > 2 ? 0.75 : 1;
    },
    prepare(camera) {
      // Uzun ufuk karolarında küre sınırı fazla genişler. Kutular dünya koordinatındadır.
      camera.updateMatrixWorld();
      frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      for (const tile of terrain.children) tile.visible = frustum.intersectsBox(tile.geometry.boundingBox);
      cover.value = density * richness;
      const range = drawDistance * (.67 + .33 * density);
      for (const batch of stones.children) {
        const d = camera.position.distanceTo(batch.boundingSphere.center);
        const factor = 1 - smoothstep(d, range * .62, range);
        batch.count = Math.round(batch.instanceMatrix.count * factor);
        batch.visible = stones.visible && batch.count > 0;
      }
      for (const batch of trees.children) {
        const d = camera.position.distanceTo(batch.boundingSphere.center);
        const factor = 1 - smoothstep(d, range * .38, range);
        batch.count = Math.round(batch.instanceMatrix.count * factor * cover.value);
        batch.visible = batch.count > 0;
      }
    },
    update(time, center) {
      sun.target.position.copy(center);
      sun.position.set(-165, 143.55, -85.8).add(center);
      dome.material.uniforms.time.value = time;
      water.material.uniforms.time.value = time;
    },
  };
}
