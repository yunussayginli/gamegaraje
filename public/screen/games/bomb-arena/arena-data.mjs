// Bomba Arenası — 3D harita geometrisi ve paylaşılan çarpışma yardımcıları
// Hem fizik simülasyonu (sim.mjs) hem Three.js sahnesi (scene.mjs) bu tek kaynaktan beslenir.

export const ARENA = Object.freeze({
  halfW: 16,
  halfD: 11,
  wallH: 1.45,
  wallThick: 0.7,
});

// 6 taktiksel 3D engel bloğu — merkezde geniş düello meydanı, kenarlarda rahat koridorlar.
export const OBSTACLES = Object.freeze([
  Object.freeze({ x: -7.5, z: -4.5, hw: 1.7, hd: 0.9, h: 1.45, kind: 'crate' }),
  Object.freeze({ x: 7.5, z: -4.5, hw: 1.7, hd: 0.9, h: 1.45, kind: 'crate' }),
  Object.freeze({ x: -7.5, z: 4.5, hw: 1.7, hd: 0.9, h: 1.45, kind: 'crate' }),
  Object.freeze({ x: 7.5, z: 4.5, hw: 1.7, hd: 0.9, h: 1.45, kind: 'crate' }),
  Object.freeze({ x: 0, z: -6.8, hw: 1.05, hd: 1.05, h: 1.6, kind: 'pillar' }),
  Object.freeze({ x: 0, z: 6.8, hw: 1.05, hd: 1.05, h: 1.6, kind: 'pillar' }),
]);

// 8 oyuncu için engellerden uzak, merkeze dönük başlangıç konumları.
export const SPAWNS = Object.freeze([
  Object.freeze({ x: -12.6, z: -7.2 }),
  Object.freeze({ x: 12.6, z: 7.2 }),
  Object.freeze({ x: 12.6, z: -7.2 }),
  Object.freeze({ x: -12.6, z: 7.2 }),
  Object.freeze({ x: -12.6, z: 0 }),
  Object.freeze({ x: 12.6, z: 0 }),
  Object.freeze({ x: -4.2, z: -8.6 }),
  Object.freeze({ x: 4.2, z: 8.6 }),
]);

// Daireyi dış duvarlar ve 3D engel kutularıyla çözer; çarpma olduysa normal döndürür.
export function resolveCircleArena(pos, radius) {
  let hit = false;
  let nx = 0;
  let nz = 0;

  const minX = -ARENA.halfW + radius;
  const maxX = ARENA.halfW - radius;
  const minZ = -ARENA.halfD + radius;
  const maxZ = ARENA.halfD - radius;

  if (pos.x < minX) {
    pos.x = minX;
    hit = true;
    nx = 1;
    nz = 0;
  } else if (pos.x > maxX) {
    pos.x = maxX;
    hit = true;
    nx = -1;
    nz = 0;
  }

  if (pos.z < minZ) {
    pos.z = minZ;
    hit = true;
    nx = 0;
    nz = 1;
  } else if (pos.z > maxZ) {
    pos.z = maxZ;
    hit = true;
    nx = 0;
    nz = -1;
  }

  for (let i = 0; i < OBSTACLES.length; i++) {
    const o = OBSTACLES[i];
    const cx = Math.max(o.x - o.hw, Math.min(o.x + o.hw, pos.x));
    const cz = Math.max(o.z - o.hd, Math.min(o.z + o.hd, pos.z));
    const dx = pos.x - cx;
    const dz = pos.z - cz;
    const distSq = dx * dx + dz * dz;

    if (distSq >= radius * radius) continue;

    hit = true;
    if (distSq > 1e-8) {
      const dist = Math.sqrt(distSq);
      const push = radius - dist;
      const ux = dx / dist;
      const uz = dz / dist;
      pos.x += ux * push;
      pos.z += uz * push;
      nx = ux;
      nz = uz;
    } else {
      // Merkez kutunun içindeyse en yakın kenara çıkar.
      const penL = pos.x - (o.x - o.hw);
      const penR = (o.x + o.hw) - pos.x;
      const penT = pos.z - (o.z - o.hd);
      const penB = (o.z + o.hd) - pos.z;
      const minPen = Math.min(penL, penR, penT, penB);
      if (minPen === penL) {
        pos.x = o.x - o.hw - radius;
        nx = -1;
        nz = 0;
      } else if (minPen === penR) {
        pos.x = o.x + o.hw + radius;
        nx = 1;
        nz = 0;
      } else if (minPen === penT) {
        pos.z = o.z - o.hd - radius;
        nx = 0;
        nz = -1;
      } else {
        pos.z = o.z + o.hd + radius;
        nx = 0;
        nz = 1;
      }
    }
  }

  // Engel itmesi duvarı aşırdıysa tekrar sınırla.
  if (pos.x < minX) { pos.x = minX; hit = true; nx = 1; nz = 0; }
  if (pos.x > maxX) { pos.x = maxX; hit = true; nx = -1; nz = 0; }
  if (pos.z < minZ) { pos.z = minZ; hit = true; nx = 0; nz = 1; }
  if (pos.z > maxZ) { pos.z = maxZ; hit = true; nx = 0; nz = -1; }

  return { hit, nx, nz };
}

// Yakartop nişan ışını için ilk duvar/engel çarpma noktasını hesaplar.
export function raycastArena(ox, oz, dx, dz, maxDist = 26, pad = 0.42) {
  const len = Math.hypot(dx, dz);
  if (len < 1e-6) return { hit: false, t: 0, x: ox, z: oz, nx: 0, nz: 0 };
  const ux = dx / len;
  const uz = dz / len;

  let bestT = maxDist;
  let hit = false;
  let nx = 0;
  let nz = 0;

  // Dış duvar kesişimleri
  const minX = -ARENA.halfW + pad;
  const maxX = ARENA.halfW - pad;
  const minZ = -ARENA.halfD + pad;
  const maxZ = ARENA.halfD - pad;

  if (Math.abs(ux) > 1e-6) {
    const tx = ux > 0 ? (maxX - ox) / ux : (minX - ox) / ux;
    if (tx > 0 && tx < bestT) {
      bestT = tx;
      hit = true;
      nx = ux > 0 ? -1 : 1;
      nz = 0;
    }
  }
  if (Math.abs(uz) > 1e-6) {
    const tz = uz > 0 ? (maxZ - oz) / uz : (minZ - oz) / uz;
    if (tz > 0 && tz < bestT) {
      bestT = tz;
      hit = true;
      nx = 0;
      nz = uz > 0 ? -1 : 1;
    }
  }

  // Engel AABB kesişimleri (slab yöntemi)
  for (let i = 0; i < OBSTACLES.length; i++) {
    const o = OBSTACLES[i];
    const x0 = o.x - o.hw - pad;
    const x1 = o.x + o.hw + pad;
    const z0 = o.z - o.hd - pad;
    const z1 = o.z + o.hd + pad;

    let tmin = 0;
    let tmax = bestT;
    let hitNx = 0;
    let hitNz = 0;

    if (Math.abs(ux) < 1e-6) {
      if (ox < x0 || ox > x1) continue;
    } else {
      let tx1 = (x0 - ox) / ux;
      let tx2 = (x1 - ox) / ux;
      let s = -1;
      if (tx1 > tx2) {
        const tmp = tx1; tx1 = tx2; tx2 = tmp;
        s = 1;
      }
      if (tx1 > tmin) {
        tmin = tx1;
        hitNx = s;
        hitNz = 0;
      }
      if (tx2 < tmax) tmax = tx2;
      if (tmin > tmax) continue;
    }

    if (Math.abs(uz) < 1e-6) {
      if (oz < z0 || oz > z1) continue;
    } else {
      let tz1 = (z0 - oz) / uz;
      let tz2 = (z1 - oz) / uz;
      let s = -1;
      if (tz1 > tz2) {
        const tmp = tz1; tz1 = tz2; tz2 = tmp;
        s = 1;
      }
      if (tz1 > tmin) {
        tmin = tz1;
        hitNx = 0;
        hitNz = s;
      }
      if (tz2 < tmax) tmax = tz2;
      if (tmin > tmax) continue;
    }

    if (tmin > 0 && tmin < bestT) {
      bestT = tmin;
      hit = true;
      nx = hitNx;
      nz = hitNz;
    }
  }

  return {
    hit,
    t: bestT,
    x: ox + ux * bestT,
    z: oz + uz * bestT,
    nx,
    nz,
  };
}
