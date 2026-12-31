const assert = require('node:assert/strict');
require('../public/controller/sensors.js');

const neutral = { roll: 0, pitch: 0, throttle: 0.62, boost: 0 };
const flat = () => 0;

async function main() {
  const { FlightClock, Flight, step } = await import('../public/screen/games/sky-combat/flight.mjs');
  const { createTerrain } = await import('../public/screen/games/sky-combat/valley.mjs');

  function simulate(hz) {
    const flight = new Flight(0);
    const clock = new FlightClock();
    let ticks = 0;
    for (let frame = 0; frame < hz * 8; frame++) {
      const t = frame / hz;
      if (frame % (hz / 30) === 0) {
        flight.input({ roll: t < 2 ? 0.7 : -0.15, pitch: t < 3 ? 0.25 : -0.35,
          throttle: t < 4 ? 0.8 : 0.45, boost: t >= 1 && t < 2 ? 1 : 0 });
      }
      const alpha = clock.advance(1 / hz, (time) => {
        flight.update(time, flat);
        ticks++;
      });
      assert(alpha >= 0 && alpha < 1);
    }
    assert.equal(ticks, 480);
    assert(flight.manual && !flight.resets);
    return flight.state;
  }
  const reference = simulate(60);
  assert.deepEqual(simulate(30), reference);
  assert.deepEqual(simulate(120), reference);

  function fly(patch, seconds = 2, height = flat) {
    const flight = new Flight(0);
    const input = { ...neutral, ...patch };
    for (let i = 1; i <= seconds * 60; i++) {
      if (i % 2) flight.input(input);
      flight.update(i * step, height);
      if (flight.resets) break;
    }
    return flight;
  }

  const turn = fly({ roll: 1 }), opposite = fly({ roll: -1 });
  assert(turn.state.bank > 0 && opposite.state.bank < 0);
  assert(turn.state.yaw < opposite.state.yaw);
  const climb = fly({ pitch: 0.7 }), dive = fly({ pitch: -0.7 });
  assert(climb.state.y > dive.state.y && climb.state.speed < dive.state.speed);
  assert(fly({ throttle: 1 }).state.speed > fly({ throttle: 0 }).state.speed);
  assert(fly({ boost: 1 }).state.speed > fly({ throttle: 1 }).state.speed);

  const short = new Flight(0);
  short.input({ ...neutral, boost: 1 });
  short.input(neutral);
  short.update(step, flat);
  assert(short.manual && short.state.thrust > 928*4.4483);
  const slow = fly({ throttle: 0 }, 12);
  assert(!slow.stalled && slow.state.speed < 100);
  slow.relocate({ speed: 45, alpha: .3 });
  slow.update(12, flat);
  assert(slow.stalled);
  for (let i = 1; i <= 360; i++) {
    slow.input({ ...neutral, throttle: 1 });
    slow.update(12 + i * step, flat);
  }
  assert(!slow.stalled && slow.state.speed > 55 && slow.state.alpha < .15);

  const { heightAt } = createTerrain();
  const solo = new Flight(0);
  for (let i = 1; i <= 180*60; i++) solo.update(i*step, heightAt);
  assert(!solo.manual && !solo.resets);
  assert(Math.abs(solo.dynamics.exec.GetSimTime() - 180) < 1e-8);
  solo.dispose();
  const contact = fly({ pitch: -1 }, 22, heightAt);
  assert.equal(contact.resets, 1);
  assert(!contact.manual && contact.notice.includes('Temas'));
  assert(contact.state.y > heightAt(contact.state.x, contact.state.z) + 100);
  assert.deepEqual(contact.state, contact.previous);
  const invalid = new Flight(0);
  invalid.input({ ...neutral, pitch: Infinity, boost: 1 });
  invalid.input({ ...neutral, throttle: '1' });
  assert(!invalid.manual);
  invalid.input({ ...neutral, roll: -40, throttle: 5 });
  assert.equal(invalid.roll, -1);
  assert.equal(invalid.throttle, 1);
  for (let i = 1; i <= 45; i++) invalid.update(i * step, flat);
  assert.equal(invalid.roll, 0);
  assert.equal(invalid.throttle, neutral.throttle);

  const delayed = new Flight(1);
  for (const age of [NaN, -1, 0.65, 1]) {
    assert.equal(delayed.input({ ...neutral, roll: 1, age }), false);
  }
  assert(!delayed.manual);
  assert(delayed.input({ ...neutral, roll: 1, boost: 1, age: 0.62 }));
  delayed.update(step, flat);
  assert.equal(delayed.roll, 1);
  delayed.update(2 * step, flat);
  assert.equal(delayed.roll, 0);
  assert(!delayed.boost && !delayed.boostPulse);

  const tilt = global.GGSensors.createFlightTilt();
  global.screen = { orientation: { angle: 90 } };
  assert(!tilt.accept({ beta: null, gamma: 18 }));
  tilt.accept({ beta: 0, gamma: -21 });
  for (let i = 0; i < 8; i++) tilt.accept({ beta: 28, gamma: -40 });
  const axes = tilt.read();
  assert(axes.roll > 0.6 && axes.pitch > 0.25);
  tilt.calibrate();
  assert.equal(Math.abs(tilt.read().roll) + Math.abs(tilt.read().pitch), 0);
  global.screen.orientation.angle = 270;
  assert.equal(tilt.accept({ beta: 50, gamma: 30 }, 1000), false);
  tilt.accept({ beta: 0, gamma: 21 }, 1300);
  assert.equal(Math.abs(tilt.read().pitch), 0);
  for (let i = 0; i < 8; i++) tilt.accept({ beta: -28, gamma: 40 }, 1400);
  assert.deepEqual(tilt.read(), axes);
  console.log('OK sky-flight.test');
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
