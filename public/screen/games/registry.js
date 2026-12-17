// GameGaraje — oyun kayıt sistemi
// Tüm oyun dosyalarından önce yüklenir; her oyun kendini GG.registerGame(...) ile tanıtır.
(function () {
  window.GG = window.GG || {};
  window.GG.games = window.GG.games || [];
  window.GG.registerGame = (def) => {
    if (!def || !def.id) return;
    const idx = window.GG.games.findIndex((g) => g.id === def.id);
    if (idx >= 0) window.GG.games[idx] = def;
    else window.GG.games.push(def);
  };
})();
