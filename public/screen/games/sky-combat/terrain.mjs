import * as T from 'three';
import { radius } from './flight.mjs';

const { smoothstep, lerp } = T.MathUtils;
export const span = 16000;
export const divisions = 320;
export const step = span / divisions;

export function sequence(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

const random = sequence(591);
export const noiseData = Uint8Array.from({ length: 256 * 256 }, () => random() * 256);
function sample(i, j) {
  return noiseData[(i & 255) + (j & 255) * 256] / 255;
}

export function noise(x, z) {
  const i = Math.floor(x), j = Math.floor(z);
  const u = smoothstep(x - i, 0, 1), v = smoothstep(z - j, 0, 1);
  return lerp(lerp(sample(i, j), sample(i + 1, j), u),
    lerp(sample(i, j + 1), sample(i + 1, j + 1), u), v);
}

// Merkezde 50 m aralık. Oyun sınırından sonraki ufuk şeritlerinde örnekler seyrekleşir.
const half = divisions / 2, edge = divisions + 1;
const coordinates = Float32Array.from({ length: edge }, (_, i) => {
  const d = i - half;
  return d * step + Math.sign(d) * 15 * Math.max(0, Math.abs(d) - 140) ** 2;
});

function grid(value) {
  if (Math.abs(value) <= 7000) return value / step + half;
  let a = 0, b = divisions;
  while (a + 1 < b) {
    const mid = (a + b) >> 1;
    if (coordinates[mid] <= value) a = mid;
    else b = mid;
  }
  return a + T.MathUtils.clamp((value - coordinates[a]) / (coordinates[b] - coordinates[a]), 0, 1);
}

// Merkez, yarı uzunluk, yarı genişlik, yön ve yükselti. Kıvrılan omurgalar ortak eteklerde birleşir.
const ranges = [
  [-850, -390, 2750, 1520, .65, 1760], [420, -400, 2000, 1430, -.8, 1950],
  [1250, 230, 1600, 810, .95, 1210], [-1370, 870, 1380, 730, -.45, 890],
  [-5390, 2300, 4550, 1920, 1.18, 1950], [-4260, 540, 2140, 1250, -.74, 1420],
  [-5650, -2710, 3740, 1800, .91, 2240], [-3040, -4850, 4750, 1900, .16, 1780],
  [1160, -5460, 4680, 2400, -.47, 2210], [4930, -2450, 4700, 2030, -1.2, 1910],
  [4950, 1750, 3970, 1640, .91, 1790], [3890, 3680, 2240, 970, -.28, 1320],
  [-2820, 5300, 3860, 1650, -.5, 1710], [1190, 5440, 3880, 1810, .34, 2090],
  [6630, 5610, 4000, 2060, -.9, 2290], [-6700, 6490, 3300, 2400, .67, 1990],
].map(([x, z, length, width, angle, rise]) => ({
  x, z, length, width, rise, cos: Math.cos(angle), sin: Math.sin(angle),
}));

function elevation(x, z) {
  const broad = noise(x / 1880, z / 1880);
  const warp = noise(z / 710, -x / 710);
  const u = x + 740 * (broad - .5) + 240 * (warp - .5);
  const v = z + 680 * (noise(x / 1580 + 38, z / 1580) - .5) + 170 * (noise(x / 520, z / 520) - .5);
  const r = Math.hypot(x, z);
  let uplift = 0;
  for (const range of ranges) {
    const dx = u - range.x, dz = v - range.z;
    const along = (dx * range.cos + dz * range.sin) / range.length;
    const across = (dz * range.cos - dx * range.sin) / range.width;
    const d = along * along + across * across;
    if (d > 1.35) continue;
    const h = range.rise * Math.max(0, 1.04 - Math.sqrt(d + .009));
    uplift = Math.max(uplift, h) + .14 * Math.min(uplift, h);
  }

  // Dönüşümlü eksenler ve giderek küçülen oluklar. Son katmanlar yalnız yamaçta belirgin.
  let a = u / 1080, b = v / 950, folds = 0, amp = 1;
  for (let i = 0; i < 4; i++) {
    const n = noise(a, b);
    folds += (.31 - Math.sqrt((n - .5) ** 2 + .003) * 1.5) * amp;
    amp *= .48;
    [a, b] = [a * 1.64 + b * 1.18 + 14, b * 1.64 - a * 1.18 - 9];
  }
  const rim = smoothstep(r, 5500, 8300);
  const ridge = uplift + rim * (470 + 880 * broad);
  const foot = 86 + 350 * broad + 140 * warp + 32 * noise(x / 155, z / 155);
  let h = foot + ridge + folds * (68 + 575 * smoothstep(ridge, 0, 950) + rim * 400);
  // Mevcut otomatik rotaya iki yandan geçit bırak. Doğuş alanının üstü açıktır.
  const saddle = smoothstep(Math.abs(r - radius), 180, 1030);
  const limit = 690 + 130 * warp + 2350 * saddle;
  const excess = Math.max(0, h - limit + 230);
  h -= excess * excess / (excess + 230);
  const river = 2370 + 190 * Math.sin(x / 560) + 92 * Math.sin(x / 241) + (noise(x / 330, 9) - .5) * 90;
  const lake = Math.exp(-(((x + 1510) / 820) ** 2));
  const shore = Math.abs(z - river) - (64 + 45 * warp + 390 * lake);
  const bank = Math.min(shore, Math.hypot((x + 1210) * .67, z - 2240) - 310);
  const bed = -32 + 55 * smoothstep(bank, -84, 68) + 60 * smoothstep(bank, 50, 420);
  const channel = 1 - smoothstep(Math.abs(x), 3030 + 140 * (warp - .5), 4940);
  h = lerp(h, bed, channel * (1 - smoothstep(bank, -10, 960 + 200 * warp)));
  // Boğazın ortasında ormanlık bir ada.
  const island = Math.hypot((x + 1380) * .52, z - 2250 + .17 * (x + 1380) - 40 * Math.sin(x / 69));
  return h + (70 + 33 * noise(x / 130, z / 142)) * (1 - smoothstep(island, 14, 184));
}

export function woodland(x, z) {
  if (Math.hypot((x + 1380) * .52, z - 2250) < 174) return .74;
  return .68 * noise(x / 438, z / 438) + .32 * noise((x + z) / 149, (x - z) / 167);
}

export function createTerrain() {
  const geometry = new T.PlaneGeometry(span, span, divisions, divisions);
  const positions = geometry.attributes.position;
  const heights = new Float32Array(positions.count);
  for (let i = 0; i < positions.count; i++) {
    const x = coordinates[i % edge], z = coordinates[Math.floor(i / edge)];
    heights[i] = elevation(x, z);
    positions.setXYZ(i, x, heights[i], z);
  }
  geometry.computeVertexNormals();

  function heightAt(x, z) {
    const u = grid(x), v = grid(z);
    const i = Math.min(divisions - 1, Math.floor(u)), j = Math.min(divisions - 1, Math.floor(v));
    const a = i + j * edge, b = a + edge, dx = u - i, dz = v - j;
    if (dx + dz <= 1) return heights[a] * (1 - dx - dz) + heights[a + 1] * dx + heights[b] * dz;
    return heights[b + 1] * (dx + dz - 1) + heights[a + 1] * (1 - dz) + heights[b] * (1 - dx);
  }

  const colors = new Float32Array(positions.count * 3);
  const meadow = new T.Color(0x7c914d), pine = new T.Color(0x2c4931), earth = new T.Color(0x937855);
  const stone = new T.Color(0x827e77), shore = new T.Color(0xc1b496), snow = new T.Color(0xecf5ff);
  const tint = new T.Color();
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i), h = heights[i], z = positions.getZ(i);
    const up = geometry.attributes.normal.getY(i);
    const patch = woodland(x, z), grain = noise(x / 115, z / 115);
    const cliff = 1 - smoothstep(up, .56, .88);
    const ice = smoothstep(h + 240 * grain + 150 * patch + 820 * up, 2090, 2360);
    tint.copy(meadow).lerp(pine, smoothstep(patch, .31, .62))
      .lerp(earth, Math.max(smoothstep(h, 660, 1000), cliff * .6))
      .lerp(stone, Math.max(smoothstep(h, 880, 1200), cliff))
      .lerp(shore, 1 - smoothstep(h, 5, 42)).lerp(snow, ice)
      .multiplyScalar(.78 + .42 * grain);
    let shade = 0;
    for (let r = 70; r <= 4200; r *= 1.49) {
      const rise = heightAt(x - r, z - r * .52) - h;
      shade = Math.max(shade, smoothstep(rise / r, .68, 1.07));
    }
    tint.multiplyScalar(1 - .66 * shade).toArray(colors, i * 3);
  }
  geometry.setAttribute('color', new T.BufferAttribute(colors, 3));
  const ground = new T.Mesh(geometry, new T.MeshStandardMaterial({ vertexColors: true, roughness: .92 }));
  ground.name = 'Mountain Valley';
  return { ground, heightAt };
}

// Uzak kısımlarda 2×2 hücreyi birleştir. Komşu karo tam ayrıntıda olsa da
// sınırın her köşesini tutarak iki ağın aynı kenarı paylaşmasını sağla.
function distantIndices(per) {
  const out = [];
  for (let row = 0; row < per; row += 2) {
    for (let col = 0; col < per; col += 2) {
      const a = row*edge + col, b = a + 2*edge, center = a + edge + 1;
      if (row && col && row+2 < per && col+2 < per) {
        out.push(a, b, a+2, b, b+2, a+2);
        continue;
      }
      const ring = [a];
      if (!col) ring.push(a+edge);
      ring.push(b);
      if (row+2 === per) ring.push(b+1);
      ring.push(b+2);
      if (col+2 === per) ring.push(a+edge+2);
      ring.push(a+2);
      if (!row) ring.push(a+1);
      for (let i = 0; i < ring.length; i++) out.push(center, ring[i], ring[(i+1)%ring.length]);
    }
  }
  return new Uint32Array(out);
}

export function terrainTiles(ground) {
  const root = new T.Group(), per = divisions / 5, source = ground.geometry;
  const far = distantIndices(per), full = per * per * 6;
  root.name = 'ValleyTiles';
  for (let y = 0; y < divisions; y += per) {
    for (let x = 0; x < divisions; x += per) {
      const tile = new T.BufferGeometry();
      for (const key in source.attributes) tile.setAttribute(key, source.attributes[key]);
      const indices = new Uint32Array(full + far.length);
      const base = y * edge + x;
      for (let i = 0; i < far.length; i++) indices[full+i] = base + far[i];
      tile.setDrawRange(0, full);
      tile.userData.full = full;
      const bounds = new T.Box3(), point = new T.Vector3();
      for (let row = 0; row <= per; row++) {
        for (let col = 0; col <= per; col++) {
          bounds.expandByPoint(point.fromBufferAttribute(source.attributes.position, (y + row) * edge + x + col));
        }
        if (row === per) break;
        const start = ((y + row) * divisions + x) * 6;
        indices.set(source.index.array.subarray(start, start + per * 6), row * per * 6);
      }
      tile.setIndex(new T.BufferAttribute(indices, 1));
      tile.boundingBox = bounds;
      tile.boundingSphere = bounds.getBoundingSphere(new T.Sphere());
      root.add(new T.Mesh(tile, ground.material));
    }
  }
  return root;
}
