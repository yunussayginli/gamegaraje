// GameGaraje — yerel oyun sunucusu
// PC tarayıcısı = oyun ekranı, telefonlar = kumanda (Socket.IO ile)
const fs = require('fs');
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
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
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

// ---------- Başlat ----------
(async () => {
  const lanIp = getLanIp();
  const app = express();
  app.use(express.static(path.join(__dirname, 'public')));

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

  io.on('connection', (socket) => {
    // ===== Oyun ekranı =====
    socket.on('screen:create', (_data, ack) => {
      const code = makeRoomCode();
      const room = { code, screenId: socket.id, players: new Map(), game: null, state: 'lobby', layout: 'menu', nextId: 1 };
      rooms.set(code, room);
      socket.data.role = 'screen';
      socket.data.room = code;
      socket.join(code);
      ack && ack({ ok: true, code, joinUrl: joinUrl(code), lanIp });
      console.log(`[oda] ${code} oluşturuldu`);
    });

    // Ekran oyun/durum değiştirince kumandalara bildirir (ör. 'lobby', 'racing')
    socket.on('screen:state', (data) => {
      const room = rooms.get(socket.data.room);
      if (!room || room.screenId !== socket.id) return;
      room.state = data.state;
      room.game = data.game || null;
      room.layout = data.layout || (room.state === 'playing' ? 'drive' : 'menu');
      socket.to(room.code).emit('room:state', { state: room.state, game: room.game, layout: room.layout });
    });

    // Ekrandan tek bir oyuncuya mesaj (titreşim, skor, renk vs.)
    socket.on('screen:toPlayer', ({ playerId, event, payload }) => {
      const room = rooms.get(socket.data.room);
      if (!room || room.screenId !== socket.id) return;
      const p = room.players.get(playerId);
      if (p && p.connected) io.to(p.socketId).emit(event, payload);
    });

    // Ekrandan tüm oyunculara
    socket.on('screen:broadcast', ({ event, payload }) => {
      const room = rooms.get(socket.data.room);
      if (!room || room.screenId !== socket.id) return;
      socket.to(room.code).emit(event, payload);
    });

    // ===== Kumanda (telefon) =====
    socket.on('controller:join', ({ code, name, token } = {}, ack) => {
      const reply = (r) => ack && ack(r);
      code = String(code || '').toUpperCase().trim();
      const room = rooms.get(code);
      if (!room) return reply({ ok: false, error: 'Oda bulunamadı. Kodu kontrol et.' });

      // Yeniden bağlanma: aynı token ile gelen oyuncu yerini geri alır
      let player = token && [...room.players.values()].find((p) => p.token === token);
      if (player) {
        clearTimeout(player.removeTimer);
        player.removeTimer = null;
        player.socketId = socket.id;
        player.connected = true;
        if (name) player.name = String(name).slice(0, 14);
      } else {
        const activeCount = [...room.players.values()].filter((p) => p.connected).length;
        if (activeCount >= MAX_PLAYERS) return reply({ ok: false, error: 'Oda dolu (en fazla 8 oyuncu).' });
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
      ensureHost(room);
      socket.data.role = 'controller';
      socket.data.room = code;
      socket.data.playerId = player.id;
      socket.join(code);

      reply({ ok: true, player: { id: player.id, name: player.name, color: player.color, isHost: player.isHost },
        token: player.token, state: room.state, game: room.game, layout: room.layout });
      io.to(room.screenId).emit('player:joined', { id: player.id, name: player.name, color: player.color });
      broadcastPlayers(room);
    });

    // Gecikme ölçümü (RTT)
    socket.on('gg:ping', (t, ack) => ack && ack(t));

    // Kumanda girdisi — çok sık gelir, 'volatile' ile gönderilir (geç kalan paket atlanır)
    socket.on('input', (data) => {
      const room = rooms.get(socket.data.room);
      if (!room || socket.data.role !== 'controller') return;
      io.to(room.screenId).volatile.emit('input', { id: socket.data.playerId, ...data });
    });

    // Tek seferlik eylemler (başlat, menü seçimi vs.) — güvenilir iletim
    socket.on('action', (data) => {
      const room = rooms.get(socket.data.room);
      if (!room || socket.data.role !== 'controller') return;
      const p = room.players.get(socket.data.playerId);
      io.to(room.screenId).emit('action', { id: socket.data.playerId, isHost: !!(p && p.isHost), ...data });
    });

    socket.on('disconnect', () => {
      const room = rooms.get(socket.data.room);
      if (!room) return;
      if (socket.data.role === 'screen' && room.screenId === socket.id) {
        for (const p of room.players.values()) clearTimeout(p.removeTimer);
        io.to(room.code).emit('room:closed');
        rooms.delete(room.code);
        console.log(`[oda] ${room.code} kapandı`);
      } else if (socket.data.role === 'controller') {
        const p = room.players.get(socket.data.playerId);
        if (p && p.socketId === socket.id) {
          p.connected = false;
          p.isHost = false;
          ensureHost(room);
          io.to(room.screenId).emit('player:left', { id: p.id });
          broadcastPlayers(room);
          clearTimeout(p.removeTimer);
          p.removeTimer = setTimeout(() => {
            if (!rooms.has(room.code) || p.connected) return;
            room.players.delete(p.id);
            io.to(room.screenId).emit('player:removed', { id: p.id });
            broadcastPlayers(room);
          }, 10000);
        }
      }
    });
  });

  function broadcastPlayers(room) {
    const list = publicPlayers(room);
    io.to(room.code).emit('room:players', list);
    // Her kumandaya kendi host durumunu ayrıca söyle
    for (const p of room.players.values()) {
      if (p.connected) io.to(p.socketId).emit('player:you', { id: p.id, isHost: p.isHost, color: p.color, name: p.name });
    }
  }

  httpServer.listen(HTTP_PORT, '0.0.0.0');
  httpsServer.listen(HTTPS_PORT, '0.0.0.0', () => {
    console.log('\n  🎮  GameGaraje çalışıyor\n');
    console.log(`  Oyun ekranı (bu bilgisayarda aç):  http://localhost:${HTTP_PORT}`);
    console.log(`  Telefonlar (aynı Wi-Fi):           https://${lanIp}:${HTTPS_PORT}/controller/`);
    console.log('\n  Not: telefonda "bağlantı güvenli değil" uyarısı çıkarsa "Gelişmiş → Devam et" de.');
    console.log('       (Jiroskop izni için HTTPS şart; sertifika yerel ve kendinden imzalı.)\n');
  });
})();
