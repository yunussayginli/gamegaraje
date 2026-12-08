// GameGaraje — Uçak Savaşı: uçak fiziği, BOOST ve kenar hayalet kopya yardımcısı
(function (root) {
  const GGPlanes = (root.GGPlanes = root.GGPlanes || {});
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  function createPlane(p, x, y, h, T) {
    return {
      id: p.id,
      name: p.name,
      color: p.color,
      connected: p.connected !== false,
      isBot: !!p.isBot,
      x,
      y,
      h,
      speed: T.minSpeed + (T.maxSpeed - T.minSpeed) * 0.45,
      hp: T.maxHp,
      maxHp: T.maxHp,
      kills: 0,
      deaths: 0,
      alive: true,
      respawnTimer: 0,
      invulnTimer: 0,
      fireCooldown: 0,
      boostTimer: 0,
      boostCooldown: 0,
      rapidTimer: 0,
      shieldHits: 0,
      shieldTimer: 0,
      input: { roll: 0, pitch: 0, fire: 0 },
      lastHudKey: '',
      botAi: null,
    };
  }

  function triggerBoost(pl, T) {
    if (!pl.alive || pl.boostTimer > 0 || pl.boostCooldown > 0) return false;
    pl.boostTimer = T.boostDuration;
    pl.boostCooldown = T.boostCooldown;
    return true;
  }

  function updatePlane(pl, dt, world, T) {
    if (pl.boostTimer > 0) pl.boostTimer = Math.max(0, pl.boostTimer - dt);
    if (pl.boostCooldown > 0) pl.boostCooldown = Math.max(0, pl.boostCooldown - dt);
    if (pl.invulnTimer > 0) pl.invulnTimer = Math.max(0, pl.invulnTimer - dt);
    if (pl.fireCooldown > 0) pl.fireCooldown = Math.max(0, pl.fireCooldown - dt);
    if (pl.rapidTimer > 0) pl.rapidTimer = Math.max(0, pl.rapidTimer - dt);
    if (pl.shieldTimer > 0) {
      pl.shieldTimer = Math.max(0, pl.shieldTimer - dt);
      if (pl.shieldTimer <= 0) pl.shieldHits = 0;
    }

    if (!pl.alive) return;

    const roll = pl.connected ? clamp(pl.input.roll, -1, 1) : 0;
    const pitch = pl.connected ? clamp(pl.input.pitch, -1, 1) : 0;

    // Hedef hız: pitch ile 160..360 arası, BOOST aktifken 520
    let targetSpeed;
    if (pl.boostTimer > 0) {
      targetSpeed = T.boostSpeed;
    } else {
      const mid = (T.minSpeed + T.maxSpeed) * 0.5;
      const half = (T.maxSpeed - T.minSpeed) * 0.5;
      targetSpeed = mid + pitch * half;
    }
    pl.speed += (targetSpeed - pl.speed) * Math.min(1, T.speedLerp * dt);

    // Yüksek hızda dönüş %30 azalır
    const speedRatio = clamp((pl.speed - T.minSpeed) / Math.max(1, T.maxSpeed - T.minSpeed), 0, 1);
    const turnScale = 1 - T.highSpeedTurnPenalty * speedRatio;
    pl.h += roll * T.turnRate * turnScale * dt;

    pl.x = world.wrapX(pl.x + Math.cos(pl.h) * pl.speed * dt);
    pl.y = world.wrapY(pl.y + Math.sin(pl.h) * pl.speed * dt);
  }

  // Kenara yakın uçaklar için karşı kenarda da hayalet kopya konumlarını üretir (tahsisatsız)
  function forEachGhost(x, y, margin, world, cb) {
    const nearL = x < margin;
    const nearR = x > world.W - margin;
    const nearT = y < margin;
    const nearB = y > world.H - margin;
    cb(0, 0);
    if (nearL) cb(world.W, 0);
    if (nearR) cb(-world.W, 0);
    if (nearT) cb(0, world.H);
    if (nearB) cb(0, -world.H);
    if (nearL && nearT) cb(world.W, world.H);
    if (nearL && nearB) cb(world.W, -world.H);
    if (nearR && nearT) cb(-world.W, world.H);
    if (nearR && nearB) cb(-world.W, -world.H);
  }

  // En uzak güvenli doğma noktası seçimi
  function findSafeSpawn(planesMap, world) {
    const pad = 160;
    const cols = 6;
    const rows = 4;
    let bestX = world.W * 0.5;
    let bestY = world.H * 0.5;
    let bestScore = -1;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const cx = pad + ((world.W - pad * 2) * (c + 0.5)) / cols;
        const cy = pad + ((world.H - pad * 2) * (r + 0.5)) / rows;
        let minDist = Infinity;
        for (const other of planesMap.values()) {
          if (!other.alive) continue;
          const d = world.wrapDistSq(cx, cy, other.x, other.y);
          if (d < minDist) minDist = d;
        }
        if (minDist > bestScore) {
          bestScore = minDist;
          bestX = cx;
          bestY = cy;
        }
      }
    }
    return { x: bestX, y: bestY, h: Math.random() * Math.PI * 2 };
  }

  GGPlanes.createPlane = createPlane;
  GGPlanes.triggerBoost = triggerBoost;
  GGPlanes.updatePlane = updatePlane;
  GGPlanes.forEachGhost = forEachGhost;
  GGPlanes.findSafeSpawn = findSafeSpawn;
})(typeof window !== 'undefined' ? window : globalThis);
