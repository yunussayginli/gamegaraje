// GameGaraje — uçuş kumanda düzeni iskeleti (Faz 3'te tamamlanacak)
(function () {
  let rootEl = null;
  let ctxRef = null;
  const held = { fire: 0, boost: 0 };
  const cleanups = [];

  function bindHold(el, key) {
    const on = (e) => { e.preventDefault(); held[key] = 1; el.classList.add('on'); };
    const off = (e) => { e.preventDefault(); held[key] = 0; el.classList.remove('on'); };
    const ctxMenu = (e) => e.preventDefault();
    el.addEventListener('pointerdown', on);
    el.addEventListener('pointerup', off);
    el.addEventListener('pointercancel', off);
    el.addEventListener('pointerleave', off);
    el.addEventListener('contextmenu', ctxMenu);
    cleanups.push(() => {
      el.removeEventListener('pointerdown', on);
      el.removeEventListener('pointerup', off);
      el.removeEventListener('pointercancel', off);
      el.removeEventListener('pointerleave', off);
      el.removeEventListener('contextmenu', ctxMenu);
    });
  }

  window.GGC.registerLayout('flight', {
    mount(root, ctx) {
      rootEl = root;
      ctxRef = ctx;
      held.fire = 0;
      held.boost = 0;

      root.innerHTML =
        '<div class="flight-wrap">' +
          '<div class="flight-mid">' +
            '<p class="hint">Uçuş kontrolü — telefonu eğ</p>' +
            '<button type="button" class="small calib">Ortala</button>' +
          '</div>' +
          '<div class="flight-btns">' +
            '<button type="button" class="flight-btn fire display">ATEŞ</button>' +
            '<button type="button" class="flight-btn boost display">HIZ</button>' +
          '</div>' +
        '</div>';

      bindHold(root.querySelector('.fire'), 'fire');
      bindHold(root.querySelector('.boost'), 'boost');
      const calibBtn = root.querySelector('.calib');
      const onCalib = () => ctx.sensors.calibrate();
      calibBtn.addEventListener('click', onCalib);
      cleanups.push(() => calibBtn.removeEventListener('click', onCalib));
    },

    unmount() {
      for (const fn of cleanups) fn();
      cleanups.length = 0;
      if (rootEl) rootEl.innerHTML = '';
      rootEl = null;
      ctxRef = null;
    },

    readInput() {
      if (!ctxRef) return null;
      const warn = ctxRef.sensors.getWarning ? ctxRef.sensors.getWarning() : '';
      if (warn && ctxRef.setHudText) ctxRef.setHudText(warn);
      return {
        roll: ctxRef.sensors.readRoll(),
        pitch: ctxRef.sensors.readPitch(),
        fire: held.fire,
        boost: held.boost,
      };
    },
  });
})();
