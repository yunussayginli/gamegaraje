// GameGaraje — sürüş kumanda düzeni (v0.1 davranışıyla birebir)
(function () {
  let rootEl = null;
  let ctxRef = null;
  let unsubMode = null;
  let wheelEl = null;
  let touchSteerEl = null;
  let modeBtnEl = null;
  let infoEl = null;
  const held = { gas: 0, brake: 0, touchL: 0, touchR: 0 };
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

  function applyMode(m) {
    if (!wheelEl || !touchSteerEl || !modeBtnEl) return;
    modeBtnEl.textContent = m === 'tilt' ? 'Eğme' : 'Dokunmatik';
    wheelEl.classList.toggle('hidden', m !== 'tilt');
    touchSteerEl.classList.toggle('hidden', m !== 'touch');
  }

  window.GGC.registerLayout('drive', {
    mount(root, ctx) {
      rootEl = root;
      ctxRef = ctx;
      held.gas = 0;
      held.brake = 0;
      held.touchL = 0;
      held.touchR = 0;

      root.innerHTML =
        '<div class="drive-wrap">' +
          '<div class="pad-left">' +
            '<div class="wheel"><div class="wheel-mark"></div></div>' +
            '<div class="touch-steer hidden">' +
              '<button type="button" class="arrow left">◀</button>' +
              '<button type="button" class="arrow right">▶</button>' +
            '</div>' +
          '</div>' +
          '<div class="pad-mid">' +
            '<div class="info"></div>' +
            '<button type="button" class="small calib">Ortala</button>' +
            '<button type="button" class="small mode">Eğme</button>' +
          '</div>' +
          '<div class="pad-right">' +
            '<button type="button" class="pedal brake display">Fren</button>' +
            '<button type="button" class="pedal gas display">Gaz</button>' +
          '</div>' +
        '</div>';

      wheelEl = root.querySelector('.wheel');
      touchSteerEl = root.querySelector('.touch-steer');
      infoEl = root.querySelector('.info');
      modeBtnEl = root.querySelector('.mode');
      const calibBtn = root.querySelector('.calib');

      bindHold(root.querySelector('.gas'), 'gas');
      bindHold(root.querySelector('.brake'), 'brake');
      bindHold(root.querySelector('.left'), 'touchL');
      bindHold(root.querySelector('.right'), 'touchR');

      const onCalib = () => ctx.sensors.calibrate();
      const onMode = () => ctx.sensors.toggleMode();
      calibBtn.addEventListener('click', onCalib);
      modeBtnEl.addEventListener('click', onMode);
      cleanups.push(() => {
        calibBtn.removeEventListener('click', onCalib);
        modeBtnEl.removeEventListener('click', onMode);
      });

      unsubMode = ctx.sensors.onModeChange(applyMode);
      applyMode(ctx.sensors.getMode());
    },

    unmount() {
      for (const fn of cleanups) fn();
      cleanups.length = 0;
      if (unsubMode) { unsubMode(); unsubMode = null; }
      if (rootEl) rootEl.innerHTML = '';
      rootEl = null;
      ctxRef = null;
      wheelEl = null;
      touchSteerEl = null;
      modeBtnEl = null;
      infoEl = null;
    },

    readInput() {
      if (!ctxRef) return null;
      const isTouch = ctxRef.sensors.getMode() === 'touch';
      const steer = isTouch
        ? held.touchR - held.touchL
        : ctxRef.sensors.readSteer();
      if (wheelEl) wheelEl.style.transform = `rotate(${steer * 90}deg)`;
      if (infoEl && !isTouch) {
        const warn = ctxRef.sensors.getWarning ? ctxRef.sensors.getWarning() : '';
        if (warn) infoEl.textContent = warn;
        else if (infoEl.textContent === 'Telefonu biraz dik tut') infoEl.textContent = '';
      }
      return { steer, gas: held.gas, brake: held.brake };
    },

    onHud(data) {
      if (infoEl && data && data.text !== undefined) {
        infoEl.textContent = data.text || '';
      }
    },
  });
})();
