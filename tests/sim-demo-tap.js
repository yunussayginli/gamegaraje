// Node simülasyon testi — Hızlı Parmak (demo-tap, tarayıcısız)
const assert = require('assert');
const path = require('path');

function makeFakeCtx() {
  return {
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    font: '',
    textAlign: 'left',
    textBaseline: 'alphabetic',
    globalAlpha: 1,
    save() {},
    restore() {},
    setTransform() {},
    beginPath() {},
    arc() {},
    roundRect() {},
    fill() {},
    fillRect() {},
    fillText() {},
  };
}

function makeFakeCanvas(w = 1280, h = 720) {
  const ctx = makeFakeCtx();
  return { width: w, height: h, getContext: () => ctx };
}

global.window = global;
global.innerWidth = 1280;
global.innerHeight = 720;
global.addEventListener = () => {};
global.removeEventListener = () => {};
global.requestAnimationFrame = () => 1;
global.cancelAnimationFrame = () => {};

const scheduled = [];
const realSetTimeout = global.setTimeout;
const realClearTimeout = global.clearTimeout;
global.setTimeout = (fn, ms) => {
  const id = scheduled.length + 1;
  scheduled.push({ id, fn, ms, cleared: false });
  return id;
};
global.clearTimeout = (id) => {
  const item = scheduled.find((t) => t.id === id);
  if (item) item.cleared = true;
};

require(path.join(__dirname, '../public/screen/games/registry.js'));
require(path.join(__dirname, '../public/screen/games/demo-tap.js'));

const def = window.GG.games.find((g) => g.id === 'demo-tap');
assert(def, 'demo-tap oyunu GG.games içinde kayıtlı olmalı');
assert.strictEqual(def.controller, 'gamepad');
def.drawThumbnail(makeFakeCtx(), 240, 135);

const hudCalls = [];
let finishedResults = null;
const api = {
  sendTo() {},
  broadcast() {},
  setControllerHud(id, data) { hudCalls.push({ id, data }); },
  finished(results) { finishedResults = results; },
};

const game = def.create(makeFakeCanvas(), api, { duration: 10 });
game.addPlayer({ id: 1, name: 'Ayşe', color: '#ff4d4d' });
game.addPlayer({ id: 2, name: 'Mehmet', color: '#3da5ff' });
game.addPlayer({ id: 3, name: 'Deniz', color: '#ffd23d' });

assert(hudCalls.some((c) => c.data && c.data.labels && c.data.labels.a === 'BAS!'), 'Gamepad A etiketi gönderilmeli');

game.removePlayer(3);
assert.strictEqual(game.players.has(3), false);

game.start();

// Duraklatma sırasında basış sayılmamalı
game.pause();
game.onAction(1, { type: 'button', button: 'a', pressed: true });
assert.strictEqual(game.players.get(1).taps, 0);
game.resume();

// Kopuk oyuncunun basışı sayılmamalı
game.setConnected(2, false);
game.onAction(2, { type: 'button', button: 'a', pressed: true });
assert.strictEqual(game.players.get(2).taps, 0);
game.setConnected(2, true);

// Basışları gönder
for (let i = 0; i < 12; i++) game.onAction(1, { type: 'button', button: 'a', pressed: true });
for (let i = 0; i < 5; i++) game.onAction(2, { type: 'button', button: 'a', pressed: true });

// 10 saniyeyi ilerlet
for (let step = 0; step < 210 && game.phase !== 'done'; step++) {
  game.update(0.05);
  if (step % 20 === 0) game.render();
}

assert.strictEqual(game.phase, 'done', '10 sn sonunda oyun bitmeli');
for (const t of scheduled) {
  if (!t.cleared) t.fn();
}

assert(Array.isArray(finishedResults), 'api.finished çağrılmalı');
assert.strictEqual(finishedResults.length, 2);
assert.deepStrictEqual(
  finishedResults.map((r) => ({ id: r.id, rank: r.rank, score: r.score })),
  [
    { id: 1, rank: 1, score: 12 },
    { id: 2, rank: 2, score: 5 },
  ]
);

game.destroy();
global.setTimeout = realSetTimeout;
global.clearTimeout = realClearTimeout;
console.log('OK sim-demo-tap');
