// Çizim, ses, ağ ve hasar hariç. Her ölçüm bütün filonun bir sabit adımıdır.
export function measure({ Flight, step }, heightAt, memory = () => ({}), cycles = 0) {
  const results = [], cleanup = [];
  const round = (value) => Number(value.toFixed(4));
  const input = { roll: 0, pitch: 0, throttle: .67, boost: 0 };
  const samples = new Float64Array(1200);
  function spawn(count) {
    return Array.from({ length: count }, (_, slot) => {
      const f = new Flight(slot);
      f.relocate({ x: slot*75, z: 2480, y: 2540, yaw: .3*slot });
      f.manual = true;
      return f;
    });
  }

  for (const count of [1, 2, 4, 6, 8]) {
    const t = performance.now();
    const fleet = spawn(count);
    const setupMs = performance.now() - t;
    try {
      for (let i = 0; i < samples.length+300; i++) {
        input.roll = .6*Math.sin(i/90);
        input.pitch = .3*Math.cos(i/125);
        const start = performance.now();
        for (const f of fleet) {
          f.input(input);
          if (f.update(i*step, heightAt, true)) throw new Error('Ölçümde temas.');
        }
        if (i >= 300) samples[i-300] = performance.now()-start;
      }
      samples.sort();
      const meanMs = samples.reduce((a,b) => a+b, 0)/samples.length;
      results.push({ count, setupMs: round(setupMs), meanMs: round(meanMs),
        p95Ms: round(samples[Math.ceil(.95*samples.length)-1]), ...memory() });
    } finally {
      for (const f of fleet) f.dispose();
    }
  }
  for (let i = 1; i <= cycles; i++) {
    for (const f of spawn(8)) f.dispose();
    if (i === 1 || i%5 === 0) cleanup.push({ cycle: i, ...memory() });
  }
  return { results, cleanup };
}

export async function browser() {
  const { loadDynamics } = await import('/screen/games/sky-combat/fdm/engine.mjs');
  await loadDynamics();
  const flight = await import('/screen/games/sky-combat/flight.mjs');
  const { createTerrain } = await import('/screen/games/sky-combat/valley.mjs');
  return measure(flight, createTerrain().heightAt);
}
