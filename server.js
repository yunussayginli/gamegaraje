// GameGaraje — yerel oyun sunucusu
// PC tarayıcısı = oyun ekranı, telefonlar = kumanda (Socket.IO ile)
const fs = require('fs');
const { randomBytes } = require('node:crypto');
const os = require('os');
const path = require('path');
const http = require('http');
const https = require('https');
const express = require('express');
const { Server } = require('socket.io');
const selfsigned = require('selfsigned');
const QRCode = require('qrcode');

const HTTP_PORT = Number(process.env.HTTP_PORT) || 3000;
const HTTPS_PORT = Number(process.env.HTTPS_PORT) || 3443;
const MAX_PLAYERS = 8;
const PLAYER_COLORS = ['#ff4d4d', '#3da5ff', '#ffd23d', '#4dff88', '#c86bff', '#ff9a3d', '#3dfff0', '#ff6bc8'];

// ---------- Yardımcılar ----------
function getLanIp() {
  const all = [];
  for (const [name, list] of Object.entries(os.networkInterfaces())) {
    for (const a of list || []) {
      if (a.family === 'IPv4' && !a.internal) all.push({ name, address: a.address });
    }
  }
  // Ev ağları genelde 192.168.x.x — onu tercih et, sanal adaptörleri geride bırak
  const score = (a) =>
    (a.address.startsWith('192.168.') ? 3 : a.address.startsWith('10.') ? 2 : 1) -
    (/vEthernet|VirtualBox|VMware|WSL|docker|br-|veth/i.test(a.name) ? 5 : 0);
  all.sort((x, y) => score(y) - score(x));
  return all[0] ? all[0].address : '127.0.0.1';
}

async function loadOrCreateCert(ip) {
  const dir = path.join(__dirname, 'certs');
  const keyPath = path.join(dir, 'key.pem');
  const certPath = path.join(dir, 'cert.pem');
  const ipPath = path.join(dir, 'ip.txt');
  if (fs.existsSync(keyPath) && fs.existsSync(certPath) && fs.existsSync(ipPath) &&
      fs.readFileSync(ipPath, 'utf8') === ip) {
    return { key: fs.readFileSync(keyPath), cert: fs.readFileSync(certPath) };
  }
  const pems = await selfsigned.generate([{ name: 'commonName', value: 'GameGaraje' }], {
    days: 3650,
    keySize: 2048,
    extensions: [{ name: 'subjectAltName', altNames: [
      { type: 2, value: 'localhost' }, { type: 7, ip: '127.0.0.1' }, { type: 7, ip },
    ] }],
  });
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(keyPath, pems.private);
  fs.writeFileSync(certPath, pems.cert);
  fs.writeFileSync(ipPath, ip);
  return { key: pems.private, cert: pems.cert };
}

function makeRoomCode() {
  const letters = 'ABCDEFGHJKLMNPRSTUVYZ'; // karışan harfler (I, O, Q...) yok
  let code;
  do {
    code = Array.from({ length: 4 }, () => letters[Math.floor(Math.random() * letters.length)]).join('');
  } while (rooms.has(code));
  return code;
}

function randomToken() {
  return randomBytes(24).toString('base64url');
}

// ---------- Oda durumu ----------
// room = { code, screenId, players: Map<playerId, player>, game, state }
// player = { id, token, name, color, socketId, connected, isHost }
const rooms = new Map();

function publicPlayers(room) {
  return [...room.players.values()].map((p) => ({
    id: p.id, name: p.name, color: p.color, connected: p.connected, isHost: p.isHost,
  }));
}

function pickColor(room) {
  const used = new Set([...room.players.values()].map((p) => p.color));
  return PLAYER_COLORS.find((c) => !used.has(c)) || PLAYER_COLORS[0];
}

function ensureHost(room) {
  const connected = [...room.players.values()].filter((p) => p.connected);
  if (connected.some((p) => p.isHost)) return;
  for (const p of room.players.values()) p.isHost = false;
  if (connected[0]) connected[0].isHost = true;
}

function clearInputs(room) {
  clearTimeout(room.flush);
  room.flush = null;
  room.pending.clear();
}

function queueFlightInput(io, room, player, data) {
  const now = Date.now();
  if (room.paused || data.epoch !== room.epoch || !Number.isSafeInteger(data.q) ||
      data.q <= player.sequence || !Number.isSafeInteger(data.t) ||
      now - data.t > 650 || data.t - now > 250 ||
      !Number.isFinite(data.roll) || !Number.isFinite(data.pitch) || !Number.isFinite(data.throttle) ||
      (data.boost !== 0 && data.boost !== 1)) return;
  if (data.keys !== undefined && (!Number.isInteger(data.keys) || data.keys < 0 || data.keys > 15)) return;
  if (data.tonneau !== undefined && data.tonneau !== -1 && data.tonneau !== 1) return;
  if (data.life !== undefined && (!Number.isSafeInteger(data.life) || data.life < 1)) return;
  player.sequence = data.q;
  const input = {
    id: player.id, t: Math.min(now, data.t),
    roll: Math.max(-1, Math.min(1, data.roll)), pitch: Math.max(-1, Math.min(1, data.pitch)),
    throttle: Math.max(0, Math.min(1, data.throttle)), boost: data.boost,
  };
  if (data.tonneau !== undefined) input.tonneau = data.tonneau;
  if (data.life !== undefined) {
    input.life = data.life;
    input.keys = data.keys ?? 0;
  }
  if (Number.isFinite(data.rtt)) input.rtt = Math.round(Math.max(0, Math.min(60000, data.rtt)));
  // Aynı iletim aralığında her pilotun yalnız son örneği ekrana gider.
  room.pending.set(player.id, input);
  if (room.flush) return;
  room.flush = setTimeout(() => {
    room.flush = null;
    if (!room.pending.size) return;
    io.to(room.screenId).volatile.emit('flight:inputs', { epoch: room.epoch, samples: [...room.pending.values()] });
    room.pending.clear();
  }, 8);
}

// ---------- Başlat ----------
async function start() {
  const lanIp = getLanIp();
  const app = express();
  if (process.argv.includes('--flight-lab')) {
    app.use('/flight-lab', express.static(path.join(__dirname, 'tools/flight-lab')));
  }
  // Değiştirilebilir WASM kitaplığı. Dağıtım öncesi npm run flight:sources.
  const vendor = '/screen/vendor/jsbsim/';
  const sdk = '@0x62/jsbsim-wasm/wasm/';
  for (const [file, target] of [['jsbsim_wasm.mjs', 'module'], ['jsbsim_wasm.wasm', 'binary']]) {
    app.get(vendor + file, (_req, res) => {
      res.links({ license: vendor + 'COPYING.txt', describedby: vendor + 'NOTICE.txt' });
      const source = require.resolve(sdk + target);
      res.sendFile(path.basename(source), { root: path.dirname(source) });
    });
  }
  for (const file of ['jsbsim.tar.gz', 'binding.tar.gz']) {
    app.get(vendor + file, (_req, res) => res.sendFile(file, { root: path.join(__dirname, 'flight-sources') }));
  }
  app.use(express.static(path.join(__dirname, 'public')));
  app.get('/favicon.ico', (_req, res) => res.status(204).end());

  // Yalnızca ekranın kullandığı tarayıcı modüllerini ve onaylı varlıkları sun.
  const threeLicense = '/screen/vendor/three.LICENSE.txt';
  app.get(threeLicense, (_req, res) => {
    res.type('text/plain').sendFile('LICENSE', { root: path.resolve(path.dirname(require.resolve('three')), '..') });
  });
  for (const file of ['three.module.js', 'three.core.js']) {
    app.get('/screen/vendor/' + file, (_req, res) => {
      res.links({ license: threeLicense }).sendFile(file, { root: path.dirname(require.resolve('three')) });
    });
  }
  for (const file of ['loaders/GLTFLoader.js', 'loaders/HDRLoader.js', 'utils/BufferGeometryUtils.js']) {
    app.get('/screen/vendor/' + file, (_req, res) => {
      const source = require.resolve('three/addons/' + file);
      res.links({ license: threeLicense }).sendFile(path.basename(source), { root: path.dirname(source) });
    });
  }
  const assetRoot = path.join(__dirname, 'screen/public/assets');
  for (const file of [
    'models/planes/kirlangic.glb', 'models/planes/kirlangic-mk2.glb',
    'audio/sky-combat/turbine.ogg', 'audio/sky-combat/burner.ogg',
    'audio/sky-combat/blast.ogg', 'audio/sky-combat/cannon.ogg',
    'textures/terrain/rock-face-03/rock-Diffuse.jpg', 'textures/terrain/rock-face-03/rock-nor_gl.jpg',
  ]) {
    app.get('/assets/' + file, (_req, res) => res.sendFile(file, { root: assetRoot }));
  }

  const joinUrl = (code) => `https://${lanIp}:${HTTPS_PORT}/controller/${code ? '?room=' + code : ''}`;

  app.get('/', (_req, res) => res.redirect('/screen/'));
  app.get('/api/info', (_req, res) => res.json({ lanIp, httpsPort: HTTPS_PORT, httpPort: HTTP_PORT }));
  app.get('/api/qr/:code', async (req, res) => {
    const svg = await QRCode.toString(joinUrl(req.params.code.toUpperCase()), { type: 'svg', margin: 1 });
    res.type('image/svg+xml').send(svg);
  });

  const { key, cert } = await loadOrCreateCert(lanIp);
  const httpServer = http.createServer(app);
  const httpsServer = https.createServer({ key, cert }, app);

  // Tek Socket.IO örneği iki sunucuya da bağlı — ekran HTTP'den, telefon HTTPS'ten gelebilir
  const io = new Server({ cors: { origin: true } });
  io.attach(httpServer);
  io.attach(httpsServer);
  attachRooms(io, joinUrl, { lanIp });

  httpServer.listen(HTTP_PORT, '0.0.0.0');
  httpsServer.listen(HTTPS_PORT, '0.0.0.0', () => {
    console.log('\n  🎮  GameGaraje çalışıyor\n');
    console.log(`  Oyun ekranı (bu bilgisayarda aç):  http://localhost:${HTTP_PORT}`);
    console.log(`  Telefonlar (aynı Wi-Fi):           https://${lanIp}:${HTTPS_PORT}/controller/`);
    console.log('\n  Not: telefonda "bağlantı güvenli değil" uyarısı çıkarsa "Gelişmiş → Devam et" de.');
    console.log('       (Jiroskop izni için HTTPS şart; sertifika yerel ve kendinden imzalı.)\n');
  });
}

function attachRooms(io, joinUrl, { lanIp, graceMs = 10000 } = {}) {
  io.on('connection', (socket) => {
    // ===== Oyun ekranı =====
    socket.on('screen:create', (_data, ack) => {
      if (typeof ack !== 'function') return;
      if (socket.data.role) return ack({ ok: false, error: 'Bağlantı zaten bir odada.' });
      const code = makeRoomCode();
      const room = { code, screenId: socket.id, players: new Map(), game: null, state: 'lobby',
        layout: 'menu', nextId: 1, epoch: 0, paused: false, pending: new Map(), flush: null };
      rooms.set(code, room);
      socket.data.role = 'screen';
      socket.data.room = code;
      socket.join(code);
      ack({ ok: true, code, joinUrl: joinUrl(code), lanIp, serverTime: Date.now() });
      console.log(`[oda] ${code} oluşturuldu`);
    });

    // Ekran oyun/durum değiştirince kumandalara bildirir (ör. 'lobby', 'racing')
    socket.on('screen:state', (data) => {
      const room = rooms.get(socket.data.room);
      if (!room || room.screenId !== socket.id || !data ||
          !['lobby', 'playing', 'results'].includes(data.state)) return;
      if (data.state === 'playing' && (room.state === 'playing' || !data.game)) return;
      if (data.state === 'results' && room.state !== 'playing') return;
      clearInputs(room);
      room.paused = false;
      room.epoch++;
      room.state = data.state;
      room.game = data.game || null;
      room.layout = data.layout || (room.state === 'playing' ? 'drive' : 'menu');
      socket.emit('room:epoch', room.epoch);
      socket.to(room.code).emit('room:state', roomState(room));
    });

    // Ekrandan tek bir oyuncuya mesaj (titreşim, skor, renk vs.)
    socket.on('screen:toPlayer', (data) => {
      const room = rooms.get(socket.data.room);
      if (!room || room.screenId !== socket.id || !data) return;
      const { playerId, event, payload } = data;
      if (!['menu:list', 'hud:update', 'vibrate', 'race:info', 'game:results'].includes(event)) return;
      const p = room.players.get(playerId);
      if (p && p.connected) io.to(p.socketId).emit(event, payload);
    });

    // Ekrandan tüm oyunculara
    socket.on('screen:broadcast', (data) => {
      const room = rooms.get(socket.data.room);
      if (!room || room.screenId !== socket.id || !data) return;
      const { event, payload } = data;
      if (!['menu:list', 'game:results', 'game:paused', 'vibrate', 'hud:update'].includes(event)) return;
      if (event === 'game:paused') {
        if (room.state !== 'playing' || typeof payload?.paused !== 'boolean' || payload.paused === room.paused) return;
        room.paused = payload.paused;
        room.epoch++;
        clearInputs(room);
        socket.emit('room:epoch', room.epoch);
        return socket.to(room.code).emit(event, { paused: room.paused, epoch: room.epoch });
      }
      socket.to(room.code).emit(event, payload);
    });

    // ===== Kumanda (telefon) =====
    socket.on('controller:join', (data, reply) => {
      if (typeof reply !== 'function') return;
      const { name, token } = data || {};
      const code = String(data?.code || '').toUpperCase().trim();
      const room = rooms.get(code);
      if (!room) return reply({ ok: false, error: 'Oda bulunamadı. Kodu kontrol et.' });
      if (socket.data.role) {
        const existing = room.players.get(socket.data.playerId);
        if (socket.data.room === code && existing?.socketId === socket.id) return reply(joined(room, existing));
        return reply({ ok: false, error: 'Bağlantı zaten bir odada.' });
      }

      // Yeniden bağlanma: aynı token ile gelen oyuncu yerini geri alır
      let player = token && [...room.players.values()].find((p) => p.token === token);
      if (player) {
        if (player.connected) {
          const previous = io.sockets.sockets.get(player.socketId);
          if (previous) {
            previous.leave(code);
            previous.data = {};
            previous.emit('room:closed', { reason: 'Kumanda başka bir bağlantıya geçti.' });
          }
          io.to(room.screenId).emit('player:left', { id: player.id });
        }
        room.pending.delete(player.id);
        clearTimeout(player.removeTimer);
        player.removeTimer = null;
        player.socketId = socket.id;
        player.connected = true;
        if (name) player.name = String(name).slice(0, 14);
      } else {
        if (room.players.size >= MAX_PLAYERS) {
          const vacant = [...room.players.values()].find((p) => !p.connected);
          if (!vacant) return reply({ ok: false, error: 'Oda dolu (en fazla 8 oyuncu).' });
          removePlayer(room, vacant);
        }
        player = {
          id: room.nextId++,
          token: randomToken(),
          name: String(name || 'Oyuncu').slice(0, 14) || 'Oyuncu',
          color: pickColor(room),
          socketId: socket.id,
          connected: true,
          isHost: false,
          removeTimer: null,
        };
        room.players.set(player.id, player);
      }
      player.sequence = -1;
      ensureHost(room);
      socket.data.role = 'controller';
      socket.data.room = code;
      socket.data.playerId = player.id;
      socket.join(code);

      reply(joined(room, player));
      io.to(room.screenId).emit('player:joined', { id: player.id, name: player.name, color: player.color });
      broadcastPlayers(room);
    });

    // Gecikme ölçümü (RTT)
    socket.on('gg:ping', (t, ack) => {
      if (typeof ack === 'function') ack(t, Date.now());
    });

    // Kumanda girdisi — çok sık gelir, 'volatile' ile gönderilir (geç kalan paket atlanır)
    socket.on('input', (data) => {
      const room = rooms.get(socket.data.room);
      if (!room || socket.data.role !== 'controller') return;
      const p = room.players.get(socket.data.playerId);
      if (!p || !p.connected || p.socketId !== socket.id || !data || typeof data !== 'object') return;
      if (room.game === 'planes3d' && room.state === 'playing') return queueFlightInput(io, room, p, data);
      if (data.epoch !== undefined) return;
      io.to(room.screenId).volatile.emit('input', { ...data, id: p.id });
    });

    // Tek seferlik eylemler (başlat, menü seçimi vs.) — güvenilir iletim
    socket.on('action', (data) => {
      const room = rooms.get(socket.data.room);
      if (!room || socket.data.role !== 'controller') return;
      const p = room.players.get(socket.data.playerId);
      if (!p || !p.connected || p.socketId !== socket.id || typeof data?.type !== 'string') return;
      if (data.epoch !== room.epoch && (data.epoch !== undefined || room.game === 'planes3d')) return;
      if (!p.isHost && data.type !== 'button' && data.type !== 'boost') return;
      io.to(room.screenId).emit('action', { ...data, epoch: room.epoch, id: p.id, isHost: p.isHost });
    });

    socket.on('disconnect', () => {
      const room = rooms.get(socket.data.room);
      if (!room) return;
      if (socket.data.role === 'screen' && room.screenId === socket.id) {
        clearInputs(room);
        for (const p of room.players.values()) clearTimeout(p.removeTimer);
        io.to(room.code).emit('room:closed');
        for (const p of room.players.values()) {
          const controller = io.sockets.sockets.get(p.socketId);
          if (controller) {
            controller.leave(room.code);
            controller.data = {};
          }
        }
        rooms.delete(room.code);
        console.log(`[oda] ${room.code} kapandı`);
      } else if (socket.data.role === 'controller') {
        const p = room.players.get(socket.data.playerId);
        if (p && p.socketId === socket.id) {
          room.pending.delete(p.id);
          p.connected = false;
          p.isHost = false;
          ensureHost(room);
          io.to(room.screenId).emit('player:left', { id: p.id });
          broadcastPlayers(room);
          clearTimeout(p.removeTimer);
          p.removeTimer = setTimeout(() => {
            if (rooms.get(room.code) !== room || p.connected) return;
            removePlayer(room, p);
            broadcastPlayers(room);
          }, graceMs);
        }
      }
    });
  });

  function removePlayer(room, player) {
    clearTimeout(player.removeTimer);
    room.players.delete(player.id);
    room.pending.delete(player.id);
    io.to(room.screenId).emit('player:removed', { id: player.id });
  }

  function roomState(room) {
    return { state: room.state, game: room.game, layout: room.layout, paused: room.paused, epoch: room.epoch };
  }

  function joined(room, player) {
    const { id, name, color, isHost, token } = player;
    return { ok: true, player: { id, name, color, isHost }, token, serverTime: Date.now(), ...roomState(room) };
  }

  function broadcastPlayers(room) {
    const list = publicPlayers(room);
    io.to(room.code).emit('room:players', list);
    // Her kumandaya kendi host durumunu ayrıca söyle
    for (const p of room.players.values()) {
      if (p.connected) io.to(p.socketId).emit('player:you', { id: p.id, isHost: p.isHost, color: p.color, name: p.name });
    }
  }

}

module.exports = { attachRooms };
if (require.main === module) start();
