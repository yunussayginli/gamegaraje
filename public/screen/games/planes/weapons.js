// GameGaraje — Uçak Savaşı: silah ve mermi havuzu (Aşama B'de doldurulacak)
(function (root) {
  const GGPlanes = (root.GGPlanes = root.GGPlanes || {});

  function createWeapons(world, T) {
    const pool = new Array(T.bulletPoolSize);
    for (let i = 0; i < pool.length; i++) {
      pool[i] = { active: false, ownerId: 0, color: '#ffcc00', x: 0, y: 0, vx: 0, vy: 0, life: 0 };
    }
    return {
      pool,
      update() {},
    };
  }

  GGPlanes.createWeapons = createWeapons;
})(typeof window !== 'undefined' ? window : globalThis);
