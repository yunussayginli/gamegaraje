// GameGaraje — menü düzeni (lobi oyun seçimi + oyun sonu Tekrar / Menüye dön)
(function () {
  let rootEl = null;
  let ctxRef = null;

  function render() {
    if (!rootEl || !ctxRef) return;
    const state = ctxRef.getState();
    const isHost = !!(state.me && state.me.isHost);
    rootEl.innerHTML = '';

    const wrap = document.createElement('div');
    wrap.className = 'menu-wrap';

    if (state.roomState === 'results') {
      renderResults(wrap, state, isHost);
    } else {
      renderLobby(wrap, state, isHost);
    }

    rootEl.append(wrap);
  }

  function renderLobby(wrap, state, isHost) {
    const games = (state.menu && state.menu.games) || [];
    const selectedId = (state.menu && state.menu.selectedId) || (games[0] && games[0].id);
    const connectedCount = state.players.filter((p) => p.connected !== false).length || 1;

    if (!isHost) {
      const box = document.createElement('div');
      box.className = 'menu-wait';
      const title = document.createElement('h2');
      title.className = 'display';
      title.textContent = 'Oda sahibi oyun seçiyor…';
      const sel = games.find((g) => g.id === selectedId);
      const sub = document.createElement('p');
      sub.className = 'hint';
      sub.textContent = sel ? `Seçili oyun: ${sel.name}` : 'Hazır ol, birazdan başlıyoruz.';
      box.append(title, sub);
      wrap.append(box);
      return;
    }

    const head = document.createElement('div');
    head.className = 'menu-head';
    const h2 = document.createElement('h2');
    h2.className = 'display';
    h2.textContent = 'Oyun seç';
    const nav = document.createElement('div');
    nav.className = 'menu-nav';
    const prevBtn = document.createElement('button');
    prevBtn.type = 'button';
    prevBtn.className = 'small';
    prevBtn.textContent = '◀';
    prevBtn.addEventListener('click', () => ctxRef.sendAction({ type: 'menu:prev' }));
    const nextBtn = document.createElement('button');
    nextBtn.type = 'button';
    nextBtn.className = 'small';
    nextBtn.textContent = '▶';
    nextBtn.addEventListener('click', () => ctxRef.sendAction({ type: 'menu:next' }));
    nav.append(prevBtn, nextBtn);
    head.append(h2, nav);
    wrap.append(head);

    const grid = document.createElement('div');
    grid.className = 'menu-cards';
    for (const g of games) {
      const tooFew = connectedCount < g.minPlayers;
      const tooMany = connectedCount > g.maxPlayers;
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'menu-card';
      if (g.id === selectedId) card.classList.add('selected');
      if (tooFew || tooMany) card.classList.add('disabled');

      const top = document.createElement('div');
      top.className = 'menu-card-top';
      const name = document.createElement('span');
      name.className = 'menu-card-name';
      name.textContent = g.name;
      const cap = document.createElement('span');
      cap.className = 'menu-card-cap';
      cap.textContent = `${g.minPlayers}-${g.maxPlayers} kişi`;
      top.append(name, cap);

      const desc = document.createElement('div');
      desc.className = 'menu-card-desc';
      desc.textContent = tooFew ? `En az ${g.minPlayers} oyuncu gerekli` : g.description;

      card.append(top, desc);
      card.addEventListener('click', () => {
        if (state.menu) state.menu.selectedId = g.id;
        render();
        ctxRef.sendAction({ type: 'menu:focus', gameId: g.id });
      });
      grid.append(card);
    }
    wrap.append(grid);

    const footer = document.createElement('div');
    footer.className = 'menu-footer';
    const selected = games.find((g) => g.id === selectedId);
    const startBtn = document.createElement('button');
    startBtn.type = 'button';
    startBtn.className = 'big display';
    startBtn.textContent = selected ? `${selected.name} — Başlat` : 'Oyunu başlat';
    if (selected && (connectedCount < selected.minPlayers || connectedCount > selected.maxPlayers)) {
      startBtn.disabled = true;
    }
    startBtn.addEventListener('click', () => {
      ctxRef.sendAction({ type: 'menu:select', gameId: selectedId });
    });
    footer.append(startBtn);
    wrap.append(footer);
  }

  function renderResults(wrap, state, isHost) {
    const box = document.createElement('div');
    box.className = 'menu-wait';

    const myId = state.me && state.me.id;
    const myRes = (state.results || []).find((r) => r.id === myId);
    if (myRes) {
      const rank = document.createElement('p');
      rank.className = 'menu-rank display';
      rank.textContent = `${myRes.rank}. oldun!`;
      box.append(rank);
      if (myRes.label) {
        const sub = document.createElement('p');
        sub.className = 'hint';
        sub.textContent = myRes.label;
        box.append(sub);
      }
    } else {
      const title = document.createElement('h2');
      title.className = 'display';
      title.textContent = 'Oyun bitti';
      box.append(title);
    }

    if (isHost) {
      const replayBtn = document.createElement('button');
      replayBtn.type = 'button';
      replayBtn.className = 'big display';
      replayBtn.textContent = 'Tekrar oyna';
      replayBtn.addEventListener('click', () => ctxRef.sendAction({ type: 'replay' }));

      const menuBtn = document.createElement('button');
      menuBtn.type = 'button';
      menuBtn.className = 'small';
      menuBtn.textContent = 'Menüye dön';
      menuBtn.addEventListener('click', () => ctxRef.sendAction({ type: 'menu:back' }));

      box.append(replayBtn, menuBtn);
    } else {
      const wait = document.createElement('p');
      wait.className = 'hint';
      wait.textContent = 'Oda sahibi bekleniyor…';
      box.append(wait);
    }
    wrap.append(box);
  }

  window.GGC.registerLayout('menu', {
    mount(root, ctx) {
      rootEl = root;
      ctxRef = ctx;
      render();
    },
    unmount() {
      if (rootEl) rootEl.innerHTML = '';
      rootEl = null;
      ctxRef = null;
    },
    onRoomUpdate() {
      render();
    },
  });
})();
