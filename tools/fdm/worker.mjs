import { createRuntime, createAircraft } from './runtime.mjs';
import { benchmark } from './bench.mjs';

let module, aircraft, timer, previous, loadMs;
let elapsed = 0;
let steps = 0;
let workMs = 0;

function notify(status, extra = {}) {
  postMessage({
    status, loadMs, state: aircraft.read(),
    stepMs: steps ? workMs / steps : null, ...extra
  });
  steps = workMs = 0;
}

function pause() {
  clearInterval(timer);
  timer = null;
}

function fail(error) {
  pause();
  aircraft?.destroy();
  aircraft = null;
  postMessage({ error: error.message || String(error) });
}

function tick() {
  try {
    const now = performance.now();
    elapsed += Math.min(now - previous, 100);
    previous = now;
    const start = performance.now();
    while (elapsed >= 1000 / 60) {
      aircraft.step();
      elapsed -= 1000 / 60;
      steps++;
    }
    workMs += performance.now() - start;
    if (steps >= 12) notify('running');
  } catch (error) {
    fail(error);
  }
}

onmessage = async ({ data }) => {
  try {
    switch (data.action) {
      case 'init': {
        const start = performance.now();
        module = await createRuntime();
        loadMs = performance.now() - start;
        aircraft = createAircraft(module);
        notify('ready');
        break;
      }
      case 'start':
        if (timer) return;
        previous = performance.now();
        timer = setInterval(tick, 1000 / 60);
        notify('running');
        break;
      case 'stop':
        pause();
        notify('paused');
        break;
      case 'input':
        aircraft.input(...data.values);
        break;
      case 'reset':
      case 'bench': {
        pause();
        elapsed = steps = workMs = 0;
        let rows;
        if (data.action === 'bench') {
          aircraft.destroy();
          rows = benchmark(module);
          aircraft = createAircraft(module);
        } else {
          aircraft.reset();
        }
        notify('ready', { rows });
        break;
      }
      case 'close':
        pause();
        aircraft?.destroy();
        close();
        break;
    }
  } catch (error) {
    fail(error);
  }
};
