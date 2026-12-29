// Bomba Arenası — Web Audio sentezlenmiş ses efektleri (ek ses dosyası gerektirmez)

export function createArenaAudio() {
  let ctx = null;
  let enabled = false;
  let muted = false;
  let nextTick = 0;

  function ensureContext() {
    if (ctx || typeof window === 'undefined') return ctx;
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
    return ctx;
  }

  function tone(freq, endFreq, dur, type = 'sine', gainPeak = 0.16) {
    if (!enabled || muted || !ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== freq) osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + dur);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  function noiseBurst(dur, gainPeak = 0.25) {
    if (!enabled || muted || !ctx || ctx.state !== 'running') return;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 680;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(gainPeak, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start();
  }

  function setEnabled(on) {
    enabled = !!on;
    if (enabled) {
      const c = ensureContext();
      if (c && c.state === 'suspended') c.resume().catch(() => {});
    }
    return enabled;
  }

  function update(sim, dt, events = []) {
    if (!enabled || muted || !ctx || ctx.state !== 'running') return;

    for (const ev of events) {
      if (ev.type === 'throw') tone(320, 680, 0.12, 'triangle', 0.14);
      else if (ev.type === 'bounce') tone(190, 110, 0.08, 'square', 0.1);
      else if (ev.type === 'pass') tone(440, 880, 0.13, 'sawtooth', 0.13);
      else if (ev.type === 'dash') tone(260, 140, 0.09, 'triangle', 0.09);
      else if (ev.type === 'pickup' || ev.type === 'recall-done') tone(520, 920, 0.14, 'sine', 0.14);
      else if (ev.type === 'recall-start') tone(300, 560, 0.25, 'sine', 0.1);
      else if (ev.type === 'go') tone(660, 880, 0.18, 'triangle', 0.15);
      else if (ev.type === 'explode') {
        noiseBurst(0.45, 0.28);
        tone(110, 32, 0.42, 'sawtooth', 0.22);
      } else if (ev.type === 'match-end') {
        tone(523, 784, 0.28, 'triangle', 0.16);
      }
    }

    if (sim.phase === 'active') {
      nextTick -= dt;
      if (nextTick <= 0) {
        const ratio = sim.bomb.maxTimer > 0 ? sim.bomb.timer / sim.bomb.maxTimer : 1;
        const interval = ratio < 0.18 ? 0.14 : ratio < 0.38 ? 0.26 : 0.55;
        const pitch = ratio < 0.18 ? 980 : ratio < 0.38 ? 760 : 540;
        tone(pitch, pitch * 0.92, 0.05, 'square', 0.06);
        nextTick = interval;
      }
    } else {
      nextTick = 0;
    }
  }

  function pause() {
    muted = true;
  }

  function resume() {
    muted = false;
  }

  function dispose() {
    enabled = false;
    if (ctx) {
      ctx.close().catch(() => {});
      ctx = null;
    }
  }

  return {
    get enabled() { return enabled; },
    setEnabled,
    update,
    pause,
    resume,
    dispose,
  };
}
