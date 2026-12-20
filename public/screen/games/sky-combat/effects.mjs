import * as T from 'three';
import { sockets } from './aircraft.mjs';
import { plumes } from './plumes.mjs';
import { sharedAudio } from './audio.mjs';
import { particles } from './particles.mjs';
import { trails } from './trails.mjs';

// Olaylar sabit simülasyon adımından gelir. Havuzlar bütün kameralar için bir kez ilerletilir.
export function effects(scene, controls, api, points = sockets(), assets) {
  const jets = plumes(scene, points);
  const pool = particles(scene), lines = trails(scene);
  const { emit } = pool;
  const origin = new T.Vector3(), delta = new T.Vector3(), angles = new T.Euler(0, 0, 0, 'YXZ');
  const destroyed = new WeakMap(), roster = new Set();
  const impacts = new Map();
  let nextTrail = 0, closed = false, burstLimit = 12;
  const audio = sharedAudio(controls, assets);
  let calm = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (controls) {
    try { calm = JSON.parse(localStorage.getItem('sky-calm')) ?? calm; } catch {}
    const motion = document.createElement('button');
    const refresh = () => { motion.textContent = calm ? 'Efektler · Az' : 'Efektler · Tam'; };
    motion.onclick = () => {
      calm = !calm;
      try { localStorage.setItem('sky-calm', String(calm)); } catch {}
      refresh();
    };
    refresh();
    controls.prepend(motion);
  }

  function sync(pilots) {
    if (!pilots.length) return clear();
    for (const p of roster) {
      if (p.connected && pilots.includes(p)) continue;
      impacts.delete(p);
      lines.clear(p);
      pool.clear(p);
      roster.delete(p);
    }
    for (const p of pilots) if (p.connected) roster.add(p);
  }

  function burst(p, a, large) {
    const radius = large ? 11 : 4.5;
    const count = Math.min(burstLimit, large ? (calm ? 5 : 12) : (calm ? 2 : 5));
    emit(p, a, 0xffefbe, radius*(calm ? .95 : 1.9), .14, 'flash');
    for (let i = 0; i < count; i++) {
      const angle = i * 2.4;
      const dx = Math.cos(angle), dz = Math.sin(angle);
      const v = radius*(.56 + Math.random()*1.17);
      emit(p, a, 0xff8521, radius*(.61 + Math.random()*.5), large ? .84 : .38, 'fire',
        dx*v, Math.random()*v, dz*v, i*.013);
      emit(p, a, 0x474750, radius*1.18, large ? 2.35 : 1.18, 'smoke',
        dx*v*.56, v*.84, dz*v*.56, .2+i*.028);
      emit(p, a, 0xffb046, .17, .6, 'spark', dx*v*4, v*2, dz*v*4, 0, 3.5);
      if (large && !calm && i%2 === 0) {
        emit(p, a, 0x413d39, .66, 1.23, 'debris', dx*v*2, v, dz*v*2, .045, 1.9);
      }
    }
  }

  function event(kind, p, q) {
    if (closed || p.connected === false) return;
    // Füze teması hasardan önce bildirilir. Aynı adımda imha varsa tek patlama göster.
    if (kind === 'impact') {
      impacts.set(p, p.life);
      return;
    }
    if (kind === 'destroy') {
      impacts.delete(p);
      if (destroyed.has(p) && destroyed.get(p) === p.life) return;
      destroyed.set(p, p.life);
    }
    let a = p.flight?.state || p;
    const mount = kind === 'fire' ? points.Flash : kind === 'launch' ? points.Launch : kind === 'flare' ? points.Flare : null;
    if (mount && p.flight) {
      angles.set(a.pitch, a.yaw, -a.bank);
      a = origin.copy(mount).applyEuler(angles).add(a);
    }
    audio.event(kind, p);
    if (kind === 'hit') {
      if (api && !q.haptic) {
        api.sendTo(q.id, 'vibrate', { ms: 45 });
        q.haptic = .25;
      }
      if (q.hp === 0) return;
      const b = q.flight.state;
      emit(q, b, 0xffe58f, 5, .13, 'flash');
      for (let i = 0; i < (calm ? 2 : 6); i++) {
        emit(q, b, 0xffcd70, .13, .29, 'spark', Math.sin(i)*37, 8+i*4, Math.cos(i)*37, 0, 2.4);
      }
    } else if (kind === 'fire') {
      const b = q?.flight.state;
      if (b) delta.set(b.x-a.x,b.y-a.y,b.z-a.z);
      else delta.set(0,0,-1).applyEuler(angles).multiplyScalar(600);
      const length = delta.length();
      delta.normalize();
      emit(p, a, 0xffcf65, .31, .105, 'tracer', delta.x, delta.y, delta.z, 0, length);
      emit(p, a, 0xfff7ce, calm ? 1.5 : 3.6, .072, 'flash');
    } else if (kind === 'launch') {
      emit(p, a, 0xffdab1, 3.4, .16, 'flash');
      emit(p, a, 0xdce3e6, 2.9, .56, 'smoke', 0, 1);
    } else if (kind === 'flare') {
      for (let i = 0; i < (calm ? 4 : 10); i++) {
        delta.set((i%2 ? 1 : -1)*(18+i*2), (i-5)*4, 9+i).applyEuler(angles);
        emit(p, a, 0xffcb76, 2, .96, 'flash', delta.x, delta.y, delta.z, i*.013);
        emit(p, a, 0xfff8d7, .21, .78, 'spark', delta.x, delta.y, delta.z, i*.013, 3);
        emit(p, a, 0xd8d2bc, 1.62, 1.25, 'smoke', delta.x*.73, delta.y*.68, delta.z*.66, i*.013);
      }
    } else if (kind === 'puff') {
      emit(p.owner, a, 0xb8c7cb, 5, .64, 'smoke', 0, 5);
    } else if (kind === 'destroy') burst(p, a, true);
  }

  function clear() {
    lines.clear();
    pool.clear();
    jets([], [], 0, true);
    roster.clear();
    impacts.clear();
    nextTrail = 0;
  }

  function draw(match, dt, now, fleet) {
    if (closed) return;
    if (match.results || match.phase === 'ended') return clear();
    if (impacts.size) {
      for (const [p, life] of impacts) {
        if (p.connected && p.life === life && p.hp > 0) {
          audio.event('impact', p);
          burst(p, p.flight.state, false);
        }
      }
      impacts.clear();
    }
    const trail = now >= nextTrail;
    if (trail) nextTrail = now + (calm ? .11 : .047);
    jets(match.pilots, fleet, now, calm, trail, emit, lines, match.r.health);
    for (let i = 0; i < match.shots.length; i++) {
      const s = match.shots[i];
      if (!s.active) continue;
      lines.sample(32+i, s.owner, s, now, 1.65, calm ? .34 : .78, 1.24, s.ttl);
      if (trail) {
        emit(s.owner, s, 0xffbb69, 3.7, .12, 'flash');
        emit(s.owner, s, 0xe4e9e9, 1.57, .78, 'smoke', 0, 1.5);
      }
    }
    for (const p of match.pilots) {
      if (p.connected) p.haptic = Math.max(0, (p.haptic || 0) - dt);
    }
    lines.draw(now);
    pool.draw(dt, match.shots);
  }
  function dispose() {
    if (closed) return;
    closed = true;
    clear();
    audio.dispose();
  }
  function limit(count, points = 48) {
    pool.limit(count);
    lines.limit(points);
    burstLimit = Math.min(12, Math.max(2, Math.floor(count / 38)));
  }
  return { event, draw, sync, limit, get count() { return pool.count; },
    get calm() { return calm; }, audio, dispose };
}
