import { step } from './flight.mjs';

// Süreler saniye, uzaklıklar oyun dünyasının birimindedir.
export const rules = Object.freeze({
  duration: 180, limit: 8, countdown: 3, health: 100, respawn: 4, shield: 2,
  rate: 9, damage: 10, reach: 1300, assist: 0.085, heat: 7, cooling: 32,
  missiles: 3, refill: 10, launchDelay: 2.5, impact: 58, life: 5, chase: 310,
  lockTime: 1.15, lockRange: 1450, lockCone: 0.9, startRadius: 630,
  flares: 2, flareDelay: 4, flareRefill: 14, flareTime: 0.8,
});
const decay = (v) => Math.max(0, v - step);
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const valid = (p) => p?.connected && p.hp > 0;
const eligible = (p) => valid(p) && !p.shield;
const position = (p) => p.flight.state;

function alignment(a, b, d) {
  return (Math.cos(a.pitch) * (Math.sin(a.yaw) * (a.x - b.x) +
    Math.cos(a.yaw) * (a.z - b.z)) + Math.sin(a.pitch) * (b.y - a.y)) / Math.max(1, d);
}

export class Deathmatch {
  constructor(heightAt, effect = () => {}, settings = {}) {
    this.r = { ...rules, ...settings };
    this.height = heightAt;
    this.effect = effect;
    this.pilots = [];
    this.shots = Array.from({ length: 32 }, () => ({ active: false }));
    this.hits = Array.from({ length: this.shots.length + 8 }, () => ({}));
    this.hitCount = 0;
    this.phase = 'solo';
    this.remaining = this.r.duration;
    this.results = null;
    this.time = 0;
  }

  sync(roster) {
    this.pilots = roster;
    const active = roster.filter((p) => p.connected);
    for (const p of roster) {
      if (!p.connected) {
        this.cancel(p);
        p.target = null;
        p.lock = 0;
        p.feedback = '';
      }
    }
    for (const p of active) {
      if (!this.enemy(p, p.target)) this.select(p, null);
    }
    for (const s of this.shots) {
      if (s.active && (!valid(s.owner) || !this.enemy(s.owner, s.target))) this.retire(s);
    }
    if (this.phase === 'solo' && active.length >= 2) {
      this.phase = 'countdown';
      this.startIn = this.r.countdown;
      active.forEach((p, i) => this.spawn(p, Math.PI / 2 + i * 2 * Math.PI / active.length));
    } else if (this.phase !== 'solo' && !this.results) {
      for (const p of active) if (!p.life) this.spawn(p);
    }
  }

  enemy(p, q) {
    return p !== q && eligible(q) && this.pilots.includes(q) && this.pilots.includes(p);
  }

  spawn(p, angle) {
    const r = this.r;
    const state = position(p);
    let x, z, y, yaw;
    if (angle !== undefined) {
      x = r.startRadius * Math.sin(angle);
      z = 2480 + r.startRadius * Math.cos(angle);
      y = Math.max(1360, this.height(x, z) + 480);
      yaw = angle;
    } else {
      // En yakın rakibin çevresinde, diğer pilotlardan da uzak bir konum seç.
      let near = null, best = Infinity;
      for (const q of this.pilots) {
        if (p === q || !valid(q)) continue;
        const d = distance(state, position(q));
        if (d < best) { near = position(q); best = d; }
      }
      const center = near || { x: 0, z: 2480, y: 1360 };
      let clearance = -1;
      for (let i = 0; i < 16; i++) {
        const a = (i + p.slot) * Math.PI / 8;
        const cx = center.x + Math.sin(a) * 1050, cz = center.z + Math.cos(a) * 1050;
        if (Math.hypot(cx, cz) > 6200) continue;
        let cy = Math.max(1050, center.y);
        for (let t = 0; t <= 360; t += 45) {
          cy = Math.max(cy, this.height(cx - t * Math.sin(a), cz - t * Math.cos(a)) + 320);
        }
        if (cy > 2800) continue;
        let gap = 1100;
        for (const q of this.pilots) {
          if (p === q || !valid(q)) continue;
          const b = position(q);
          gap = Math.min(gap, Math.hypot(cx - b.x, cz - b.z));
        }
        if (gap <= clearance) continue;
        clearance = gap;
        x = cx; z = cz; y = cy; yaw = a;
      }
      if (clearance < 0) return this.spawn(p, p.slot * Math.PI / 4);
    }
    const f = p.flight;
    f.neutral();
    f.resets++;
    f.manual = true;
    f.stalled = false;
    f.notice = '';
    f.recovery = 0;
    Object.assign(state, { x, y, z, yaw, pitch: 0, bank: 0, speed: 111 });
    Object.assign(f.previous, state);
    Object.assign(p, {
      life: (p.life || 0) + 1, kills: p.kills || 0, deaths: p.deaths || 0,
      hp: r.health, shield: r.shield, wait: 0, heat: 0, jam: false, delay: 0,
      ammo: r.missiles, reload: 0, launch: 0, charges: r.flares, supply: 0, flare: 0,
      cover: 0, lock: 0, target: null, incoming: false, hit: 0, hurt: 0, noticeTime: 0,
      message: '', feedback: '', direction: 0, expires: 0, manualTarget: false,
    });
    this.cancel(p);
  }

  cancel(p) {
    p.keys = p.press = p.ttl = 0;
  }

  input(p, input) {
    if (this.phase === 'solo') return p.flight.input(input);
    const keys = input.keys ?? 0;
    if (!Number.isInteger(keys) || keys < 0 || keys > 15) return false;
    if (this.phase !== 'active' || !valid(p) || input.life !== p.life ||
        !this.pilots.includes(p) || !p.flight.input(input)) return false;
    p.press |= keys & ~p.keys;
    p.keys = keys;
    p.ttl = 0.65 - (input.age || 0);
    return true;
  }

  select(p, q) {
    p.target = q;
    p.lock = 0;
    p.manualTarget = false;
  }

  track(p) {
    const a = position(p), r = this.r;
    if (!this.enemy(p, p.target)) this.select(p, null);
    let best = null, value = -Infinity, next = null, first = null;
    let passed = !p.target;
    for (const q of this.pilots) {
      if (p === q || !eligible(q)) continue;
      if (!first) first = q;
      if (passed && !next) next = q;
      if (q === p.target) passed = true;
      const b = position(q), d = distance(a, b);
      const priority = alignment(a, b, d) - d / (r.lockRange * 5) + (q === p.target ? 0.08 : 0);
      if (priority > value) { value = priority; best = q; }
    }
    if (p.press & 8) {
      this.select(p, next || first);
      p.manualTarget = !!p.target;
    } else if (!p.manualTarget && best !== p.target) this.select(p, best);
    if (!p.target) return;
    const b = position(p.target), d = distance(a, b);
    p.range = d;
    const seen = d <= r.lockRange && alignment(a, b, d) >= r.lockCone && this.clear(a, b, d);
    const old = p.lock;
    p.lock = seen ? Math.min(1, p.lock + step / r.lockTime) : 0;
    if (old < 1 && p.lock === 1) this.effect('lock', p);
  }

  clear(a, b, d) {
    const n = Math.ceil(d / 45);
    for (let i = 1; i < n; i++) {
      const f = i / n;
      if (this.height(a.x + (b.x - a.x) * f, a.z + (b.z - a.z) * f) >= a.y + (b.y - a.y) * f) return false;
    }
    return true;
  }

  fire(p) {
    const r = this.r, a = position(p);
    p.delay = 1 / r.rate;
    p.heat = Math.min(100, p.heat + r.heat);
    if (p.heat >= 100) p.jam = true;
    let victim = null, nearest = r.reach;
    for (const q of this.pilots) {
      if (p === q || !eligible(q)) continue;
      const b = position(q), d = distance(a, b);
      if (d > nearest || alignment(a, b, d) < Math.cos(r.assist + Math.min(0.2, 8 / Math.max(d, 1)))) continue;
      if (!this.clear(a, b, d)) continue;
      nearest = d;
      victim = q;
    }
    this.effect('fire', p, victim);
    if (victim) this.queue(victim, p, 'fire');
  }

  launch(p) {
    if (!p.ammo || p.launch || p.lock < 1 || !this.enemy(p, p.target)) return;
    const shot = this.shots.find((s) => !s.active);
    if (!shot) return;
    const a = position(p);
    Object.assign(shot, { active: true, owner: p, target: p.target, x: a.x, y: a.y, z: a.z,
      dx: -Math.sin(a.yaw) * Math.cos(a.pitch), dy: Math.sin(a.pitch),
      dz: -Math.cos(a.yaw) * Math.cos(a.pitch), ttl: this.r.life });
    p.ammo--;
    p.reload ||= this.r.refill;
    p.launch = this.r.launchDelay;
    p.lock = 0;
    this.effect('launch', p);
  }

  retire(s) {
    s.active = false;
    s.owner = s.target = null;
  }

  advanceShot(s) {
    const q = s.target, owner = s.owner;
    if (!this.enemy(owner, q) || !owner.connected || (s.ttl -= step) <= 0 || q.cover) {
      this.effect('puff', s);
      this.retire(s);
      return;
    }
    const b = position(q), d = Math.max(1, distance(s, b));
    // Sınırlı yön değişimi ani dönüşle kaçmaya izin verir.
    const ease = step * 1.8;
    s.dx += ((b.x - s.x) / d - s.dx) * ease;
    s.dy += ((b.y - s.y) / d - s.dy) * ease;
    s.dz += ((b.z - s.z) / d - s.dz) * ease;
    const speed = this.r.chase * step / Math.max(0.01, Math.hypot(s.dx, s.dy, s.dz));
    s.x += s.dx * speed; s.y += s.dy * speed; s.z += s.dz * speed;
    if (distance(s, b) < 17) {
      this.retire(s);
      this.effect('impact', q);
      this.queue(q, owner, 'impact');
    } else if (s.y <= Math.max(0, this.height(s.x, s.z))) {
      this.effect('puff', s);
      this.retire(s);
    } else q.incoming = true;
  }

  // Aynı adımda isabet eden pilotlar, katılım sırasından bağımsız puan alır.
  queue(p, source, type) {
    const hit = this.hits[this.hitCount++];
    hit.pilot = p;
    hit.source = source;
    hit.type = type;
  }

  damage(p, source, type) {
    const terrain = type === 'terrain';
    if (this.phase !== 'active' || !valid(p) || !this.pilots.includes(p)) return;
    if (terrain ? source !== null : (!['fire', 'impact'].includes(type) || !source?.connected ||
        !this.enemy(source, p))) return;
    const amount = terrain ? this.r.health : type === 'impact' ? this.r.impact : this.r.damage;
    p.hp = Math.max(0, p.hp - amount);
    p.hurt = 0.35;
    if (source) {
      const a = position(p), b = position(source);
      p.direction = Math.atan2(b.x - a.x, a.z - b.z) + a.yaw;
      source.hit = 0.2;
      this.effect('hit', source, p);
    }
    if (p.hp) return;
    p.deaths++;
    p.wait = this.r.respawn;
    p.target = null;
    p.incoming = false;
    p.lock = 0;
    this.cancel(p);
    p.flight.neutral();
    this.effect('destroy', p);
    for (const q of this.pilots) if (q.target === p) this.select(q, null);
    for (const s of this.shots) if (s.active && (s.target === p || s.owner === p)) this.retire(s);
    if (source) {
      source.kills++;
      source.message = '#' + p.id + ' ELENDİ';
      source.noticeTime = 1.7;
    }
  }

  finish() {
    if (this.results) return;
    this.phase = 'ended';
    const sorted = this.pilots.filter((p) => p.life).sort((a, b) => b.kills - a.kills || a.deaths - b.deaths || a.id - b.id);
    let rank = 0;
    this.results = sorted.map((p, i) => {
      const prev = sorted[i - 1];
      if (!prev || p.kills !== prev.kills || p.deaths !== prev.deaths) rank = i + 1;
      const ratio = (p.kills / Math.max(1, p.deaths)).toFixed(2);
      return { id: p.id, name: p.name.textContent, color: p.color, rank, score: p.kills, deaths: p.deaths,
        ratio, label: p.kills + ' eleme · ' + p.deaths + ' kayıp · E/K ' + ratio.replace('.', ',') };
    });
    const tied = this.results[1]?.rank === 1;
    for (const row of this.results) {
      if (row.rank === 1) row.label = (tied ? 'Berabere' : 'Kazanan') + ' · ' + row.label;
    }
    for (const s of this.shots) this.retire(s);
  }

  tick(time) {
    if (this.results) return;
    if (this.phase === 'solo') {
      for (const p of this.pilots) if (p.connected) p.flight.update(time, this.height);
      return;
    }
    if (this.pilots.length === 1) return this.finish();
    if (this.phase === 'countdown') {
      this.startIn = decay(this.startIn);
      if (this.startIn < 1e-8) this.phase = 'active';
      return;
    }
    this.time += step;
    const r = this.r;
    for (const p of this.pilots) {
      if (!p.connected) continue;
      p.incoming = false;
      if (!p.hp) {
        p.wait = decay(p.wait);
        if (!p.wait) this.spawn(p);
        continue;
      }
      p.shield = decay(p.shield);
      p.delay = decay(p.delay);
      p.launch = decay(p.launch);
      p.flare = decay(p.flare);
      p.cover = decay(p.cover);
      p.hurt = decay(p.hurt);
      p.hit = decay(p.hit);
      p.noticeTime = decay(p.noticeTime);
      if (p.reload && !(p.reload = decay(p.reload))) {
        if (++p.ammo < r.missiles) p.reload = r.refill;
      }
      if (p.supply && !(p.supply = decay(p.supply))) {
        if (++p.charges < r.flares) p.supply = r.flareRefill;
      }
      if (p.ttl && !(p.ttl = decay(p.ttl))) this.cancel(p);
      if (!(p.keys & 1) || p.jam) p.heat = Math.max(0, p.heat - step * r.cooling);
      if (p.heat <= 25) p.jam = false;
      if (p.flight.update(time, this.height, true)) this.damage(p, null, 'terrain');
      if ((p.press & 4) && p.charges && !p.flare && p.hp) {
        p.charges--;
        p.flare = r.flareDelay;
        p.cover = r.flareTime;
        p.supply ||= r.flareRefill;
        this.effect('flare', p);
      }
    }
    for (const p of this.pilots) {
      if (!valid(p) || this.results) continue;
      this.track(p);
      if (!p.shield) {
        if (p.press & 2) this.launch(p);
        if ((p.keys | p.press) & 1 && !p.delay && !p.jam) this.fire(p);
      }
      p.press = 0;
    }
    for (const shot of this.shots) if (shot.active) this.advanceShot(shot);
    let limit = false;
    for (let i = 0; i < this.hitCount; i++) {
      const hit = this.hits[i];
      this.damage(hit.pilot, hit.source, hit.type);
      if (hit.source.kills >= r.limit) limit = true;
      hit.pilot = hit.source = null;
    }
    this.hitCount = 0;
    this.remaining = Math.max(0, r.duration - this.time);
    if (limit || this.remaining < 1e-8) this.finish();
  }
}
