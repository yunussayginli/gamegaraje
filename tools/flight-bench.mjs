import { cpus } from 'node:os';
import * as flight from '../public/screen/games/sky-combat/flight.mjs';
import { createTerrain } from '../public/screen/games/sky-combat/valley.mjs';
import { measure } from './flight-lab/bench.mjs';

const mib = (bytes) => Math.round(bytes / 1048576 * 10) / 10;
function stats() {
  global.gc?.();
  const { external, rss, heapUsed } = process.memoryUsage();
  return { external: mib(external), rss: mib(rss), heap: mib(heapUsed) };
}

const { heightAt } = createTerrain();
console.log(process.version, cpus()[0].model, 'MiB', stats());
const { results, cleanup } = measure(flight, heightAt, stats, 20);
for (const sample of results) console.log(JSON.stringify(sample));
for (const sample of cleanup) console.log('Temizlik sonrası MiB', sample);
