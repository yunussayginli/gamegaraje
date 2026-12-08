// GameGaraje — genel gamepad düzeni (dinamik analog çubuk + A/B/C/D butonları)
(function () {
  const RADIUS = 70;
  const DEADZONE = 0.12;
  const KEYS = ['a', 'b', 'c', 'd'];

  let rootEl = null;
  let ctxRef = null;
  let stickX = 0;
  let stickY = 0;
  let stickPtr = null;
  let centerX = 0;
  let centerY = 0;
  let baseEl = null;
  let knobEl = null;
  const btns = {};
  const pressed = { a: false, b: false, c: false, d: false };
  const cleanups = [];

  function updateStick(clientX, clientY) {
    const dx = clientX - centerX;
    const dy = clientY - centerY;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(RADIUS, dist);
    const angle = Math.atan2(dy, dx);
    const kx = Math.cos(angle) * clamped;
    const ky = Math.sin(angle) * clamped;
    if (knobEl) knobEl.style.transform = `translate(${kx}px, ${ky}px)`;

    const norm = Math.min(1, dist / RADIUS);
    if (norm < DEADZONE) {
      stickX = 0;
      stickY = 0;
      return;
    }
    const mag = (norm - DEADZONE) / (1 - DEADZONE);
    stickX = Math.round(Math.cos(angle) * mag * 100) / 100;
    stickY = Math.round(Math.sin(angle) * mag * 100) / 100;
  }

  function resetStick() {
    stickPtr = null;
    stickX = 0;
    stickY = 0;
    if (baseEl) baseEl.classList.add('hidden');
    if (knobEl) knobEl.style.transform = 'translate(0px, 0px)';
  }

  function applyLabels(labels) {
    for (const k of KEYS) {
      const btn = btns[k];
      if (!btn) continue;
      if (!labels) {
        btn.classList.remove('hidden');
        btn.textContent = k.toUpperCase();
      } else if (Object.prototype.hasOwnProperty.call(labels, k)) {
        btn.classList.remove('hidden');
        btn.textContent = labels[k] ? String(labels[k]) : k.toUpperCase();
      } else {
        btn.classList.add('hidden');
      }
    }
  }

  window.GGC.registerLayout('gamepad', {
    mount(root, ctx) {
      rootEl = root;
      ctxRef = ctx;
      stickX = 0;
      stickY = 0;
      stickPtr = null;

      root.innerHTML =
        '<div class="gp-wrap">' +
          '<div class="gp-stick-zone">' +
            '<div class="gp-stick-hint"></div>' +
            '<div class="gp-stick-base hidden"><div class="gp-stick-knob"></div></div>' +
          '</div>' +
          '<div class="gp-buttons">' +
            '<button type="button" class="gp-btn" data-btn="a">A</button>' +
            '<button type="button" class="gp-btn" data-btn="b">B</button>' +
            '<button type="button" class="gp-btn" data-btn="c">C</button>' +
            '<button type="button" class="gp-btn" data-btn="d">D</button>' +
          '</div>' +
        '</div>';

      const zone = root.querySelector('.gp-stick-zone');
      baseEl = root.querySelector('.gp-stick-base');
      knobEl = root.querySelector('.gp-stick-knob');

      const onDown = (e) => {
        if (stickPtr !== null) return;
        e.preventDefault();
        stickPtr = e.pointerId;
        const rect = zone.getBoundingClientRect();
        centerX = e.clientX;
        centerY = e.clientY;
        baseEl.style.left = `${e.clientX - rect.left}px`;
        baseEl.style.top = `${e.clientY - rect.top}px`;
        baseEl.classList.remove('hidden');
        updateStick(e.clientX, e.clientY);
      };
      const onMove = (e) => {
        if (e.pointerId !== stickPtr) return;
        e.preventDefault();
        updateStick(e.clientX, e.clientY);
      };
      const onUp = (e) => {
        if (e.pointerId !== stickPtr) return;
        e.preventDefault();
        resetStick();
      };
      zone.addEventListener('pointerdown', onDown);
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', onUp);
      cleanups.push(() => {
        zone.removeEventListener('pointerdown', onDown);
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', onUp);
      });

      for (const k of KEYS) {
        const el = root.querySelector(`[data-btn="${k}"]`);
        btns[k] = el;
        pressed[k] = false;
        const down = (e) => {
          e.preventDefault();
          if (pressed[k]) return;
          pressed[k] = true;
          el.classList.add('on');
          ctx.sendAction({ type: 'button', button: k, pressed: true });
        };
        const up = (e) => {
          e.preventDefault();
          if (!pressed[k]) return;
          pressed[k] = false;
          el.classList.remove('on');
          ctx.sendAction({ type: 'button', button: k, pressed: false });
        };
        const ctxMenu = (e) => e.preventDefault();
        el.addEventListener('pointerdown', down);
        el.addEventListener('pointerup', up);
        el.addEventListener('pointercancel', up);
        el.addEventListener('pointerleave', up);
        el.addEventListener('contextmenu', ctxMenu);
        cleanups.push(() => {
          el.removeEventListener('pointerdown', down);
          el.removeEventListener('pointerup', up);
          el.removeEventListener('pointercancel', up);
          el.removeEventListener('pointerleave', up);
          el.removeEventListener('contextmenu', ctxMenu);
        });
      }
    },

    unmount() {
      for (const fn of cleanups) fn();
      cleanups.length = 0;
      if (rootEl) rootEl.innerHTML = '';
      rootEl = null;
      ctxRef = null;
      baseEl = null;
      knobEl = null;
      for (const k of KEYS) {
        delete btns[k];
        pressed[k] = false;
      }
      resetStick();
    },

    readInput() {
      return { x: stickX, y: stickY };
    },

    onHud(data) {
      if (data && data.labels) applyLabels(data.labels);
    },
  });
})();
