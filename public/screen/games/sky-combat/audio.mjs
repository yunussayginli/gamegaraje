import { createMixer } from './mixer.mjs';

// Aynı karede aynı olayı en yakın kaynaktan bir kez duyur.
export function soundtrack(mix) {
  const pending = new Map(), lives = new WeakMap();
  let phase, count, warning = 0, critical = 0, next = 0, ended = false;
  function event(kind, p) {
    if (ended || kind === 'puff') return;
    const position = p.flight?.state;
    if (!pending.has(kind)) pending.set(kind, []);
    pending.get(kind).push(position);
  }
  function update(match, now, shared) {
    if (ended) return;
    const focus = shared?.flight.state;
    for (const [kind, positions] of pending) {
      let distance = Infinity;
      for (const a of positions) {
        distance = Math.min(distance, focus && a ? Math.hypot(a.x-focus.x, a.y-focus.y, a.z-focus.z) : 0);
      }
      mix.play(kind, Math.max(.18, 1 / (1 + distance / 1150)));
    }
    pending.clear();
    if (match.results) {
      ended = true;
      const winners = match.results.filter((row) => row.rank === 1);
      const cue = winners.length !== 1 ? 'ended' :
        shared && winners[0].id !== shared.id ? 'defeat' : 'victory';
      mix.play(cue);
      mix.finish();
      return;
    }
    if (match.phase === 'countdown') {
      const left = Math.ceil(match.startIn);
      if (left !== count && left > 0) mix.play('countdown');
      count = left;
    } else if (match.phase === 'active' && phase === 'countdown') mix.play('active');
    phase = match.phase;
    if (now < next) return;
    next = now + .05;
    let power = 0, speed = 0, boost = 0, damage = 0, n = 0;
    let incoming = false, low = false, respawn = false;
    for (const p of match.pilots) {
      if (!p.connected) continue;
      const previous = lives.get(p);
      if (previous && p.life > previous && p.hp > 0) respawn = true;
      lives.set(p, p.life);
      if (p.hp === 0 || (shared && p !== shared)) continue;
      const f = p.flight;
      incoming ||= p.incoming;
      low ||= p.hp <= match.r.health*.3;
      power += f.throttle;
      speed += Math.min(1, f.state.speed / 188);
      if (f.boost || f.boostPulse > 0) boost++;
      if (p.hp <= match.r.health*.4) damage++;
      n++;
    }
    if (incoming && now >= warning) {
      mix.play('warning');
      warning = now + .61;
    } else if (!incoming && low && now >= critical) {
      mix.play('critical');
      critical = now + 2.5;
    }
    if (respawn) mix.play('respawn');
    if (n) mix.fly(power / n, speed / n, Math.sqrt(boost / n), Math.sqrt(damage / n));
    return n > 0;
  }
  return { event, update };
}

// Maç sonunda yalnız sonuç ezgisi için kısa bir süre tanı. Yeni mikste eski sesi kes.
let finishPrevious;
export function sharedAudio(controls, assets) {
  const levels = { master: 75, engine: 62, fx: 82 };
  let ctx, mix, track, sound, closing;
  let paused = false, muted = true, running = false, ended = false, closed = false, opening = false;
  const listeners = new AbortController();
  const options = { signal: listeners.signal };
  function store(name, value) {
    try { localStorage.setItem(name, String(value)); } catch {}
  }
  function adjust() {
    mix?.levels(muted || paused ? 0 : levels.master / 100, running ? levels.engine / 100 : 0, levels.fx / 100);
  }
  function audible() {
    return mix && !closed && !muted && !paused && !ended && ctx.state === 'running';
  }
  function refresh() {
    const on = !muted && ctx?.state === 'running';
    sound.textContent = on ? 'Sesi kapat' : 'Sesi aç';
    sound.setAttribute('aria-pressed', String(on));
  }
  async function enable() {
    if (closed || opening) return;
    opening = true;
    try {
      finishPrevious?.();
      ctx ||= new AudioContext();
      ctx.onstatechange = refresh;
      await ctx.resume();
      if (closed || ctx.state !== 'running') return;
      if (!mix) {
        mix = createMixer(ctx, assets);
        track = soundtrack(mix);
      }
      muted = false;
      store('sky-muted', false);
      adjust();
      refresh();
      if (audible()) mix.play('ui');
    } catch {
      if (closed) return;
      if (ctx) ctx.onstatechange = null;
      sound.textContent = 'Ses kullanılamıyor';
      sound.disabled = true;
    } finally { opening = false; }
  }
  function quiet() {
    if (mix) {
      track = soundtrack(mix);
      mix.stopVoices();
    }
    adjust();
  }
  if (controls) {
    sound = document.createElement('button');
    refresh();
    sound.onclick = () => {
      if (muted || ctx?.state !== 'running') return enable();
      muted = true;
      store('sky-muted', true);
      quiet();
      refresh();
    };
    controls.append(sound);
    let restore = false;
    try { restore = localStorage.getItem('sky-muted') === 'false'; } catch {}
    if (restore) {
      // Telefon oyunu başlatabilir. Ses için ekran tarafındaki ilk etkileşimi bekle.
      const unlock = (event) => {
        if (!ctx && event.isTrusted && event.target !== sound) enable();
      };
      window.addEventListener('pointerup', unlock, options);
      window.addEventListener('keydown', unlock, options);
    }
    function feedback() {
      if (audible()) mix.play('ui');
    }
    controls.addEventListener('click', (event) => {
      if (event.target !== sound && event.target.tagName === 'BUTTON') feedback();
    }, options);
    controls.addEventListener('change', feedback, options);
    for (const [key, name] of Object.entries({ master: 'Genel', engine: 'Motor', fx: 'Efekt' })) {
      const label = document.createElement('label'), input = document.createElement('input');
      label.textContent = name;
      input.type = 'range';
      input.dataset.volume = key;
      const path = 'sky-volume-' + key;
      try {
        const saved = localStorage.getItem(path);
        if (saved !== null && Number.isFinite(Number(saved))) levels[key] = Math.max(0, Math.min(100, Number(saved)));
      } catch {}
      input.value = levels[key];
      input.oninput = () => {
        levels[key] = input.valueAsNumber;
        adjust();
        store(path, input.value);
      };
      label.append(input);
      controls.append(label);
    }
  }
  function release() {
    clearTimeout(closing);
    if (finishPrevious === release) finishPrevious = null;
    mix?.dispose();
    ctx.close().catch(() => {});
  }
  return {
    event(kind, p) {
      if (audible()) track.event(kind, p);
    },
    update(match, now, shared) {
      if (!audible()) return;
      const active = track.update(match, now, shared);
      if (match.results) {
        ended = true;
        running = false;
        adjust();
      } else if (active !== undefined && active !== running) {
        running = active;
        adjust();
      }
    },
    pause(value) {
      if (closed || ended) return;
      paused = value;
      if (paused) quiet();
      else adjust();
    },
    dispose() {
      if (closed) return;
      closed = true;
      listeners.abort();
      if (!ctx) return;
      ctx.onstatechange = null;
      if (!ended) return release();
      finishPrevious = release;
      closing = setTimeout(release, 940);
    },
  };
}
