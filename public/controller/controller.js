// GameGaraje — telefon kumandası (bağlantı, katılma, sensör köprüsü ve düzen yöneticisi)
(() => {
  const LS = {
    get(k) { try { return localStorage.getItem(k); } catch { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch {} },
  };

  // ---------- Ortak sensör köprüsü (sensors.js / GGSensors kullanır) ----------
  const GGS = window.GGSensors;
  const sensors = {
    enable: () => GGS.start(),
    createFlightTilt: () => GGS.createFlightTilt(),
    getInversion: (axis) => !!GGS.settings[axis],
    toggleInversion: (axis) => {
      if (axis === 'invertRoll' || axis === 'invertPitch') GGS.updateSettings({ [axis]: !GGS.settings[axis] });
    },
    getMode: () => GGS.getControlMode(),
    setMode: (m) => GGS.setControlMode(m),
    toggleMode: () => GGS.toggleControlMode(),
    onModeChange: (fn) => GGS.onModeChange(fn),
    calibrate: () => {
      GGS.calibrate();
      if (GGS.settings.vibrate && navigator.vibrate) navigator.vibrate(30);
    },
    readSteer: () => GGS.readSteer(),
    readRoll: () => GGS.readRoll(),
    readPitch: () => GGS.readPitch(),
    getWarning: () => GGS.getLastWarning(),
  };

  // ---------- Düzen kayıt sistemi ----------
  const layouts = {};
  window.GGC = {
    layouts,
    sensors,
    stickAxes(dx, dy, radius) {
      const distance = Math.hypot(dx, dy);
      const deadzone = 0.12;
      const magnitude = Math.max(0, (Math.min(1, distance / radius) - deadzone) / (1 - deadzone));
      const scale = magnitude / (distance || 1);
      return { x: Math.round(dx * scale * 100) / 100, y: Math.round(dy * scale * 100) / 100 };
    },
    registerLayout(name, def) {
      if (name && def) layouts[name] = def;
    },
  };

  // ---------- Uygulama başlangıcı ----------
  document.addEventListener('DOMContentLoaded', () => {
    const $ = (id) => document.getElementById(id);
    const socket = io({ transports: ['websocket'], autoConnect: true });

    const state = {
      room: null,
      token: null,
      me: null,
      roomState: 'lobby',
      game: null,
      layout: 'menu',
      paused: false,
      players: [],
      menu: { selectedId: null, games: [] },
      results: [],
      rtt: null,
    };

    let currentLayoutName = null;
    let currentLayout = null;
    let lastSent = '';
    let pendingRtt = null;
    let sequence = 0;
    let epoch = 0;
    let serverOffset = 0;
    let joined = false;

    function showView(view) {
      document.querySelectorAll('.view').forEach((v) => v.classList.toggle('active', v.id === view));
    }

    function overlay(msg) {
      $('overlay').classList.toggle('hidden', !msg);
      $('overlayMsg').textContent = msg || '';
    }

    function updateA2hsTip() {
      const tip = $('a2hsTip');
      if (!tip) return;
      const isIos = /iPad|iPhone|iPod/.test(navigator.userAgent) ||
        (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
      const isStandalone = window.navigator.standalone === true ||
        (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches);
      const dismissed = LS.get('gg_a2hs_dismissed') === '1';
      const show = !!(state.room && state.roomState === 'lobby' && isIos && !isStandalone && !dismissed);
      tip.classList.toggle('hidden', !show);
    }

    function updatePauseUi() {
      const isLobby = !!(state.room && state.roomState === 'lobby');
      $('settingsBtn').classList.toggle('hidden', !isLobby);
      if (!isLobby && window.GGSettings && window.GGSettings.isOpen()) {
        window.GGSettings.close();
      }
      if (!isLobby && $('sensorNotice')) $('sensorNotice').classList.add('hidden');
      updateA2hsTip();
      const isHostPlaying = !!(state.me && state.me.isHost && state.roomState === 'playing');
      $('pauseHoldBtn').classList.toggle('hidden', !isHostPlaying);
      $('pauseSheet').classList.toggle('hidden', !(state.roomState === 'playing' && state.paused));
      const isHost = !!(state.me && state.me.isHost);
      $('pauseHostBtns').classList.toggle('hidden', !isHost);
      $('pauseSheetMsg').textContent = isHost
        ? 'Oyun duraklatıldı.'
        : 'Oda sahibinin devam etmesi bekleniyor…';
    }

    const ctx = {
      sensors,
      getState() { return state; },
      sendAction(payload) {
        if (!socket.connected || !joined) return;
        socket.emit('action', { ...payload, epoch });
      },
      vibrate(ms) {
        if (navigator.vibrate) navigator.vibrate(ms || 30);
      },
      setHudText(text) {
        $('hudText').textContent = text || '';
      },
    };

    function switchLayout(target) {
      const name = layouts[target] ? target : 'menu';
      document.body.classList.toggle('need-landscape', !!(state.room && name !== 'menu'));

      if (currentLayoutName === name && currentLayout) {
        if (currentLayout.onRoomUpdate) currentLayout.onRoomUpdate(state);
        return;
      }
      if (currentLayout && currentLayout.unmount) currentLayout.unmount();
      $('layoutRoot').innerHTML = '';
      $('hudText').textContent = '';
      lastSent = '';
      currentLayoutName = name;
      currentLayout = layouts[name] || null;
      if (currentLayout && currentLayout.mount) currentLayout.mount($('layoutRoot'), ctx);
    }

    function applyRoomState({ state: roomState, layout: layoutName, game: gameId, paused, epoch: revision }) {
      epoch = revision;
      state.roomState = roomState || 'lobby';
      state.game = gameId || null;
      showIdentity();
      state.paused = state.roomState === 'playing' && !!paused;
      const target = layoutName || (state.roomState === 'playing' ? 'drive' : 'menu');
      state.layout = target;
      showView('play');
      updatePauseUi();
      const variant = target + ':' + state.game;
      switchLayout(layouts[variant] ? variant : target);
    }

    // ---------- Katılma ----------
    const params = new URLSearchParams(location.search);
    $('code').value = (params.get('room') || '').toUpperCase();
    $('name').value = LS.get('gg_name') || '';
    if ($('code').value) $('name').focus();

    $('joinBtn').addEventListener('click', async () => {
      const code = $('code').value.trim().toUpperCase();
      const name = $('name').value.trim() || 'Oyuncu';
      if (code.length !== 4) { $('joinErr').textContent = '4 harfli oda kodunu gir.'; return; }
      LS.set('gg_name', name);
      await sensors.enable();      // iOS izin isteği kullanıcı dokunuşunda olmalı
      goFullscreen();
      join(code, name);
    });

    function join(code, name) {
      $('joinErr').textContent = '';
      const token = state.room === code && state.token ? state.token : LS.get('gg_token_' + code);
      const sentAt = performance.now();
      socket.emit('controller:join', { code, name, token }, (res) => {
        if (!res || !res.ok) {
          leaveRoom({ reason: (res && res.error) || 'Bağlanılamadı.' });
          return;
        }
        joined = true;
        lastSent = '';
        serverOffset = res.serverTime - (sentAt + performance.now()) / 2;
        state.room = code;
        state.token = res.token;
        LS.set('gg_token_' + code, res.token);
        setMe(res.player);
        applyRoomState(res);
        overlay(null);
      });
    }

    socket.on('connect', () => {
      if (state.room) join(state.room, LS.get('gg_name') || 'Oyuncu');
    });
    socket.on('disconnect', () => {
      joined = false;
      cancelHold();
      currentLayout?.resetInput?.();
      if (state.room) overlay('Bağlantı koptu, yeniden bağlanılıyor…');
    });
    socket.on('room:closed', leaveRoom);
    function leaveRoom(info) {
      joined = false;
      cancelHold();
      state.room = null;
      state.token = state.me = null;
      state.paused = false;
      state.results = [];
      state.players = [];
      state.menu = { selectedId: null, games: [] };
      if (currentLayout && currentLayout.unmount) currentLayout.unmount();
      currentLayout = null;
      currentLayoutName = null;
      document.body.classList.remove('need-landscape');
      overlay(null);
      showView('join');
      $('joinErr').textContent = info?.reason || 'Oyun ekranı kapandı. Yeni oda koduyla tekrar katıl.';
    }

    function showIdentity() {
      if (!state.me) return;
      const flight = state.game === 'planes3d' && state.roomState === 'playing';
      $('meBadge').textContent = (flight ? '#' + state.me.id + ' · ' : '') + state.me.name;
      $('meBadge').style.background = state.me.color;
    }

    function setMe(p) {
      state.me = { ...(state.me || {}), ...p };
      showIdentity();
      updatePauseUi();
      if (currentLayout && currentLayout.onRoomUpdate) currentLayout.onRoomUpdate(state);
    }

    socket.on('player:you', setMe);
    socket.on('room:players', (list) => {
      state.players = Array.isArray(list) ? list : [];
      if (currentLayout && currentLayout.onRoomUpdate) currentLayout.onRoomUpdate(state);
    });
    socket.on('room:state', applyRoomState);
    socket.on('menu:list', (payload) => {
      if (!payload) return;
      state.menu = payload;
      if (currentLayout && currentLayout.onRoomUpdate) currentLayout.onRoomUpdate(state);
    });
    socket.on('game:results', (results) => {
      state.results = Array.isArray(results) ? results : [];
      if (currentLayout && currentLayout.onRoomUpdate) currentLayout.onRoomUpdate(state);
    });
    socket.on('game:paused', ({ paused, epoch: revision }) => {
      epoch = revision;
      state.paused = !!paused;
      if (paused) currentLayout?.resetInput?.();
      lastSent = '';
      updatePauseUi();
    });
    socket.on('hud:update', (data) => {
      if (!data) return;
      if (data.text !== undefined) $('hudText').textContent = data.text || '';
      if (currentLayout && currentLayout.onHud) currentLayout.onHud(data);
    });
    socket.on('race:info', ({ text }) => {
      $('hudText').textContent = text || '';
      if (currentLayout && currentLayout.onHud) currentLayout.onHud({ text });
    });
    socket.on('vibrate', ({ ms }) => {
      if (GGS.settings.vibrate && navigator.vibrate) navigator.vibrate(ms || 60);
    });

    // ---------- Host ⏸ (0.6 sn basılı tut) + duraklatma butonları ----------
    let holdTimer = null;
    const pauseBtn = $('pauseHoldBtn');
    function cancelHold() {
      clearTimeout(holdTimer);
      holdTimer = null;
      pauseBtn.classList.remove('holding');
    }
    pauseBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (!state.me || !state.me.isHost || state.roomState !== 'playing') return;
      pauseBtn.classList.add('holding');
      holdTimer = setTimeout(() => {
        cancelHold();
        ctx.vibrate(30);
        ctx.sendAction({ type: 'pause' });
      }, 600);
    });
    pauseBtn.addEventListener('pointerup', cancelHold);
    pauseBtn.addEventListener('pointercancel', cancelHold);
    pauseBtn.addEventListener('pointerleave', cancelHold);
    pauseBtn.addEventListener('contextmenu', (e) => e.preventDefault());

    $('ctrlResumeBtn').addEventListener('click', () => ctx.sendAction({ type: 'resume' }));
    $('ctrlMenuBtn').addEventListener('click', () => ctx.sendAction({ type: 'menu:back' }));
    $('settingsBtn').addEventListener('click', () => {
      if (state.roomState === 'lobby' && window.GGSettings) window.GGSettings.open();
    });
    $('a2hsClose').addEventListener('click', () => {
      LS.set('gg_a2hs_dismissed', '1');
      $('a2hsTip').classList.add('hidden');
    });

    // ---------- RTT gecikme ölçümü (2 sn) ----------
    $('rttBadge').addEventListener('click', () => {
      $('rttText').classList.toggle('hidden');
    });

    function updateRttUi(ms) {
      state.rtt = ms;
      const badge = $('rttBadge');
      badge.classList.remove('good', 'warn', 'bad');
      if (ms < 40) badge.classList.add('good');
      else if (ms < 90) badge.classList.add('warn');
      else badge.classList.add('bad');
      $('rttText').textContent = `${ms} ms`;
    }

    setInterval(() => {
      if (!socket.connected) return;
      const t0 = performance.now();
      socket.emit('gg:ping', t0, (sent, serverTime) => {
        const ms = Math.max(0, Math.round(performance.now() - sent));
        if (ms < 400) serverOffset = serverTime - sent - ms / 2;
        updateRttUi(ms);
        if (state.room) {
          if (state.roomState === 'playing' && !state.paused) pendingRtt = ms;
          else socket.emit('input', { rtt: ms });
        }
      });
    }, 2000);

    // ---------- 30 Hz girdi döngüsü ----------
    let lastSample = 0;
    setInterval(() => {
      if (!socket.connected || !joined || state.roomState !== 'playing' || state.paused) return;
      if (!currentLayout || !currentLayout.readInput) return;
      const payload = currentLayout.readInput();
      if (!payload) return;
      const key = JSON.stringify(payload);
      const now = performance.now();
      if (pendingRtt !== null) {
        payload.rtt = pendingRtt;
        pendingRtt = null;
      } else if (key === lastSent) {
        if (currentLayout.refreshMs ? now - lastSample < currentLayout.refreshMs : Math.random() >= 0.15) return;
      }
      if (currentLayout.refreshMs) {
        payload.epoch = epoch;
        payload.q = ++sequence;
        payload.t = Math.round(now + serverOffset);
        socket.volatile.emit('input', payload);
      } else socket.emit('input', payload);
      lastSample = now;
      lastSent = key;
    }, 33);

    // ---------- Ekranı açık tut + tam ekran ----------
    let wakeLock = null;
    async function keepAwake() {
      try { if ('wakeLock' in navigator) wakeLock = await navigator.wakeLock.request('screen'); } catch {}
    }
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') keepAwake(); });
    function goFullscreen() {
      keepAwake();
      const el = document.documentElement;
      const req = el.requestFullscreen || el.webkitRequestFullscreen;
      if (req) {
        Promise.resolve(req.call(el)).then(() => {
          if (screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(() => {});
        }).catch(() => {});
      }
    }
  });
})();
