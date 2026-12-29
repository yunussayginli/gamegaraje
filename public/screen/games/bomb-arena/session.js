// Bomba Arenası — Oturum yöneticisi, HUD ve platform oyun kayıtları (Bomba Paslama + Bomba Yakartop)
(function () {
  const MAX_PLAYERS = 8;

  function el(tag, className, text) {
    const target = document.createElement(tag);
    if (className) target.className = className;
    if (text != null) target.textContent = text;
    return target;
  }

  class BombArenaSession {
    constructor(canvas, api, opts = {}) {
      this.canvas = canvas;
      this.api = api;
      this.mode = opts.mode === 'dodge' ? 'dodge' : 'pass';
      this.title = this.mode === 'dodge' ? 'Bomba Yakartop' : 'Bomba Paslama';
      this.phase = 'new'; // new | loading | active | paused | closed
      this.roster = new Map();
      this.sim = null;
      this.engine = null;
      this.sceneView = null;
      this.audio = null;
      this.raf = 0;
      this.lastTime = 0;
      this.lastHud = new Map();
      this.lastUrgentSec = -1;
      this.resultsSent = false;

      // Ekran katmanı
      this.root = el('section', 'ba-session');
      this.stageHost = el('div', 'ba-stage');
      this.tagsLayer = el('div', 'ba-tags');
      this.hud = el('div', 'ba-hud');

      this.rosterBar = el('div', 'ba-roster');
      this.timerBox = el('div', 'ba-timer-box');
      this.roundEl = el('div', 'ba-round', this.title);
      this.clockEl = el('div', 'ba-clock display', '—');
      this.subEl = el('div', 'ba-sub', '3D Arena hazırlanıyor…');
      this.timerBox.append(this.roundEl, this.clockEl, this.subEl);

      this.soundBtn = el('button', 'ba-sound-btn', '🔇 Sesi aç');
      this.soundBtn.type = 'button';
      this.soundBtn.addEventListener('click', () => this.toggleSound());

      this.bannerEl = el('div', 'ba-banner display hidden');

      this.hud.append(this.rosterBar, this.timerBox, this.soundBtn, this.bannerEl);
      this.root.append(this.stageHost, this.tagsLayer, this.hud);
    }

    addPlayer(p) {
      if (this.phase === 'closed' || !p || !Number.isSafeInteger(p.id)) return;
      const entry = {
        id: p.id,
        name: p.name || 'Oyuncu',
        color: p.color || '#ffcc00',
        connected: p.connected !== false,
      };
      this.roster.set(entry.id, entry);
      if (this.sim) {
        this.sim.addPlayer(entry);
        this.renderRoster();
        this.syncPhones(true);
      }
    }

    setConnected(id, connected) {
      const entry = this.roster.get(id);
      if (entry) entry.connected = !!connected;
      if (this.sim) {
        this.sim.setConnected(id, connected);
        this.renderRoster();
        if (connected) this.syncPhones(true);
      }
    }

    removePlayer(id) {
      this.roster.delete(id);
      this.lastHud.delete(id);
      if (this.sim) {
        this.sim.removePlayer(id);
        this.renderRoster();
        this.syncPhones(true);
        if (!this.roster.size && this.phase !== 'closed') {
          this.api.returnToLobby();
        }
      }
    }

    onInput(id, data) {
      if (this.phase !== 'active' || !this.sim) return;
      this.sim.setInput(id, data);
    }

    onAction(id, action) {
      if (this.phase !== 'active' || !this.sim) return;
      this.sim.onAction(id, action);
    }

    start() {
      if (this.phase !== 'new') return;
      this.phase = 'loading';
      this.canvas.after(this.root);
      this.boot();
    }

    async boot() {
      try {
        const [engineMod, simMod, sceneMod, audioMod] = await Promise.all([
          this.api.engine.load(),
          import('./sim.mjs'),
          import('./scene.mjs'),
          import('./audio.mjs'),
        ]);
        if (this.phase === 'closed') return;

        this.engine = engineMod.open(this.stageHost, { antialias: true });
        this.onContextLost = (e) => {
          e.preventDefault();
          this.showError(new Error('WebGL bağlamı kesildi'));
        };
        this.engine.renderer.domElement.addEventListener('webglcontextlost', this.onContextLost);
        this.sim = new simMod.BombArenaSim({ mode: this.mode });
        for (const p of this.roster.values()) this.sim.addPlayer(p);

        this.sceneView = sceneMod.createArenaScene(this.engine, this.tagsLayer);
        this.audio = audioMod.createArenaAudio();
        this.sim.start();

        this.phase = 'active';
        this.root.classList.add('is-ready');
        this.renderRoster();
        this.syncPhones(true);

        this.lastTime = performance.now();
        const loop = (now) => {
          if (this.phase === 'closed') return;
          const dt = Math.min(0.05, Math.max(0, (now - this.lastTime) / 1000));
          this.lastTime = now;
          this.frame(dt);
          this.raf = requestAnimationFrame(loop);
        };
        this.raf = requestAnimationFrame(loop);
      } catch (err) {
        this.showError(err);
      }
    }

    showError(err) {
      if (this.phase === 'closed') return;
      console.warn(`${this.title} 3D sahnesi açılamadı.`, err);
      this.cleanupEngine();
      this.root.classList.add('is-error');
      this.hud.innerHTML = '';
      const box = el('div', 'ba-error-card');
      box.append(
        el('h2', 'display', `${this.title} açılamadı`),
        el('p', '', 'Tarayıcı bu sayfada WebGL 3D bağlamını açamadı veya önceki bir GPU kaybı nedeniyle geçici olarak engelledi. Chrome’u tamamen kapatıp açın (adres çubuğuna chrome://restart yazabilirsiniz) ve tekrar deneyin.')
      );
      const back = el('button', 'btn primary', 'Lobiye dön');
      back.type = 'button';
      back.addEventListener('click', () => this.api.returnToLobby());
      box.append(back);
      this.hud.append(box);
    }

    toggleSound() {
      if (!this.audio) return;
      const on = this.audio.setEnabled(!this.audio.enabled);
      this.soundBtn.textContent = on ? '🔊 Ses açık' : '🔇 Sesi aç';
      this.soundBtn.classList.toggle('is-on', on);
    }

    frame(dt) {
      if (!this.sim || !this.sceneView) return;
      const events = this.phase === 'active' ? this.sim.step(dt) : [];
      this.handleSimEvents(events);
      this.sceneView.update(this.sim, this.phase === 'active' ? dt : 0, events);
      if (this.audio && this.phase === 'active') this.audio.update(this.sim, dt, events);
      this.updateHud();
      this.syncPhones(false);
    }

    handleSimEvents(events) {
      for (const ev of events) {
        if (ev.type === 'pass' || ev.type === 'carrier-transfer') {
          this.api.sendTo(ev.to, 'vibrate', { ms: 120 });
          this.lastUrgentSec = -1;
          this.renderRoster();
        } else if (ev.type === 'round-start') {
          this.lastUrgentSec = -1;
          this.api.sendTo(ev.carrierId, 'vibrate', { ms: 100 });
          this.renderRoster();
        } else if (ev.type === 'explode') {
          this.api.broadcast('vibrate', { ms: 260 });
          this.renderRoster();
        } else if (ev.type === 'match-end') {
          this.api.broadcast('vibrate', { ms: 180 });
          this.renderRoster();
        } else if (ev.type === 'match-results' && !this.resultsSent) {
          this.resultsSent = true;
          this.api.finished(ev.results);
        } else if (ev.type === 'empty') {
          this.api.returnToLobby();
        }
      }

      // Son 3 saniyede ebe telefonuna her saniye uyarı titreşimi
      if (this.sim.phase === 'active' && this.sim.bomb.timer <= 3 && this.sim.bomb.timer > 0) {
        const sec = Math.ceil(this.sim.bomb.timer);
        if (sec !== this.lastUrgentSec) {
          this.lastUrgentSec = sec;
          if (this.sim.bomb.carrierId != null) {
            this.api.sendTo(this.sim.bomb.carrierId, 'vibrate', { ms: 50 });
          }
        }
      }
    }

    renderRoster() {
      if (!this.sim) return;
      this.rosterBar.innerHTML = '';
      for (const id of this.sim.order) {
        const p = this.sim.players.get(id);
        if (!p || p.spectator) continue;
        const chip = el('span', 'ba-chip');
        chip.classList.toggle('is-dead', !p.alive);
        chip.classList.toggle('is-carrier', p.alive && this.sim.bomb.carrierId === p.id);
        chip.classList.toggle('is-offline', !p.connected);
        const dot = el('i', 'ba-dot');
        dot.style.background = p.color;
        chip.append(dot, document.createTextNode(p.name));
        this.rosterBar.append(chip);
      }
    }

    updateHud() {
      const sim = this.sim;
      const alive = sim.alivePlayers();
      const carrier = sim.players.get(sim.bomb.carrierId);

      this.roundEl.textContent = `TUR ${sim.round} · ${alive.length} KİŞİ KALDI`;

      if (sim.phase === 'countdown') {
        const n = Math.max(1, Math.ceil(sim.phaseTimer));
        this.clockEl.textContent = `${sim.bomb.timer.toFixed(1)} sn`;
        this.clockEl.classList.remove('is-urgent');
        this.subEl.textContent = carrier ? `Ebe: ${carrier.name}` : 'Hazırlan!';
        this.bannerEl.textContent = `HAZIRLAN… ${n}`;
        this.bannerEl.classList.remove('hidden', 'is-elim', 'is-win');
      } else if (sim.phase === 'active') {
        this.clockEl.textContent = `${sim.bomb.timer.toFixed(1)} sn`;
        this.clockEl.classList.toggle('is-urgent', sim.bomb.timer <= 3.2);
        this.bannerEl.classList.add('hidden');

        if (!carrier) {
          this.subEl.textContent = '';
        } else if (this.mode === 'pass') {
          this.subEl.textContent = `💣 ${carrier.name} bombayı taşıyor · Dokunup pasla!`;
        } else if (sim.bomb.state === 'held') {
          this.subEl.textContent = `🎯 ${carrier.name} nişan alıyor · A ile fırlat!`;
        } else if (sim.bomb.state === 'flying') {
          this.subEl.textContent = '☄️ Bomba havada!';
        } else if (sim.bomb.state === 'loose') {
          this.subEl.textContent = `💣 ${carrier.name}: Topa koş ya da B ile çağır (2 sn)`;
        } else if (sim.bomb.state === 'recalling') {
          this.subEl.textContent = `⏳ ${carrier.name} topu çağırıyor (${sim.bomb.recallLeft.toFixed(1)} sn)`;
        } else if (sim.bomb.state === 'returning') {
          this.subEl.textContent = `↩️ Top ${carrier.name} eline dönüyor!`;
        }
      } else if (sim.phase === 'roundEnd') {
        this.clockEl.textContent = 'PATLADI!';
        this.clockEl.classList.add('is-urgent');
        const dead = sim.lastEliminated;
        this.subEl.textContent = 'Sonraki tur hazırlanıyor…';
        this.bannerEl.textContent = dead ? `💥 ${dead.name} ELENDİ!` : '💥 PATLAMA!';
        this.bannerEl.classList.remove('hidden', 'is-win');
        this.bannerEl.classList.add('is-elim');
      } else if (sim.phase === 'finished') {
        const winner = sim.players.get(sim.winnerId);
        this.clockEl.textContent = 'BİTTİ!';
        this.clockEl.classList.remove('is-urgent');
        this.subEl.textContent = 'Sonuç ekranına geçiliyor…';
        this.bannerEl.textContent = winner ? `🏆 ${winner.name} KAZANDI!` : 'MAÇ BİTTİ';
        this.bannerEl.classList.remove('hidden', 'is-elim');
        this.bannerEl.classList.add('is-win');
      }
    }

    syncPhones(force) {
      if (!this.sim || !this.api.setControllerHud) return;
      const sim = this.sim;
      const aliveCount = sim.alivePlayers().length;
      const sec = Math.ceil(sim.bomb.timer);

      for (const p of sim.players.values()) {
        if (!p.connected) continue;
        let labels;
        let text;

        if (!p.alive) {
          labels = {};
          text = p.spectator ? 'İzleyici · Sonraki maçta katılacaksın' : '💥 ELENDİN · İzliyorsun';
        } else if (sim.phase === 'finished') {
          labels = {};
          text = p.id === sim.winnerId ? '🏆 ŞAMPİYON SENSİN!' : 'Maç bitti';
        } else if (sim.bomb.carrierId === p.id) {
          if (this.mode === 'pass') {
            labels = { a: 'ATIL' };
            text = `🔥 BOMBA SENDE! ${sec} sn · Birine dokun!`;
          } else if (sim.bomb.state === 'held') {
            labels = { a: 'FIRLAT' };
            text = `🎯 BOMBA SENDE! ${sec} sn · A ile fırlat`;
          } else if (sim.bomb.state === 'recalling') {
            labels = { a: 'ATIL', b: 'GELİYOR…' };
            text = `⏳ Top geliyor: ${sim.bomb.recallLeft.toFixed(1)} sn · Bomba: ${sec} sn`;
          } else if (sim.bomb.state === 'returning') {
            labels = { a: 'ATIL' };
            text = `↩️ Top eline dönüyor! · ${sec} sn`;
          } else {
            labels = { a: 'ATIL', b: 'ÇAĞIR 2sn' };
            text = `💣 Topa koş veya B ile çağır · ${sec} sn`;
          }
        } else {
          labels = { a: 'ATIL' };
          text = `KAÇ! ${aliveCount} kişi kaldı · ${sec} sn`;
        }

        const key = `${text}|${labels.a || ''}|${labels.b || ''}`;
        if (!force && this.lastHud.get(p.id) === key) continue;
        this.lastHud.set(p.id, key);
        this.api.setControllerHud(p.id, { labels, text });
      }
    }

    pause() {
      if (this.phase !== 'active') return;
      this.phase = 'paused';
      this.sim?.pause();
      this.audio?.pause();
    }

    resume() {
      if (this.phase !== 'paused') return;
      this.phase = 'active';
      this.lastTime = performance.now();
      this.sim?.resume();
      this.audio?.resume();
    }

    cleanupEngine() {
      cancelAnimationFrame(this.raf);
      this.raf = 0;
      if (this.engine && this.onContextLost) {
        this.engine.renderer.domElement.removeEventListener('webglcontextlost', this.onContextLost);
        this.onContextLost = null;
      }
      this.sceneView?.dispose();
      this.sceneView = null;
      this.engine?.dispose();
      this.engine = null;
      this.audio?.dispose();
      this.audio = null;
    }

    destroy() {
      this.phase = 'closed';
      this.cleanupEngine();
      this.root.remove();
      this.roster.clear();
      this.lastHud.clear();
      this.sim = null;
    }
  }

  // ---------- Lobi Küçük Resimleri (harici dosya yok) ----------
  function drawPassThumb(ctx, w, h) {
    ctx.fillStyle = '#141923';
    ctx.fillRect(0, 0, w, h);

    // 3D hissi veren ızgara zemin
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 1;
    for (let x = 20; x < w; x += 28) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
    }
    for (let y = 20; y < h; y += 24) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    }

    // Ebe + parlak tehlike halkası
    ctx.strokeStyle = 'rgba(255, 77, 77, 0.7)';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(76, 72, 26, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#ff4d4d';
    ctx.beginPath(); ctx.arc(76, 72, 16, 0, Math.PI * 2); ctx.fill();

    // Bomba simgesi
    ctx.fillStyle = '#1b1d24';
    ctx.beginPath(); ctx.arc(104, 52, 13, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#ff9500';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = '#ffdd44';
    ctx.beginPath(); ctx.arc(110, 39, 4, 0, Math.PI * 2); ctx.fill();

    // Kaçan oyuncu
    ctx.fillStyle = '#3da5ff';
    ctx.beginPath(); ctx.arc(174, 72, 16, 0, Math.PI * 2); ctx.fill();

    // Hız okları
    ctx.strokeStyle = '#ffcc00';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(114, 72); ctx.lineTo(146, 72);
    ctx.lineTo(138, 64); ctx.moveTo(146, 72); ctx.lineTo(138, 80);
    ctx.stroke();
  }

  function drawDodgeThumb(ctx, w, h) {
    ctx.fillStyle = '#141923';
    ctx.fillRect(0, 0, w, h);

    // 3D engel blokları
    ctx.fillStyle = '#394659';
    ctx.fillRect(96, 18, 48, 18);
    ctx.fillRect(96, 98, 48, 18);
    ctx.fillStyle = '#eab308';
    ctx.fillRect(96, 18, 48, 4);
    ctx.fillRect(96, 98, 48, 4);

    // Nişan çizgisi
    ctx.save();
    ctx.setLineDash([6, 5]);
    ctx.strokeStyle = '#ffdd44';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(56, 68);
    ctx.lineTo(182, 68);
    ctx.stroke();
    ctx.restore();

    // Fırlatan ebe
    ctx.fillStyle = '#4dff88';
    ctx.beginPath(); ctx.arc(54, 68, 15, 0, Math.PI * 2); ctx.fill();

    // Uçan bomba topu
    ctx.fillStyle = '#ff6b00';
    ctx.beginPath(); ctx.arc(124, 68, 12, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff3b0';
    ctx.beginPath(); ctx.arc(121, 64, 4, 0, Math.PI * 2); ctx.fill();

    // Hedef oyuncu + nişan halkası
    ctx.fillStyle = '#ff4d4d';
    ctx.beginPath(); ctx.arc(188, 68, 15, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#ffdd44';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(188, 68, 22, 0, Math.PI * 2); ctx.stroke();
  }

  window.BombArenaSession = BombArenaSession;
  if (window.GG && window.GG.registerGame) {
    window.GG.registerGame({
      id: 'bomb-pass',
      name: 'Bomba Paslama',
      description: '3D arenada bombayı temasla pasla! Süre bitince elinde kalan elenir, son 1 kişi kazanır.',
      minPlayers: 2,
      maxPlayers: MAX_PLAYERS,
      controller: 'gamepad',
      options: { mode: 'pass' },
      create: (canvas, api, opts) => new BombArenaSession(canvas, api, opts),
      drawThumbnail: drawPassThumb,
    });

    window.GG.registerGame({
      id: 'bomb-dodge',
      name: 'Bomba Yakartop',
      description: '3D arenada nişan al ve fırlat! Iskalarsan topa koş veya B ile 2 sn geri çağır. Son 1 kişi kazanır.',
      minPlayers: 2,
      maxPlayers: MAX_PLAYERS,
      controller: 'gamepad',
      options: { mode: 'dodge' },
      create: (canvas, api, opts) => new BombArenaSession(canvas, api, opts),
      drawThumbnail: drawDodgeThumb,
    });
  }
})();
