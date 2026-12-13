// Önceki Kırlangıç modeli. Yeni sürümü ezmemek için ayrı çıktı yolu kullan.
import { writeFile } from 'node:fs/promises';
import * as T from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const aircraft = new T.Group();
aircraft.name = 'Kirlangic_MK2';
const parts = new Map();

function paint(name, color, metalness, roughness, emissive = 0) {
  const material = new T.MeshStandardMaterial({ name, color, metalness, roughness, emissive });
  parts.set(material, []);
  return material;
}

const body = paint('Body', 0x95a5ac, 0.68, 0.82);
const trim = paint('Trim', 0x334458, 0.36, 0.48);
const glass = paint('Glass', 0x164771, 0.55, 0.16);
const steel = paint('Steel', 0x5e6873, 0.73, 0.34);
const ink = paint('Carbon', 0x171f2a, 0.27, 0.65);
const accent = paint('Pilot', 0xffb733, 0.18, 0.36);
const glow = paint('Exhaust', 0x753520, 0.4, 0.45, 0xff612b);
const light = paint('Light', 0xffffff, 0, 1, 0xfff1cc);

function part(material, vertices, indices, smooth = false) {
  let geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(vertices.flat(), 3));
  geometry.setIndex(indices);
  if (smooth) geometry.computeVertexNormals();
  geometry = geometry.toNonIndexed();
  if (!smooth) geometry.computeVertexNormals();
  const { position, normal } = geometry.attributes;
  const uv = [];
  for (let i = 0; i < position.count; i += 3) {
    const vertical = Math.abs(normal.getX(i)) > Math.abs(normal.getY(i));
    for (let j = i; j < i + 3; j++) {
      uv.push((vertical ? position.getY(j) : position.getX(j)) / 5, position.getZ(j) / 5);
    }
  }
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  parts.get(material).push(geometry);
}

// Kesitler burundan kuyruğa z, yarı genişlik, yarı yükseklik ve merkez yüksekliği.
function hull(material, x, rings, segments = 24) {
  const vertices = [], indices = [];
  for (const [z, w, h, y] of rings) {
    for (let i = 0; i < segments; i++) {
      const angle = i * 2 * Math.PI / segments;
      vertices.push([x + w * Math.cos(angle), y + h * Math.sin(angle), z]);
    }
  }
  for (let j = 1; j < rings.length; j++) {
    for (let i = 0; i < segments; i++) {
      const a = (j - 1) * segments + i, b = (j - 1) * segments + (i + 1) % segments;
      indices.push(a, b, a + segments, b, b + segments, a + segments);
    }
  }
  part(material, vertices, indices, true);
}

hull(trim, 0, [[-10, 0, 0, -0.22], [-9, 0.39, 0.36, -0.14], [-8.1, 0.61, 0.53, -0.08]]);
hull(body, 0, [[-8.1, 0.61, 0.53, -0.08], [-7.3, 0.74, 0.65, -0.04], [-6, 0.87, 0.79, 0],
  [-3.8, 1.1, 0.98, 0], [-2, 1.47, 1.07, 0], [-1, 1.72, 0.99, 0], [2, 2.12, 0.74, 0],
  [4, 1.97, 0.6, 0], [5, 1.78, 0.49, 0], [6.2, 0.54, 0.33, 0.03], [7.9, 0, 0, 0]], 36);
hull(trim, 0, [[-2, 0.34, 0.21, 1.08], [0.2, 0.43, 0.23, 0.89], [3, 0.34, 0.16, 0.69], [6.8, 0, 0, 0.44]]);
hull(trim, 0, [[-7, 0.08, 0.05, 0.55], [-5.3, 0.74, 0.79, 0.76],
  [-3.55, 0.78, 0.91, 0.8], [-1, 0.6, 0.46, 0.88], [3, 0, 0, 0.68]]);
hull(glass, 0, [[-6.6, 0.14, 0.17, 0.78], [-5.2, 0.72, 0.85, 0.81],
  [-4, 0.74, 0.98, 0.83], [-3, 0.68, 0.88, 0.86], [-1.6, 0.33, 0.3, 1.11]]);
hull(steel, 0, [[-4.86, 0.75, 0.91, 0.82], [-4.75, 0.75, 0.92, 0.82]]);

for (const s of [-1, 1]) {
  const x = s * 1.12;
  hull(steel, x, [[-3.44, 0.86, 0.73, -0.2], [-3.69, 0.8, 0.67, -0.21], [-3.68, 0.7, 0.58, -0.21]], 12);
  hull(ink, x, [[-3.68, 0.7, 0.58, -0.21], [-2.9, 0.45, 0.44, -0.18], [-2.6, 0, 0, -0.18]], 12);
  hull(body, x, [[-3.44, 0.86, 0.73, -0.2], [0, 1.1, 0.92, -0.16],
    [3.2, 0.98, 0.93, -0.05], [5.6, 0.88, 0.84, -0.08]]);
  hull(trim, x, [[4.7, 0.96, 0.91, -0.07], [5.1, 0.94, 0.89, -0.07]]);
  hull(steel, x, [[5.6, 0.88, 0.84, -0.08], [6.3, 0.81, 0.8, -0.08], [6.45, 0.85, 0.83, -0.08],
    [7.4, 0.71, 0.71, -0.08], [7.41, 0.63, 0.63, -0.08]], 20);
  hull(ink, x, [[7.41, 0.63, 0.63, -0.08], [6.9, 0.53, 0.53, -0.08]], 20);
  hull(glow, x, [[6.9, 0.53, 0.53, -0.08], [6.88, 0.32, 0.32, -0.08]], 20);
  hull(glow, x, [[6.88, 0.32, 0.32, -0.08], [6.87, 0, 0, -0.08]], 24);
  for (let j = 0; j < 3; j++) {
    const z = 5.63 + j * 0.29, r = 0.9 - j * 0.022;
    hull(trim, x, [[z, r, r, -0.08], [z + 0.065, r, r, -0.08]], 28);
  }
  for (let j = 0; j < 24; j++) {
    const rim = (k, r, z) => {
      const a = (j + k) * Math.PI / 12;
      return [x + r * Math.cos(a), -0.08 + r * Math.sin(a), z];
    };
    part(j % 2 ? trim : steel, [rim(0, .88, 6.47), rim(.94, .88, 6.47),
      rim(.1, .74, 7.48), rim(.85, .74, 7.48), rim(.1, .63, 7.45), rim(.85, .63, 7.45)],
    [0, 1, 2, 1, 3, 2, 2, 3, 4, 3, 5, 4]);
    part(steel, [rim(0, .58, 7.28), rim(.45, .58, 7.28), rim(.24, .29, 7.02)], [0, 1, 2]);
  }

  // Kanat kesitleri içten dışa ilerler. Kuyruk yüzeyleri dışa yatıktır.
  function foil(material, a, b, vertical = false) {
    const vertices = [];
    for (const [u, y, front, back, thick] of [a, b]) {
      const t = vertical ? [s * thick, 0] : [0, thick];
      for (const [z, k] of [[front, 0], [front + (back - front) * 0.38, 1],
        [back, 0], [front + (back - front) * 0.38, -1]]) {
        vertices.push([s * u + t[0] * k, y + t[1] * k, z]);
      }
    }
    const indices = [0, 1, 2, 0, 2, 3, 4, 6, 5, 4, 7, 6];
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      indices.push(i, i + 4, j, j, i + 4, j + 4);
    }
    if ((s > 0) !== vertical) indices.reverse();
    part(material, vertices, indices);
  }
  const wing = [[0.8, 0.09, -5.9, 4.9, 0.31], [2.4, 0.1, -2.4, 4.65, 0.24],
    [6.1, 0.17, 1.08, 4.06, 0.11], [6.45, 0.18, 1.41, 4, 0.1],
    [6.59, 0.18, 1.55, 3.98, 0.09], [7.24, 0.2, 2.16, 3.87, 0.07],
    [7.46, 0.2, 2.38, 3.84, 0.04]];
  [body, body, accent, trim, body, trim].forEach((m, i) => foil(m, wing[i], wing[i + 1]));
  function hinge(name, pivot, material, a, b, vertical) {
    foil(material, a, b, vertical);
    const geom = parts.get(material).pop();
    const mesh = new T.Mesh(geom.translate(...pivot.map((v) => -v)), material);
    mesh.name = name + (s < 0 ? 'L' : 'R');
    mesh.position.set(...pivot);
    aircraft.add(mesh);
  }
  hinge('Aileron', [s*3, .14, 4.1], trim, [2.19,.12,4.68,5.51,.09], [6.05,.17,4.09,4.73,.06]);
  hinge('Elevator', [s*2, 0, 5.7], body, [1.83, -0.04, 4.3, 7.05, 0.15], [4.5, -0.18, 6.67, 8.19, 0.045]);
  const fin = [[1.35, 0.27, 1.3, 5.61, 0.19], [2.26, 2.97, 4.04, 5.96, 0.075],
    [2.37, 3.31, 4.4, 6.56, 0.055], [2.44, 3.53, 4.62, 6.58, 0.025]];
  [trim, accent, ink].forEach((m, i) => foil(m, fin[i], fin[i + 1], true));
  hinge('Rudder', [s*1.35,.27,5.68], body, [1.35,.27,5.64,6.39,.1], [2.26,2.97,5.99,6.53,.06], true);
  foil(steel, [1.23,.5,-2.5,3.6,.12], [1.64,.63,-1.7,3.5,.06]);
  foil(trim, [2.22,.31,-1.1,3.7,.04], [2.36,.34,-.88,3.65,.03]);
  foil(accent, [5.86,.195,1.13,4.06,.107], [6.04,.195,1.29,4.02,.1]);
  // Omurga havalandırması, bakım kapakları ve kanat uç ışıkları.
  for (let j = 0; j < 9; j++) {
    const z = 1.25 + j * .16;
    foil(ink, [.92,.91 - j*.008,z,z+.084,.022], [1.32,.92 - j*.008,z+.07,z+.146,.02]);
  }
  hull(trim, s * 7.37, [[2.17,0,0,.2],[2.72,.09,.09,.2],[3.88,.08,.08,.2]], 10);
  hull(light, 7.37 * s, [[3.65, 0.05, 0.05, 0.2], [3.95, 0.075, 0.075, 0.2], [4, 0, 0, 0.2]], 8);
}

for (const [material, chunks] of parts) {
  const mesh = new T.Mesh(mergeGeometries(chunks), material);
  mesh.name = material.name;
  aircraft.add(mesh);
}

// GLTFExporter, Blob verisini tarayıcının FileReader arayüzüyle okur.
globalThis.FileReader = class {
  async readAsArrayBuffer(blob) {
    this.result = await blob.arrayBuffer();
    this.onloadend();
  }
};
const binary = await new GLTFExporter().parseAsync(aircraft, { binary: true });
if (!process.argv[2]) throw new Error('Klasik model için bir çıktı dosyası belirt.');
await writeFile(process.argv[2], new Uint8Array(binary), { flag: 'wx' });
