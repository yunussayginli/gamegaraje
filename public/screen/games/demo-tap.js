// GameGaraje — Hızlı Parmak (örnek gamepad oyunu: 10 sn'de A'ya en çok basan kazanır)
(function () {
  const HUD_LABELS = { a: 'BAS!' };

  class DemoTapGame {
    constructor(canvas, api, opts = {}) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.api = api;
      this.duration = opts.duration || 10;
      this.timeLeft = this.duration;
      this.players = new Map();
      this.sorted = [];
      this.dirtySort = false;
      this.phase = 'play'; // play | done
      this.running = false;
      this.paused = false;
      this.endTimer = null;
      this.view = { dpr: 1, w: 1280, h: 720 };
      this.onResize = () => this.resize();
      addEventListener('resize', this.onResize);
      this.resize();
    }

    addPlayer(p) {
      if (this.players.has(p.id)) {
        const existing = this.players.get(p.id);
        existing.connected = true;
        this.sendHud(existing);
        return;
      }
      const entry = {
        id: p.id,
        name: p.name,
        color: p.color,
        connected: p.connected !== false,
        taps: 0,
      };
      this.players.set(p.id, entry);
      this.sorted.push(entry);
      this.dirtySort = true;
      this.sendHud(entry);
    }

    removePlayer(id) {
      if (!this.players.has(id)) return;
      this.players.delete(id);
      const idx = this.sorted.findIndex((p) => p.id === id);
      if (idx >= 0) this.sorted.splice(idx, 1);
      this.dirtySort = true;
    }

    setConnected(id, bool) {
      const p = this.players.get(id);
      if (!p) return;
      p.connected = !!bool;
      if (p.connected) this.sendHud(p);
    }

    onInput() {}

    onAction(id, action) {
      if (this.phase !== 'play' || this.paused) return;
      const p = this.players.get(id);
      if (!p || !p.connected) return;
      if (!action || action.type !== 'button' || action.button !== 'a' || !action.pressed) return;
      p.taps += 1;
      this.dirtySort = true;
      this.sendHud(p);
    }

    sendHud(p) {
      if (!this.api.setControllerHud) return;
      this.api.setControllerHud(p.id, {
        labels: HUD_LABELS,
        text: `${p.taps} basış`,
      });
    }

    start() {
      this.running = true;
      let last = performance.now();
      const loop = (now) => {
        if (!this.running) return;
        const dt = Math.min(0.05, (now - last) / 1000);
        last = now;
        if (!this.paused) this.update(dt);
        this.render();
        this.raf = requestAnimationFrame(loop);
      };
      this.raf = requestAnimationFrame(loop);
    }

    pause() {
      this.paused = true;
    }

    resume() {
      this.paused = false;
    }

    destroy() {
      this.running = false;
      clearTimeout(this.endTimer);
      cancelAnimationFrame(this.raf);
      removeEventListener('resize', this.onResize);
    }

    update(dt) {
      if (this.dirtySort) {
        this.sorted.sort((a, b) => b.taps - a.taps || a.id - b.id);
        this.dirtySort = false;
      }
      if (this.phase !== 'play') return;
      this.timeLeft = Math.max(0, this.timeLeft - dt);
      if (this.timeLeft <= 0) {
        this.phase = 'done';
        this.sorted.sort((a, b) => b.taps - a.taps || a.id - b.id);
        const results = this.sorted.map((p, i) => ({
          id: p.id,
          name: p.name,
          color: p.color,
          rank: i + 1,
          score: p.taps,
          label: `${p.taps} basış`,
        }));
        if (this.api.broadcast) this.api.broadcast('vibrate', { ms: 200 });
        this.endTimer = setTimeout(() => this.api.finished(results), 1200);
      }
    }

    resize() {
      const dpr = window.devicePixelRatio || 1;
      const w = innerWidth || 1280;
      const h = innerHeight || 720;
      this.canvas.width = w * dpr;
      this.canvas.height = h * dpr;
      this.view.dpr = dpr;
      this.view.w = w;
      this.view.h = h;
    }

    render() {
      const { ctx, view } = this;
      const w = view.w;
      const h = view.h;
      ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);

      // Arka plan
      ctx.fillStyle = '#14161a';
      ctx.fillRect(0, 0, w, h);

      // Başlık ve süre
      ctx.textAlign = 'center';
      ctx.fillStyle = '#9aa0ab';
      ctx.font = '700 18px Segoe UI, system-ui, sans-serif';
      ctx.fillText('TELEFONDAKİ A (BAS!) TUŞUNA HIZLICA BAS', w / 2, 54);

      ctx.font = 'bold 64px Impact, Arial Black, sans-serif';
      ctx.fillStyle = this.phase === 'done' ? '#4dff88' : '#ffcc00';
      ctx.fillText(this.phase === 'done' ? 'BİTTİ!' : `${this.timeLeft.toFixed(1)} sn`, w / 2, 124);

      // Oyuncu çubukları
      const list = this.sorted;
      if (!list.length) return;
      const maxTaps = Math.max(10, list[0].taps);
      const top = 170;
      const availH = Math.max(180, h - top - 40);
      const rowH = Math.min(72, Math.floor(availH / list.length));
      const barMaxW = Math.min(760, w - 320);
      const startX = (w - barMaxW) / 2;

      ctx.textBaseline = 'middle';
      for (let i = 0; i < list.length; i++) {
        const p = list[i];
        const y = top + i * rowH + rowH * 0.5;
        ctx.save();
        if (!p.connected) ctx.globalAlpha = 0.45;

        ctx.textAlign = 'right';
        ctx.font = '700 20px Segoe UI, system-ui, sans-serif';
        ctx.fillStyle = p.color;
        ctx.fillText(`${i + 1}. ${p.name}`, startX - 18, y);

        ctx.fillStyle = '#1d2026';
        ctx.beginPath();
        ctx.roundRect(startX, y - 18, barMaxW, 36, 10);
        ctx.fill();

        const fillW = Math.max(16, (p.taps / maxTaps) * barMaxW);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.roundRect(startX, y - 18, fillW, 36, 10);
        ctx.fill();

        ctx.textAlign = 'left';
        ctx.fillStyle = '#f2f0e9';
        ctx.font = 'bold 20px Segoe UI, system-ui, sans-serif';
        ctx.fillText(String(p.taps), startX + barMaxW + 16, y);
        ctx.restore();
      }
      ctx.textBaseline = 'alphabetic';
    }
  }

  function drawThumbnail(ctx, w, h) {
    ctx.fillStyle = '#14161a';
    ctx.fillRect(0, 0, w, h);

    // İki yarışan skor çubuğu + büyük A düğmesi simgesi
    ctx.fillStyle = '#1d2026';
    ctx.fillRect(14, 18, w - 28, 16);
    ctx.fillStyle = '#ff4d4d';
    ctx.fillRect(14, 18, (w - 28) * 0.72, 16);

    ctx.fillStyle = '#1d2026';
    ctx.fillRect(14, 42, w - 28, 16);
    ctx.fillStyle = '#3da5ff';
    ctx.fillRect(14, 42, (w - 28) * 0.54, 16);

    const cx = w / 2;
    const cy = h - 34;
    ctx.fillStyle = '#ffcc00';
    ctx.beginPath();
    ctx.arc(cx, cy, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#14161a';
    ctx.font = 'bold 22px Impact, Arial Black, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('A', cx, cy + 1);
    ctx.textBaseline = 'alphabetic';
  }

  window.DemoTapGame = DemoTapGame;
  if (window.GG && window.GG.registerGame) {
    window.GG.registerGame({
      id: 'demo-tap',
      name: 'Hızlı Parmak',
      description: '10 saniyede A tuşuna en çok basan kazanır.',
      minPlayers: 1,
      maxPlayers: 8,
      controller: 'gamepad',
      options: { duration: 10 },
      create: (canvas, api, opts) => new DemoTapGame(canvas, api, opts),
      drawThumbnail,
    });
  }
})();
