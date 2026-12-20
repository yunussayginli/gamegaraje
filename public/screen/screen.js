// GameGaraje — oyun ekranı (PC tarayıcısı)
// Bölümler: room (oda/oyuncular), ui (DOM), bgAnim (lobi arka planı), flow (durum makinesi)
(() => {
  const $ = (id) => document.getElementById(id);
  const socket = io({ transports: ['websocket'] });
  const canvas = $('game');
  const bgCtx = canvas.getContext('2d');
  const games = (window.GG && window.GG.games) ? window.GG.games : [];

  // Oyunun platformla konuştuğu API
  const api = {
    engine: { load: () => import('./engine/webgl.mjs') },
    returnToLobby() { flow.returnToLobby(); },
    sendTo(playerId, event, payload) {
      if (playerId < 0) return; // klavye oyuncusu
      socket.emit('screen:toPlayer', { playerId, event, payload });
    },
    broadcast(event, payload) {
      socket.emit('screen:broadcast', { event, payload });
    },
    setControllerHud(playerId, data) {
      if (playerId < 0) return;
      socket.emit('screen:toPlayer', { playerId, event: 'hud:update', payload: data || {} });
    },
    finished(results) {
      flow.showResults(results);
    },
  };

  // ---------- 1. room: oda ve oyuncu yönetimi ----------
  const room = {
    code: null,
    epoch: null,
    serverOffset: 0,
    players: new Map(), // id -> { id, name, color, connected, isHost, rtt? }

    connectedPlayers() {
      return [...room.players.values()].filter((p) => p.connected);
    },

    create() {
      const start = performance.now();
      socket.emit('screen:create', {}, (res) => {
        if (!res.ok) return;
        room.serverOffset = res.serverTime - (start + performance.now()) / 2;
        room.code = res.code;
        $('code').textContent = res.code;
        $('url').textContent = res.joinUrl;
        $('qr').src = '/api/qr/' + res.code + '?t=' + Date.now();
        room.players.clear();
        ui.renderPlayers();
        ui.renderGames();
        // Yeni oda açılırken önceki oturumun kaynaklarını da bırak.
        flow.returnToLobby();
      });
    },
  };

  socket.on('connect', room.create);
  socket.on('room:epoch', (epoch) => { room.epoch = epoch; });
  socket.on('disconnect', () => {
    room.code = room.epoch = null;
    room.players.clear();
    flow.returnToLobby();
    ui.renderPlayers();
    ui.renderGames();
    $('code').textContent = '····';
    $('qr').removeAttribute('src');
    $('url').textContent = 'Bağlantı bekleniyor…';
  });

  socket.on('room:players', (list) => {
    const prevRtt = new Map();
    for (const [id, p] of room.players) if (p.rtt != null) prevRtt.set(id, p.rtt);
    room.players.clear();
    for (const p of list) {
      if (prevRtt.has(p.id)) p.rtt = prevRtt.get(p.id);
      room.players.set(p.id, p);
    }
    ui.renderPlayers();
    ui.renderGames();
  });

  socket.on('player:joined', (p) => {
    toast(`${p.name} garaja girdi`, flow.phase === 'lobby');
    api.sendTo(p.id, 'menu:list', flow.menuPayload());
    if (flow.phase === 'results') api.sendTo(p.id, 'game:results', flow.results);
    if (flow.game && flow.phase === 'playing') {
      flow.game.addPlayer({ ...p, connected: true });
    }
  });

  socket.on('player:left', ({ id }) => {
    const p = room.players.get(id);
    if (!p) return;
    p.connected = false;
    toast(`${p.name} bağlantısı koptu`);
    if (flow.game && flow.game.setConnected) flow.game.setConnected(id, false);
    ui.renderPlayers();
    ui.renderGames();
  });

  socket.on('player:removed', ({ id }) => {
    const p = room.players.get(id);
    if (p) toast(`${p.name} oyundan çıkarıldı`);
    room.players.delete(id);
    if (flow.game && flow.game.removePlayer) flow.game.removePlayer(id);
    ui.renderPlayers();
    ui.renderGames();
  });

  function handleInput(data) {
    if (data && typeof data.rtt === 'number') {
      const p = room.players.get(data.id);
      if (p) {
        p.rtt = data.rtt;
        ui.updatePlayerRtt(p.id, data.rtt);
      }
    }
    if (flow.game && flow.phase === 'playing' && !flow.paused) {
      flow.game.onInput(data.id, data);
    }
  }

  socket.on('input', (data) => {
    if (flow.phase !== 'playing' || flow.activeGameId !== 'planes3d') handleInput(data);
  });
  socket.on('flight:inputs', ({ epoch, samples }) => {
    if (flow.phase !== 'playing' || flow.activeGameId !== 'planes3d' || flow.paused || epoch !== room.epoch) return;
    const now = performance.now() + room.serverOffset;
    for (const sample of samples) {
      const age = Math.max(0, now - sample.t);
      if (age >= 650) continue;
      sample.age = age / 1000;
      handleInput(sample);
    }
  });

  socket.on('action', (a) => {
    if (a.epoch === room.epoch) flow.handleAction(a);
  });

  // ---------- 2. ui: DOM ve görsel katmanlar ----------
  const ui = {
    cardEls: new Map(),
    playerSigEls: new Map(),

    buildGameCards() {
      const grid = $('gameGrid');
      grid.innerHTML = '';
      ui.cardEls.clear();
      for (const g of games) {
        const card = document.createElement('button');
        card.type = 'button';
        card.className = 'game-card';
        card.dataset.gameId = g.id;

        const thumb = document.createElement('canvas');
        thumb.width = 240;
        thumb.height = 135;
        if (g.drawThumbnail) g.drawThumbnail(thumb.getContext('2d'), 240, 135);

        const meta = document.createElement('div');
        meta.className = 'game-meta';
        const title = document.createElement('span');
        title.className = 'game-title';
        title.textContent = g.name;
        const range = document.createElement('span');
        range.className = 'game-players';
        range.textContent = `${g.minPlayers}-${g.maxPlayers} oyuncu`;
        meta.append(title, range);

        const desc = document.createElement('div');
        desc.className = 'game-desc';
        desc.textContent = g.description || '';

        const warn = document.createElement('div');
        warn.className = 'game-warn hidden';

        card.append(thumb, meta, desc, warn);
        card.addEventListener('click', () => flow.selectGame(g.id));
        grid.append(card);
        ui.cardEls.set(g.id, { card, warn, def: g });
      }
      ui.renderGames();
    },

    renderGames() {
      const count = room.connectedPlayers().length;
      for (const [id, entry] of ui.cardEls) {
        const { card, warn, def } = entry;
        const tooFew = count < def.minPlayers;
        const tooMany = count > def.maxPlayers;
        card.classList.toggle('selected', id === flow.selectedGameId);
        card.classList.toggle('disabled', tooFew || tooMany);
        warn.classList.toggle('hidden', !tooFew && !tooMany);
        if (tooFew) warn.textContent = `En az ${def.minPlayers} oyuncu`;
        else if (tooMany) warn.textContent = `En fazla ${def.maxPlayers} oyuncu`;
      }
    },

    renderPlayers() {
      const all = [...room.players.values()];
      const connected = all.filter((p) => p.connected);
      $('count').textContent = `${connected.length}/8`;
      $('players').innerHTML = '';
      ui.playerSigEls.clear();
      for (const p of all) {
        const li = document.createElement('li');
        if (!p.connected) li.classList.add('off');
        const dot = document.createElement('span');
        dot.className = 'dot';
        dot.style.background = p.color;
        const name = document.createElement('span');
        name.textContent = p.name;
        li.append(dot, name);
        if (p.id > 0) {
          const sig = document.createElement('span');
          sig.className = 'sig';
          sig.innerHTML = '<i></i><i></i><i></i>';
          li.append(sig);
          ui.playerSigEls.set(p.id, sig);
          ui.updatePlayerRtt(p.id, p.rtt);
        }
        if (p.isHost) {
          const h = document.createElement('span');
          h.className = 'host';
          h.textContent = 'ODA SAHİBİ';
          li.append(h);
        }
        $('players').append(li);
      }
      $('lobbyHint').textContent = connected.length
        ? 'Oda sahibi telefondan oyunu seçip başlattığında oyun başlar.'
        : 'İlk giren oyuncu oda sahibi olur ve oyunu telefondan seçer.';
    },

    updatePlayerRtt(id, rtt) {
      const sig = ui.playerSigEls.get(id);
      if (!sig) return;
      sig.classList.remove('good', 'warn', 'bad');
      if (rtt == null) { sig.title = 'Gecikme ölçülüyor'; return; }
      sig.title = `${rtt} ms`;
      if (rtt < 40) sig.classList.add('good');
      else if (rtt < 90) sig.classList.add('warn');
      else sig.classList.add('bad');
    },

    updatePanels(phase, paused) {
      $('lobby').classList.toggle('hidden', phase !== 'lobby');
      $('results').classList.toggle('hidden', phase !== 'results');
      $('pauseOverlay').classList.toggle('hidden', !(phase === 'playing' && paused));
    },

    renderResults(results, def) {
      $('results').classList.toggle('sky-results', def?.id === 'planes3d');
      $('resultsTitle').textContent = def ? `${def.name} — Sonuçlar` : 'Oyun bitti';
      const ol = $('resultList');
      ol.innerHTML = '';
      for (const r of results || []) {
        const li = document.createElement('li');
        const rank = document.createElement('span');
        rank.className = 'rank';
        rank.textContent = `${r.rank != null ? r.rank : ''}.`;

        const dot = document.createElement('span');
        dot.className = 'dot';
        dot.style.background = r.color || '#ffcc00';

        const name = document.createElement('span');
        name.textContent = r.name;

        const right = document.createElement('span');
        right.className = 't';
        if (r.label != null) right.textContent = r.label;
        else if (r.time != null) right.textContent = fmtTime(r.time);
        else if (r.score != null) right.textContent = `${r.score} puan`;
        else right.textContent = 'bitiremedi';

        li.append(rank, dot, name, right);
        ol.append(li);
      }
    },
  };

  const fmtTime = (s) => `${Math.floor(s / 60)}:${(s % 60).toFixed(2).padStart(5, '0')}`;

  // ---------- 3. bgAnim: lobide sade animasyonlu arka plan ----------
  const bgAnim = {
    running: false,
    raf: 0,
    phase: 0,
    w: 1280,
    h: 720,
    dpr: 1,

    resize() {
      if (!bgAnim.running) return;
      bgAnim.dpr = window.devicePixelRatio || 1;
      bgAnim.w = innerWidth || 1280;
      bgAnim.h = innerHeight || 720;
      canvas.width = bgAnim.w * bgAnim.dpr;
      canvas.height = bgAnim.h * bgAnim.dpr;
    },

    start() {
      if (bgAnim.running) return;
      bgAnim.running = true;
      bgAnim.resize();
      let last = performance.now();
      const tick = (now) => {
        if (!bgAnim.running) return;
        const dt = Math.min(0.05, (now - last) / 1000);
        last = now;
        bgAnim.phase = (bgAnim.phase + dt * 24) % 64;
        bgAnim.draw();
        bgAnim.raf = requestAnimationFrame(tick);
      };
      bgAnim.raf = requestAnimationFrame(tick);
    },

    stop() {
      bgAnim.running = false;
      cancelAnimationFrame(bgAnim.raf);
    },

    draw() {
      const { w, h, dpr, phase } = bgAnim;
      bgCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      bgCtx.fillStyle = '#14161a';
      bgCtx.fillRect(0, 0, w, h);

      // Hafif kayan garaj ızgarası
      bgCtx.strokeStyle = '#1d2026';
      bgCtx.lineWidth = 1;
      bgCtx.beginPath();
      for (let x = -64 + phase; x < w + 64; x += 64) {
        bgCtx.moveTo(x, 0);
        bgCtx.lineTo(x, h);
      }
      for (let y = -64 + phase; y < h + 64; y += 64) {
        bgCtx.moveTo(0, y);
        bgCtx.lineTo(w, y);
      }
      bgCtx.stroke();

      // Köşelerde ince sarı vurgu çizgileri
      bgCtx.strokeStyle = 'rgba(255, 204, 0, 0.08)';
      bgCtx.lineWidth = 2;
      bgCtx.beginPath();
      for (let x = -h + phase * 2; x < w + h; x += 180) {
        bgCtx.moveTo(x, 0);
        bgCtx.lineTo(x + h * 0.4, h);
      }
      bgCtx.stroke();
    },
  };
  addEventListener('resize', () => bgAnim.resize());

  // ---------- 4. flow: ekran durum makinesi ----------
  const flow = {
    phase: 'lobby', // lobby | playing | results
    selectedGameId: games[0] ? games[0].id : null,
    activeGameId: null,
    paused: false,
    game: null,
    results: null,

    menuPayload() {
      return {
        selectedId: flow.selectedGameId,
        games: games.map((g) => ({
          id: g.id,
          name: g.name,
          description: g.description || '',
          minPlayers: g.minPlayers,
          maxPlayers: g.maxPlayers,
          controller: g.controller,
        })),
      };
    },

    broadcastMenu() {
      api.broadcast('menu:list', flow.menuPayload());
    },

    setPhase(p, layout, gameId) {
      flow.phase = p;
      if (p !== 'results') flow.results = null;
      room.epoch = null;
      ui.updatePanels(p, flow.paused);
      if (room.code) socket.emit('screen:state', { state: p, game: gameId || null, layout: layout || 'menu' });
      if (p === 'lobby') {
        bgAnim.start();
        if (room.code) flow.broadcastMenu();
      } else {
        bgAnim.stop();
      }
    },

    selectGame(id) {
      if (!games.some((g) => g.id === id)) return;
      flow.selectedGameId = id;
      ui.renderGames();
      flow.broadcastMenu();
    },

    moveSelection(delta) {
      if (!games.length) return;
      const cur = Math.max(0, games.findIndex((g) => g.id === flow.selectedGameId));
      const next = (cur + delta + games.length) % games.length;
      flow.selectGame(games[next].id);
    },

    startGame(id) {
      const targetId = id || flow.selectedGameId;
      const def = games.find((g) => g.id === targetId);
      if (!def) return;
      const connected = room.connectedPlayers();
      if (!connected.length) { toast('Önce en az bir oyuncu katılmalı'); return; }
      if (connected.length < def.minPlayers) {
        toast(`${def.name} için en az ${def.minPlayers} oyuncu gerekli`);
        return;
      }
      if (connected.length > def.maxPlayers) {
        toast(`${def.name} en fazla ${def.maxPlayers} oyuncu destekler`);
        return;
      }

      // Lobiden kalan katılım bildirimi ilk karelerde oyuncu göstergelerini örtmesin.
      if (lobbyToast) $('toast').classList.remove('on');
      if (flow.game) flow.game.destroy();
      bgAnim.stop();
      flow.paused = false;
      flow.activeGameId = def.id;
      flow.selectedGameId = def.id;
      ui.renderGames();

      flow.game = def.create(canvas, api, { ...(def.options || {}) });
      flow.setPhase('playing', def.controller, def.id);
      for (const p of connected) flow.game.addPlayer(p);
      flow.game.start();
    },

    pauseGame() {
      if (flow.phase !== 'playing' || !flow.game || flow.paused) return;
      flow.paused = true;
      room.epoch = null;
      if (flow.game.pause) flow.game.pause();
      ui.updatePanels(flow.phase, true);
      api.broadcast('game:paused', { paused: true });
    },

    resumeGame() {
      if (flow.phase !== 'playing' || !flow.game || !flow.paused) return;
      flow.paused = false;
      if (flow.game.resume) flow.game.resume();
      room.epoch = null;
      ui.updatePanels(flow.phase, false);
      api.broadcast('game:paused', { paused: false });
    },

    returnToLobby() {
      if (flow.game) {
        flow.game.destroy();
        flow.game = null;
      }
      flow.paused = false;
      flow.setPhase('lobby', 'menu', null);
    },

    showResults(results) {
      flow.results = results || [];
      const def = games.find((g) => g.id === flow.activeGameId);
      if (flow.game) {
        flow.game.destroy();
        flow.game = null;
      }
      flow.paused = false;
      ui.renderResults(results, def);
      api.broadcast('game:results', results || []);
      flow.setPhase('results', 'menu', flow.activeGameId);
    },

    handleAction(a) {
      if (!a) return;
      if (flow.phase === 'lobby') {
        if (!a.isHost) return;
        if (a.type === 'menu:prev') flow.moveSelection(-1);
        else if (a.type === 'menu:next') flow.moveSelection(1);
        else if (a.type === 'menu:focus' && a.gameId) flow.selectGame(a.gameId);
        else if (a.type === 'menu:select' || a.type === 'start') flow.startGame(a.gameId || flow.selectedGameId);
        return;
      }
      if (flow.phase === 'playing') {
        if (a.isHost && a.type === 'pause') {
          if (flow.paused) flow.resumeGame();
          else flow.pauseGame();
          return;
        }
        if (a.isHost && a.type === 'resume') { flow.resumeGame(); return; }
        if (a.isHost && a.type === 'menu:back') { flow.returnToLobby(); return; }
        if (!flow.paused && flow.game && flow.game.onAction) {
          flow.game.onAction(a.id, a);
        }
        return;
      }
      if (flow.phase === 'results') {
        if (!a.isHost) return;
        if (a.type === 'replay' || a.type === 'start' || a.type === 'menu:select') {
          flow.startGame(flow.activeGameId);
        } else if (a.type === 'menu:back') {
          flow.returnToLobby();
        }
      }
    },
  };

  $('resumeBtn').addEventListener('click', () => flow.resumeGame());
  $('pauseMenuBtn').addEventListener('click', () => flow.returnToLobby());

  // ---------- Bildirim ----------
  let toastTimer;
  let lobbyToast = false;
  function toast(msg, lobbyOnly = false) {
    lobbyToast = lobbyOnly;
    $('toast').textContent = msg;
    $('toast').classList.add('on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => $('toast').classList.remove('on'), 2200);
  }

  // Başlangıç
  ui.buildGameCards();
  bgAnim.start();
})();
