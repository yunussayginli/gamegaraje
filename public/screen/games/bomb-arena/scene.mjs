// Bomba Arenası — Three.js 3D sahnesi (Garaj Arenası, karakterler, bomba, nişan ve efektler)
import * as T from 'three';
import { ARENA, OBSTACLES, raycastArena } from './arena-data.mjs';

const MAX_PLAYERS = 8;
const MAX_PARTICLES = 180;
const RECALL_SEGMENTS = 24;

function makeFloorTexture() {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const g = c.getContext('2d');
  if (!g) return null;

  g.fillStyle = '#242933';
  g.fillRect(0, 0, 512, 512);

  // İnce beton dokusu
  for (let i = 0; i < 1800; i++) {
    const x = (i * 97) % 512;
    const y = (i * 193) % 512;
    g.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.06)';
    g.fillRect(x, y, 4, 4);
  }

  // Izgara çizgileri
  g.strokeStyle = 'rgba(255, 255, 255, 0.08)';
  g.lineWidth = 2;
  for (let p = 0; p <= 512; p += 64) {
    g.beginPath();
    g.moveTo(p, 0);
    g.lineTo(p, 512);
    g.stroke();
    g.beginPath();
    g.moveTo(0, p);
    g.lineTo(512, p);
    g.stroke();
  }

  // Köşe bağlantı işaretleri
  g.fillStyle = 'rgba(255, 204, 0, 0.18)';
  for (let x = 64; x < 512; x += 128) {
    for (let y = 64; y < 512; y += 128) {
      g.fillRect(x - 3, y - 3, 6, 6);
    }
  }

  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.wrapS = T.RepeatWrapping;
  tex.wrapT = T.RepeatWrapping;
  tex.repeat.set(8, 5.5);
  return tex;
}

function makeHazardTexture() {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const g = c.getContext('2d');
  if (!g) return null;

  g.fillStyle = '#1b1f26';
  g.fillRect(0, 0, 256, 64);
  g.fillStyle = '#eab308';
  for (let x = -64; x < 320; x += 48) {
    g.beginPath();
    g.moveTo(x, 64);
    g.lineTo(x + 24, 64);
    g.lineTo(x + 56, 0);
    g.lineTo(x + 32, 0);
    g.closePath();
    g.fill();
  }
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.wrapS = T.RepeatWrapping;
  tex.wrapT = T.RepeatWrapping;
  tex.repeat.set(6, 1);
  return tex;
}

function createCharacterMesh(sharedGeo) {
  const group = new T.Group();
  group.visible = false;

  const paintMat = new T.MeshStandardMaterial({
    color: 0xffcc00,
    roughness: 0.36,
    metalness: 0.22,
  });
  const trimMat = new T.MeshStandardMaterial({
    color: 0x1d222b,
    roughness: 0.45,
    metalness: 0.5,
  });
  const visorMat = new T.MeshStandardMaterial({
    color: 0xe2f5ff,
    emissive: 0x1e4058,
    roughness: 0.15,
    metalness: 0.8,
  });
  const ringMat = new T.MeshBasicMaterial({
    color: 0xffcc00,
    transparent: true,
    opacity: 0.72,
    side: T.DoubleSide,
  });

  // Zemin halkası
  const ring = new T.Mesh(sharedGeo.ring, ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.04;
  group.add(ring);

  // Yön oku (zeminde)
  const arrow = new T.Mesh(sharedGeo.arrow, ringMat);
  arrow.rotation.x = -Math.PI / 2;
  arrow.position.set(0, 0.05, 0.96);
  group.add(arrow);

  // Hareketli üst gövde
  const rig = new T.Group();
  group.add(rig);

  const body = new T.Mesh(sharedGeo.body, paintMat);
  body.position.y = 0.68;
  body.castShadow = true;
  body.receiveShadow = true;
  rig.add(body);

  const belt = new T.Mesh(sharedGeo.belt, trimMat);
  belt.position.y = 0.46;
  rig.add(belt);

  const head = new T.Mesh(sharedGeo.head, paintMat);
  head.position.y = 1.38;
  head.castShadow = true;
  rig.add(head);

  const visor = new T.Mesh(sharedGeo.visor, visorMat);
  visor.position.set(0, 1.40, 0.30);
  rig.add(visor);

  return { group, rig, paintMat, ringMat, trimMat, visorMat };
}

export function createArenaScene(engine, overlay) {
  const { scene, renderer } = engine;
  scene.background = new T.Color(0x11151d);
  scene.fog = new T.Fog(0x11151d, 38, 72);

  const disposables = [];
  const track = (item) => {
    if (item) disposables.push(item);
    return item;
  };

  // ---------- Işıklar ----------
  const hemi = new T.HemisphereLight(0xdbeafe, 0x1e2430, 0.9);
  scene.add(hemi);

  const sun = new T.DirectionalLight(0xfff4e0, 1.45);
  sun.position.set(14, 26, 16);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.left = -20;
  sun.shadow.camera.right = 20;
  sun.shadow.camera.top = 16;
  sun.shadow.camera.bottom = -16;
  sun.shadow.camera.near = 6;
  sun.shadow.camera.far = 56;
  sun.shadow.bias = -0.0005;
  scene.add(sun);

  const rim = new T.DirectionalLight(0x60a5fa, 0.45);
  rim.position.set(-16, 12, -14);
  scene.add(rim);

  // ---------- Harita: zemin, duvarlar, engeller ----------
  const arenaGroup = new T.Group();
  scene.add(arenaGroup);

  const floorTex = track(makeFloorTexture());
  const hazardTex = track(makeHazardTexture());

  const floorGeo = track(new T.PlaneGeometry(ARENA.halfW * 2, ARENA.halfD * 2));
  const floorMat = track(new T.MeshStandardMaterial({
    color: floorTex ? 0xffffff : 0x262c36,
    map: floorTex || null,
    roughness: 0.85,
    metalness: 0.08,
  }));
  const floor = new T.Mesh(floorGeo, floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  arenaGroup.add(floor);

  // Merkez düello çemberi
  const centerRingGeo = track(new T.RingGeometry(4.2, 4.45, 48));
  const centerRingMat = track(new T.MeshBasicMaterial({
    color: 0xffcc00,
    transparent: true,
    opacity: 0.35,
    side: T.DoubleSide,
  }));
  const centerRing = new T.Mesh(centerRingGeo, centerRingMat);
  centerRing.rotation.x = -Math.PI / 2;
  centerRing.position.y = 0.02;
  arenaGroup.add(centerRing);

  // Dış zemin çerçevesi (çevre platform)
  const apronGeo = track(new T.PlaneGeometry(ARENA.halfW * 2 + 28, ARENA.halfD * 2 + 28));
  const apronMat = track(new T.MeshStandardMaterial({ color: 0x0d1118, roughness: 0.95 }));
  const apron = new T.Mesh(apronGeo, apronMat);
  apron.rotation.x = -Math.PI / 2;
  apron.position.y = -0.15;
  arenaGroup.add(apron);

  // Çevre duvarları
  const wallMat = track(new T.MeshStandardMaterial({ color: 0x333b48, roughness: 0.6, metalness: 0.35 }));
  const capMat = track(new T.MeshStandardMaterial({
    color: hazardTex ? 0xffffff : 0xeab308,
    map: hazardTex || null,
    roughness: 0.5,
    metalness: 0.2,
  }));

  const fullW = ARENA.halfW * 2 + ARENA.wallThick * 2;
  const fullD = ARENA.halfD * 2;
  const wallDefs = [
    { x: 0, z: -ARENA.halfD - ARENA.wallThick / 2, w: fullW, d: ARENA.wallThick },
    { x: 0, z: ARENA.halfD + ARENA.wallThick / 2, w: fullW, d: ARENA.wallThick },
    { x: -ARENA.halfW - ARENA.wallThick / 2, z: 0, w: ARENA.wallThick, d: fullD },
    { x: ARENA.halfW + ARENA.wallThick / 2, z: 0, w: ARENA.wallThick, d: fullD },
  ];
  for (const wd of wallDefs) {
    const geo = track(new T.BoxGeometry(wd.w, ARENA.wallH, wd.d));
    const mesh = new T.Mesh(geo, wallMat);
    mesh.position.set(wd.x, ARENA.wallH / 2, wd.z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    arenaGroup.add(mesh);

    const capGeo = track(new T.BoxGeometry(wd.w + 0.04, 0.16, wd.d + 0.04));
    const cap = new T.Mesh(capGeo, capMat);
    cap.position.set(wd.x, ARENA.wallH + 0.06, wd.z);
    arenaGroup.add(cap);
  }

  // 3D engel blokları (arena-data.mjs ile birebir eşleşir)
  const crateMat = track(new T.MeshStandardMaterial({ color: 0x3f4c5f, roughness: 0.55, metalness: 0.35 }));
  const pillarMat = track(new T.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.45, metalness: 0.5 }));
  const obstacleMeshes = [];
  for (const o of OBSTACLES) {
    const geo = track(new T.BoxGeometry(o.hw * 2, o.h, o.hd * 2));
    const mesh = new T.Mesh(geo, o.kind === 'pillar' ? pillarMat : crateMat);
    mesh.position.set(o.x, o.h / 2, o.z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    arenaGroup.add(mesh);

    const topGeo = track(new T.BoxGeometry(o.hw * 2 + 0.06, 0.14, o.hd * 2 + 0.06));
    const top = new T.Mesh(topGeo, capMat);
    top.position.set(o.x, o.h + 0.04, o.z);
    arenaGroup.add(top);
    obstacleMeshes.push(mesh);
  }

  // ---------- Havuzlu 3D Karakterler ----------
  const sharedGeo = {
    ring: track(new T.RingGeometry(0.68, 0.86, 28)),
    arrow: track(new T.ConeGeometry(0.24, 0.42, 3)),
    body: track(new T.CylinderGeometry(0.42, 0.52, 0.96, 16)),
    belt: track(new T.CylinderGeometry(0.49, 0.51, 0.16, 16)),
    head: track(new T.SphereGeometry(0.36, 16, 12)),
    visor: track(new T.BoxGeometry(0.42, 0.16, 0.18)),
  };

  const actors = [];
  for (let i = 0; i < MAX_PLAYERS; i++) {
    const actor = createCharacterMesh(sharedGeo);
    disposables.push(actor.paintMat, actor.ringMat, actor.trimMat, actor.visorMat);
    scene.add(actor.group);
    actors.push(actor);
  }

  // ---------- Bomba Topu & Ebe Vurgusu ----------
  const bombGroup = new T.Group();
  const bombGeo = track(new T.SphereGeometry(0.48, 20, 16));
  const bombMat = track(new T.MeshStandardMaterial({
    color: 0x1b1d24,
    emissive: 0xff6b00,
    emissiveIntensity: 0.9,
    roughness: 0.3,
    metalness: 0.45,
  }));
  const bombCore = new T.Mesh(bombGeo, bombMat);
  bombCore.castShadow = true;
  bombGroup.add(bombCore);

  const fuseGeo = track(new T.CylinderGeometry(0.09, 0.12, 0.34, 10));
  const fuseMat = track(new T.MeshStandardMaterial({ color: 0xffdd57, emissive: 0xff5500, emissiveIntensity: 1.3 }));
  const fuse = new T.Mesh(fuseGeo, fuseMat);
  fuse.position.y = 0.52;
  bombGroup.add(fuse);

  const bombLight = new T.PointLight(0xff5500, 3.2, 9.5);
  bombLight.position.set(0, 0.6, 0);
  bombGroup.add(bombLight);
  scene.add(bombGroup);

  // Ebe zemin tehlike halkası
  const dangerGeo = track(new T.RingGeometry(0.95, 1.32, 32));
  const dangerMat = track(new T.MeshBasicMaterial({
    color: 0xff3b30,
    transparent: true,
    opacity: 0.8,
    side: T.DoubleSide,
  }));
  const dangerRing = new T.Mesh(dangerGeo, dangerMat);
  dangerRing.rotation.x = -Math.PI / 2;
  dangerRing.position.y = 0.06;
  dangerRing.visible = false;
  scene.add(dangerRing);

  // ---------- Yakartop Nişan Işını & Sekme Önizleme ----------
  const aimGeo = track(new T.BufferGeometry().setFromPoints([
    new T.Vector3(0, 0.22, 0),
    new T.Vector3(0, 0.22, 1),
    new T.Vector3(0, 0.22, 2),
  ]));
  const aimMat = track(new T.LineBasicMaterial({
    color: 0xffdd44,
    transparent: true,
    opacity: 0.9,
  }));
  const aimLine = new T.Line(aimGeo, aimMat);
  aimLine.visible = false;
  scene.add(aimLine);

  const aimDotGeo = track(new T.RingGeometry(0.24, 0.42, 20));
  const aimDotMat = track(new T.MeshBasicMaterial({ color: 0xffdd44, side: T.DoubleSide, transparent: true, opacity: 0.85 }));
  const aimDot = new T.Mesh(aimDotGeo, aimDotMat);
  aimDot.rotation.x = -Math.PI / 2;
  aimDot.position.y = 0.08;
  aimDot.visible = false;
  scene.add(aimDot);

  // Top-Ebe bağlantı çizgisi (top yerdeyken veya geri çağrılırken)
  const tetherGeo = track(new T.BufferGeometry().setFromPoints([
    new T.Vector3(0, 0.5, 0),
    new T.Vector3(0, 0.5, 1),
  ]));
  const tetherMat = track(new T.LineBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.78,
  }));
  const tetherLine = new T.Line(tetherGeo, tetherMat);
  tetherLine.visible = false;
  scene.add(tetherLine);

  // 2 sn Geri Çağırma 3D ilerleme halkası (24 segment — sıfır geometri tahsisi)
  const recallGroup = new T.Group();
  recallGroup.visible = false;
  const segGeo = track(new T.BoxGeometry(0.18, 0.08, 0.34));
  const segActiveMat = track(new T.MeshBasicMaterial({ color: 0x38bdf8 }));
  const segIdleMat = track(new T.MeshBasicMaterial({ color: 0x1e293b, transparent: true, opacity: 0.55 }));
  const recallSegments = [];
  for (let i = 0; i < RECALL_SEGMENTS; i++) {
    const angle = (i / RECALL_SEGMENTS) * Math.PI * 2;
    const mesh = new T.Mesh(segGeo, segIdleMat);
    mesh.position.set(Math.sin(angle) * 1.52, 0.14, Math.cos(angle) * 1.52);
    mesh.rotation.y = angle;
    recallGroup.add(mesh);
    recallSegments.push(mesh);
  }
  scene.add(recallGroup);

  // Patlama şok dalgası halkası
  const shockGeo = track(new T.RingGeometry(0.6, 1.0, 36));
  const shockMat = track(new T.MeshBasicMaterial({
    color: 0xff6b2b,
    transparent: true,
    opacity: 0,
    side: T.DoubleSide,
  }));
  const shockRing = new T.Mesh(shockGeo, shockMat);
  shockRing.rotation.x = -Math.PI / 2;
  shockRing.position.y = 0.15;
  shockRing.visible = false;
  scene.add(shockRing);

  // ---------- Havuzlu 3D Parçacıklar (tek InstancedMesh) ----------
  const partGeo = track(new T.OctahedronGeometry(0.22, 0));
  const partMat = track(new T.MeshBasicMaterial({ color: 0xffffff }));
  const partMesh = new T.InstancedMesh(partGeo, partMat, MAX_PARTICLES);
  partMesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  // Renk tamponunu ilk karede oluştur ki sonradan shader yeniden derlenmesin.
  partMesh.setColorAt(0, new T.Color(0xffcc00));
  partMesh.count = 0;
  scene.add(partMesh);

  const particles = Array.from({ length: MAX_PARTICLES }, () => ({
    alive: false,
    x: 0, y: 0, z: 0,
    vx: 0, vy: 0, vz: 0,
    life: 0, maxLife: 1,
    size: 1,
    color: new T.Color(0xffcc00),
  }));
  let nextParticle = 0;

  function spawnBurst(x, y, z, count, speed, colorHex, spreadY = 5) {
    for (let i = 0; i < count; i++) {
      const p = particles[nextParticle];
      nextParticle = (nextParticle + 1) % MAX_PARTICLES;
      const a = Math.random() * Math.PI * 2;
      const s = (0.35 + Math.random() * 0.75) * speed;
      p.alive = true;
      p.x = x;
      p.y = y;
      p.z = z;
      p.vx = Math.cos(a) * s;
      p.vy = 1.5 + Math.random() * spreadY;
      p.vz = Math.sin(a) * s;
      p.life = 0.28 + Math.random() * 0.42;
      p.maxLife = p.life;
      p.size = 0.55 + Math.random() * 0.9;
      p.color.setHex(colorHex);
    }
  }

  // ---------- Kamera & Projeksiyon ----------
  const camera = new T.PerspectiveCamera(46, 16 / 9, 0.5, 110);
  camera.position.set(0, 26, 21);
  camera.lookAt(0, 0, 0);

  const camTarget = new T.Vector3(0, 0, 0);
  const camGoalPos = new T.Vector3(0, 26, 21);
  const camGoalLook = new T.Vector3(0, 0, 0);
  const projVec = new T.Vector3();
  const dummy = new T.Object3D();
  const views = [{ camera, left: 0, top: 0, width: 1, height: 1 }];

  let shake = 0;
  let shockT = 0;
  let animTime = 0;
  const tagMap = new Map();

  function getOrCreateTag(player) {
    if (!overlay) return null;
    let el = tagMap.get(player.id);
    if (!el) {
      el = document.createElement('div');
      el.className = 'ba-tag';
      overlay.append(el);
      tagMap.set(player.id, el);
    }
    return el;
  }

  function handleEvents(events) {
    for (const ev of events) {
      if (ev.type === 'explode') {
        shake = 1.1;
        shockT = 0.55;
        shockRing.position.set(ev.x, 0.16, ev.z);
        shockRing.visible = true;
        spawnBurst(ev.x, 1.0, ev.z, 54, 14, 0xff5500, 9);
        spawnBurst(ev.x, 1.2, ev.z, 28, 9, 0xffdd33, 7);
        if (Math.hypot(ev.ballX - ev.x, ev.ballZ - ev.z) > 1.5) {
          spawnBurst(ev.ballX, 0.8, ev.ballZ, 26, 10, 0xff4400, 6);
        }
      } else if (ev.type === 'pass') {
        shake = Math.max(shake, 0.35);
        spawnBurst(ev.x, 1.1, ev.z, 18, 8, 0xffaa00, 5);
      } else if (ev.type === 'bounce') {
        spawnBurst(ev.x, 0.6, ev.z, 10, 6, 0xffdd55, 3);
      } else if (ev.type === 'dash') {
        spawnBurst(ev.x, 0.35, ev.z, 8, 4.5, 0xe2e8f0, 2);
      } else if (ev.type === 'recall-done' || ev.type === 'pickup') {
        spawnBurst(ev.x, 1.1, ev.z, 14, 6.5, 0x38bdf8, 4);
      }
    }
  }

  function updateParticles(dt) {
    let visibleCount = 0;
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = particles[i];
      if (!p.alive) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.alive = false;
        continue;
      }
      p.vy -= 18 * dt;
      p.x += p.vx * dt;
      p.y = Math.max(0.12, p.y + p.vy * dt);
      p.z += p.vz * dt;
      const s = p.size * (p.life / p.maxLife);
      dummy.position.set(p.x, p.y, p.z);
      dummy.rotation.set(p.life * 6, p.life * 8, 0);
      dummy.scale.setScalar(s);
      dummy.updateMatrix();
      partMesh.setMatrixAt(visibleCount, dummy.matrix);
      partMesh.setColorAt(visibleCount, p.color);
      visibleCount += 1;
    }
    partMesh.count = visibleCount;
    partMesh.instanceMatrix.needsUpdate = true;
    if (partMesh.instanceColor) partMesh.instanceColor.needsUpdate = true;

    if (shockT > 0) {
      shockT = Math.max(0, shockT - dt);
      const prog = 1 - shockT / 0.55;
      shockRing.scale.setScalar(1 + prog * 9.5);
      shockMat.opacity = (1 - prog) * 0.85;
      if (shockT <= 0) shockRing.visible = false;
    }
  }

  function update(sim, dt, events = []) {
    animTime += dt;
    handleEvents(events);
    updateParticles(dt);

    const alive = sim.alivePlayers();
    const activeIds = new Set();

    // Karakterleri güncelle
    for (let i = 0; i < actors.length; i++) actors[i].group.visible = false;
    for (const p of alive) {
      activeIds.add(p.id);
      const actor = actors[p.slot % MAX_PLAYERS];
      actor.group.visible = true;
      actor.group.position.set(p.x, 0, p.z);
      actor.group.rotation.y = Math.atan2(p.aimX, p.aimZ);
      actor.paintMat.color.set(p.color);
      actor.ringMat.color.set(p.color);
      actor.ringMat.opacity = p.connected ? 0.78 : 0.25;

      const speed = Math.hypot(p.vx, p.vz);
      const bob = speed > 0.4 ? Math.abs(Math.sin(animTime * 13 + p.slot)) * 0.14 : 0;
      actor.rig.position.y = bob;
      actor.rig.rotation.x = Math.min(0.22, speed * 0.016);
    }

    // Elenen veya ayrılanların etiketlerini gizle
    for (const [id, el] of tagMap) {
      if (!activeIds.has(id)) {
        el.remove();
        tagMap.delete(id);
      }
    }

    // Bomba topu ve göstergeleri
    const bomb = sim.bomb;
    const carrier = sim.players.get(bomb.carrierId);
    const showBomb = sim.phase === 'countdown' || sim.phase === 'active';
    bombGroup.visible = showBomb;

    if (showBomb) {
      const ratio = bomb.maxTimer > 0 ? bomb.timer / bomb.maxTimer : 1;
      const pulseHz = ratio < 0.25 ? 14 : ratio < 0.5 ? 8 : 4;
      const pulse = 0.5 + 0.5 * Math.sin(animTime * pulseHz * Math.PI);
      const urgentColor = ratio < 0.25 ? 0xff2222 : ratio < 0.5 ? 0xff7b00 : 0xffcc00;

      bombGroup.position.set(bomb.x, bomb.y + (bomb.state === 'loose' ? Math.sin(animTime * 8) * 0.08 : 0), bomb.z);
      bombGroup.rotation.y += dt * (bomb.state === 'flying' ? 14 : 3.5);
      const scale = 1 + pulse * (ratio < 0.25 ? 0.24 : 0.1);
      bombGroup.scale.setScalar(scale);
      bombMat.emissive.setHex(urgentColor);
      bombMat.emissiveIntensity = 0.8 + pulse * 1.4;
      bombLight.color.setHex(urgentColor);
      bombLight.intensity = 2.4 + pulse * 2.6;

      if (carrier && carrier.alive) {
        dangerRing.visible = true;
        dangerRing.position.set(carrier.x, 0.06, carrier.z);
        dangerRing.scale.setScalar(1 + pulse * 0.18);
        dangerMat.color.setHex(urgentColor);
        dangerMat.opacity = 0.45 + pulse * 0.45;
      } else {
        dangerRing.visible = false;
      }

      // Yakartop nişan ışını (ebe topu tutarken)
      if (sim.mode === 'dodge' && carrier && carrier.alive && bomb.state === 'held' && sim.phase === 'active') {
        const startX = carrier.x + carrier.aimX * 0.95;
        const startZ = carrier.z + carrier.aimZ * 0.95;
        const hit = raycastArena(startX, startZ, carrier.aimX, carrier.aimZ, 22, 0.48);
        const posAttr = aimGeo.attributes.position;
        posAttr.setXYZ(0, startX, 0.28, startZ);
        posAttr.setXYZ(1, hit.x, 0.28, hit.z);
        // Kısa sekme yönü ipucu
        if (hit.hit) {
          const dot = carrier.aimX * hit.nx + carrier.aimZ * hit.nz;
          const rx = carrier.aimX - 2 * dot * hit.nx;
          const rz = carrier.aimZ - 2 * dot * hit.nz;
          posAttr.setXYZ(2, hit.x + rx * 2.4, 0.28, hit.z + rz * 2.4);
          aimDot.position.set(hit.x, 0.09, hit.z);
          aimDot.visible = true;
        } else {
          posAttr.setXYZ(2, hit.x, 0.28, hit.z);
          aimDot.visible = false;
        }
        posAttr.needsUpdate = true;
        aimLine.visible = true;
      } else {
        aimLine.visible = false;
        aimDot.visible = false;
      }

      // Top–ebe bağlantı çizgisi ve 2 sn geri çağırma halkası
      const needTether = sim.mode === 'dodge' && carrier && carrier.alive &&
        (bomb.state === 'loose' || bomb.state === 'recalling' || bomb.state === 'returning');
      tetherLine.visible = needTether;
      if (needTether) {
        const attr = tetherGeo.attributes.position;
        attr.setXYZ(0, carrier.x, 0.55, carrier.z);
        attr.setXYZ(1, bomb.x, Math.max(0.45, bomb.y), bomb.z);
        attr.needsUpdate = true;
        tetherMat.color.setHex(bomb.state === 'recalling' ? 0x38bdf8 : 0xffcc00);
      }

      if (sim.mode === 'dodge' && carrier && carrier.alive && bomb.state === 'recalling') {
        recallGroup.visible = true;
        recallGroup.position.set(carrier.x, 0.08, carrier.z);
        const progress = 1 - bomb.recallLeft / sim.rules.recallDuration;
        const litCount = Math.round(Math.max(0, Math.min(1, progress)) * RECALL_SEGMENTS);
        for (let i = 0; i < RECALL_SEGMENTS; i++) {
          recallSegments[i].material = i < litCount ? segActiveMat : segIdleMat;
        }
      } else {
        recallGroup.visible = false;
      }
    } else {
      dangerRing.visible = false;
      aimLine.visible = false;
      aimDot.visible = false;
      tetherLine.visible = false;
      recallGroup.visible = false;
    }

    // Dinamik ortak kamera
    let minX = 0; let maxX = 0; let minZ = 0; let maxZ = 0;
    if (alive.length > 0) {
      minX = maxX = alive[0].x;
      minZ = maxZ = alive[0].z;
      for (const p of alive) {
        if (p.x < minX) minX = p.x;
        if (p.x > maxX) maxX = p.x;
        if (p.z < minZ) minZ = p.z;
        if (p.z > maxZ) maxZ = p.z;
      }
      if (showBomb) {
        minX = Math.min(minX, bomb.x);
        maxX = Math.max(maxX, bomb.x);
        minZ = Math.min(minZ, bomb.z);
        maxZ = Math.max(maxZ, bomb.z);
      }
    }
    const cx = Math.max(-4.5, Math.min(4.5, (minX + maxX) * 0.5 * 0.45));
    const cz = Math.max(-3.0, Math.min(3.0, (minZ + maxZ) * 0.5 * 0.45));
    const span = Math.max((maxX - minX) * 0.75, (maxZ - minZ) * 1.15, 18);
    const height = Math.max(23, Math.min(31, 14.5 + span * 0.48));
    const depth = height * 0.78;

    camGoalLook.set(cx, 0, cz);
    camGoalPos.set(cx, height, cz + depth);
    const camEase = 1 - Math.exp(-4.5 * dt);
    camTarget.lerp(camGoalLook, camEase);
    camera.position.lerp(camGoalPos, camEase);

    if (shake > 0) {
      shake = Math.max(0, shake - dt * 2.8);
      camera.position.x += (Math.random() - 0.5) * shake * 0.9;
      camera.position.y += (Math.random() - 0.5) * shake * 0.6;
    }
    camera.lookAt(camTarget);

    engine.render(views);

    // 3D -> 2D oyuncu isim/durum etiketleri
    const cw = renderer.domElement.clientWidth || 1280;
    const ch = renderer.domElement.clientHeight || 720;
    for (const p of alive) {
      const el = getOrCreateTag(p);
      if (!el) continue;
      projVec.set(p.x, 2.2, p.z).project(camera);
      const sx = (projVec.x * 0.5 + 0.5) * cw;
      const sy = (-projVec.y * 0.5 + 0.5) * ch;
      el.style.transform = `translate(-50%, -100%) translate(${sx.toFixed(1)}px, ${sy.toFixed(1)}px)`;
      const isCarrier = showBomb && bomb.carrierId === p.id;
      el.classList.toggle('is-carrier', isCarrier);
      el.classList.toggle('is-offline', !p.connected);
      el.style.borderColor = isCarrier ? '#ff4d4d' : p.color;
      let text = p.name;
      if (isCarrier && sim.mode === 'dodge' && bomb.state === 'recalling') {
        text = `${p.name} · ⏳ ${bomb.recallLeft.toFixed(1)}s`;
      } else if (isCarrier) {
        text = `💣 ${p.name}`;
      }
      if (el.textContent !== text) el.textContent = text;
    }
  }

  function dispose() {
    for (const el of tagMap.values()) el.remove();
    tagMap.clear();
    for (const item of disposables) {
      if (item && typeof item.dispose === 'function') item.dispose();
    }
    disposables.length = 0;
  }

  return {
    camera,
    obstacleMeshes,
    actors,
    aimLine,
    recallGroup,
    tetherLine,
    bombGroup,
    partMesh,
    update,
    dispose,
  };
}
