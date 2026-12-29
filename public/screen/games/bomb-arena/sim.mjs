// Bomba Arenası — Sabit 60 Hz simülasyon çekirdeği (Bomba Paslama + Bomba Yakartop)
// Three.js ve DOM'dan bağımsızdır; Node'da doğrudan test edilebilir.
import { SPAWNS, resolveCircleArena } from './arena-data.mjs';

export const FIXED_DT = 1 / 60;

export const RULES = Object.freeze({
  playerRadius: 0.72,
  ballRadius: 0.48,
  baseSpeed: 8.8,
  passCarrierMult: 1.12,
  dodgeHeldMult: 1.06,
  dodgeChaseMult: 1.10,
  recallSpeedMult: 0.70,
  accel: 18,
  dashSpeed: 19.0,
  dashDuration: 0.20,
  dashCooldown: 2.1,
  throwSpeed: 24.5,
  ballDrag: 2.45,
  ballMinSpeed: 1.7,
  ballRestitution: 0.82,
  ballMaxBounces: 4,
  pickupRadius: 1.45,
  hitRadius: 1.32,
  passRadius: 1.66,
  passLock: 0.45,
  throwLock: 0.28,
  recallDuration: 2.0,
  returnDuration: 0.35,
  minTransferTimer: 2.5,
  countdownSec: 2.4,
  roundPauseSec: 2.4,
  matchEndSec: 2.8,
});

function createRng(seed) {
  let state = (seed >>> 0) || 0x13579bdf;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export class BombArenaSim {
  constructor(opts = {}) {
    this.mode = opts.mode === 'dodge' ? 'dodge' : 'pass';
    this.rules = { ...RULES, ...(opts.rules || {}) };
    this.rng = createRng(opts.seed || (Date.now() & 0xffffffff));
    this.players = new Map();
    this.order = [];
    this.eliminated = []; // ilk elenenden son elenene
    this.phase = 'idle'; // idle | countdown | active | roundEnd | finished
    this.phaseTimer = 0;
    this.round = 0;
    this.elapsed = 0;
    this.accumulator = 0;
    this.paused = false;
    this.winnerId = null;
    this.lastEliminated = null;
    this.events = [];

    this.bomb = {
      carrierId: null,
      state: 'held', // held | flying | loose | recalling | returning
      x: 0,
      y: 1.35,
      z: 0,
      vx: 0,
      vz: 0,
      timer: 0,
      maxTimer: 12,
      passLock: 0,
      throwLock: 0,
      recallLeft: 0,
      returnT: 0,
      returnFromX: 0,
      returnFromZ: 0,
      bounces: 0,
    };
  }

  emit(type, payload = {}) {
    this.events.push({ type, ...payload });
  }

  drainEvents() {
    if (!this.events.length) return [];
    const copy = this.events;
    this.events = [];
    return copy;
  }

  alivePlayers() {
    const out = [];
    for (const id of this.order) {
      const p = this.players.get(id);
      if (p && p.alive) out.push(p);
    }
    return out;
  }

  addPlayer(info) {
    if (!info || !Number.isSafeInteger(info.id)) return null;
    const existing = this.players.get(info.id);
    if (existing) {
      existing.connected = info.connected !== false;
      existing.name = info.name || existing.name;
      existing.color = info.color || existing.color;
      return existing;
    }

    const usedSlots = new Set([...this.players.values()].map((p) => p.slot));
    let slot = 0;
    while (usedSlots.has(slot)) slot++;
    const spawn = SPAWNS[slot % SPAWNS.length];
    const dirLen = Math.hypot(-spawn.x, -spawn.z) || 1;
    // Oyun başladıktan sonra katılan oyuncu mevcut maçta izleyici olur.
    const lateJoin = this.phase !== 'idle';

    const player = {
      id: info.id,
      slot,
      name: String(info.name || 'Oyuncu'),
      color: info.color || '#ffcc00',
      connected: info.connected !== false,
      alive: !lateJoin,
      spectator: lateJoin,
      x: spawn.x,
      z: spawn.z,
      vx: 0,
      vz: 0,
      aimX: -spawn.x / dirLen,
      aimZ: -spawn.z / dirLen,
      inputX: 0,
      inputZ: 0,
      dashTimer: 0,
      dashCd: 0,
      dashDirX: 0,
      dashDirZ: 0,
      timesCarrier: 0,
      passes: 0,
      throws: 0,
      survivedSec: 0,
      eliminatedAt: 0,
    };

    this.players.set(player.id, player);
    this.order.push(player.id);
    return player;
  }

  setConnected(id, connected) {
    const p = this.players.get(id);
    if (!p) return;
    p.connected = !!connected;
    if (!p.connected) {
      p.inputX = 0;
      p.inputZ = 0;
    }
  }

  removePlayer(id) {
    const p = this.players.get(id);
    if (!p) return;
    const wasCarrier = this.bomb.carrierId === id;
    const wasAlive = p.alive;
    this.players.delete(id);
    const idx = this.order.indexOf(id);
    if (idx >= 0) this.order.splice(idx, 1);

    if (!this.players.size) {
      this.phase = 'finished';
      this.emit('empty');
      return;
    }

    if (this.phase === 'idle' || this.phase === 'finished') return;

    const alive = this.alivePlayers();
    if (alive.length <= 1) {
      this.finishMatch(alive[0] || null);
      return;
    }

    if (wasCarrier && wasAlive && (this.phase === 'active' || this.phase === 'countdown')) {
      const next = this.pickCarrier(alive);
      this.assignCarrier(next, false);
      if (this.bomb.timer < 4) this.bomb.timer = 4;
      this.emit('carrier-transfer', { to: next.id, reason: 'leave' });
    }
  }

  setInput(id, data) {
    if (this.paused || !data) return;
    const p = this.players.get(id);
    if (!p || !p.connected || !p.alive) return;
    let x = Number(data.x) || 0;
    let y = Number(data.y) || 0;
    if (!Number.isFinite(x)) x = 0;
    if (!Number.isFinite(y)) y = 0;
    const mag = Math.hypot(x, y);
    if (mag > 1) {
      x /= mag;
      y /= mag;
    }
    if (mag < 0.08) {
      p.inputX = 0;
      p.inputZ = 0;
      return;
    }
    p.inputX = x;
    p.inputZ = y;
    p.aimX = x / mag;
    p.aimZ = y / mag;
  }

  onAction(id, action) {
    if (this.paused || this.phase !== 'active' || !action) return;
    if (action.type !== 'button' || !action.pressed) return;
    const p = this.players.get(id);
    if (!p || !p.connected || !p.alive) return;

    const isCarrier = this.bomb.carrierId === id;

    if (action.button === 'a') {
      if (this.mode === 'dodge' && isCarrier && this.bomb.state === 'held') {
        this.tryThrow(p);
      } else {
        this.tryDash(p);
      }
      return;
    }

    if (action.button === 'b') {
      if (this.mode === 'dodge' && isCarrier && (this.bomb.state === 'loose' || this.bomb.state === 'flying')) {
        this.startRecall(p);
      }
    }
  }

  start() {
    const alive = this.alivePlayers();
    if (alive.length < 2) return false;
    this.eliminated = [];
    this.winnerId = null;
    this.lastEliminated = null;
    this.round = 0;
    this.elapsed = 0;
    this.accumulator = 0;
    this.beginRound();
    return true;
  }

  pause() {
    this.paused = true;
    for (const p of this.players.values()) {
      p.inputX = 0;
      p.inputZ = 0;
    }
  }

  resume() {
    this.paused = false;
  }

  beginRound() {
    const alive = this.alivePlayers();
    if (alive.length <= 1) {
      this.finishMatch(alive[0] || null);
      return;
    }
    this.round += 1;
    this.placePlayers(alive);

    const carrier = this.pickCarrier(alive);
    const dur = this.roundDuration(alive.length);
    this.bomb.maxTimer = dur;
    this.bomb.timer = dur;
    this.assignCarrier(carrier, false);

    this.phase = 'countdown';
    this.phaseTimer = this.rules.countdownSec;
    this.emit('round-start', {
      round: this.round,
      carrierId: carrier.id,
      duration: dur,
      aliveCount: alive.length,
    });
  }

  placePlayers(alive) {
    for (let i = 0; i < alive.length; i++) {
      const p = alive[i];
      const sp = SPAWNS[i % SPAWNS.length];
      p.x = sp.x;
      p.z = sp.z;
      p.vx = 0;
      p.vz = 0;
      p.dashTimer = 0;
      p.dashCd = 0;
      const len = Math.hypot(-sp.x, -sp.z) || 1;
      p.aimX = -sp.x / len;
      p.aimZ = -sp.z / len;
    }
  }

  roundDuration(aliveCount) {
    const jitter = (this.rng() - 0.5) * 2.0;
    if (this.mode === 'dodge') {
      return Math.max(10, Math.min(18, 11.5 + aliveCount * 0.95 + jitter));
    }
    return Math.max(9, Math.min(16, 10.0 + aliveCount * 0.85 + jitter));
  }

  pickCarrier(alive) {
    let minCount = Infinity;
    for (const p of alive) {
      if (p.timesCarrier < minCount) minCount = p.timesCarrier;
    }
    const candidates = alive.filter((p) => p.timesCarrier === minCount);
    const idx = Math.floor(this.rng() * candidates.length);
    return candidates[idx] || alive[0];
  }

  assignCarrier(player, isTransfer) {
    this.bomb.carrierId = player.id;
    this.bomb.state = 'held';
    this.bomb.x = player.x;
    this.bomb.y = 1.45;
    this.bomb.z = player.z;
    this.bomb.vx = 0;
    this.bomb.vz = 0;
    this.bomb.recallLeft = 0;
    this.bomb.returnT = 0;
    this.bomb.bounces = 0;
    this.bomb.passLock = isTransfer ? this.rules.passLock : 0;
    this.bomb.throwLock = isTransfer ? this.rules.throwLock : 0;
    player.timesCarrier += 1;
    if (isTransfer && this.bomb.timer < this.rules.minTransferTimer) {
      this.bomb.timer = this.rules.minTransferTimer;
    }
  }

  tryDash(player) {
    if (player.dashCd > 0 || player.dashTimer > 0) return;
    // Geri çağırma sürerken dash iptal etmez ama yine de kullanılabilir (kısa kaçınma).
    const dx = player.inputX !== 0 || player.inputZ !== 0 ? player.inputX : player.aimX;
    const dz = player.inputX !== 0 || player.inputZ !== 0 ? player.inputZ : player.aimZ;
    const len = Math.hypot(dx, dz) || 1;
    player.dashDirX = dx / len;
    player.dashDirZ = dz / len;
    player.dashTimer = this.rules.dashDuration;
    player.dashCd = this.rules.dashCooldown;
    this.emit('dash', { id: player.id, x: player.x, z: player.z });
  }

  tryThrow(player) {
    if (this.bomb.throwLock > 0) return;
    const len = Math.hypot(player.aimX, player.aimZ) || 1;
    const dx = player.aimX / len;
    const dz = player.aimZ / len;

    this.bomb.state = 'flying';
    this.bomb.x = player.x + dx * (this.rules.playerRadius + this.rules.ballRadius + 0.15);
    this.bomb.y = 1.05;
    this.bomb.z = player.z + dz * (this.rules.playerRadius + this.rules.ballRadius + 0.15);
    this.bomb.vx = dx * this.rules.throwSpeed;
    this.bomb.vz = dz * this.rules.throwSpeed;
    this.bomb.bounces = 0;
    this.bomb.recallLeft = 0;
    player.throws += 1;

    // Çıkış noktası bir engele gömülmesin.
    resolveCircleArena(this.bomb, this.rules.ballRadius);
    this.emit('throw', { id: player.id, x: this.bomb.x, z: this.bomb.z, dx, dz });
  }

  startRecall(player) {
    if (this.bomb.state === 'recalling' || this.bomb.state === 'returning' || this.bomb.state === 'held') return;
    this.bomb.state = 'recalling';
    this.bomb.recallLeft = this.rules.recallDuration;
    this.emit('recall-start', { id: player.id, duration: this.rules.recallDuration });
  }

  step(dt) {
    if (this.paused || this.phase === 'idle') return this.drainEvents();
    const clamped = Math.min(0.1, Math.max(0, dt));
    this.accumulator += clamped;
    let steps = 0;
    while (this.accumulator >= FIXED_DT && steps < 6) {
      this.tick(FIXED_DT);
      this.accumulator -= FIXED_DT;
      steps += 1;
    }
    return this.drainEvents();
  }

  tick(dt) {
    if (this.phase === 'countdown') {
      this.updatePlayers(dt, false);
      this.syncHeldBomb();
      this.phaseTimer = Math.max(0, this.phaseTimer - dt);
      if (this.phaseTimer <= 0) {
        this.phase = 'active';
        this.emit('go', { round: this.round, carrierId: this.bomb.carrierId });
      }
      return;
    }

    if (this.phase === 'roundEnd') {
      this.phaseTimer = Math.max(0, this.phaseTimer - dt);
      if (this.phaseTimer <= 0) {
        this.beginRound();
      }
      return;
    }

    if (this.phase === 'finished') {
      if (this.phaseTimer > 0) {
        this.phaseTimer = Math.max(0, this.phaseTimer - dt);
        if (this.phaseTimer <= 0) {
          this.emit('match-results', { results: this.getResults() });
        }
      }
      return;
    }

    if (this.phase !== 'active') return;

    this.elapsed += dt;
    for (const p of this.players.values()) {
      if (p.alive) p.survivedSec += dt;
    }

    if (this.bomb.passLock > 0) this.bomb.passLock = Math.max(0, this.bomb.passLock - dt);
    if (this.bomb.throwLock > 0) this.bomb.throwLock = Math.max(0, this.bomb.throwLock - dt);

    this.updatePlayers(dt, true);

    if (this.mode === 'pass') {
      this.syncHeldBomb();
      this.checkPassContact();
    } else {
      this.updateDodgeBall(dt);
    }

    // Bomba sayacı her durumda (elde, havada, yerde veya geri çağrılırken) işler.
    this.bomb.timer = Math.max(0, this.bomb.timer - dt);
    if (this.bomb.timer <= 0) {
      this.detonate();
    }
  }

  updatePlayers(dt, canMove) {
    const alive = this.alivePlayers();
    for (const p of alive) {
      if (p.dashCd > 0) p.dashCd = Math.max(0, p.dashCd - dt);

      if (!canMove) {
        p.vx = 0;
        p.vz = 0;
        continue;
      }

      if (p.dashTimer > 0) {
        p.dashTimer = Math.max(0, p.dashTimer - dt);
        p.vx = p.dashDirX * this.rules.dashSpeed;
        p.vz = p.dashDirZ * this.rules.dashSpeed;
      } else {
        let speed = this.rules.baseSpeed;
        if (this.bomb.carrierId === p.id) {
          if (this.mode === 'pass') {
            speed *= this.rules.passCarrierMult;
          } else if (this.bomb.state === 'recalling') {
            speed *= this.rules.recallSpeedMult;
          } else if (this.bomb.state === 'held') {
            speed *= this.rules.dodgeHeldMult;
          } else {
            speed *= this.rules.dodgeChaseMult;
          }
        }
        const tx = p.inputX * speed;
        const tz = p.inputZ * speed;
        const blend = Math.min(1, this.rules.accel * dt);
        p.vx += (tx - p.vx) * blend;
        p.vz += (tz - p.vz) * blend;
      }

      p.x += p.vx * dt;
      p.z += p.vz * dt;
      resolveCircleArena(p, this.rules.playerRadius);
    }

    // Oyuncular arası hafif itme (üst üste binmeyi önler).
    const minDist = this.rules.playerRadius * 2;
    for (let i = 0; i < alive.length; i++) {
      for (let j = i + 1; j < alive.length; j++) {
        const a = alive[i];
        const b = alive[j];
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const dSq = dx * dx + dz * dz;
        if (dSq >= minDist * minDist || dSq < 1e-8) continue;
        const d = Math.sqrt(dSq);
        const push = (minDist - d) * 0.5;
        const ux = dx / d;
        const uz = dz / d;
        a.x -= ux * push;
        a.z -= uz * push;
        b.x += ux * push;
        b.z += uz * push;
        resolveCircleArena(a, this.rules.playerRadius);
        resolveCircleArena(b, this.rules.playerRadius);
      }
    }
  }

  syncHeldBomb() {
    const carrier = this.players.get(this.bomb.carrierId);
    if (!carrier) return;
    this.bomb.x = carrier.x + carrier.aimX * 0.45;
    this.bomb.y = 1.48;
    this.bomb.z = carrier.z + carrier.aimZ * 0.45;
  }

  checkPassContact() {
    if (this.bomb.passLock > 0) return;
    const carrier = this.players.get(this.bomb.carrierId);
    if (!carrier || !carrier.alive) return;

    let closest = null;
    let bestDistSq = this.rules.passRadius * this.rules.passRadius;
    for (const p of this.players.values()) {
      if (!p.alive || p.id === carrier.id) continue;
      const dx = p.x - carrier.x;
      const dz = p.z - carrier.z;
      const dSq = dx * dx + dz * dz;
      if (dSq <= bestDistSq) {
        bestDistSq = dSq;
        closest = p;
      }
    }
    if (!closest) return;

    carrier.passes += 1;
    this.assignCarrier(closest, true);
    this.emit('pass', { from: carrier.id, to: closest.id, x: closest.x, z: closest.z });
  }

  updateDodgeBall(dt) {
    const carrier = this.players.get(this.bomb.carrierId);
    if (!carrier || !carrier.alive) return;

    if (this.bomb.state === 'held') {
      this.syncHeldBomb();
      return;
    }

    if (this.bomb.state === 'returning') {
      this.bomb.returnT = Math.min(1, this.bomb.returnT + dt / this.rules.returnDuration);
      const t = this.bomb.returnT;
      const ease = 1 - Math.pow(1 - t, 3);
      this.bomb.x = this.bomb.returnFromX + (carrier.x - this.bomb.returnFromX) * ease;
      this.bomb.z = this.bomb.returnFromZ + (carrier.z - this.bomb.returnFromZ) * ease;
      this.bomb.y = 0.65 + Math.sin(t * Math.PI) * 3.1 + t * 0.8;
      if (t >= 1) {
        this.bomb.state = 'held';
        this.bomb.vx = 0;
        this.bomb.vz = 0;
        this.bomb.throwLock = 0.16;
        this.syncHeldBomb();
        this.emit('recall-done', { id: carrier.id, x: carrier.x, z: carrier.z });
      }
      return;
    }

    // flying, loose veya recalling: topun hareketini ve sürtünmesini güncelle.
    if (this.bomb.state === 'flying' || this.bomb.state === 'recalling') {
      const speed = Math.hypot(this.bomb.vx, this.bomb.vz);
      if (speed > 0.05) {
        this.bomb.x += this.bomb.vx * dt;
        this.bomb.z += this.bomb.vz * dt;
        const col = resolveCircleArena(this.bomb, this.rules.ballRadius);
        if (col.hit) {
          const dot = this.bomb.vx * col.nx + this.bomb.vz * col.nz;
          if (dot < 0) {
            this.bomb.vx = (this.bomb.vx - 2 * dot * col.nx) * this.rules.ballRestitution;
            this.bomb.vz = (this.bomb.vz - 2 * dot * col.nz) * this.rules.ballRestitution;
            this.bomb.bounces += 1;
            this.emit('bounce', { x: this.bomb.x, z: this.bomb.z });
          }
        }
        const drag = Math.exp(-this.rules.ballDrag * dt);
        this.bomb.vx *= drag;
        this.bomb.vz *= drag;
        const nextSpeed = Math.hypot(this.bomb.vx, this.bomb.vz);
        this.bomb.y = 0.52 + Math.min(0.6, nextSpeed / this.rules.throwSpeed * 0.55);

        if (this.bomb.state === 'flying') {
          // Rakiplere çarpma kontrolü (yalnızca aktif uçuş hızındayken).
          if (this.checkBallHit(carrier)) return;
          if (nextSpeed < this.rules.ballMinSpeed || this.bomb.bounces > this.rules.ballMaxBounces) {
            this.bomb.state = 'loose';
            this.bomb.vx = 0;
            this.bomb.vz = 0;
            this.bomb.y = 0.52;
            this.emit('ball-loose', { x: this.bomb.x, z: this.bomb.z, carrierId: carrier.id });
          }
        }
      } else {
        this.bomb.vx = 0;
        this.bomb.vz = 0;
        this.bomb.y = 0.52;
      }
    }

    // Ebe topun üstüne koştuysa (loose veya recalling iken) beklemeden hemen alır!
    if (this.bomb.state === 'loose' || this.bomb.state === 'recalling') {
      const dx = carrier.x - this.bomb.x;
      const dz = carrier.z - this.bomb.z;
      if (dx * dx + dz * dz <= this.rules.pickupRadius * this.rules.pickupRadius) {
        this.bomb.state = 'held';
        this.bomb.vx = 0;
        this.bomb.vz = 0;
        this.bomb.recallLeft = 0;
        this.bomb.throwLock = 0.16;
        this.syncHeldBomb();
        this.emit('pickup', { id: carrier.id, x: carrier.x, z: carrier.z });
        return;
      }
    }

    // 2 saniyelik geri çağırma sayacı.
    if (this.bomb.state === 'recalling') {
      this.bomb.recallLeft = Math.max(0, this.bomb.recallLeft - dt);
      if (this.bomb.recallLeft <= 0) {
        this.bomb.state = 'returning';
        this.bomb.returnT = 0;
        this.bomb.returnFromX = this.bomb.x;
        this.bomb.returnFromZ = this.bomb.z;
        this.bomb.vx = 0;
        this.bomb.vz = 0;
        this.emit('recall-fly', { id: carrier.id, x: this.bomb.x, z: this.bomb.z });
      }
    }
  }

  checkBallHit(carrier) {
    const rSq = this.rules.hitRadius * this.rules.hitRadius;
    for (const p of this.players.values()) {
      if (!p.alive || p.id === carrier.id) continue;
      const dx = p.x - this.bomb.x;
      const dz = p.z - this.bomb.z;
      if (dx * dx + dz * dz <= rSq) {
        carrier.passes += 1;
        this.assignCarrier(p, true);
        this.emit('pass', { from: carrier.id, to: p.id, x: p.x, z: p.z, byThrow: true });
        return true;
      }
    }
    return false;
  }

  detonate() {
    const carrier = this.players.get(this.bomb.carrierId);
    if (carrier && carrier.alive) {
      carrier.alive = false;
      carrier.vx = 0;
      carrier.vz = 0;
      carrier.inputX = 0;
      carrier.inputZ = 0;
      carrier.eliminatedAt = this.elapsed;
      this.eliminated.push(carrier);
      this.lastEliminated = carrier;
      this.emit('explode', {
        id: carrier.id,
        name: carrier.name,
        x: carrier.x,
        z: carrier.z,
        ballX: this.bomb.x,
        ballZ: this.bomb.z,
      });
    }

    const alive = this.alivePlayers();
    if (alive.length <= 1) {
      this.finishMatch(alive[0] || null);
      return;
    }

    this.phase = 'roundEnd';
    this.phaseTimer = this.rules.roundPauseSec;
  }

  finishMatch(winner) {
    this.phase = 'finished';
    this.winnerId = winner ? winner.id : null;
    this.phaseTimer = this.rules.matchEndSec;
    this.emit('match-end', {
      winnerId: this.winnerId,
      winnerName: winner ? winner.name : null,
      results: this.getResults(),
    });
  }

  getResults() {
    const ranked = [];
    const alive = this.alivePlayers();
    for (const p of alive) ranked.push(p);
    for (let i = this.eliminated.length - 1; i >= 0; i--) {
      const p = this.eliminated[i];
      if (!ranked.includes(p)) ranked.push(p);
    }

    return ranked.map((p, index) => {
      const isWinner = index === 0 && p.id === this.winnerId;
      const stat = this.mode === 'dodge'
        ? `${p.passes} isabet · ${Math.round(p.survivedSec)} sn`
        : `${p.passes} pas · ${Math.round(p.survivedSec)} sn`;
      return {
        id: p.id,
        name: p.name,
        color: p.color,
        rank: index + 1,
        score: ranked.length - index,
        label: isWinner ? `Şampiyon · ${stat}` : stat,
      };
    });
  }
}
