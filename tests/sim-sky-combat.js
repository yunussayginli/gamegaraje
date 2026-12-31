// M1 kayıt, kumanda doğrulaması ve oturum yaşam döngüsü.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

global.window = {};
global.document = {
  createElement() {
    return {
      dataset: {}, style: {}, children: [],
      append(...nodes) { this.children.push(...nodes); },
      remove() { this.removed = true; },
    };
  },
};

const screen = path.join(__dirname, '../public/screen');
const html = fs.readFileSync(path.join(screen, 'index.html'), 'utf8');
const scripts = [...html.matchAll(/<script src="([^"]+)"/g)].map((match) => match[1]);
const entry = 'games/sky-combat/session.js';
assert(scripts.includes('games/registry.js') && scripts.includes(entry));
assert(scripts.indexOf('games/registry.js') < scripts.indexOf(entry));
assert(scripts.indexOf(entry) < scripts.indexOf('screen.js'));
require(path.join(screen, 'games/registry.js'));
const original = { id: 'planes' };
window.GG.registerGame(original);
require(path.join(screen, entry));
const [legacy, def] = window.GG.games;
assert.equal(legacy, original);
assert.deepEqual([def.id, def.name, def.controller, def.minPlayers, def.maxPlayers],
  ['planes3d', 'Sky Combat', 'flight', 1, 8]);

const panels = [];
const hud = [];
const canvas = { after(panel) { panels.push(panel); } };
const api = { setControllerHud(id) { hud.push(id); } };
const game = def.create(canvas, api, {});
const pilot = (id) => ({ id, name: 'Pilot ' + id, connected: true });
for (let id = 1; id <= 9; id++) game.addPlayer(pilot(id));
game.addPlayer(pilot(2));
assert.equal(game.players.size, 8);
game.onInput(1, { boost: 1 });
game.start();
game.start();
assert.equal(panels.length, 1);
game.onInput(9, { boost: 1 });
game.onInput(2, { boost: '1' });
game.onInput(2, { rtt: 12 });
game.pause();
game.onInput(2, { boost: 1 });
game.resume();
game.setConnected(2, false);
game.onInput(2, { boost: 1 });
assert.deepEqual(hud, []);
game.addPlayer(pilot(2));
game.onInput(2, { boost: 1 });
game.onInput(2, { boost: 1 });
assert.deepEqual(hud, [2]);
game.setConnected(2, false);
game.addPlayer(pilot(9));
assert.equal(game.players.has(2), false);
assert.equal(game.players.size, 8);
game.removePlayer(2);
game.onInput(9, { boost: 1 });
game.destroy();
game.addPlayer(pilot(1));
game.onInput(1, { boost: 1 });
game.start();
assert.equal(panels[0].removed, true);
assert.equal(panels.length, 1);
assert.equal(game.players.size, 0);
assert.deepEqual(hud, [2, 9]);

async function testSession() {
  const { Flight, step } = await import('../public/screen/games/sky-combat/flight.mjs');
  let returns = 0;
  const session = def.create(canvas, { ...api, returnToLobby() { returns++; session.destroy(); } });
  for (let id = 1; id <= 8; id++) session.addPlayer(pilot(id));
  session.start();
  const entries = [...session.players.values()];
  assert.equal(new Set(entries.map((p) => p.slot)).size, 8);
  const flat = () => 0;
  for (const p of entries) {
    p.flight = new Flight(p.slot);
    session.onInput(p.id, { roll: (p.id - 4) / 4, pitch: 0, throttle: 0.75, boost: 0 });
  }
  for (const p of entries) {
    assert.equal(p.flight.roll, (p.id - 4) / 4);
    p.flight.update(step, flat);
  }
  const first = entries[0].flight;
  const pose = { ...first.state };
  session.setConnected(1, false);
  assert.equal(first.roll, 0);
  assert.equal(entries[7].flight.roll, 1);
  session.addPlayer(pilot(1));
  assert.equal(session.players.get(1).flight, first);
  assert.deepEqual(first.state, pose);
  session.pause();
  session.onInput(8, { roll: 1, pitch: 1, throttle: 1, boost: 1 });
  session.resume();
  assert(entries.every((p) => !p.flight.roll && !p.flight.boost && !p.expires));
  for (let id = 1; id <= 7; id++) session.removePlayer(id);
  assert.equal(returns, 0);
  session.removePlayer(8);
  session.removePlayer(8);
  assert.equal(returns, 1);
  assert.equal(session.phase, 'closed');
  // Yükleyici hatasından sonra oda ve pilot korunmalı. Çift tık tek yükleme başlatmalı.
  const retryGame = def.create(canvas, api);
  retryGame.addPlayer(pilot(1));
  retryGame.start();
  const owner = retryGame.players.get(1);
  const failure = Object.assign(new Error('JSBSim 404'), { code: 'FDM_LOAD' });
  const warn = console.warn;
  const attempts = [];
  retryGame.loadPreview = () => attempts.push(retryGame.players.get(1));
  retryGame.panel.classList = { remove() {} };
  try {
    console.warn = () => {};
    for (let i = 1; i <= 2; i++) {
      retryGame.unavailable(failure);
      assert.match(retryGame.stage.textContent, /UÇUŞ MOTORU/);
      const actions = retryGame.panel.children.at(-1);
      const retry = actions.children[0];
      assert.equal(retry.textContent, 'Tekrar dene');
      retry.onclick();
      retry.onclick();
      assert(actions.removed && !retryGame.failed);
      assert.equal(attempts.length, i);
      assert.equal(attempts.at(-1), owner);
    }
  } finally {
    console.warn = warn;
    retryGame.destroy();
  }
  console.log('OK sim-sky-combat');
}

testSession().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
