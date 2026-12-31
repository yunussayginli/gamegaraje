const assert = require('node:assert/strict');

async function main() {
  const { Deathmatch } = await import('../public/screen/games/sky-combat/deathmatch.mjs');
  const { Flight, step } = await import('../public/screen/games/sky-combat/flight.mjs');
  const { createTerrain } = await import('../public/screen/games/sky-combat/valley.mjs');
  const terrain = createTerrain().heightAt;

  function game(config = {}, n = 2, ground = () => 0) {
    const events = [];
    const m = new Deathmatch(ground, (kind) => events.push(kind), { countdown: step, shield: 0, ...config });
    const players = Array.from({ length: n }, (_, i) => ({
      slot: i, id: i + 1, name: { textContent: 'Pilot' + i }, flight: new Flight(i), connected: true,
    }));
    m.sync(players);
    let clock = 0;
    const tick = (count = 1) => { for (let i = 0; i < count; i++) m.tick(++clock * step); };
    const input = (p, keys, data) => m.input(p, { life: p.life, keys, roll: 0, pitch: 0,
      boost: 0, throttle: 0.62, ...data });
    if (n > 1) {
      assert.equal(m.phase, 'countdown');
      assert(!input(players[0], 1));
      tick();
      assert.equal(m.phase, 'active');
    }
    return { m, players, events, tick, input, a: players[0], b: players[1] };
  }

  for (const n of [2, 4, 6, 8]) {
    const { m, players, tick, input } = game({ shield: 2 }, n, terrain);
    tick(119);
    for (const p of players) {
      assert.equal(p.hp, 100);
      assert(p.shield > 0);
      const { x, y, z } = p.flight.state;
      assert(y > terrain(x, z) + 300);
      assert(input(p, 1));
    }
    tick(3);
    assert(players.every((p) => p.target && p.target !== p && p.heat > 0));
    assert.equal(m.results, null);
  }
  {
    const { m, a, b, tick, input, events } = game({ respawn: 0.5, shield: 0.1 });
    assert(!input(a, 16));
    assert(!input(a, 1, { age: 0.8 }));
    assert(input(a, 1, { damage: 10000, kills: 37, ammo: 50 }));
    tick(3);
    assert.equal(b.hp, 100);
    tick(5);
    assert.equal(b.hp, 90);
    assert.equal(a.kills, 0);
    assert.equal(a.ammo, 3);
    for (let i = 0; i < 6; i++) { input(a, 1); tick(12); }
    assert.equal(b.hp, 0);
    assert.equal(a.kills, 1);
    assert.equal(b.deaths, 1);
    assert.equal(events.filter((e) => e === 'destroy').length, 1);
    m.damage(b, a, 'impact');
    assert.equal(a.kills, 1);
    const life = b.life;
    assert(!input(b, 1));
    tick(23);
    assert.equal(b.hp, 100);
    assert.equal(b.life, life + 1);
    assert(!input(b, 1, { life }));
    assert(!b.keys && b.shield && b.ammo === 3 && !b.heat);
    m.damage(b, a, 'fire');
    assert.equal(b.hp, 100);
    m.damage(a, a, 'fire');
    m.damage(a, { connected: true }, 'fire');
    m.damage(a, b, 'forged');
    assert.equal(a.hp, 100);
  }
  {
    const { a, b, tick, input, events } = game({ reach: 1 });
    input(a, 1, { age: 0.6 });
    tick(50);
    assert.equal(events.filter((e) => e === 'fire').length, 1);
    assert.equal(a.keys, 0);
    for (let i = 0; i < 10; i++) { input(a, 1); tick(12); }
    assert(a.jam && a.heat <= 100);
    assert.equal(b.hp, 100);
    input(a, 0);
    tick(180);
    assert(!a.heat && !a.jam);
  }
  {
    const { a, b, m, tick, input, events } = game({ refill: 3 });
    input(a, 2);
    tick();
    assert.equal(a.ammo, 3);
    input(a, 0);
    tick(72);
    assert(a.target === b && a.lock === 1);
    input(a, 2);
    tick();
    assert(b.incoming && a.ammo === 2 && a.launch > 0);
    input(a, 0);
    tick();
    input(a, 2);
    tick(150);
    assert.equal(b.hp, 42);
    assert.equal(events.filter((e) => e === 'impact').length, 1);
    assert.equal(a.ammo, 2);
    assert(!m.shots.some((s) => s.active));
    tick(40);
    assert.equal(a.ammo, 3);
  }
  {
    const { a, b, m, tick, input } = game({ flareRefill: 2 });
    tick(72);
    input(a, 2);
    tick();
    input(b, 4);
    tick();
    assert.equal(b.charges, 1);
    assert(!b.incoming && !m.shots.some((s) => s.active));
    input(b, 0);
    tick();
    input(b, 4);
    tick(80);
    assert.equal(b.charges, 1);
    assert.equal(b.hp, 100);
    tick(45);
    assert.equal(b.charges, 2);
  }
  for (const reason of ['left', 'expired', 'destroyed']) {
    const { a, b, m, tick, input, players } = game({ life: 0.25 });
    tick(72);
    input(a, 2);
    tick();
    if (reason === 'left') {
      b.connected = false;
      m.sync(players);
      assert(!a.target && !a.lock);
      assert(!input(b, 1));
      b.connected = true;
      m.sync(players);
      assert.equal(b.life, 1);
    } else if (reason === 'destroyed') m.damage(b, null, 'terrain');
    tick(20);
    assert(!m.shots.some((s) => s.active));
    assert.equal(a.kills, 0);
  }
  {
    const { m, players, a, tick, input } = game({}, 4);
    tick();
    const initial = a.target;
    input(a, 8);
    tick();
    assert(a.target !== initial && a.target !== a);
    m.sync(players.filter((p) => p !== a.target));
    assert.equal(a.target, null);
    a.flight.relocate({ y: 2 });
    tick();
    assert.equal(a.deaths, 1);
    assert.equal(a.kills, 0);
  }
  {
    const { a, b, m, input, tick } = game({ limit: 1, damage: 100 });
    input(a, 1);
    tick();
    const result = m.results;
    assert.equal(result[0].id, a.id);
    assert.equal(result[0].score, 1);
    assert.equal(result[1].deaths, 1);
    assert.equal(result[0].ratio, '1.00');
    assert(!input(b, 1));
    m.damage(a, b, 'impact');
    tick(100);
    assert.equal(a.hp, 100);
    assert.equal(m.results, result);
    const replay = game({ duration: 1 });
    replay.tick(59);
    assert.equal(replay.m.results, null);
    replay.tick();
    assert.deepEqual(replay.m.results.map((r) => r.rank), [1, 1]);
    assert(replay.m.results[0].label.includes('Berabere'));
  }
  {
    const { m, a, b, input, tick } = game({ limit: 1, damage: 100 });
    input(a, 1);
    input(b, 1);
    tick();
    assert.deepEqual(m.results.map((p) => [p.rank, p.score, p.deaths]), [[1, 1, 1], [1, 1, 1]]);
  }
  {
    const { m, a, b, tick, input } = game({ shield: 2 }, 8, terrain);
    for (let i = 0; i < 180 * 60; i++) {
      if (i % 10 === 0) {
        input(a, i < 250 ? 1 : 0);
        input(b, 0, { roll: 0.42 });
      }
      tick();
      for (const p of m.pilots) {
        assert(Number.isFinite(p.flight.state.y));
        assert(p.hp >= 0 && p.hp <= m.r.health);
        assert(p.ammo >= 0 && p.ammo <= m.r.missiles);
      }
    }
    assert.equal(m.phase, 'ended');
    assert.equal(m.results.length, 8);
    assert(!m.shots.some((s) => s.active));
    assert.equal(m.results[0].score, 1);
  }
  console.log('OK sky-deathmatch.test');
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
