// GameGaraje — Uçak Savaşı: yapay zekâ botları (Aşama C'de doldurulacak)
(function (root) {
  const GGPlanes = (root.GGPlanes = root.GGPlanes || {});

  function createBots() {
    return {
      syncCount() {},
      update() {},
    };
  }

  GGPlanes.createBots = createBots;
})(typeof window !== 'undefined' ? window : globalThis);
