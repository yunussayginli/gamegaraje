// Tevy Stealth Fighter v1 · CC0. Kaynaklar ve üretim komutu docs/ASSET_LICENSES.md içinde.
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { compileFunction } from 'node:vm';
import { dirname } from 'node:path';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import * as T from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

function source(file, hash) {
  const bytes = readFileSync(file);
  if (createHash('sha256').update(bytes).digest('hex') !== hash) throw new Error('Beklenmeyen kaynak ' + file);
  const end = 20 + bytes.readUInt32LE(12);
  return { json: JSON.parse(bytes.toString('utf8', 20, end)), data: bytes.subarray(end + 8) };
}

const high = source(process.argv[2], '94df90b86313ef38c4713de502bf1c8cd51a43021602b1a0595f28de112b18e3');
const low = source(process.argv[3], 'b3c1b2c9f8a1a768c1d2fc8e19614101ebc2023641d61ea983c35185ea3c8dee');

function binary(json, bytes) {
  const raw = JSON.stringify(json);
  const content = Buffer.from(raw + ' '.repeat((4 - Buffer.byteLength(raw) % 4) % 4));
  const words = (...values) => Buffer.from(new Uint32Array(values).buffer);
  return Buffer.concat([words(0x46546c67, 2, content.length + bytes.length + 28, content.length, 0x4e4f534a),
    content, words(bytes.length, 0x004e4942), bytes]);
}

async function geometry({ json, data }) {
  const doc = structuredClone(json);
  for (const m of doc.materials) {
    delete m.normalTexture;
    delete m.pbrMetallicRoughness.baseColorTexture;
    delete m.pbrMetallicRoughness.metallicRoughnessTexture;
    delete m.extensions;
  }
  doc.extensionsRequired = ['EXT_meshopt_compression', 'KHR_mesh_quantization'];
  const bytes = binary(doc, data);
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const { scene } = await loader.parseAsync(Uint8Array.from(bytes).buffer, '');
  scene.rotation.y = Math.PI;
  scene.position.set(0, -1.86, 1);
  scene.updateMatrixWorld();
  return scene;
}

// Kaynak koordinatlarından oyun eksenlerine geç. UV'leri ve gerçek menteşe eksenlerini koru.
function bake(node, tinted = false) {
  const src = node.geometry, geometry = new T.BufferGeometry();
  geometry.setIndex(Array.from(src.index.array));
  for (const key of ['position', 'normal', 'uv']) {
    const a = src.attributes[key], size = key === 'uv' ? 2 : 3;
    const floats = new T.Float32BufferAttribute(new Float32Array(src.attributes.position.count * size), size);
    if (a) for (let i = 0; i < a.count; i++) {
      if (size === 3) floats.setXYZ(i, a.getX(i), a.getY(i), a.getZ(i));
      else floats.setXY(i, a.getX(i), a.getY(i));
    }
    geometry.setAttribute(key, floats);
  }
  if (tinted) {
    const rgb = node.material.name === 'skin' ? new T.Color(0x576470) : node.material.color;
    const values = new Float32Array(src.attributes.position.count * 3);
    for (let i = 0; i < values.length; i += 3) rgb.toArray(values, i);
    geometry.setAttribute('color', new T.BufferAttribute(values, 3));
  }
  return geometry.applyMatrix4(node.matrixWorld);
}

const craft = new T.Group();
craft.name = 'Kirlangic_MK2';
function surface(name, color, metalness, roughness, extra = {}) {
  return new T.MeshStandardMaterial({ name, color, metalness, roughness, ...extra });
}
const body = surface('Body', 0xffffff, 1, 1);
const panels = surface('Trim', 0xffffff, .48, .46, { vertexColors: true, side: T.DoubleSide });
const glass = surface('Glass', 0x345e83, .52, .14, { transparent: true, opacity: .71 });
function add(name, material, geometry) {
  const node = new T.Mesh(geometry, material);
  node.name = name;
  craft.add(node);
  return node;
}

// Kanat ve kuyruk bantlarını gerçek yüzey üçgenlerine kırp.
function stripes(wing) {
  const p = wing.attributes.position, indices = wing.index.array;
  const positions = [];
  function clip(points, distance) {
    const result = [];
    for (let i = 0; i < points.length; i++) {
      const a = points[i], b = points[(i + 1) % points.length];
      const da = distance(a), db = distance(b);
      if (da >= 0) result.push(a);
      if ((da >= 0) !== (db >= 0)) result.push(a.clone().lerp(b, da / (da - db)));
    }
    return result;
  }
  for (let i = 0; i < indices.length; i += 3) {
    const tri = [0, 1, 2].map((j) => new T.Vector3().fromBufferAttribute(p, indices[i+j]));
    const side = Math.sign(tri[0].x);
    const wingBand = (v) => side * v.x + .24 * (v.z - 3);
    for (const [axis, a, b] of [[wingBand, 4.59, 4.72], [wingBand, 4.82, 5.23], [(v) => v.y, 1.8, 2.02]]) {
      const poly = clip(clip(tri, (v) => axis(v) - a), (v) => b - axis(v));
      for (let j = 2; j < poly.length; j++) {
        for (const v of [poly[0], poly[j-1], poly[j]]) positions.push(v.x, v.y, v.z);
      }
    }
  }
  const paint = new T.BufferGeometry();
  paint.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  paint.computeVertexNormals();
  return paint;
}

const near = await geometry(high);
const hull = [], trim = [], distant = [];
near.traverse((node) => {
  if (!node.isMesh || node.name.startsWith('gear')) return;
  const hinge = /^(aileron|rudder|stabilator|flap)_([LR])_mesh$/.exec(node.name);
  if (hinge) {
    const part = { aileron: 'Aileron', rudder: 'Rudder', stabilator: 'Elevator', flap: 'Flap' }[hinge[1]];
    const pivot = node.parent.getWorldPosition(new T.Vector3());
    const axis = new T.Vector3(-1, 0, 0).transformDirection(node.parent.matrixWorld);
    if ((part === 'Rudder' ? axis.y : axis.x) < 0) axis.negate();
    const mesh = add(part + hinge[2], body, bake(node).translate(-pivot.x, -pivot.y, -pivot.z));
    mesh.position.copy(pivot);
    mesh.userData.axis = axis.toArray();
  } else if (node.material.name === 'skin') {
    const geo = bake(node);
    hull.push(geo);
    if (node.name === 'wings_tails') add('Pilot', surface('Pilot', 0xff7733, .12, .53), stripes(geo));
  } else if (node.name === 'canopy_glass') add('Glass', glass, bake(node));
  else trim.push(bake(node, true));
});
add('Body', body, mergeGeometries(hull));
const far = await geometry(low);
far.traverse((node) => {
  if (node.isMesh && !node.name.startsWith('gear')) distant.push(bake(node, true));
});
add('Distant', panels, mergeGeometries(distant));
const cores = [];
function point(name, x, y, z) {
  const node = new T.Object3D();
  node.name = name;
  node.position.set(x, y, z);
  craft.add(node);
}
for (const sign of [-1, 1]) {
  const side = sign < 0 ? 'L' : 'R';
  const x = sign * .62;
  cores.push(new T.CircleGeometry(.417, 32).translate(x, 0, 8.1));
  // Koyu metal dilimler ve çemberler ışıklı çekirdeğin kenarını tanımlar.
  function metal(geo, color) {
    const values = new Float32Array(geo.attributes.position.count * 3);
    const tint = new T.Color(color);
    for (let i = 0; i < values.length; i += 3) tint.toArray(values, i);
    geo.setAttribute('color', new T.BufferAttribute(values, 3));
    trim.push(geo);
  }
  for (let i = 0; i < 24; i++) {
    const angle = i * Math.PI / 12;
    metal(new T.CylinderGeometry(.49, .55, .61, 2, 1, true, angle, .245)
      .rotateX(Math.PI / 2).translate(x, 0, 8.04), i % 2 ? 0x49535f : 0x69727c);
    metal(new T.RingGeometry(.22, .413, 2, 1, angle, .065).translate(x, 0, 8.12), 0x524637);
  }
  metal(new T.RingGeometry(.32, .34, 48).translate(x, 0, 8.13), 0x382e2c);
  metal(new T.RingGeometry(.419, .493, 48).translate(x, 0, 8.355), 0x252f3c);
  point('Jet' + side, x, 0, 8.31);
  point('Tip' + side, sign * 5.78, .19, 4.52);
}
add('Trim', panels, mergeGeometries(trim));
add('Exhaust', surface('Exhaust', 0x552620, .2, .45, { emissive: 0xff5617 }), mergeGeometries(cores));
point('Chase', 0, 7.2, 20.6);
point('Focus', 0, 4.55, -5.6);
point('Flash', .77, .24, -4.44);
point('Launch', -1.96, -.31, 1.1);
point('Flare', 0, -.35, 7.38);

// KTX2'yi yalnız hazırlıkta çöz. Oyunda aynı atlası tüm yakın uçaklar paylaşır.
const require = createRequire(import.meta.url);
const basisPath = require.resolve('three/addons/libs/basis/basis_transcoder.js');
const factory = compileFunction(readFileSync(basisPath, 'utf8') + '\nreturn BASIS;', ['require', '__dirname'])(require, dirname(basisPath));
const basis = await factory({ wasmBinary: readFileSync(require.resolve('three/addons/libs/basis/basis_transcoder.wasm')) });
basis.initializeBasis();

globalThis.FileReader = class {
  async readAsArrayBuffer(blob) {
    this.result = await blob.arrayBuffer();
    this.onloadend();
  }
};
const packed = Buffer.from(await new GLTFExporter().parseAsync(craft, { binary: true }));
const end = 20 + packed.readUInt32LE(12);
const doc = JSON.parse(packed.toString('utf8', 20, end));
doc.asset.copyright = 'Stealth Fighter v1, tevy.dev, CC0 1.0 · GameGaraje';
doc.images = [];
doc.textures = [];
const blocks = [packed.subarray(end + 8)];
let offset = blocks[0].length;
for (const image of high.json.images) {
  const view = high.json.bufferViews[image.bufferView];
  const start = view.byteOffset || 0;
  const file = new basis.KTX2File(Uint8Array.from(high.data.subarray(start, start + view.byteLength)));
  const width = image.name === 'skin_color' ? 2048 : 1024;
  const level = Math.log2(file.getWidth() / width);
  const format = 13; // Basis RGBA32
  const pixels = new Uint8Array(file.getImageTranscodedSizeInBytes(level, 0, 0, format));
  if (!file.startTranscoding() || !file.transcodeImage(pixels, level, 0, 0, format, 0, -1, -1)) {
    throw new Error('KTX2 çözülemedi');
  }
  file.close();
  file.delete();
  const jpeg = execFileSync('magick', ['-size', width + 'x' + width, '-depth', '8', 'rgba:-',
    '-alpha', 'off', '-sampling-factor', '4:4:4', '-quality', '94', '-strip', 'jpeg:-'],
  { input: pixels, maxBuffer: 8 * 1024 * 1024, windowsHide: true });
  const pad = Buffer.alloc((4 - jpeg.length % 4) % 4);
  doc.images.push({ name: image.name, mimeType: 'image/jpeg', bufferView: doc.bufferViews.length });
  doc.textures.push({ source: doc.images.length - 1 });
  doc.bufferViews.push({ buffer: 0, byteOffset: offset, byteLength: jpeg.length });
  blocks.push(jpeg, pad);
  offset += jpeg.length + pad.length;
}
doc.buffers[0].byteLength = offset;
const skin = doc.materials.find((m) => m.name === 'Body');
const map = (name) => ({ index: doc.images.findIndex((image) => image.name === name) });
skin.pbrMetallicRoughness.baseColorTexture = map('skin_color');
skin.pbrMetallicRoughness.metallicRoughnessTexture = map('skin_orm');
skin.normalTexture = map('skin_normal');
skin.occlusionTexture = map('skin_orm');
const output = binary(doc, Buffer.concat(blocks));
writeFileSync(process.argv[4], output);
console.log(output.length, 'bayt');
