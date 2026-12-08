// Node simülasyon testi — Araba Yarışı (tarayıcısız)
const assert = require('assert');
const path = require('path');

function makeFakeCtx() {
  return {
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    lineJoin: 'miter',
    lineCap: 'butt',
    font: '',
    textAlign: 'left',
    textBaseline: 'alphabetic',
    globalAlpha: 1,
    save() {},
    restore() {},
    translate() {},
    rotate() {},
    scale() {},
    setTransform() {},
    beginPath() {},
    closePath() {},
    moveTo() {},
    lineTo() {},
    arc() {},
    roundRect() {},
    fill() {},
    stroke() {},
    fillRect() {},
    strokeRect() {},
    fillText() {},
    strokeText() {},
    drawImage() {},
    setLineDash() {},
  };
}

function makeFakeCanvas(w = 1280, h = 720) {
  const ctx = makeFakeCtx();
  return { width: w, height: h, getContext: () => ctx };
}

// Tarayıcı ortamı taklidi
global.window = global;
global.innerWidth = 1280;
global.innerHeight = 720;
global.addEventListener = () => {};
global.removeEventListener = () => {};
global.requestAnimationFrame = () => 1;
global.cancelAnimationFrame = () => {};
global.Path2D = class Path2D {
  moveTo() {}
  lineTo() {}
  closePath() {}
};
global.document = { createElement: () => makeFakeCanvas(1600, 900) };

// Zamanlayıcıları deterministik ilerletmek için yakala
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
require(path.join(__dirname, '../public/screen/games/racing.js'));

const def = window.GG.games.find((g) => g.id === 'racing');
assert(def, 'racing oyunu GG.games içinde kayıtlı olmalı');
assert.strictEqual(def.controller, 'drive');
def.drawThumbnail(makeFakeCtx(), 240, 135);

const hudCalls = [];
let finishedResults = null;
const api = {
  sendTo() {},
  broadcast() {},
  setControllerHud(id, data) { hudCalls.push({ id, data }); },
  finished(results) { finishedResults = results; },
};

const canvas = makeFakeCanvas();
const game = def.create(canvas, api, { laps: 1 });
game.addPlayer({ id: 1, name: 'Ali', color: '#ff4d4d' });
game.addPlayer({ id: 2, name: 'Veli', color: '#3da5ff' });
game.addPlayer({ id: 3, name: 'Can', color: '#ffd23d' });

// Kalıcı ayrılma testi
game.removePlayer(3);
assert.strictEqual(game.cars.has(3), false, 'removePlayer(3) aracı silmeli');

// Duraklatma testi
game.start();
game.pause();
assert.strictEqual(game.paused, true);
game.resume();
assert.strictEqual(game.paused, false);

// Geçici kopma testi: 2 numaralı araç durmalı
game.setConnected(2, false);
assert.strictEqual(game.cars.get(2).connected, false);

const pts = game.track.pts;
function steerToward(car) {
  const target = pts[(car.idx + 10) % pts.length];
  const desired = Math.atan2(target.y - car.y, target.x - car.x);
  const diff = Math.atan2(Math.sin(desired - car.h), Math.cos(desired - car.h));
  return Math.max(-1, Math.min(1, diff * 2.2));
}

// Yarışı simüle et (geri sayım + 1 tur)
const car2Start = { x: game.cars.get(2).x, y: game.cars.get(2).y };
let disconnectedChecked = false;
for (let step = 0; step < 1200 && game.phase !== 'done'; step++) {
  const c1 = game.cars.get(1);
  game.onInput(1, { steer: steerToward(c1), gas: 1, brake: 0 });
  if (step === 120) {
    assert.strictEqual(game.cars.get(2).x, car2Start.x, 'Kopuk oyuncunun aracı hareket etmemeli');
    assert.strictEqual(game.cars.get(2).y, car2Start.y);
    disconnectedChecked = true;
    game.setConnected(2, true);
  }
  if (game.cars.get(2).connected) {
    game.onInput(2, { steer: steerToward(game.cars.get(2)), gas: 0.7, brake: 0 });
  }
  game.update(0.05);
  if (step % 20 === 0) game.render();
}

assert(disconnectedChecked, 'Kopuk oyuncu kontrolü çalışmalı');
assert.strictEqual(game.phase, 'done', 'Yarış bitiş fazına geçmeli');

// Bitiş zamanlayıcısını tetikle
for (const t of scheduled) {
  if (!t.cleared) t.fn();
}

assert(Array.isArray(finishedResults), 'api.finished sonuç dizisi ile çağrılmalı');
assert.strictEqual(finishedResults.length, 2);
assert.strictEqual(finishedResults[0].rank, 1);
assert.strictEqual(finishedResults[1].rank, 2);
assert(typeof finishedResults[0].time === 'number', 'Birincinin süresi sayı olmalı');
assert(hudCalls.length > 0, 'setControllerHud çağrılmalı');
assert(typeof hudCalls[0].data.text === 'string');

game.destroy();
global.setTimeout = realSetTimeout;
global.clearTimeout = realClearTimeout;
console.log('OK sim-racing');
