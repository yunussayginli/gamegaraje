// Node simülasyon testi — Bomba Paslama ve Bomba Yakartop (tarayıcısız)
const assert = require('node:assert/strict');
const path = require('node:path');

async function run() {
  const { ARENA, OBSTACLES, SPAWNS, resolveCircleArena, raycastArena } =
    await import('../public/screen/games/bomb-arena/arena-data.mjs');
  const { BombArenaSim, FIXED_DT } =
    await import('../public/screen/games/bomb-arena/sim.mjs');

  // 1. Arena verisi: doğuş noktaları duvar ve engellerin dışında olmalı.
  assert.equal(SPAWNS.length, 8);
  for (const sp of SPAWNS) {
    const probe = { x: sp.x, z: sp.z };
    const res = resolveCircleArena(probe, 0.72);
    assert.equal(res.hit, false, `Doğuş noktası (${sp.x}, ${sp.z}) engelle çakışmamalı`);
  }
  const ray = raycastArena(0, 0, 1, 0, 30, 0.48);
  assert.equal(ray.hit, true);
  assert(ray.x <= ARENA.halfW, 'Işın arena sınırını aşmamalı');
  assert.equal(OBSTACLES.length, 6);

  // 2. Kayıt kontrolü (YZ yok, minPlayers = 2, maxPlayers = 8, gamepad düzeni).
  global.window = global;
  require(path.join(__dirname, '../public/screen/games/registry.js'));
  require(path.join(__dirname, '../public/screen/games/bomb-arena/session.js'));
  const passDef = window.GG.games.find((g) => g.id === 'bomb-pass');
  const dodgeDef = window.GG.games.find((g) => g.id === 'bomb-dodge');
  assert(passDef && dodgeDef, 'bomb-pass ve bomb-dodge kayıtlı olmalı');
  assert.equal(passDef.minPlayers, 2);
  assert.equal(passDef.maxPlayers, 8);
  assert.equal(passDef.controller, 'gamepad');
  assert.equal(dodgeDef.minPlayers, 2);
  assert.equal(dodgeDef.maxPlayers, 8);
  assert.equal(dodgeDef.controller, 'gamepad');

  // Küçük resim çizimleri hatasız çalışmalı.
  const noopCtx = new Proxy({}, { get: () => () => {} });
  passDef.drawThumbnail(noopCtx, 240, 135);
  dodgeDef.drawThumbnail(noopCtx, 240, 135);

  // 3. Tek oyuncuyla başlanmamalı (YZ bot oluşturulmamalı).
  const soloSim = new BombArenaSim({ mode: 'pass', seed: 42 });
  soloSim.addPlayer({ id: 1, name: 'Tek', color: '#ff4d4d' });
  assert.equal(soloSim.start(), false, 'Tek oyuncuyla maç başlamamalı (YZ yok)');
  assert.equal(soloSim.players.size, 1);

  // 4. BOMBA PASLAMA: temasla pas, geri pas koruması, patlama/eleme ve son 1 kazanan.
  const pass = new BombArenaSim({
    mode: 'pass',
    seed: 101,
    rules: { countdownSec: 0.1, roundPauseSec: 0.1, matchEndSec: 0.1 },
  });
  pass.addPlayer({ id: 1, name: 'Ayşe', color: '#ff4d4d' });
  pass.addPlayer({ id: 2, name: 'Mehmet', color: '#3da5ff' });
  pass.addPlayer({ id: 3, name: 'Deniz', color: '#ffd23d' });
  assert.equal(pass.start(), true);

  // Geri sayımı geçir
  for (let i = 0; i < 12; i++) pass.step(FIXED_DT);
  assert.equal(pass.phase, 'active');

  const firstCarrier = pass.players.get(pass.bomb.carrierId);
  const other = pass.alivePlayers().find((p) => p.id !== firstCarrier.id);

  // Ebe ve diğer oyuncuyu yan yana getirip temasla pası doğrula
  firstCarrier.x = 0; firstCarrier.z = 0;
  other.x = 1.2; other.z = 0;
  pass.bomb.timer = 1.0; // son saniye adaleti testi (< 2.5 sn -> 2.5 sn)
  const passEvents = pass.step(FIXED_DT);
  assert(passEvents.some((e) => e.type === 'pass' && e.from === firstCarrier.id && e.to === other.id));
  assert.equal(pass.bomb.carrierId, other.id);
  assert(pass.bomb.timer >= 2.4, 'Son saniye adaleti süreyi en az 2.5 sn yapmalı');

  // Geri pas koruması: hemen sonraki adımda geri dönmemeli
  const lockEvents = pass.step(FIXED_DT);
  assert(!lockEvents.some((e) => e.type === 'pass'), 'passLock sırasında anında geri pas olmamalı');

  // Duraklatma sırasında süre ilerlememeli
  const frozenTimer = pass.bomb.timer;
  pass.pause();
  pass.step(0.05);
  assert.equal(pass.bomb.timer, frozenTimer);
  pass.resume();

  // Süreyi sıfıra getirip 1. elemeyi ve 2. tura geçişi doğrula
  pass.bomb.timer = 0.02;
  let exploded = [];
  for (let i = 0; i < 6; i++) exploded.push(...pass.step(FIXED_DT));
  assert(exploded.some((e) => e.type === 'explode' && e.id === other.id));
  assert.equal(other.alive, false);
  assert.equal(pass.alivePlayers().length, 2);
  assert.equal(pass.phase, 'roundEnd');

  // Yeni tura geçiş ve 2. eleme -> son 1 kişi kalınca maç bitmeli
  for (let i = 0; i < 30; i++) pass.step(FIXED_DT);
  assert.equal(pass.phase, 'active');
  const secondVictimId = pass.bomb.carrierId;
  pass.bomb.timer = 0.02;
  let endEvents = [];
  for (let i = 0; i < 20; i++) endEvents.push(...pass.step(FIXED_DT));
  assert.equal(pass.phase, 'finished');
  assert.equal(pass.alivePlayers().length, 1);
  assert.notEqual(pass.winnerId, secondVictimId);
  const resultsEv = endEvents.find((e) => e.type === 'match-results');
  assert(resultsEv && resultsEv.results.length === 3);
  assert.equal(resultsEv.results[0].id, pass.winnerId);
  assert.equal(resultsEv.results[0].rank, 1);
  assert.equal(resultsEv.results[1].id, secondVictimId);
  assert.equal(resultsEv.results[2].id, other.id);

  // 5. BOMBA YAKARTOP: nişan+fırlatma, rakibe isabet, ıskalayınca yerden alma, B ile 2 sn geri çağırma.
  const dodge = new BombArenaSim({
    mode: 'dodge',
    seed: 202,
    rules: { countdownSec: 0.1, roundPauseSec: 0.1, matchEndSec: 0.1 },
  });
  dodge.addPlayer({ id: 1, name: 'Ece', color: '#ff4d4d' });
  dodge.addPlayer({ id: 2, name: 'Kerem', color: '#3da5ff' });
  dodge.addPlayer({ id: 3, name: 'Selin', color: '#4dff88' });
  assert.equal(dodge.start(), true);
  for (let i = 0; i < 12; i++) dodge.step(FIXED_DT);
  assert.equal(dodge.phase, 'active');

  // 5a) Yakartop'ta temasla pas OLMAMALI (yalnızca fırlatma)
  let carrier = dodge.players.get(dodge.bomb.carrierId);
  let target = dodge.alivePlayers().find((p) => p.id !== carrier.id);
  const third = dodge.alivePlayers().find((p) => p.id !== carrier.id && p.id !== target.id);
  carrier.x = -3; carrier.z = 0;
  target.x = -2.2; target.z = 0;
  third.x = 10; third.z = 8;
  const noContact = dodge.step(FIXED_DT);
  assert(!noContact.some((e) => e.type === 'pass'), 'Yakartopta temasla pas olmamalı');
  assert.equal(dodge.bomb.carrierId, carrier.id);

  // 5b) Nişan alıp fırlatma -> rakibe çarpınca yeni ebe olur
  carrier.x = -4; carrier.z = 0;
  target.x = 2; target.z = 0;
  dodge.setInput(carrier.id, { x: 1, y: 0 });
  dodge.onAction(carrier.id, { type: 'button', button: 'a', pressed: true });
  assert.equal(dodge.bomb.state, 'flying');
  let hitEv = null;
  for (let i = 0; i < 60 && !hitEv; i++) {
    const evs = dodge.step(FIXED_DT);
    hitEv = evs.find((e) => e.type === 'pass' && e.byThrow);
  }
  assert(hitEv, 'Fırlatılan top rakibe çarpmalı');
  assert.equal(hitEv.to, target.id);
  assert.equal(dodge.bomb.carrierId, target.id);
  assert.equal(dodge.bomb.state, 'held');

  // 5c) Iskalayınca top yerde durur (loose) -> ebe topa koşup yerden alabilir
  carrier = dodge.players.get(dodge.bomb.carrierId);
  dodge.bomb.throwLock = 0;
  dodge.bomb.timer = 15;
  carrier.x = 0; carrier.z = 0;
  for (const p of dodge.alivePlayers()) {
    if (p.id !== carrier.id) { p.x = -12; p.z = -8; }
  }
  dodge.setInput(carrier.id, { x: 1, y: 0 });
  dodge.setInput(carrier.id, { x: 0, y: 0 }); // nişan +X kaldı, ebe duruyor
  carrier.aimX = 1; carrier.aimZ = 0;
  dodge.onAction(carrier.id, { type: 'button', button: 'a', pressed: true });
  assert.equal(dodge.bomb.state, 'flying');

  for (let i = 0; i < 180 && dodge.bomb.state === 'flying'; i++) {
    dodge.step(FIXED_DT);
  }
  assert.equal(dodge.bomb.state, 'loose', 'Iskalanan top yerde durmalı');
  // Ebe topun yanına gidince otomatik yerden alır
  carrier.x = dodge.bomb.x - 0.5;
  carrier.z = dodge.bomb.z;
  const pickEvs = dodge.step(FIXED_DT);
  assert(pickEvs.some((e) => e.type === 'pickup' && e.id === carrier.id));
  assert.equal(dodge.bomb.state, 'held');

  // 5d) Iskalayınca B tuşuna basıp 2 sn bekleyerek topu geri çağırma
  dodge.bomb.throwLock = 0;
  dodge.bomb.timer = 15;
  carrier.x = -5; carrier.z = 0;
  carrier.aimX = 1; carrier.aimZ = 0;
  dodge.onAction(carrier.id, { type: 'button', button: 'a', pressed: true });
  for (let i = 0; i < 180 && dodge.bomb.state === 'flying'; i++) {
    dodge.step(FIXED_DT);
  }
  assert.equal(dodge.bomb.state, 'loose');

  // B tuşuna bas -> 2.0 sn geri çağırma başlar
  dodge.onAction(carrier.id, { type: 'button', button: 'b', pressed: true });
  assert.equal(dodge.bomb.state, 'recalling');
  assert(Math.abs(dodge.bomb.recallLeft - 2.0) < 1e-6);

  // 1 saniye sonra hâlâ recalling olmalı ve bomba sayacı da azalmış olmalı
  const timerBeforeRecall = dodge.bomb.timer;
  for (let i = 0; i < 60; i++) dodge.step(FIXED_DT);
  assert.equal(dodge.bomb.state, 'recalling');
  assert(dodge.bomb.recallLeft > 0.85 && dodge.bomb.recallLeft < 1.15);
  assert(dodge.bomb.timer < timerBeforeRecall - 0.9, 'Geri çağırma sırasında bomba sayacı işlemeli');

  // Kalan ~1 sn + uçuş dönüşü (0.35 sn) bitince top eline dönmeli
  let recallDone = false;
  for (let i = 0; i < 100 && !recallDone; i++) {
    const evs = dodge.step(FIXED_DT);
    if (evs.some((e) => e.type === 'recall-done' && e.id === carrier.id)) recallDone = true;
  }
  assert.equal(recallDone, true, '2 sn bekleyiş sonunda top ebenin eline dönmeli');
  assert.equal(dodge.bomb.state, 'held');

  // 5e) Top yerdeyken süre dolarsa son ebe patlar ve elenir
  dodge.bomb.throwLock = 0;
  dodge.bomb.state = 'loose';
  dodge.bomb.x = 8; dodge.bomb.z = 4;
  dodge.bomb.timer = 0.02;
  const looseExplode = [];
  for (let i = 0; i < 5; i++) looseExplode.push(...dodge.step(FIXED_DT));
  assert(looseExplode.some((e) => e.type === 'explode' && e.id === carrier.id));
  assert.equal(carrier.alive, false);

  // 5f) Ebe oyundan çıkarsa bomba hayatta kalan diğerine devredilir / tek kişi kalırsa maç biter
  for (let i = 0; i < 30; i++) dodge.step(FIXED_DT);
  assert.equal(dodge.phase, 'active');
  const leavingId = dodge.bomb.carrierId;
  dodge.removePlayer(leavingId);
  assert.equal(dodge.phase, 'finished', 'Çıkış sonrası 1 kişi kalınca maç bitmeli');
  assert.equal(dodge.alivePlayers().length, 1);

  console.log('OK sim-bomb-arena');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
