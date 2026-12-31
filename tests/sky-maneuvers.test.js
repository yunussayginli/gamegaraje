const assert = require('node:assert/strict');

async function run() {
  const { Flight, step } = await import('../public/screen/games/sky-combat/flight.mjs');
  const { Deathmatch } = await import('../public/screen/games/sky-combat/deathmatch.mjs');
  const neutral = { roll: 0, pitch: 0, throttle: .62, boost: 0 };
  const flat = () => 0;
  const deg = 180/Math.PI;
  const f = new Flight(0), s = f.state;
  function reset(speed = 111) {
    f.relocate({ speed });
    f.manual = true;
  }
  function fly(input, ticks) {
    for (let i = 0; i < ticks; i++) {
      if (!(i%9)) assert(f.input(input));
      assert(!f.update(i*step, flat, true));
    }
  }

  try {
    for (const sign of [-1, 1]) {
      reset();
      const turn = { ...neutral, roll: sign };
      // Aynı 111 m/sn başlangıçta 90° dönüş 4 sn, 180° dönüş 8 sn içinde.
      fly(turn, 180);
      assert(s.bank*sign*deg > 75 && -s.yaw*sign*deg > 65);
      assert(s.speed < 111 && s.speed > 95 && Math.abs(s.y-1360) < 6);
      fly(turn, 60);
      assert(-s.yaw*sign*deg > 90);
      fly(turn, 240);
      assert(-s.yaw*sign*deg > 180 && !f.stalled);

      // Tam yatıştan bir saniye içinde karşı yöne en az 60° yatış.
      reset();
      fly(turn, 180);
      for (let reversal = 0; reversal < 4; reversal++) {
        turn.roll *= -1;
        fly(turn, 60);
        assert(s.bank*turn.roll*deg > 60);
        assert(!f.stalled && Math.abs(s.y-1360) < 12);
        fly(turn, 30);
      }
      fly(neutral, 120);
      assert(Math.abs(s.bank)*deg < 2);

      for (const speed of [70, 111, 175]) {
        reset(speed);
        let angle = 0, inverted = false;
        const held = { ...neutral, tonneau: sign };
        for (let i = 0; i < 270; i++) {
          if (!(i%9)) assert(f.input(held));
          const before = s.bank;
          assert(!f.update(i*step, flat, true));
          const delta = s.bank-before;
          angle += Math.atan2(Math.sin(delta), Math.cos(delta));
          if (Math.abs(s.bank) > 3) inverted = true;
          assert(Math.abs(angle)*deg < 370 && Math.abs(s.y-1360) < 30);
        }
        assert(inverted && Math.abs(angle*sign*deg-360) < 2);
        assert(!f.controls.remaining && Math.abs(s.bank)*deg < 2);
      }
    }
    reset(60);
    fly({ ...neutral, tonneau: 1 }, 12);
    assert(!f.controls.remaining && f.notice.includes('252'));
    reset();
    assert(!f.input({ ...neutral, tonneau: 7 }));
    assert(!f.input({ ...neutral, tonneau: -1, age: .7 }));
    assert(!f.controls.remaining);
    fly({ ...neutral, tonneau: 1 }, 12);
    assert(f.controls.remaining);
    f.neutral();
    assert(!f.controls.remaining);
    fly({ ...neutral, tonneau: -1 }, 12);
    reset();
    assert(!f.controls.remaining && Math.abs(s.bank) < .001);

    // Sekiz pilot bağımsız. Eski can ve elenmiş pilot manevra başlatamaz.
    const match = new Deathmatch(flat, () => {}, { countdown: step, shield: 0, respawn: .1 });
    const pilots = Array.from({ length: 8 }, (_, slot) => ({
      slot, id: slot+1, connected: true, flight: new Flight(slot), name: { textContent: 'Pilot '+slot },
    }));
    try {
      match.sync(pilots);
      match.tick(step);
      for (const p of pilots) {
        assert(!match.input(p, { ...neutral, life: p.life-1, tonneau: 1 }));
        assert(!p.flight.controls.remaining);
        assert(match.input(p, { ...neutral, life: p.life, tonneau: p.slot%2 ? -1 : 1 }));
      }
      for (let i = 1; i <= 24; i++) match.tick(i*step);
      for (const p of pilots) assert(p.flight.state.bank*(p.slot%2 ? -1 : 1) > .9);
      const first = pilots[0], life = first.life;
      match.damage(first, null, 'terrain');
      assert(!first.hp && !first.flight.controls.remaining);
      assert(!match.input(first, { ...neutral, life, tonneau: -1 }));
      for (let i = 25; i <= 35; i++) match.tick(i*step);
      assert(first.life > life && !first.flight.controls.remaining);
      assert(!match.input(first, { ...neutral, life, tonneau: 1 }));
    } finally {
      for (const p of pilots) p.flight.dispose();
    }
  } finally {
    f.dispose();
  }
  console.log('OK sky-maneuvers.test');
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
