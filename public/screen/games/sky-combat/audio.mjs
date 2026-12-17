// Tek ekran, tek dinleyici. Sesler yerel gürültü ve osilatör katmanlarından oluşur.
const cues = {
  fire: [186, 48, .14, .26], hit: [1230, 570, .09, .07], lock: [740, 1480, .19, 0],
  launch: [95, 620, .55, .29], flare: [1580, 360, .36, .17], impact: [150, 38, .53, .31],
  destroy: [115, 26, 1.35, .47], warning: [1050, 680, .27, 0], critical: [490, 370, .3, 0],
  respawn: [330, 990, .4, 0], active: [440, 1320, .64, 0], ended: [990, 330, .75, 0],
};

function synth(ctx) {
  const master = ctx.createGain(), engines = ctx.createGain(), effects = ctx.createGain();
  const compressor = ctx.createDynamicsCompressor();
  compressor.threshold.value = -15;
  compressor.ratio.value = 10;
  compressor.attack.value = .004;
  compressor.release.value = .22;
  engines.connect(master);
  effects.connect(master);
  master.connect(compressor).connect(ctx.destination);
  const buffer = ctx.createBuffer(1, ctx.sampleRate * 7, ctx.sampleRate);
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  function noise() {
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    return src;
  }
  function bed(pitch, band) {
    const src = pitch ? ctx.createOscillator() : noise();
    const filter = ctx.createBiquadFilter(), gain = ctx.createGain();
    gain.gain.value = 0;
    filter.type = band;
    filter.Q.value = .7;
    if (pitch) src.type = 'triangle';
    else src.loop = true;
    src.connect(filter).connect(gain).connect(engines);
    src.start();
    return (hz, level, velocity) => {
      const t = ctx.currentTime;
      filter.frequency.setTargetAtTime(hz, t, .16);
      gain.gain.setTargetAtTime(level, t, .13);
      if (pitch) src.frequency.setTargetAtTime(pitch * velocity, t, .17);
      else src.playbackRate.setTargetAtTime(velocity, t, .21);
    };
  }
  const rotor = bed(64, 'lowpass'), whine = bed(363, 'lowpass');
  const wind = bed(0, 'bandpass'), jet = bed(0, 'lowpass'), rumble = bed(0, 'lowpass');
  let voices = 0;
  const last = {};
  function play(kind, volume = 1) {
    const t = ctx.currentTime, cue = cues[kind];
    if (!cue || t < last[kind] || voices >= (cue[3] ? 10 : 14)) return;
    last[kind] = t + (kind === 'fire' ? .06 : .13);
    const [hz, end, duration, texture] = cue;
    const variation = texture ? .92 + Math.random() * .16 : 1;
    const osc = ctx.createOscillator();
    const envelope = ctx.createGain();
    osc.frequency.setValueAtTime(hz * variation, t);
    osc.frequency.exponentialRampToValueAtTime(end, t + duration);
    const amplitude = kind === 'destroy' ? .24 : texture ? .105 : .135;
    function shape(gain, level) {
      gain.gain.setValueAtTime(.0001, t);
      gain.gain.linearRampToValueAtTime(level * volume, t + .009);
      gain.gain.exponentialRampToValueAtTime(.0001, t + duration);
    }
    shape(envelope, amplitude);
    osc.connect(envelope).connect(effects);
    if (texture) {
      const hiss = noise(), filter = ctx.createBiquadFilter(), amp = ctx.createGain();
      filter.frequency.setValueAtTime(kind === 'flare' ? 7300 : 3300, t);
      filter.frequency.exponentialRampToValueAtTime(kind === 'launch' ? 4800 : 240, t + duration);
      shape(amp, texture * 2);
      hiss.connect(filter).connect(amp).connect(effects);
      hiss.start(t, Math.random() * 4);
      hiss.stop(t + duration);
      hiss.onended = () => { hiss.disconnect(); filter.disconnect(); amp.disconnect(); };
    }
    voices++;
    osc.onended = () => { voices--; osc.disconnect(); envelope.disconnect(); };
    osc.start(t);
    osc.stop(t + duration);
  }
  return {
    play,
    levels(all, engine, fx) {
      const t = ctx.currentTime;
      master.gain.setTargetAtTime(all, t, .03);
      engines.gain.setTargetAtTime(engine, t, .04);
      effects.gain.setTargetAtTime(fx, t, .04);
    },
    fly(power, speed, boost) {
      const drift = Math.sin(ctx.currentTime * 1.7) * .009;
      rotor(570, .055 + power * .045, .8 + power + drift);
      whine(1400, .011 + power * .018, .72 + power * 1.45 + drift);
      jet(390 + power * 1170, .14 + power * .23, .68 + power * .64);
      wind(540 + speed * 1500, .16 * speed * speed, .69 + speed * .83);
      rumble(260, .63 * boost, .64 + boost * .21);
    },
  };
}

export function sharedAudio(controls) {
  let ctx, mix, paused = false, muted = true, closed = false;
  const levels = { master: 75, engine: 62, fx: 82 };
  const lives = new WeakMap();
  let phase, warning = 0, damage = 0, last = 0, focus;
  function adjust() {
    mix?.levels(muted || paused ? 0 : levels.master / 100, levels.engine / 100, levels.fx / 100);
  }
  if (controls) {
    const sound = document.createElement('button');
    sound.textContent = 'Sesi aç';
    sound.onclick = async () => {
      try {
        ctx ||= new AudioContext();
        await ctx.resume();
        if (closed) return;
        mix ||= synth(ctx);
        muted = !muted;
        adjust();
        sound.textContent = muted ? 'Sesi aç' : 'Sesi kapat';
        if (!muted) mix.play('lock');
      } catch { sound.disabled = true; sound.textContent = 'Ses kullanılamıyor'; }
    };
    controls.append(sound);
    for (const [key, name] of Object.entries({ master: 'Genel', engine: 'Motor', fx: 'Efekt' })) {
      const label = document.createElement('label'), input = document.createElement('input');
      label.textContent = name;
      input.type = 'range';
      input.dataset.volume = key;
      try {
        const stored = localStorage.getItem('sky-volume-' + key);
        if (stored !== null) levels[key] = Math.max(0, Math.min(100, Number(stored) || 0));
      } catch {}
      input.value = levels[key];
      input.oninput = () => {
        levels[key] = input.valueAsNumber;
        adjust();
        try { localStorage.setItem('sky-volume-' + key, input.value); } catch {}
      };
      label.append(input);
      controls.append(label);
    }
  }
  function event(kind, p) {
    if (!mix || muted || paused) return;
    const a = p.flight?.state;
    const distance = focus && a ? Math.hypot(a.x-focus.x, a.y-focus.y, a.z-focus.z) : 0;
    mix.play(kind, Math.max(.34, 1 / (1 + distance / 1300)));
  }
  function update(match, now, shared) {
    if (!mix || muted || paused || now < last && !match.results) return;
    last = now + .0625;
    let power = 0, speed = 0, boost = 0, n = 0;
    focus = shared?.flight.state;
    if (phase !== match.phase) mix.play(match.phase);
    phase = match.phase;
    for (const p of match.pilots) {
      if (!p.connected || p.hp === 0) continue;
      if (lives.has(p) && lives.get(p) !== p.life) mix.play('respawn');
      lives.set(p, p.life);
      if (p.incoming && now > warning) { mix.play('warning'); warning = now + .56; }
      else if (p.hp <= match.r.health * .3 && now > damage) { mix.play('critical'); damage = now + 2.5; }
      if (shared && p !== shared) continue;
      n++;
      power += p.flight.throttle;
      speed += p.flight.state.speed / 188;
      if (p.flight.boost) boost++;
    }
    if (!n || match.results) mix.levels(levels.master / 100, 0, levels.fx / 100);
    else {
      adjust();
      mix.fly(power / n, speed / n, Math.sqrt(boost / n));
    }
  }
  return {
    event, update,
    pause(value) { paused = value; adjust(); },
    dispose() {
      closed = true;
      if (!ctx) return;
      if (phase === 'ended' && !muted) {
        mix.levels(levels.master / 100, 0, levels.fx / 100);
        setTimeout(() => ctx.close(), 800);
      } else ctx.close();
    },
  };
}
