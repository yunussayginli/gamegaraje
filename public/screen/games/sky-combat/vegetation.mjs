import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { sequence, woodland } from './terrain.mjs';

const { smoothstep } = T.MathUtils;

// Bir kez dallanan ağaç silueti üret. Alfa testi saydam yüzeyleri sıralama ihtiyacını kaldırır.
function pineMap() {
  const w = 128, h = 256, data = new Uint8Array(w * h * 4), rand = sequence(214);
  data.fill(128);
  for (let i = 3; i < data.length; i += 4) data[i] = 0;
  function dab(x, y, radius, shade) {
    for (let j = Math.floor(y - radius); j <= y + radius; j++) {
      for (let i = Math.floor(x - radius); i <= x + radius; i++) {
        if (i < 0 || i >= w || j < 0 || j >= h || (i-x)**2 + (j-y)**2 > radius**2) continue;
        const k = (j * w + i) * 4;
        data[k] = data[k + 1] = data[k + 2] = Math.min(255, shade * (.43 + .84 * j / h));
        data[k + 3] = 255;
      }
    }
  }
  for (let y = 0; y < h; y++) dab(64, y, 1.1 + 1.6 * (1-y/h), 114);
  for (let row = 0; row < 33; row++) {
    const y = 52 + row * 6.1;
    for (const sign of [-1, 1]) {
      const length = (1 - y/h) ** .77 * (24 + rand() * 42);
      for (let i = 0; i <= length; i++) {
        const tip = i / length, shade = 109 + 68 * tip + 46 * rand();
        const dy = i * (.3 + .14 * rand()) + 7 * Math.sin(3.1 * tip);
        dab(64 + i * sign, y - dy, 1.15 + (1-tip)*3.5, shade);
        if (rand() > .4) dab(64 + i * sign, y - dy + rand()*8, 1 + rand()*2, shade + 25);
      }
    }
  }
  const map = new T.DataTexture(data, w, h);
  map.generateMipmaps = map.needsUpdate = true;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.magFilter = T.LinearFilter;
  return map;
}

function populate(shape, material, samples) {
  const mesh = new T.InstancedMesh(shape, material, samples.length);
  const pose = new T.Object3D(), tint = new T.Color();
  samples.forEach(([x,y,z,scale,angle,width,r,g,b], i) => {
    pose.position.set(x,y,z);
    pose.scale.set(scale * width, scale, scale * width);
    pose.rotation.y = angle;
    pose.updateMatrix();
    mesh.setMatrixAt(i, pose.matrix);
    mesh.setColorAt(i, tint.setRGB(r,g,b));
  });
  mesh.computeBoundingSphere();
  return mesh;
}

// Yaklaşık temas kararması. Tüm kameralar tek kanallı sabit gölge alanını paylaşır.
function contactMap() {
  const size = 2048, scale = size / 12000;
  const data = new Uint8Array(size * size).fill(255);
  const texture = new T.DataTexture(data, size, size, T.RedFormat);
  texture.generateMipmaps = texture.needsUpdate = true;
  texture.magFilter = T.LinearFilter;
  texture.minFilter = T.LinearMipmapLinearFilter;
  function stamp(x, z, length, radius) {
    const u = (x + 6000 + .42 * length) * scale - .5;
    const v = (z + 6000 + .22 * length) * scale - .5;
    const extent = (length * .5 + radius) * scale;
    for (let j = Math.ceil(v - extent); j <= v + extent; j++) {
      for (let i = Math.ceil(u - extent); i <= u + extent; i++) {
        const a = (i-u)*.89 + (j-v)*.46;
        const b = (j-v)*.89 - (i-u)*.46;
        const d = (a / extent)**2 + (b / (radius * scale))**2;
        if (d >= 1 || i < 0 || i >= size || j < 0 || j >= size) continue;
        const k = i + size * j;
        data[k] = Math.max(40, data[k] * (.22 + .78*d));
      }
    }
  }
  return { texture, stamp };
}

export function vegetation(heightAt) {
  const contact = contactMap();
  const rand = sequence(127), green = new T.Color(), root = new T.Group();
  root.name = 'AlpineForest';
  const card = new T.PlaneGeometry(.53, 1).translate(0, .5, 0);
  const pine = mergeGeometries([card, card.clone().rotateY(Math.PI/2)]);
  const leaves = new T.MeshBasicMaterial({ map: pineMap(), alphaTest: .32, side: T.DoubleSide });
  const trees = new Map(), stones = new Map();
  let rockCount = 0;
  function place(groups, divisions, sample) {
    const key = Math.floor((sample[0] + 6000) * divisions / 12000) +
      divisions * Math.floor((sample[2] + 6000) * divisions / 12000);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(sample);
  }
  function gradient(x, y, z) {
    return Math.hypot(heightAt(x + 9, z) - y, heightAt(x, z + 9) - y) / 9;
  }
  for (let i = 0; i < 112000; i++) {
    const x = (rand()-.5)*11800, z = (rand()-.5)*11800;
    const y = heightAt(x,z);
    if (y < 2 || y > 1370) continue;
    const grade = gradient(x, y, z);
    if (rockCount < 1700 && (grade > .64 || y < 28) && grade < 1.7) {
      const scale = 1.7 + rand()**2 * (y < 28 ? 4 : 11);
      const value = .115 + rand()*.135;
      place(stones, 4, [x, y - .21*scale, z, scale, rand()*6, 1 + rand()*.63, value, value*.96, value*.86]);
      contact.stamp(x, z, scale, 1.65 * scale);
      rockCount++;
    }
    const patch = woodland(x,z);
    if (y < 13 || y > 1060 || grade > .84) continue;
    const chance = smoothstep(patch, .36, .63) * (1-smoothstep(y, 660, 1060)) * (1-smoothstep(grade,.49,.85));
    if (rand() > chance) continue;
    // Küme içindeki her ağacın tabanı kendi üçgeninde. Dik kayalara ve suya taşma.
    const count = 3 + Math.floor(rand() * 5);
    for (let j = 0; j < count; j++) {
      const dx = j ? x + (rand() - .5)*116 : x;
      const dz = j ? z + (rand() - .5)*116 : z;
      const base = heightAt(dx, dz);
      if (base < 5 || base > 1060 || gradient(dx, base, dz) > .84) continue;
      const size = (14 + rand() * 20) * (1 - .42 * smoothstep(base, 610, 1060));
      green.setHex(rand() < .7 ? 0x405e43 : 0x53673c).multiplyScalar(.52 + .74*rand());
      contact.stamp(dx, dz, size, .35 * size);
      place(trees, 8, [dx, base - 1.4, dz, size, rand()*Math.PI, .76 + rand()*.43, green.r, green.g, green.b]);
    }
  }
  for (const samples of trees.values()) root.add(populate(pine, leaves, samples));
  const rocks = new T.Group();
  const block = new T.DodecahedronGeometry(1).scale(1, .69, .84);
  const rock = new T.MeshStandardMaterial({ roughness: .93, flatShading: true });
  rocks.name = 'Talus';
  for (const samples of stones.values()) rocks.add(populate(block, rock, samples));
  return { trees: root, stones: rocks, occlusion: contact.texture };
}
