// GameGaraje — Araba Yarışı (yukarıdan görünüm, ortak ekran)
// Oyun modülü sözleşmesi: constructor(canvas, api, opts), addPlayer(p), onInput(id, input), start(), destroy()
(function () {
  const WORLD_W = 1600, WORLD_H = 900;
  const ROAD_W = 120;               // pist genişliği
  const CAR_L = 34, CAR_W = 18, CAR_R = 15;

  // Pist kontrol noktaları (kapalı döngü, Catmull-Rom ile yumuşatılır)
  const TRACK_POINTS = [
    [240, 700], [240, 420], [330, 200], [560, 150], [760, 260], [880, 420],
    [1020, 300], [1160, 150], [1380, 190], [1440, 420], [1300, 560], [1380, 740],
    [1120, 790], [820, 700], [560, 790],
  ];

  const TUNING = {
    accel: 430, brake: 820, reverseMax: 160, maxRoad: 520, maxGrass: 210,
    drag: 0.55, grassDrag: 2.4, grip: 7.5, turn: 2.9,
  };

  function catmullRom(points, samplesPerSeg) {
    const out = [];
    const n = points.length;
    for (let i = 0; i < n; i++) {
      const p0 = points[(i - 1 + n) % n], p1 = points[i], p2 = points[(i + 1) % n], p3 = points[(i + 2) % n];
      for (let s = 0; s < samplesPerSeg; s++) {
        const t = s / samplesPerSeg, t2 = t * t, t3 = t2 * t;
        const f = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
        out.push({ x: f(p0[0], p1[0], p2[0], p3[0]), y: f(p0[1], p1[1], p2[1], p3[1]) });
      }
    }
    // Başlangıç çizgisi ilk iki kontrol noktası arasındaki düzlüğün ortasında olsun
    out.push(...out.splice(0, Math.floor(samplesPerSeg / 2)));
    // kümülatif uzunluk + yön
    let acc = 0;
    for (let i = 0; i < out.length; i++) {
      const a = out[i], b = out[(i + 1) % out.length];
      a.s = acc;
      a.dir = Math.atan2(b.y - a.y, b.x - a.x);
      acc += Math.hypot(b.x - a.x, b.y - a.y);
    }
    return { pts: out, length: acc };
  }

  const wrap = (a, L) => ((a % L) + L) % L;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const angDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

  class RacingGame {
    constructor(canvas, api, opts = {}) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.api = api;
      this.laps = opts.laps || 3;
      this.idle = !!opts.idle;
      this.track = catmullRom(TRACK_POINTS, 28);
      this.cars = new Map();
      this.skids = [];
      this.phase = 'countdown'; // countdown | race | done
      this.time = 0;            // yarış süresi (sn)
      this.countdown = 3.5;
      this.finishOrder = [];
      this.running = false;
      this.paused = false;
      this.endTimer = null;
      this.bg = null;
      this.onResize = () => this.resize();
      addEventListener('resize', this.onResize);
      this.resize();
    }

    // ---------- Oyuncular ----------
    addPlayer(p) {
      if (this.cars.has(p.id)) { this.cars.get(p.id).connected = true; return; }
      const slot = this.cars.size;
      const start = this.track.pts[0];
      const back = 40 + Math.floor(slot / 2) * 48;          // ızgara: iki sıra
      const side = (slot % 2 === 0 ? -1 : 1) * ROAD_W * 0.22;
      const h = start.dir;
      const car = {
        id: p.id, name: p.name, color: p.color, connected: p.connected !== false,
        x: start.x - Math.cos(h) * back - Math.sin(h) * side,
        y: start.y - Math.sin(h) * back + Math.cos(h) * side,
        h, vx: 0, vy: 0,
        input: { steer: 0, gas: 0, brake: 0 },
        idx: 0, progress: -back, lap: 0, finished: null,
        offroad: false, lastBump: 0, lastInfo: '',
      };
      car.idx = this.nearestIdx(car, null);
      this.cars.set(p.id, car);
    }

    removePlayer(id) {
      this.cars.delete(id);
      this.finishOrder = this.finishOrder.filter((fid) => fid !== id);
    }

    setConnected(id, bool) {
      const c = this.cars.get(id);
      if (!c) return;
      c.connected = !!bool;
      if (!c.connected) {
        c.input.steer = 0;
        c.input.gas = 0;
        c.input.brake = 0;
        c.vx = 0;
        c.vy = 0;
      }
    }

    onInput(id, inp) {
      const c = this.cars.get(id);
      if (!c) return;
      c.input.steer = clamp(Number(inp.steer) || 0, -1, 1);
      c.input.gas = inp.gas ? 1 : 0;
      c.input.brake = inp.brake ? 1 : 0;
    }

    // ---------- Döngü ----------
    start() {
      this.running = true;
      let last = performance.now();
      const loop = (now) => {
        if (!this.running) return;
        const dt = Math.min(0.05, (now - last) / 1000);
        last = now;
        if (!this.idle && !this.paused) this.update(dt);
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
      if (this.phase === 'countdown') {
        this.countdown -= dt;
        if (this.countdown <= 0) { this.phase = 'race'; this.api.broadcast('vibrate', { ms: 200 }); }
      } else if (this.phase === 'race') {
        this.time += dt;
        for (const c of this.cars.values()) if (c.connected) this.physics(c, dt);
        this.collisions();
        for (const c of this.cars.values()) this.trackProgress(c);
        this.checkEnd();
      } else {
        for (const c of this.cars.values()) if (c.connected) this.physics(c, dt, true);
      }
      this.sendInfo();
      // fren izleri yavaşça silinsin
      if (this.skids.length > 1500) this.skids.splice(0, this.skids.length - 1500);
    }

    physics(c, dt, coast = false) {
      const T = TUNING;
      const inp = (coast || c.finished != null) ? { steer: 0, gas: 0, brake: c.finished != null ? 0.4 : 0 } : c.input;
      const fx = Math.cos(c.h), fy = Math.sin(c.h);
      const rx = -fy, ry = fx;
      let vF = c.vx * fx + c.vy * fy;
      let vR = c.vx * rx + c.vy * ry;

      if (inp.gas) vF += T.accel * dt;
      if (inp.brake) {
        if (vF > 5) vF -= T.brake * dt * inp.brake;
        else vF = Math.max(-T.reverseMax, vF - T.accel * 0.5 * dt);
      }
      c.offroad = this.distToTrack(c) > ROAD_W / 2;
      vF *= 1 - (c.offroad ? T.grassDrag : T.drag) * dt;
      const maxV = c.offroad ? T.maxGrass : T.maxRoad;
      if (vF > maxV) vF += (maxV - vF) * Math.min(1, 4 * dt);

      // dönüş: hızla orantılı, çok yüksek hızda biraz azalır
      const speedFactor = clamp(vF / 160, -1, 1) * (1 - 0.25 * clamp(Math.abs(vF) / T.maxRoad, 0, 1));
      c.h += inp.steer * T.turn * speedFactor * dt;

      // yanal tutunma — düşük tutunma = drift
      const grip = c.offroad ? T.grip * 0.6 : T.grip;
      if (Math.abs(vR) > 120 && !c.offroad) this.skids.push({ x: c.x, y: c.y, h: c.h });
      vR *= Math.exp(-grip * dt);

      c.vx = fx * vF + rx * vR;
      c.vy = fy * vF + ry * vR;
      c.x += c.vx * dt;
      c.y += c.vy * dt;

      // dünya sınırı
      if (c.x < CAR_R || c.x > WORLD_W - CAR_R) { c.x = clamp(c.x, CAR_R, WORLD_W - CAR_R); c.vx *= -0.3; }
      if (c.y < CAR_R || c.y > WORLD_H - CAR_R) { c.y = clamp(c.y, CAR_R, WORLD_H - CAR_R); c.vy *= -0.3; }
      c.speed = Math.hypot(c.vx, c.vy);
    }

    collisions() {
      const list = [...this.cars.values()];
      const now = performance.now();
      for (let i = 0; i < list.length; i++) {
        for (let j = i + 1; j < list.length; j++) {
          const a = list[i], b = list[j];
          const dx = b.x - a.x, dy = b.y - a.y;
          const d = Math.hypot(dx, dy);
          if (d === 0 || d >= CAR_R * 2) continue;
          const nx = dx / d, ny = dy / d;
          const overlap = CAR_R * 2 - d;
          a.x -= nx * overlap / 2; a.y -= ny * overlap / 2;
          b.x += nx * overlap / 2; b.y += ny * overlap / 2;
          const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
          if (rel < 0) {
            const imp = -rel * 0.8; // 1 + restitution(0.6) / 2
            a.vx -= nx * imp; a.vy -= ny * imp;
            b.vx += nx * imp; b.vy += ny * imp;
            if (-rel > 70) {
              for (const c of [a, b]) {
                if (now - c.lastBump > 300) { c.lastBump = now; this.api.sendTo(c.id, 'vibrate', { ms: Math.min(150, -rel / 3) }); }
              }
            }
          }
        }
      }
    }

    // ---------- Pist ilerlemesi ----------
    nearestIdx(c, around) {
      const pts = this.track.pts, n = pts.length;
      let best = 0, bestD = Infinity;
      const scan = (i) => {
        const p = pts[wrap(i, n)];
        const d = (p.x - c.x) ** 2 + (p.y - c.y) ** 2;
        if (d < bestD) { bestD = d; best = wrap(i, n); }
      };
      // Yakın çevrede ara: kestirmeden geçişi (pist dışından atlama) engeller
      if (around == null) for (let i = 0; i < n; i++) scan(i);
      else for (let i = around - 12; i <= around + 12; i++) scan(i);
      return best;
    }
    distToTrack(c) {
      const p = this.track.pts[this.nearestIdx(c, c.idx)];
      return Math.hypot(p.x - c.x, p.y - c.y);
    }
    trackProgress(c) {
      if (c.finished != null) return;
      const L = this.track.length, pts = this.track.pts;
      const ni = this.nearestIdx(c, c.idx);
      let ds = pts[ni].s - pts[c.idx].s;
      if (ds > L / 2) ds -= L;
      if (ds < -L / 2) ds += L;
      c.idx = ni;
      c.progress += ds;
      const lap = Math.floor(c.progress / L);
      if (lap > c.lap && lap >= 1) {
        c.lap = lap;
        if (lap >= this.laps) {
          c.finished = this.time;
          this.finishOrder.push(c.id);
          this.api.sendTo(c.id, 'vibrate', { ms: 400 });
        } else {
          this.api.sendTo(c.id, 'vibrate', { ms: 120 });
        }
      }
      c.lap = Math.max(c.lap, lap);
    }

    standings() {
      return [...this.cars.values()].sort((a, b) => {
        if (a.finished != null && b.finished != null) return a.finished - b.finished;
        if (a.finished != null) return -1;
        if (b.finished != null) return 1;
        return b.progress - a.progress;
      });
    }

    checkEnd() {
      const cars = [...this.cars.values()];
      if (!cars.length) return;
      const done = cars.filter((c) => c.finished != null).length;
      // Herkes bitirdiyse ya da ilk bitirenden 20 sn geçtiyse yarış biter
      const firstCar = this.finishOrder.length ? this.cars.get(this.finishOrder[0]) : null;
      const firstTime = firstCar ? firstCar.finished : null;
      if (done === cars.length || (firstTime != null && this.time - firstTime > 20)) {
        this.phase = 'done';
        const results = this.standings().map((c, i) => ({
          id: c.id, name: c.name, color: c.color, rank: i + 1, time: c.finished,
        }));
        this.endTimer = setTimeout(() => this.api.finished(results), 1800);
      }
    }

    sendInfo() {
      const st = this.standings();
      st.forEach((c, i) => {
        let text;
        if (this.phase === 'countdown') text = 'Hazırlan…';
        else if (c.finished != null) text = `Bitti! ${i + 1}. oldun`;
        else text = `Tur ${Math.min(this.laps, c.lap + 1)}/${this.laps} · ${i + 1}.`;
        if (text !== c.lastInfo) {
          c.lastInfo = text;
          if (this.api.setControllerHud) this.api.setControllerHud(c.id, { text });
          else this.api.sendTo(c.id, 'race:info', { text });
        }
      });
    }

    // ---------- Çizim ----------
    resize() {
      const dpr = window.devicePixelRatio || 1;
      this.canvas.width = innerWidth * dpr;
      this.canvas.height = innerHeight * dpr;
      const scale = Math.min(innerWidth / WORLD_W, innerHeight / WORLD_H) * dpr;
      this.view = {
        scale,
        ox: (this.canvas.width - WORLD_W * scale) / 2,
        oy: (this.canvas.height - WORLD_H * scale) / 2,
        dpr,
      };
      this.bg = null; // arka planı yeniden üret
    }

    buildBackground() {
      const bg = document.createElement('canvas');
      bg.width = WORLD_W; bg.height = WORLD_H;
      const g = bg.getContext('2d');
      // çim (şeritli)
      for (let x = 0; x < WORLD_W; x += 80) {
        g.fillStyle = (x / 80) % 2 ? '#2f5d34' : '#336539';
        g.fillRect(x, 0, 80, WORLD_H);
      }
      const path = new Path2D();
      this.track.pts.forEach((p, i) => (i ? path.lineTo(p.x, p.y) : path.moveTo(p.x, p.y)));
      path.closePath();
      g.lineJoin = 'round'; g.lineCap = 'round';
      // bordür (kırmızı-beyaz)
      g.lineWidth = ROAD_W + 16; g.strokeStyle = '#f2f0e9'; g.stroke(path);
      g.setLineDash([22, 22]); g.strokeStyle = '#d83b3b'; g.stroke(path); g.setLineDash([]);
      // asfalt
      g.lineWidth = ROAD_W; g.strokeStyle = '#3a3d44'; g.stroke(path);
      // orta şerit
      g.lineWidth = 3; g.setLineDash([26, 30]); g.strokeStyle = 'rgba(255,255,255,.35)'; g.stroke(path); g.setLineDash([]);
      // başlangıç/bitiş çizgisi (dama)
      const s = this.track.pts[0];
      g.save(); g.translate(s.x, s.y); g.rotate(s.dir + Math.PI / 2);
      const sq = 10, cols = Math.ceil(ROAD_W / sq);
      for (let i = 0; i < cols; i++) for (let j = 0; j < 2; j++) {
        g.fillStyle = (i + j) % 2 ? '#111' : '#fff';
        g.fillRect(-ROAD_W / 2 + i * sq, -sq + j * sq, sq, sq);
      }
      g.restore();
      // logo
      g.font = 'bold 54px Impact, Arial Black, sans-serif';
      g.fillStyle = 'rgba(0,0,0,.18)'; g.textAlign = 'center';
      g.fillText('GAMEGARAJE', 700, 490);
      this.bg = bg;
    }

    render() {
      const { ctx } = this;
      const v = this.view;
      if (!this.bg) this.buildBackground();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = '#1f3d23';
      ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
      ctx.setTransform(v.scale, 0, 0, v.scale, v.ox, v.oy);
      ctx.drawImage(this.bg, 0, 0);

      // fren izleri
      ctx.fillStyle = 'rgba(15,15,15,.25)';
      for (const s of this.skids) {
        ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.h);
        ctx.fillRect(-CAR_L / 2, -CAR_W / 2, 4, 3); ctx.fillRect(-CAR_L / 2, CAR_W / 2 - 3, 4, 3);
        ctx.restore();
      }

      for (const c of this.cars.values()) this.drawCar(c);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      if (!this.idle) this.drawHud();
    }

    drawCar(c) {
      const { ctx } = this;
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(c.h);
      // gölge
      ctx.fillStyle = 'rgba(0,0,0,.35)';
      ctx.beginPath(); ctx.roundRect(-CAR_L / 2 + 3, -CAR_W / 2 + 4, CAR_L, CAR_W, 6); ctx.fill();
      // tekerlekler
      ctx.fillStyle = '#111';
      for (const [x, y] of [[-11, -10], [9, -10], [-11, 7], [9, 7]]) ctx.fillRect(x, y, 8, 3);
      // gövde
      ctx.fillStyle = c.color;
      ctx.beginPath(); ctx.roundRect(-CAR_L / 2, -CAR_W / 2, CAR_L, CAR_W, 6); ctx.fill();
      // cam
      ctx.fillStyle = 'rgba(20,25,35,.85)';
      ctx.beginPath(); ctx.roundRect(1, -CAR_W / 2 + 3, 9, CAR_W - 6, 3); ctx.fill();
      // farlar
      ctx.fillStyle = '#fff6c2';
      ctx.fillRect(CAR_L / 2 - 3, -CAR_W / 2 + 2, 3, 4); ctx.fillRect(CAR_L / 2 - 3, CAR_W / 2 - 6, 3, 4);
      ctx.restore();
      // isim etiketi
      ctx.save();
      if (!c.connected) ctx.globalAlpha = 0.45;
      ctx.font = 'bold 15px Segoe UI, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,0,.7)';
      ctx.strokeText(c.name, c.x, c.y - 24);
      ctx.fillStyle = c.color;
      ctx.fillText(c.name, c.x, c.y - 24);
      ctx.restore();
    }

    drawHud() {
      const { ctx } = this;
      const dpr = this.view.dpr;
      ctx.save();
      ctx.scale(dpr, dpr);
      // sıralama tablosu
      const st = this.standings();
      const w = 230, rowH = 30;
      ctx.fillStyle = 'rgba(20,22,26,.82)';
      ctx.beginPath(); ctx.roundRect(14, 14, w, 44 + st.length * rowH, 10); ctx.fill();
      ctx.font = 'bold 16px Impact, Arial Black, sans-serif';
      ctx.fillStyle = '#ffcc00'; ctx.textAlign = 'left';
      ctx.fillText(`SÜRE ${this.time.toFixed(1)} sn`, 28, 42);
      ctx.font = '600 16px Segoe UI, system-ui, sans-serif';
      st.forEach((c, i) => {
        const y = 72 + i * rowH;
        ctx.save();
        if (!c.connected) ctx.globalAlpha = 0.45;
        ctx.fillStyle = c.color; ctx.fillRect(28, y - 13, 14, 14);
        ctx.fillStyle = '#f2f0e9';
        ctx.fillText(`${i + 1}. ${c.name}`, 50, y);
        ctx.restore();
        ctx.textAlign = 'right'; ctx.fillStyle = '#9aa0ab';
        ctx.fillText(c.finished != null ? '🏁' : `${Math.min(this.laps, c.lap + 1)}/${this.laps}`, w, y);
        ctx.textAlign = 'left';
      });
      // geri sayım
      if (this.phase === 'countdown') {
        const n = Math.ceil(this.countdown - 0.5);
        const label = n > 0 ? String(n) : 'BAŞLA!';
        ctx.font = `bold ${Math.min(innerWidth, innerHeight) * 0.25}px Impact, Arial Black, sans-serif`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.lineWidth = 10; ctx.strokeStyle = '#111'; ctx.strokeText(label, innerWidth / 2, innerHeight / 2);
        ctx.fillStyle = '#ffcc00'; ctx.fillText(label, innerWidth / 2, innerHeight / 2);
      } else if (this.phase === 'race' && this.time < 0.8) {
        ctx.font = `bold ${Math.min(innerWidth, innerHeight) * 0.2}px Impact, Arial Black, sans-serif`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.globalAlpha = 1 - this.time / 0.8;
        ctx.fillStyle = '#4dff88'; ctx.fillText('BAŞLA!', innerWidth / 2, innerHeight / 2);
      }
      ctx.restore();
    }
  }

  function drawThumbnail(ctx, w, h) {
    const track = catmullRom(TRACK_POINTS, 12);
    const pad = 10;
    const scale = Math.min((w - pad * 2) / WORLD_W, (h - pad * 2) / WORLD_H);
    const ox = (w - WORLD_W * scale) / 2;
    const oy = (h - WORLD_H * scale) / 2;

    ctx.fillStyle = '#1f3d23';
    ctx.fillRect(0, 0, w, h);
    ctx.save();
    ctx.translate(ox, oy);
    ctx.scale(scale, scale);

    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.beginPath();
    track.pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.closePath();

    ctx.lineWidth = ROAD_W + 24;
    ctx.strokeStyle = '#c83e37';
    ctx.stroke();
    ctx.lineWidth = ROAD_W;
    ctx.strokeStyle = '#333740';
    ctx.stroke();
    ctx.setLineDash([28, 28]);
    ctx.lineWidth = 6;
    ctx.strokeStyle = 'rgba(255,255,255,.45)';
    ctx.stroke();
    ctx.setLineDash([]);

    // Başlangıç çizgisi ve örnek araçlar
    const s = track.pts[0];
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(s.dir);
    ctx.fillStyle = '#f2f0e9';
    ctx.fillRect(-8, -ROAD_W / 2, 16, ROAD_W);
    ctx.fillStyle = '#ff4d4d';
    ctx.fillRect(-52, -26, 36, 20);
    ctx.fillStyle = '#3da5ff';
    ctx.fillRect(-82, 10, 36, 20);
    ctx.restore();

    ctx.restore();
  }

  window.RacingGame = RacingGame;
  if (window.GG && window.GG.registerGame) {
    window.GG.registerGame({
      id: 'racing',
      name: 'Araba Yarışı',
      description: 'Telefonu direksiyon gibi eğ, 3 turu ilk sen bitir.',
      minPlayers: 1,
      maxPlayers: 8,
      controller: 'drive',
      options: { laps: 3 },
      create: (canvas, api, opts) => new RacingGame(canvas, api, opts),
      drawThumbnail,
    });
  }
})();
