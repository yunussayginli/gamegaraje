// GameGaraje — Uçak Savaşı (ana giriş modülü + tek TUNING nesnesi)
(function (root) {
  const GGPlanes = (root.GGPlanes = root.GGPlanes || {});

  // Tüm oyun sabitleri tek bir TUNING nesnesinde
  const TUNING = {
    worldW: 1920,
    worldH: 1080,
    minSpeed: 160,
    maxSpeed: 360,
    boostSpeed: 520,
    speedLerp: 4.5,
    turnRate: 2.6,
    highSpeedTurnPenalty: 0.30,
    boostDuration: 1.2,
    boostCooldown: 4.0,
    maxHp: 100,
    bulletDamage: 9,
    fireRate: 9,
    bulletSpeed: 900,
    bulletLife: 0.7,
    planeRadius: 18,
    collisionDamage: 35,
    respawnDelay: 2.5,
    invulnDuration: 1.5,
    matchDuration: 180,
    killTarget: 10,
    bulletPoolSize: 600,
    particlePoolSize: 800,
    powerupInterval: 12,
    maxPowerups: 2,
    rapidDuration: 8,
    shieldDuration: 10,
    shieldHits: 3,
    healAmount: 50,
  };

  class PlanesGame {
    constructor(canvas, api, opts = {}) {
      this.canvas = canvas;
      this.api = api;
      this.duration = opts.duration || TUNING.matchDuration;
      this.killTarget = opts.killTarget || TUNING.killTarget;
      this.timeLeft = this.duration;
      this.phase = 'play'; // play | done
      this.running = false;
      this.paused = false;
      this.raf = 0;

      this.world = GGPlanes.createWorld(canvas, TUNING);
      this.weapons = GGPlanes.createWeapons(this.world, TUNING);
      this.bots = GGPlanes.createBots(this.world, TUNING);
      this.powerups = GGPlanes.createPowerups(this.world, TUNING);
      this.renderer = GGPlanes.createRenderer(canvas, this.world, TUNING);

      this.planes = new Map();
      this.sorted = [];
      this.dirtySort = false;
      this.onResize = () => this.world.resize();
      if (typeof addEventListener === 'function') addEventListener('resize', this.onResize);
    }

    addPlayer(p) {
      if (this.planes.has(p.id)) {
        const existing = this.planes.get(p.id);
        existing.connected = true;
        return;
      }
      const sp = GGPlanes.findSafeSpawn(this.planes, this.world);
      const pl = GGPlanes.createPlane(p, sp.x, sp.y, sp.h, TUNING);
      this.planes.set(p.id, pl);
      this.sorted.push(pl);
      this.dirtySort = true;
    }

    removePlayer(id) {
      if (!this.planes.has(id)) return;
      this.planes.delete(id);
      const idx = this.sorted.findIndex((p) => p.id === id);
      if (idx >= 0) this.sorted.splice(idx, 1);
      this.dirtySort = true;
    }

    setConnected(id, bool) {
      const pl = this.planes.get(id);
      if (!pl) return;
      pl.connected = !!bool;
      if (!pl.connected) {
        pl.input.roll = 0;
        pl.input.pitch = 0;
        pl.input.fire = 0;
      }
    }

    onInput(id, inp) {
      const pl = this.planes.get(id);
      if (!pl || !inp) return;
      if (inp.roll !== undefined) pl.input.roll = Number(inp.roll) || 0;
      if (inp.pitch !== undefined) pl.input.pitch = Number(inp.pitch) || 0;
      if (inp.fire !== undefined) pl.input.fire = inp.fire ? 1 : 0;
      if (inp.boost) GGPlanes.triggerBoost(pl, TUNING);
    }

    onAction(id, action) {
      const pl = this.planes.get(id);
      if (!pl || !pl.connected || !action) return;
      if (action.type === 'boost') GGPlanes.triggerBoost(pl, TUNING);
    }

    start() {
      this.running = true;
      let last = performance.now();
      const loop = (now) => {
        if (!this.running) return;
        const dt = Math.min(0.05, (now - last) / 1000);
        last = now;
        if (!this.paused) this.update(dt);
        this.renderer.render(this);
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
      if (typeof cancelAnimationFrame === 'function') cancelAnimationFrame(this.raf);
      if (typeof removeEventListener === 'function') removeEventListener('resize', this.onResize);
    }

    update(dt) {
      if (this.dirtySort) {
        this.sorted.sort((a, b) => b.kills - a.kills || a.deaths - b.deaths || a.id - b.id);
        this.dirtySort = false;
      }
      this.world.updateClouds(dt);
      if (this.phase !== 'play') return;

      for (const pl of this.planes.values()) {
        GGPlanes.updatePlane(pl, dt, this.world, TUNING);
      }
    }
  }

  function drawThumbnail(ctx, w, h) {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#133252');
    grad.addColorStop(1, '#256194');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Bulut lekeleri
    ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.beginPath();
    ctx.arc(w * 0.25, h * 0.28, 20, 0, Math.PI * 2);
    ctx.arc(w * 0.35, h * 0.25, 26, 0, Math.PI * 2);
    ctx.arc(w * 0.78, h * 0.75, 22, 0, Math.PI * 2);
    ctx.fill();

    // Mermi izi çizgisi
    ctx.strokeStyle = '#ffcc00';
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.moveTo(w * 0.34, h * 0.56);
    ctx.lineTo(w * 0.68, h * 0.38);
    ctx.stroke();
    ctx.setLineDash([]);

    // İki uçak silueti
    function miniPlane(x, y, ang, color) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(ang);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(16, 0);
      ctx.lineTo(-4, -15);
      ctx.lineTo(-10, -4);
      ctx.lineTo(-16, -8);
      ctx.lineTo(-16, 8);
      ctx.lineTo(-10, 4);
      ctx.lineTo(-4, 15);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    miniPlane(w * 0.28, h * 0.6, -0.48, '#ff4d4d');
    miniPlane(w * 0.74, h * 0.35, 2.6, '#3da5ff');
  }

  GGPlanes.TUNING = TUNING;
  root.PlanesGame = PlanesGame;
  if (root.GG && root.GG.registerGame) {
    root.GG.registerGame({
      id: 'planes',
      name: 'Uçak Savaşı',
      description: 'Telefonu eğerek uç, makineli ve BOOST ile rakipleri düşür.',
      minPlayers: 1,
      maxPlayers: 8,
      controller: 'flight',
      options: { duration: 180, killTarget: 10 },
      create: (canvas, api, opts) => new PlanesGame(canvas, api, opts),
      drawThumbnail,
    });
  }
})(typeof window !== 'undefined' ? window : globalThis);
