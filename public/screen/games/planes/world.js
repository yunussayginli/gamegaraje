// GameGaraje — Uçak Savaşı: dünya, ölçekleme, kenar sarma ve bulut katmanları
(function (root) {
  const GGPlanes = (root.GGPlanes = root.GGPlanes || {});

  function createCloudSprite(r) {
    if (typeof document === 'undefined') return null;
    const c = document.createElement('canvas');
    const w = r * 4;
    const h = r * 2.4;
    c.width = w;
    c.height = h;
    const g = c.getContext('2d');
    g.fillStyle = 'rgba(255, 255, 255, 0.9)';
    g.beginPath();
    g.arc(w * 0.32, h * 0.56, r * 0.65, 0, Math.PI * 2);
    g.arc(w * 0.5, h * 0.44, r * 0.85, 0, Math.PI * 2);
    g.arc(w * 0.68, h * 0.58, r * 0.6, 0, Math.PI * 2);
    g.fill();
    return c;
  }

  function createWorld(canvas, T) {
    const W = T.worldW;
    const H = T.worldH;
    const view = { scale: 1, ox: 0, oy: 0, dpr: 1 };
    const sprites = [createCloudSprite(44), createCloudSprite(62), createCloudSprite(80)];

    const clouds = [];
    for (let i = 0; i < 14; i++) {
      const layer = i % 3;
      clouds.push({
        x: ((i * 373) % W),
        y: ((i * 251) % H),
        vx: (layer === 0 ? 12 : layer === 1 ? 22 : 34),
        vy: (layer === 0 ? 3 : 6),
        scale: layer === 0 ? 0.85 : layer === 1 ? 1.15 : 1.45,
        alpha: layer === 0 ? 0.14 : layer === 1 ? 0.2 : 0.26,
        spriteIdx: layer,
      });
    }

    function resize() {
      const dpr = (typeof window !== 'undefined' && window.devicePixelRatio) || 1;
      const iw = (typeof window !== 'undefined' && window.innerWidth) || W;
      const ih = (typeof window !== 'undefined' && window.innerHeight) || H;
      canvas.width = iw * dpr;
      canvas.height = ih * dpr;
      const scale = Math.min(iw / W, ih / H) * dpr;
      view.scale = scale;
      view.ox = (canvas.width - W * scale) / 2;
      view.oy = (canvas.height - H * scale) / 2;
      view.dpr = dpr;
    }

    function wrapX(x) {
      return ((x % W) + W) % W;
    }

    function wrapY(y) {
      return ((y % H) + H) % H;
    }

    function wrapDelta(d, size) {
      if (d > size * 0.5) return d - size;
      if (d < -size * 0.5) return d + size;
      return d;
    }

    function wrapDistSq(ax, ay, bx, by) {
      const dx = wrapDelta(bx - ax, W);
      const dy = wrapDelta(by - ay, H);
      return dx * dx + dy * dy;
    }

    function updateClouds(dt) {
      for (let i = 0; i < clouds.length; i++) {
        const cl = clouds[i];
        cl.x = wrapX(cl.x + cl.vx * dt);
        cl.y = wrapY(cl.y + cl.vy * dt);
      }
    }

    resize();
    return {
      W,
      H,
      view,
      sprites,
      clouds,
      resize,
      wrapX,
      wrapY,
      wrapDelta,
      wrapDistSq,
      updateClouds,
    };
  }

  GGPlanes.createWorld = createWorld;
})(typeof window !== 'undefined' ? window : globalThis);
