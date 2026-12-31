// Gerçek Socket.IO sunucusu ve iki bağımsız oda. Üretim sertifikalarına dokunmaz.
const assert = require('node:assert/strict');
const http = require('node:http');
const { Server } = require('socket.io');
const { io: connect } = require('socket.io-client');
const { attachRooms } = require('../server');

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
function next(socket, event, match = () => true) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      socket.off(event, check);
      reject(new Error('Olay bekleniyordu: ' + event));
    }, 3000);
    function check(data) {
      if (!match(data)) return;
      clearTimeout(timer);
      socket.off(event, check);
      resolve(data);
    }
    socket.on(event, check);
  });
}

async function main() {
  const httpServer = http.createServer();
  const io = new Server(httpServer);
  attachRooms(io, (code) => '/controller/?room=' + code, { graceMs: 450 });
  await new Promise((resolve) => httpServer.listen(0, '127.0.0.1', resolve));
  const clients = [];
  async function client() {
    const s = connect('http://127.0.0.1:' + httpServer.address().port, {
      transports: ['websocket'], forceNew: true, reconnection: false,
    });
    clients.push(s);
    await next(s, 'connect');
    return s;
  }
  const ack = (s, event, data) => s.timeout(2000).emitWithAck(event, data);
  const join = (s, code, token) => ack(s, 'controller:join', { code, name: 'Pilot', token });
  async function state(screen, playing) {
    const revision = next(screen, 'room:epoch');
    screen.emit('screen:state', playing ? { state: 'playing', game: 'planes3d', layout: 'flight' } :
      { state: 'lobby', layout: 'menu' });
    return revision;
  }
  const input = (s, epoch, q, fields) => s.emit('input', {
    epoch, q, t: Date.now(), roll: 0.1 * q, pitch: 0.2, throttle: 0.7, boost: 0, ...fields,
  });

  try {
    const screen = await client(), other = await client();
    const { code } = await ack(screen, 'screen:create', {});
    const second = await ack(other, 'screen:create', {});
    const phones = [], members = [];
    for (let i = 0; i < 8; i++) {
      const s = await client();
      phones.push(s);
      const res = await join(s, code);
      assert(res.ok);
      assert.equal(res.player.isHost, i === 0);
      members.push(res);
    }
    assert.equal(new Set(members.map((p) => p.player.id)).size, 8);
    assert.equal(new Set(members.map((p) => p.player.color)).size, 8);
    assert.equal((await join(phones[0], code)).player.id, members[0].player.id);
    assert.equal((await join(phones[0], second.code)).ok, false);
    const stranger = await client();
    assert.equal((await join(stranger, code)).ok, false);
    const isolated = await join(stranger, second.code);
    assert(isolated.ok);
    const epoch = await state(screen, true);
    const otherEpoch = await state(other, true);
    const action = next(screen, 'action');
    phones[1].emit('action', { type: 'pause', epoch, isHost: true });
    phones[0].emit('action', { type: 'pause', epoch: epoch - 1 });
    phones[0].emit('action', { type: 'resume', epoch, isHost: false, id: 77 });
    assert.deepEqual(await action, { type: 'resume', epoch, isHost: true, id: members[0].player.id });
    const received = [], outside = [];
    screen.on('flight:inputs', (b) => received.push(...b.samples));
    other.on('flight:inputs', (b) => outside.push(...b.samples));
    for (let i = 0; i < 8; i++) {
      input(phones[i], epoch, 1, { id: 99, roll: (i - 4) / 4, pitch: -2, throttle: 3 });
    }
    input(stranger, otherEpoch, 1, { roll: 0.88 });
    await sleep(100);
    assert.equal(received.length, 8);
    for (let i = 0; i < 8; i++) {
      const sample = received.find((item) => item.id === members[i].player.id);
      assert.deepEqual([sample.roll, sample.pitch, sample.throttle], [(i - 4) / 4, -1, 1]);
    }
    assert.deepEqual(outside.map((item) => item.roll), [0.88]);
    // Tek pakette gelen örnek patlaması ekranda yalnız son değeri üretmeli.
    received.length = 0;
    for (let q = 2; q <= 20; q++) input(phones[2], epoch, q, { roll: q / 20 });
    await sleep(100);
    assert.deepEqual(received.map((p) => p.roll), [1]);
    received.length = 0;
    input(phones[2], epoch, 21, { keys: 16, life: 1 });
    input(phones[2], epoch, 22, { keys: 2, life: -3 });
    input(phones[3], epoch, 2, { tonneau: 2 });
    input(phones[4], epoch, 2, { tonneau: '1' });
    await sleep(45);
    assert.equal(received.length, 0);
    input(phones[2], epoch, 23, { keys: 5, life: 2, tonneau: -1, damage: 900, score: 20, ammo: 33, id: 1 });
    await sleep(80);
    assert.equal(received.length, 1);
    const sample = received[0];
    assert.equal(sample.tonneau, -1);
    assert.deepEqual([sample.id, sample.keys, sample.life], [members[2].player.id, 5, 2]);
    assert(!('damage' in sample || 'score' in sample || 'ammo' in sample));
    received.length = 0;
    input(phones[1], epoch, 1);
    input(phones[1], epoch, 2, { t: Date.now() - 900 });
    input(phones[1], epoch, 3, { roll: '1' });
    input(phones[1], epoch, 4, { boost: 3 });
    input(phones[1], epoch, 5, { t: Date.now() - 130 });
    input(phones[1], epoch, 4);
    await sleep(80);
    assert.deepEqual(received.map((p) => p.roll), [0.5]);

    const paused = next(phones[0], 'game:paused');
    screen.emit('screen:broadcast', { event: 'game:paused', payload: { paused: true } });
    const pauseEpoch = (await paused).epoch;
    const left = next(screen, 'player:left');
    const promoted = next(phones[1], 'player:you', (p) => p.isHost);
    phones[0].disconnect();
    await Promise.all([left, promoted]);
    const restored = await client();
    const again = await join(restored, code, members[0].token);
    assert.equal(again.player.id, members[0].player.id);
    assert(again.paused && !again.player.isHost);
    input(restored, pauseEpoch, 1);
    const resumed = next(restored, 'game:paused');
    screen.emit('screen:broadcast', { event: 'game:paused', payload: { paused: false } });
    const newEpoch = (await resumed).epoch;
    const replacement = await client();
    const closed = next(restored, 'room:closed');
    assert.equal((await join(replacement, code, again.token)).player.id, again.player.id);
    await closed;
    input(restored, newEpoch, 7);
    input(replacement, epoch, 7);
    input(replacement, newEpoch, 1, { roll: -0.7 });
    await sleep(90);
    assert.deepEqual(received.map((p) => p.roll), [0.5, -0.7]);

    const vacancy = next(screen, 'player:left');
    replacement.disconnect();
    await vacancy;
    const fresh = await client();
    assert((await join(fresh, code)).ok);
    assert.equal((await join(restored, code, again.token)).ok, false);
    const expired = next(screen, 'player:removed', (p) => p.id === members[7].player.id);
    phones[7].disconnect();
    await expired;
    const rejoined = await join(restored, code, members[7].token);
    assert(rejoined.ok && rejoined.player.id !== members[7].player.id);
    await state(screen, false);
    const restarted = await state(screen, true);
    input(fresh, newEpoch, 10);
    input(fresh, restarted, 11, { roll: 0.4 });
    await sleep(70);
    assert.deepEqual(received.map((p) => p.roll), [0.5, -0.7, 0.4]);
    const shutdown = next(fresh, 'room:closed');
    screen.disconnect();
    await shutdown;
    assert.equal((await join(fresh, code)).ok, false);
    assert((await join(fresh, second.code)).ok);
    assert.equal(outside.length, 1);
    console.log('OK sky-network.test');
  } finally {
    for (const socket of clients) socket.disconnect();
    await new Promise((resolve) => io.close(resolve));
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
