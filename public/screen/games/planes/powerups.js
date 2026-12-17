// GameGaraje — Uçak Savaşı: güçlendirmeler (Aşama C'de doldurulacak)
(function (root) {
  const GGPlanes = (root.GGPlanes = root.GGPlanes || {});

  function createPowerups() {
    const items = [];
    return {
      items,
      update() {},
    };
  }

  GGPlanes.createPowerups = createPowerups;
})(typeof window !== 'undefined' ? window : globalThis);
