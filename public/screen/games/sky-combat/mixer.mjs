// Önceliği yüksek uyarılar ve sonuç için ses kanalları ayır.
const cues = {
  fire: { sample: 'cannon', level: .51, duration: .21, gap: .055, sweep: [4300, 210] },
  launch: { level: .78, duration: .74, sweep: [560, 5200], attack: .045, priority: 1 },
  flare: { level: .49, duration: .48, sweep: [7900, 1200], priority: 1 },
  impact: { sample: 'blast', level: .42, duration: .65, speed: 1.38, sweep: [3100, 160] },
  destroy: { sample: 'blast', level: .84, duration: 2, speed: .96, sweep: [4100, 95], priority: 2 },
  ui: { notes: [720], duration: .06, level: .08 },
  hit: { notes: [1200, 920], duration: .095, level: .082, gap: .085 },
  lock: { notes: [784, 1175], duration: .22, priority: 1 },
  respawn: { notes: [392, 587, 784], duration: .36, priority: 1 },
  countdown: { notes: [523], duration: .16, priority: 1 },
  active: { notes: [523, 784, 1047], duration: .48, priority: 2 },
  critical: { notes: [370, 294, 370], duration: .48, priority: 2 },
  warning: { notes: [1175, 880, 1175], duration: .32, level: .175, priority: 2 },
  ended: { notes: [523, 523], duration: .52, priority: 3 },
  victory: { notes: [523, 659, 784, 1047], duration: .84, priority: 3 },
  defeat: { notes: [523, 392, 311, 262], duration: .84, priority: 3 },
};
const ceilings = [6, 8, 11, 12];

export function createMixer(ctx, assets) {
  const master = ctx.createGain(), engines = ctx.createGain(), effects = ctx.createGain();
  const duck = ctx.createGain(), compressor = ctx.createDynamicsCompressor();
  master.gain.value = engines.gain.value = effects.gain.value = 0;
  compressor.threshold.value = -16;
  compressor.knee.value = 9;
  compressor.ratio.value = 12;
  compressor.attack.value = .003;
  compressor.release.value = .19;
  engines.connect(duck).connect(master);
  effects.connect(master);
  master.connect(compressor).connect(ctx.destination);
  const voices = new Set(), loops = new Set(), buffers = new Map();
  const last = new Map();
  let closed = false, finishing = false, warned = false, fxMuted = false;
  const noise = ctx.createBuffer(1, ctx.sampleRate * 7, ctx.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

  function bed(source, type, offset = 0) {
    const tone = typeof source === 'number';
    const src = tone ? ctx.createOscillator() : ctx.createBufferSource();
    const filter = ctx.createBiquadFilter(), gain = ctx.createGain();
    filter.type = type;
    filter.Q.value = .68;
    gain.gain.value = 0;
    if (tone) {
      src.type = 'sine';
      src.frequency.value = source;
    } else {
      src.buffer = source;
      src.loop = true;
    }
    src.connect(filter).connect(gain).connect(engines);
    loops.add(src);
    if (tone) src.start();
    else src.start(0, offset);
    return (hz, level, rate) => {
      const t = ctx.currentTime;
      filter.frequency.setTargetAtTime(hz, t, .14);
      gain.gain.setTargetAtTime(level, t, .12);
      if (tone) src.frequency.setTargetAtTime(source * rate, t, .17);
      else src.playbackRate.setTargetAtTime(rate, t, .21);
    };
  }

  // Tek türbin ve rüzgâr katmanı. Kayıtlar çözüldükçe sentezden yumuşak geçiş yap.
  const rotor = bed(71, 'lowpass'), whine = bed(389, 'lowpass');
  const wind = bed(noise, 'bandpass', 2.2), jet = bed(noise, 'lowpass');
  const rumble = bed(noise, 'lowpass', 4.7);
  let turbine, burner;
  async function load(name) {
    try {
      const buffer = await assets.audio('/assets/audio/sky-combat/' + name + '.ogg', ctx);
      if (closed || finishing) return;
      if (name === 'turbine') turbine = bed(buffer, 'lowpass');
      else if (name === 'burner') burner = bed(buffer, 'lowpass');
      else buffers.set(name, buffer);
    } catch {
      if (!closed && !finishing && !warned) {
        warned = true;
        console.warn('Sky Combat ses kaydı açılamadı. Eksik katmanlar sentezlenecek.');
      }
    }
  }
  if (assets) for (const name of ['turbine', 'burner', 'blast', 'cannon']) load(name);

  function fly(power, speed, boost, damage) {
    const t = ctx.currentTime;
    const flutter = damage * (.5 + .5*Math.sin(31*t + Math.sin(t*9)));
    const velocity = .75 + .61*power + .06*boost - .055*flutter + .008*Math.sin(t*1.7);
    rotor(340, .033 + power*.021 + .044*flutter, velocity);
    whine(1800, .008 + power*.012, velocity*velocity);
    jet(490 + 1600*power, (turbine ? .055 : .16) + power*(turbine ? .094 : .25), velocity);
    turbine?.(1350 + 5500*power, .2 + .32*power - .08*flutter, velocity);
    wind(490 + speed*1800, .23*speed*speed, .67 + speed*.82);
    rumble(235 + 115*flutter, boost*(burner ? .26 : .8) + .26*damage, .69 + .17*boost);
    burner?.(3200 + boost*2600, .58*boost, .95 + .15*speed);
  }

  function play(kind, volume = 1) {
    const cue = cues[kind], t = ctx.currentTime;
    if (closed || finishing || fxMuted || !cue || t < last.get(kind)) return;
    const priority = cue.priority || 0;
    if (voices.size >= ceilings[priority]) return;
    last.set(kind, t + (cue.gap || .14));
    const gain = ctx.createGain(), envelope = gain.gain;
    const src = cue.notes ? ctx.createOscillator() : ctx.createBufferSource();
    const end = t + cue.duration, level = (cue.level || .14) * volume;
    let filter, offset = 0;
    if (cue.notes) {
      const span = cue.duration / cue.notes.length;
      cue.notes.forEach((hz, i) => {
        const start = t + span*i;
        src.frequency.setValueAtTime(hz, start);
        envelope.setValueAtTime(0, start);
        envelope.linearRampToValueAtTime(level, start + .006);
        if (priority >= 2) envelope.linearRampToValueAtTime(level*.75, start + span*.42);
        envelope.exponentialRampToValueAtTime(.0001, start + span*.94);
      });
      src.connect(gain);
    } else {
      const sample = buffers.get(cue.sample);
      src.buffer = sample || noise;
      src.playbackRate.value = (cue.speed || 1) * (.93 + Math.random()*.14);
      if (sample) {
        src.connect(gain);
        envelope.setValueAtTime(0, t);
        envelope.linearRampToValueAtTime(level, t+.002);
        envelope.setValueAtTime(level, end - cue.duration*.32);
        envelope.linearRampToValueAtTime(0, end);
      } else {
        offset = Math.random()*3;
        filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(cue.sweep[0], t);
        const launch = kind === 'launch';
        filter.frequency.exponentialRampToValueAtTime(cue.sweep[1], launch ? t+.28 : end);
        src.connect(filter).connect(gain);
        envelope.setValueAtTime(0, t);
        envelope.linearRampToValueAtTime(level, t+(cue.attack || .005));
        if (launch) envelope.linearRampToValueAtTime(level*.63, t+.26);
        envelope.exponentialRampToValueAtTime(.0001, end);
      }
    }
    gain.connect(effects);
    if (priority >= 2) {
      duck.gain.cancelScheduledValues(t);
      duck.gain.setTargetAtTime(.54, t, .02);
      duck.gain.setTargetAtTime(1, t+.33, .16);
    }
    voices.add(src);
    src.onended = () => {
      voices.delete(src);
      src.disconnect();
      filter?.disconnect();
      gain.disconnect();
    };
    if (cue.notes) src.start(t);
    else src.start(t, offset);
    src.stop(end);
  }

  function stopVoices() {
    for (const src of voices) src.stop();
    voices.clear();
  }
  function stopLoops() {
    finishing = true;
    for (const src of loops) {
      src.stop();
      src.disconnect();
    }
    loops.clear();
  }
  function dispose() {
    if (closed) return;
    closed = true;
    stopVoices();
    stopLoops();
    buffers.clear();
    master.disconnect();
    compressor.disconnect();
  }
  return {
    fly, play, stopVoices, dispose,
    finish() {
      finishing = true;
      for (const src of loops) src.stop(ctx.currentTime + .22);
    },
    levels(all, engine, fx) {
      const t = ctx.currentTime;
      fxMuted = fx === 0;
      master.gain.setTargetAtTime(all, t, .015);
      engines.gain.setTargetAtTime(engine, t, .045);
      effects.gain.setTargetAtTime(fx, t, .025);
    },
  };
}
