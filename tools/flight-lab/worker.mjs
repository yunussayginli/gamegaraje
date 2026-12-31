import { Dynamics, loadDynamics, step } from '/screen/games/sky-combat/fdm/engine.mjs';
import { assist, beginRoll } from '/screen/games/sky-combat/fdm/assist.mjs';

await loadDynamics();
const jet = new Dynamics(), surfaces = {};
let time = 0, pending = 0, stopped = false;

onmessage = ({ data }) => {
  if (data.close) {
    jet.dispose();
    close();
    return;
  }
  const start = performance.now();
  if (data.reset) {
    jet.reset();
    surfaces.remaining = 0;
    time = pending = 0;
    stopped = false;
  } else if (data.tonneau && !stopped) {
    beginRoll(jet.state, data.tonneau, surfaces);
  }
  pending += Math.min(.2, data.dt);
  let ticks = 0;
  while (!stopped && pending >= step) {
    jet.advance(assist(jet.state, data.pilot, surfaces));
    pending -= step;
    time += step;
    ticks++;
    stopped = jet.state.y <= 5;
  }
  postMessage({ state: jet.state, stopped, ticks, time, cost: performance.now() - start });
};
postMessage({ ready: true });
