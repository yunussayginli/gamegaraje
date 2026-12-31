// Sky Combat — oda ve kumanda kontrolü, isteğe bağlı 3D önizleme.
(function () {
  const MAX_PLAYERS = 8;

  function element(tag, className, text) {
    const node = document.createElement(tag);
    node.className = className;
    if (text) node.textContent = text;
    return node;
  }

  class SkyCombatSession {
    constructor(canvas, api) {
      this.canvas = canvas;
      this.api = api;
      this.phase = 'new';
      this.players = new Map();
      this.panel = element('section', 'sky-session');
      this.count = element('strong', 'sky-count');
      this.list = element('ul', 'sky-pilots');
      const header = element('header', 'sky-heading');
      header.append(element('h1', 'display', 'Sky Combat'), this.count);
      this.stage = element('span', 'sky-stage', 'MOUNTAIN VALLEY  /  SAHNE YÜKLENİYOR');
      this.hint = element('p', 'sky-hint', 'Telefonunda joystick veya jiroskop seç.');
      this.panel.append(
        this.stage, header, this.hint,
        this.list,
        element('footer', '', 'Lobiye dönmek için oda sahibi ⏸ tuşunu basılı tutup “Menüye dön”ü seçebilir.')
      );
    }

    addPlayer(player) {
      if (this.phase === 'closed' || !Number.isSafeInteger(player.id)) return;
      let pilot = this.players.get(player.id);
      if (!pilot) {
        // Sunucu sınırı bağlı oyunculara uygular. Kopuk satır yeni katılımı engellemesin.
        if (this.players.size >= MAX_PLAYERS) {
          for (const [id, previous] of this.players) {
            if (!previous.connected) {
              this.removePlayer(id);
              break;
            }
          }
          if (this.players.size >= MAX_PLAYERS) return;
        }
        const row = element('li', 'sky-pilot');
        const name = element('strong', 'sky-name');
        name.dataset.number = player.id;
        const status = element('span', 'sky-status');
        row.append(name, status);
        this.list.append(row);
        const used = new Set([...this.players.values()].map((p) => p.slot));
        let slot = 0;
        while (used.has(slot)) slot++;
        pilot = { id: player.id, row, name, status, slot, connected: false, checked: false };
        this.players.set(player.id, pilot);
      }
      pilot.name.textContent = player.name;
      pilot.color = player.color;
      pilot.row.style.borderLeftColor = player.color;
      this.setConnected(player.id, player.connected !== false);
    }

    setConnected(id, connected) {
      const pilot = this.players.get(id);
      if (!pilot || pilot.connected === connected) return;
      pilot.connected = connected;
      pilot.flight?.neutral();
      pilot.pending = null;
      pilot.expires = 0;
      pilot.checked = false;
      pilot.row.dataset.state = connected ? 'waiting' : 'offline';
      pilot.status.textContent = connected ? 'HIZ bekleniyor' : 'Bağlantı koptu';
      this.updateCount();
    }

    removePlayer(id) {
      const pilot = this.players.get(id);
      if (!pilot) return;
      pilot.row.remove();
      this.players.delete(id);
      this.updateCount();
      if (!this.players.size && this.phase !== 'new') this.api.returnToLobby();
    }

    updateCount() {
      let connected = 0;
      for (const pilot of this.players.values()) if (pilot.connected) connected++;
      this.count.textContent = connected + ' / ' + MAX_PLAYERS + ' bağlı';
      this.preview?.configure();
    }

    start() {
      if (this.phase !== 'new') return;
      this.phase = 'active';
      this.canvas.after(this.panel);
      this.updateCount();
      if (this.api.engine) this.loadPreview();
    }

    async loadPreview() {
      try {
        const [engine, preview] = await Promise.all([
          this.api.engine.load(), import('./preview.mjs'),
          import('./fdm/engine.mjs').then((fdm) => fdm.loadDynamics()),
        ]);
        if (this.phase === 'closed') return;
        this.preview = preview.openPreview(this, engine);
        await this.preview.start();
      } catch (error) {
        this.unavailable(error);
      }
    }

    unavailable(error) {
      if (this.phase === 'closed' || this.failed) return;
      this.failed = true;
      console.warn('Sky Combat sahnesi açılamadı.', error);
      this.preview?.dispose();
      this.preview = null;
      this.panel.classList.remove('is-ready');
      const flightError = error?.code === 'FDM_LOAD';
      this.stage.textContent = flightError ? 'MOUNTAIN VALLEY  /  UÇUŞ MOTORU YÜKLENEMEDİ'
        : 'MOUNTAIN VALLEY  /  3D ÖNİZLEME AÇILAMADI';
      this.hint.textContent = flightError
        ? 'JSBSim yüklenemedi. Bağlantıyı kontrol edip tekrar dene. Hata sürerse oyun sunucusunun güncel sürümle çalıştığını kontrol et.'
        : 'WebGL veya sahne kaynağı kullanılamıyor. Kumanda testi çalışmaya devam ediyor.';
      const actions = element('div', 'sky-recovery');
      if (flightError) {
        const retry = element('button', 'btn', 'Tekrar dene');
        retry.onclick = () => {
          if (!this.failed || this.phase === 'closed' || retry.disabled) return;
          retry.disabled = true;
          actions.remove();
          this.failed = false;
          this.stage.textContent = 'MOUNTAIN VALLEY  /  SAHNE YÜKLENİYOR';
          this.hint.textContent = 'Uçuş motoru yeniden yükleniyor…';
          this.loadPreview();
        };
        actions.append(retry);
      }
      const back = element('button', 'btn', 'Lobiye dön');
      back.onclick = () => this.api.returnToLobby();
      actions.append(back);
      this.panel.append(actions);
    }

    onInput(id, input) {
      if (this.phase !== 'active' || !input) return;
      const pilot = this.players.get(id);
      if (!pilot || !pilot.connected) return;
      if (pilot.flight) {
        if (this.preview ? !this.preview.input(pilot, input) : !pilot.flight.input(input)) return;
      } else {
        pilot.pending = input;
      }
      pilot.expires = performance.now() + 650 - (input.age || 0) * 1000;
      if (pilot.life) return;
      if (input.boost !== 1 || pilot.checked) return;
      pilot.checked = true;
      pilot.row.dataset.state = 'checked';
      pilot.status.textContent = '✓ Sinyal alındı';
      this.api.setControllerHud(id, { text: 'Sky Combat · Sinyal alındı' });
    }

    pause() {
      if (this.phase !== 'active') return;
      this.phase = 'paused';
      for (const pilot of this.players.values()) {
        pilot.flight?.neutral();
        pilot.pending = null;
        pilot.expires = 0;
      }
      this.preview?.pause();
    }

    resume() {
      if (this.phase !== 'paused') return;
      this.phase = 'active';
      this.preview?.resume();
    }

    destroy() {
      this.phase = 'closed';
      this.preview?.dispose();
      this.preview = null;
      this.panel.remove();
      this.players.clear();
    }
  }

  // Lobi simgesi, harici görsel veya model yüklemez.
  function drawThumbnail(ctx, w, h) {
    const theme = getComputedStyle(document.documentElement);
    const color = (key) => theme.getPropertyValue('--' + key).trim();
    ctx.save();
    ctx.fillStyle = color('asphalt');
    ctx.fillRect(0, 0, w, h);
    ctx.translate(w / 2, h / 2);
    ctx.strokeStyle = color('line');
    ctx.lineWidth = 2;
    for (const radius of [28, 48, 68]) {
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, 2 * Math.PI);
      ctx.stroke();
    }
    ctx.strokeStyle = color('ink');
    ctx.lineWidth = 5;
    for (const side of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.moveTo(side * 31, 1 + i * 10);
        ctx.lineTo(side * (92 - i * 18), -19 + i * 16);
        ctx.stroke();
      }
    }
    ctx.fillStyle = color('hazard');
    ctx.beginPath();
    ctx.moveTo(0, -38);
    ctx.lineTo(25, 32);
    ctx.lineTo(0, 18);
    ctx.lineTo(-25, 32);
    ctx.fill();
    ctx.restore();
  }

  window.GG.registerGame({
    id: 'planes3d',
    name: 'Sky Combat',
    description: 'Herkes tek · 2–8 pilot veya tek kişilik test uçuşu.',
    minPlayers: 1,
    maxPlayers: MAX_PLAYERS,
    controller: 'flight',
    create: (canvas, api) => new SkyCombatSession(canvas, api),
    drawThumbnail,
  });
})();
