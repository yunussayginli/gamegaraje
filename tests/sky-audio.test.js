const assert = require('node:assert/strict');

function pilot(id) {
  return { id, connected: true, life: 1, hp: 100,
    flight: { throttle: 0, boost: false, state: { x: 0, y: 0, z: 0, speed: 94 } } };
}

function testEvents(soundtrack) {
  const calls = [], flights = [];
  const mix = {
    play(...args) { calls.push(args); },
    fly(...args) { flights.push(args); },
    finish() { calls.push(['stop']); },
  };
  const pilots = Array.from({ length: 8 }, (_, i) => pilot(i));
  const [a, b] = pilots;
  const match = { pilots, r: { health: 100 }, phase: 'countdown', startIn: 3 };
  const track = soundtrack(mix);
  for (let frame = 0; frame < 180; frame++) {
    match.startIn = 3 - frame / 60;
    track.update(match, frame/60);
  }
  match.phase = 'active';
  a.flight.throttle = 1;
  a.flight.boost = true;
  b.hp = 25;
  b.incoming = true;
  track.update(match, 3.1);
  track.update(match, 3.2);
  assert.deepEqual(calls.map(([name]) => name), ['countdown', 'countdown', 'countdown', 'active', 'warning']);
  assert.deepEqual(flights.at(-1), [1/8, .5, Math.sqrt(1/8), Math.sqrt(1/8)]);
  b.incoming = false;
  track.update(match, 3.3);
  assert.deepEqual(calls.at(-1), ['critical']);
  b.flight.state.x = 1150;
  track.event('fire', b);
  track.update(match, 3.4, a);
  assert.deepEqual(calls.at(-1), ['fire', .5]);
  assert.deepEqual(flights.at(-1), [1, .5, 1, 0]);
  calls.length = 0;
  for (const p of [b, a, b]) track.event('fire', p);
  track.update(match, 3.5, a);
  assert.deepEqual(calls, [['fire', 1]]);
  b.hp = 0;
  track.update(match, 4);
  b.hp = 100;
  b.life++;
  track.update(match, 8);
  track.update(match, 9);
  assert.deepEqual(calls.slice(1), [['respawn']]);
  match.results = [{ id: a.id, rank: 1 }, { id: b.id, rank: 2 }];
  track.event('destroy', b);
  track.update(match, 10, b);
  track.update(match, 11, b);
  assert.deepEqual(calls.slice(2), [['destroy', 1], ['defeat'], ['stop']]);
  soundtrack(mix).update(match, 12);
  assert.deepEqual(calls.at(-2), ['victory']);
  match.results[1].rank = 1;
  soundtrack(mix).update(match, 13);
  assert.deepEqual(calls.at(-2), ['ended']);
}

// Web Audio zamanlamasını kaydet. Gerçek ses çıkışı tarayıcıda ayrıca ölçülür.
function context() {
  function param() {
    return {
      targets: [], cancelScheduledValues() {},
      setTargetAtTime(value, time, duration) { this.targets.push([value, time, duration]); },
      setValueAtTime(value) { this.value = value; },
      linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {},
    };
  }
  const sources = [];
  function node() {
    return { gain: param(), Q: param(), frequency: param(), playbackRate: param(),
      threshold: param(), ratio: param(), knee: param(), attack: param(), release: param(),
      connect(dest) { return dest; }, disconnect() { this.disconnected = true; },
      start() { sources.push(this); }, stop(t = 0) { this.stopped = t; } };
  }
  return {
    currentTime: 0, sampleRate: 8000, sources, destination: node(),
    createGain: node, createOscillator: node, createBufferSource: node,
    createDynamicsCompressor: node, createBiquadFilter: node,
    createBuffer(_, size) { return { getChannelData() { return new Float32Array(size); } }; },
  };
}

async function testMixer(createMixer) {
  const ctx = context(), requests = [];
  const assets = { async audio(path) { requests.push(path); return { path }; } };
  const mix = createMixer(ctx, assets);
  await Promise.resolve();
  assert.equal(new Set(requests).size, 4);
  assert.equal(ctx.sources.length, 7);
  const turbine = ctx.sources.find((s) => s.buffer?.path?.endsWith('turbine.ogg'));
  mix.fly(0, .4, 0, 0);
  mix.fly(1, .9, 1, 1);
  const [idle, boost] = turbine.playbackRate.targets;
  assert(boost[0] > idle[0] && boost[2] > .1);
  mix.levels(1, 1, 0);
  mix.play('warning');
  assert.equal(ctx.sources.length, 7);
  mix.levels(1, 1, 1);
  for (let i = 0; i < 8; i++) mix.play('fire');
  assert.equal(ctx.sources.length, 8);
  const sample = ctx.sources.at(-1).buffer;
  assert(sample.path.endsWith('cannon.ogg'));
  // Tamamlanma bildirimlerini geciktirerek havuzun üst sınırını zorla.
  for (let i = 0; i < 30; i++) {
    ctx.currentTime += .07;
    mix.play('fire');
  }
  assert.equal(ctx.sources.length, 7+6);
  assert.equal(ctx.sources.at(-1).buffer, sample);
  mix.play('lock');
  mix.play('warning');
  mix.play('critical');
  mix.play('destroy');
  mix.play('active');
  mix.play('victory');
  mix.play('defeat');
  assert.equal(ctx.sources.length, 7+12);
  const end = ctx.sources.at(-1);
  assert.equal(end.frequency.value, 1047);
  end.onended();
  assert(end.disconnected);
  mix.finish();
  assert(ctx.sources.slice(0, 7).every((s) => s.stopped > ctx.currentTime));
  mix.dispose();
  mix.dispose();
  assert(ctx.sources.slice(0, 7).every((s) => s.disconnected));

  const late = context();
  const old = createMixer(late, assets);
  old.dispose();
  await Promise.resolve();
  assert.equal(late.sources.length, 5);
}

async function run() {
  const base = '../public/screen/games/sky-combat/';
  const { soundtrack } = await import(base + 'audio.mjs');
  const { createMixer } = await import(base + 'mixer.mjs');
  testEvents(soundtrack);
  await testMixer(createMixer);
  console.log('OK sky-audio.test');
}
run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
