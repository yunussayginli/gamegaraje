import { createRuntime, createAircraft } from './runtime.mjs';

// Bir adım, filonun tamamı için 1/60 s. Ölçümde telemetri veya mesajlaşma yok.
export function benchmark(module) {
  const rows = [];
  for (const count of [1, 2, 4, 8]) {
    const planes = [];
    const times = new Float64Array(1200);
    const step = () => {
      for (let i = 0; i < count; i++) planes[i].step();
    };
    const before = module.allocatedBytes();
    try {
      const start = performance.now();
      for (let i = 0; i < count; i++) planes.push(createAircraft(module));
      const initMs = performance.now() - start;
      for (let i = 0; i < 180; i++) step();
      for (let i = 0; i < times.length; i++) {
        const t = performance.now();
        step();
        times[i] = performance.now() - t;
      }
      for (const plane of planes) {
        if (Math.abs(plane.read()['simulation/sim-time-sec'] - 23) > 1e-9) {
          throw new Error('Beklenmeyen simülasyon süresi');
        }
      }
      times.sort();
      rows.push({
        count, initMs, meanMs: times.reduce((a, b) => a + b, 0) / times.length,
        p95Ms: times[Math.ceil(times.length * 0.95) - 1],
        extraBytes: module.allocatedBytes() - before,
        heapBytes: module.heapBytes()
      });
    } finally {
      for (const plane of planes) plane.destroy();
    }
    rows.at(-1).remainingBytes = module.allocatedBytes() - before;
  }
  return rows;
}

if (typeof process !== 'undefined' && process.versions?.node) {
  const start = performance.now();
  const module = await createRuntime();
  const loadMs = performance.now() - start;
  createAircraft(module).destroy();
  console.log(JSON.stringify({ node: process.version, loadMs, rows: benchmark(module) }, null, 2));
}
