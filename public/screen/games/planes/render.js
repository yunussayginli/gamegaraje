// GameGaraje — Uçak Savaşı: tüm çizimler (gökyüzü, bulutlar, uçaklar, mermiler, parçacıklar, HUD)
(function (root) {
  const GGPlanes = (root.GGPlanes = root.GGPlanes || {});

  function createRenderer(canvas, world, T) {
    const ctx = canvas.getContext('2d');
    let skyCanvas = null;

    function ensureSky() {
      if (skyCanvas || typeof document === 'undefined') return;
      skyCanvas = document.createElement('canvas');
      skyCanvas.width = world.W;
      skyCanvas.height = world.H;
      const g = skyCanvas.getContext('2d');
      const grad = g.createLinearGradient(0, 0, 0, world.H);
      grad.addColorStop(0, '#133252');
      grad.addColorStop(0.55, '#1d4d7a');
      grad.addColorStop(1, '#256194');
      g.fillStyle = grad;
      g.fillRect(0, 0, world.W, world.H);

      // İnce ızgara çizgileri hız hissini artırır
      g.strokeStyle = 'rgba(255, 255, 255, 0.04)';
      g.lineWidth = 2;
      g.beginPath();
      for (let x = 0; x <= world.W; x += 160) {
        g.moveTo(x, 0);
        g.lineTo(x, world.H);
      }
      for (let y = 0; y <= world.H; y += 160) {
        g.moveTo(0, y);
        g.lineTo(world.W, y);
      }
      g.stroke();
    }

    function drawSinglePlane(pl, ox, oy) {
      const px = pl.x + ox;
      const py = pl.y + oy;

      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(pl.h);

      if (!pl.connected) ctx.globalAlpha = 0.45;
      else if (pl.invulnTimer > 0 && Math.floor(pl.invulnTimer * 12) % 2 === 0) ctx.globalAlpha = 0.4;

      // BOOST alevi
      if (pl.boostTimer > 0) {
        ctx.fillStyle = '#ffcc00';
        ctx.beginPath();
        ctx.moveTo(-18, -5);
        ctx.lineTo(-34 - Math.random() * 8, 0);
        ctx.lineTo(-18, 5);
        ctx.closePath();
        ctx.fill();
      }

      // Gölge
      ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
      ctx.beginPath();
      ctx.moveTo(24, 4);
      ctx.lineTo(-14, 20);
      ctx.lineTo(-8, 4);
      ctx.lineTo(-14, -12);
      ctx.closePath();
      ctx.fill();

      // Ana kanatlar + kuyruk
      ctx.fillStyle = pl.color;
      ctx.beginPath();
      ctx.moveTo(22, 0);       // burun
      ctx.lineTo(4, -5);
      ctx.lineTo(-6, -22);     // sol kanat
      ctx.lineTo(-12, -20);
      ctx.lineTo(-10, -5);
      ctx.lineTo(-20, -10);    // sol kuyruk
      ctx.lineTo(-22, 0);
      ctx.lineTo(-20, 10);     // sağ kuyruk
      ctx.lineTo(-10, 5);
      ctx.lineTo(-12, 20);
      ctx.lineTo(-6, 22);      // sağ kanat
      ctx.lineTo(4, 5);
      ctx.closePath();
      ctx.fill();

      // Kokpit camı
      ctx.fillStyle = 'rgba(20, 26, 36, 0.85)';
      ctx.beginPath();
      ctx.ellipse(6, 0, 7, 3.2, 0, 0, Math.PI * 2);
      ctx.fill();

      // Kalkan halkası
      if (pl.shieldHits > 0) {
        ctx.strokeStyle = 'rgba(61, 255, 240, 0.85)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, T.planeRadius + 7, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();

      // İsim ve can çubuğu
      ctx.save();
      if (!pl.connected) ctx.globalAlpha = 0.45;
      ctx.font = 'bold 15px Segoe UI, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.65)';
      ctx.strokeText(pl.name, px, py - 28);
      ctx.fillStyle = pl.color;
      ctx.fillText(pl.name, px, py - 28);

      const bw = 38;
      const bh = 4;
      const ratio = Math.max(0, pl.hp / pl.maxHp);
      ctx.fillStyle = 'rgba(20, 22, 26, 0.75)';
      ctx.fillRect(px - bw / 2, py + 24, bw, bh);
      ctx.fillStyle = ratio > 0.4 ? '#4dff88' : '#ff4d4d';
      ctx.fillRect(px - bw / 2, py + 24, bw * ratio, bh);
      ctx.restore();
    }

    function drawClouds() {
      const { clouds, sprites } = world;
      for (let i = 0; i < clouds.length; i++) {
        const cl = clouds[i];
        const spr = sprites[cl.spriteIdx];
        if (!spr) continue;
        const w = spr.width * cl.scale;
        const h = spr.height * cl.scale;
        ctx.globalAlpha = cl.alpha;
        GGPlanes.forEachGhost(cl.x, cl.y, w * 0.6, world, (ox, oy) => {
          ctx.drawImage(spr, cl.x + ox - w * 0.5, cl.y + oy - h * 0.5, w, h);
        });
      }
      ctx.globalAlpha = 1;
    }

    function drawHud(game) {
      const dpr = world.view.dpr;
      const iw = canvas.width / dpr;
      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Üst orta kalan süre
      const rem = Math.max(0, Math.ceil(game.timeLeft));
      const min = Math.floor(rem / 60);
      const sec = String(rem % 60).padStart(2, '0');
      ctx.fillStyle = 'rgba(20, 22, 26, 0.8)';
      ctx.beginPath();
      ctx.roundRect(iw / 2 - 64, 14, 128, 42, 10);
      ctx.fill();
      ctx.font = 'bold 24px Impact, Arial Black, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffcc00';
      ctx.fillText(`${min}:${sec}`, iw / 2, 43);

      // Sağda skor tablosu (ön-tahsisli game.sorted kullanılır)
      const list = game.sorted;
      if (list.length) {
        const w = 236;
        const rowH = 28;
        const x0 = iw - w - 14;
        ctx.fillStyle = 'rgba(20, 22, 26, 0.8)';
        ctx.beginPath();
        ctx.roundRect(x0, 14, w, 18 + list.length * rowH, 10);
        ctx.fill();
        ctx.font = '600 15px Segoe UI, system-ui, sans-serif';
        for (let i = 0; i < list.length; i++) {
          const pl = list[i];
          const y = 38 + i * rowH;
          ctx.save();
          if (!pl.connected) ctx.globalAlpha = 0.45;
          ctx.fillStyle = pl.color;
          ctx.fillRect(x0 + 12, y - 12, 12, 12);
          ctx.textAlign = 'left';
          ctx.fillStyle = '#f2f0e9';
          ctx.fillText(`${i + 1}. ${pl.name}`, x0 + 32, y);
          ctx.textAlign = 'right';
          ctx.fillStyle = '#9aa0ab';
          ctx.fillText(`${pl.kills}/${pl.deaths}`, x0 + w - 12, y);
          ctx.restore();
        }
      }
      ctx.restore();
    }

    function render(game) {
      ensureSky();
      const v = world.view;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = '#0e253d';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.setTransform(v.scale, 0, 0, v.scale, v.ox, v.oy);
      if (skyCanvas) ctx.drawImage(skyCanvas, 0, 0);

      // Dünya sınır çerçevesi
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, world.W, world.H);
      ctx.clip();

      drawClouds();

      // Uçaklar + kenar hayalet kopyaları
      for (const pl of game.planes.values()) {
        if (!pl.alive) continue;
        GGPlanes.forEachGhost(pl.x, pl.y, 44, world, (ox, oy) => {
          drawSinglePlane(pl, ox, oy);
        });
      }

      ctx.restore();
      drawHud(game);
    }

    return { render };
  }

  GGPlanes.createRenderer = createRenderer;
})(typeof window !== 'undefined' ? window : globalThis);
