// Sky Combat, eski 2D uçuş düzeniyle aynı oda sözleşmesini kullanır.
(function () {
  let active;

  function mount(root, ctx) {
    root.innerHTML = `
      <section class="sky-pad">
        <div class="sky-pad-left">
          <div class="sky-stick" aria-label="Uçuş yönü">
            <span class="sky-stick-knob"></span>
          </div>
          <div class="sky-axis">↑ Tırman · ↓ Alçal</div>
          <div class="sky-invert hidden">
            <button type="button" class="small" data-invert="invertRoll">Yatışı ters çevir</button>
            <button type="button" class="small" data-invert="invertPitch">Burnu ters çevir</button>
          </div>
        </div>
        <div class="sky-pad-center">
          <div class="sky-modes">
            <button type="button" class="small" data-mode="stick">Joystick</button>
            <button type="button" class="small" data-mode="gyro">Jiroskop</button>
          </div>
          <p class="sky-message" role="status"></p>
          <button type="button" class="small sky-center">Ortala</button>
          <div class="sky-tonneau">
            <button type="button" class="small" data-tonneau="-1">↶ Sol tono</button>
            <button type="button" class="small" data-tonneau="1">Sağ tono ↷</button>
          </div>
          <button type="button" class="flight-btn boost display">HIZ</button>
        </div>
        <div class="sky-gas">
          <span>GAZ</span>
          <div class="sky-track">
            <input type="range" min="0" max="100" step="1" value="62" aria-label="Gaz">
          </div>
          <output>%62</output>
        </div>
        <div class="sky-actions hidden">
          <strong role="status" class="sky-alert"></strong>
          <button type="button" data-key="8">Hedef</button>
          <button type="button" data-key="4">İşaret fişeği</button>
          <button type="button" data-key="2">Füze</button>
          <button type="button" data-key="1">ATEŞ</button>
        </div>
      </section>`;

    const get = (selector) => root.querySelector(selector);
    const stick = get('.sky-stick'), knob = get('.sky-stick-knob');
    const joy = get('[data-mode="stick"]'), gyro = get('[data-mode="gyro"]');
    const center = get('.sky-center'), boost = get('.boost');
    const inversion = get('.sky-invert');
    const track = get('.sky-track'), gas = get('.sky-gas input'), output = get('output'), message = get('.sky-message');
    const events = new AbortController();
    const listen = (el, type, handler) => el.addEventListener(type, handler, { signal: events.signal });
    for (const axis of ['invertRoll', 'invertPitch']) {
      const button = get('[data-invert="' + axis + '"]');
      const refresh = () => button.setAttribute('aria-pressed', String(ctx.sensors.getInversion(axis)));
      refresh();
      listen(button, 'click', () => {
        ctx.sensors.toggleInversion(axis);
        refresh();
      });
    }
    let stickId = null, boostId = null, gasId = null, tilt = null;
    let roll = 0, pitch = 0, attempt = 0, received = 0, ready = false;
    const pad = get('.sky-pad'), actions = get('.sky-actions'), alert = get('.sky-alert');
    let life = 0, enabled = false, held = 0;
    let tonneau = 0, rollUntil = 0;
    const rolls = [-1, 1].map((direction) => {
      const button = get('[data-tonneau="' + direction + '"]');
      const trigger = () => {
        if (life && !enabled) return;
        // Bir yenileme aralığını kapsa. Ekran yalnız ilk örneği tetikler.
        tonneau = direction;
        rollUntil = performance.now() + 220;
      };
      // Çubuk başka bir parmakla basılıyken de çalışır.
      listen(button, 'pointerdown', trigger);
      listen(button, 'click', (event) => {
        if (event.detail === 0) trigger();
      });
      return button;
    });
    const buttons = [1, 2, 4, 8].map((key) => {
      const el = get('[data-key="' + key + '"]');
      const state = { el, key, pointer: null, until: 0 };
      listen(el, 'pointerdown', (event) => {
        if (!enabled || state.pointer !== null) return;
        state.pointer = event.pointerId;
        el.setPointerCapture(event.pointerId);
        held |= key;
        state.until = performance.now() + 75;
        el.classList.add('on');
      });
      for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) {
        listen(el, event, (e) => {
          if (e.pointerId !== state.pointer) return;
          state.pointer = null;
          if (event !== 'pointerup') state.until = 0;
          held &= ~key;
          el.classList.remove('on');
        });
      }
      return state;
    });

    function axes(x, y) {
      roll = x;
      pitch = y;
      knob.style.transform = 'translate(' + (x * 118) + '%, ' + (-y * 118) + '%)';
    }

    function resetInput() {
      held = 0;
      rollUntil = 0;
      for (const b of buttons) {
        b.pointer = null;
        b.until = 0;
        b.el.classList.remove('on');
      }
      stickId = boostId = gasId = null;
      boost.classList.remove('on');
      axes(0, 0);
      tilt?.calibrate();
    }

    function setMode(useTilt, text) {
      resetInput();
      tilt = useTilt ? ctx.sensors.createFlightTilt() : null;
      ready = false;
      received = performance.now();
      stick.classList.toggle('tilt', useTilt);
      inversion.classList.toggle('hidden', !useTilt);
      get('.sky-axis').classList.toggle('hidden', useTilt);
      joy.setAttribute('aria-pressed', String(!useTilt));
      gyro.setAttribute('aria-pressed', String(useTilt));
      center.disabled = !useTilt;
      message.textContent = text;
    }

    function joystick(text = 'Yön vermek için çubuğu sürükle.') {
      attempt++;
      setMode(false, text);
    }

    async function requestTilt() {
      const token = ++attempt;
      const device = window.DeviceOrientationEvent;
      if (!device) return joystick('Sensör bulunamadı. Joystick açık.');
      try {
        if (typeof device.requestPermission === 'function') {
          const result = await device.requestPermission();
          if (token !== attempt) return;
          if (result !== 'granted') return joystick('İzin verilmedi. Joystick açık.');
        }
        setMode(true, 'Telefonu yatay ve sabit tut.');
      } catch {
        if (token === attempt) joystick('Sensöre erişilemedi. Joystick açık.');
      }
    }

    listen(gyro, 'click', requestTilt);
    listen(joy, 'click', () => joystick());
    listen(window, 'deviceorientation', (event) => {
      if (!tilt || !tilt.accept(event)) return;
      received = performance.now();
      if (!ready) {
        ready = true;
        message.textContent = 'Yön vermek için telefonu eğ.';
      }
    });
    listen(center, 'click', () => {
      if (!tilt || !ready) return;
      tilt.calibrate();
      axes(0, 0);
      message.textContent = 'Merkez ayarlandı.';
    });
    function move(e) {
      if (e.pointerId !== stickId || tilt) return;
      const rect = stick.getBoundingClientRect();
      const value = window.GGC.stickAxes(e.clientX - rect.left - rect.width / 2,
        e.clientY - rect.top - rect.height / 2, rect.width * 0.36);
      axes(value.x, -value.y);
    }
    listen(stick, 'pointerdown', (e) => {
      if (stickId !== null || tilt) return;
      stickId = e.pointerId;
      stick.setPointerCapture(stickId);
      move(e);
    });
    listen(stick, 'pointermove', move);
    listen(boost, 'pointerdown', (e) => {
      if (boostId !== null) return;
      boostId = e.pointerId;
      boost.setPointerCapture(boostId);
      boost.classList.add('on');
    });
    function displayThrottle() {
      output.textContent = '%' + gas.value;
      gas.style.setProperty('--level', gas.value + '%');
    }
    function moveThrottle(e) {
      if (e.pointerId !== gasId) return;
      const rect = track.getBoundingClientRect();
      gas.value = Math.round(100 * (rect.bottom - e.clientY) / rect.height);
      displayThrottle();
    }
    listen(track, 'pointerdown', (e) => {
      e.preventDefault();
      if (gasId !== null) return;
      gasId = e.pointerId;
      track.setPointerCapture(gasId);
      moveThrottle(e);
    });
    listen(track, 'pointermove', moveThrottle);
    for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      listen(track, event, (e) => {
        if (e.pointerId === gasId) gasId = null;
      });
      listen(stick, event, (e) => {
        if (e.pointerId !== stickId) return;
        stickId = null;
        axes(0, 0);
      });
      listen(boost, event, (e) => {
        if (e.pointerId !== boostId) return;
        boostId = null;
        boost.classList.remove('on');
      });
    }
    listen(gas, 'input', displayThrottle);
    displayThrottle();
    listen(window, 'blur', resetInput);
    function rotate() {
      resetInput();
      if (!tilt) return;
      tilt.rotate();
      received = performance.now();
      ready = false;
      message.textContent = 'Telefonu sabit tut, merkez ayarlanıyor.';
    }
    listen(window, 'orientationchange', rotate);
    if (window.screen?.orientation?.addEventListener) listen(window.screen.orientation, 'change', rotate);
    listen(document, 'visibilitychange', resetInput);
    listen(root, 'contextmenu', (e) => e.preventDefault());
    joystick();

    return {
      resetInput,
      onHud({ combat: c }) {
        if (!c) return;
        if (life !== c.life || (enabled && !c.live)) {
          resetInput();
          gas.value = '62';
          displayThrottle();
        }
        life = c.life;
        enabled = c.live;
        pad.classList.add('armed');
        actions.classList.remove('hidden');
        alert.textContent = c.alert || 'CAN ' + c.hp + ' · ' + c.score + ' ELEME';
        alert.classList.toggle('urgent', c.danger);
        const [gun, missile, flare, target] = buttons;
        gun.el.textContent = c.hot ? 'SOĞUYOR · %' + c.heat : 'ATEŞ · %' + c.heat;
        gun.el.style.setProperty('--heat', c.heat + '%');
        missile.el.textContent = 'Füze ×' + c.ammo + ' · ' + (c.cd ? c.cd + ' sn' : c.lock === 100 ? 'KİLİTLİ' : '%' + c.lock);
        missile.el.classList.toggle('locked', !!c.ammo && !c.cd && c.lock === 100);
        flare.el.textContent = 'Fişek ×' + c.flares + (c.fc ? ' · ' + c.fc + ' sn' : '');
        target.el.textContent = c.target ? 'Hedef #' + c.target : 'Hedef';
        for (const b of buttons) b.el.disabled = !enabled;
        for (const button of rolls) button.disabled = !enabled;
      },
      readInput() {
        if (tilt) {
          const age = performance.now() - received;
          if (age > 1500) joystick('Sensör verisi yok. Joystick açık.');
          else if (age > 400) axes(0, 0);
          else {
            const value = tilt.read();
            axes(value.roll, value.pitch);
          }
        }
        const input = { roll, pitch, throttle: gas.valueAsNumber / 100, boost: boostId === null ? 0 : 1 };
        if (performance.now() < rollUntil) input.tonneau = tonneau;
        if (life) {
          input.life = life;
          input.keys = held;
          const now = performance.now();
          for (const b of buttons) if (now < b.until) input.keys |= b.key;
        }
        return input;
      },
      unmount() {
        attempt++;
        events.abort();
        root.replaceChildren();
      },
    };
  }

  window.GGC.registerLayout('flight:planes3d', {
    refreshMs: 150,
    mount(root, ctx) { active = mount(root, ctx); },
    readInput() { return active?.readInput(); },
    onHud(data) { active?.onHud(data); },
    resetInput() { active?.resetInput(); },
    unmount() { active?.unmount(); active = null; },
  });
})();
