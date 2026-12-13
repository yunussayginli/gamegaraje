// GameGaraje — kumanda ayarları ve 3 adımlı kalibrasyon sihirbazı
(function () {
  const NOTICE_KEY = 'gg_sensor_notice_shown';
  const GGS = window.GGSensors;

  let modalEl = null;
  let rafId = 0;
  let openFlag = false;

  // Sihirbaz durumu
  let wizStep = 0; // 0: kapalı, 1: ortala (3 sn), 2: sağa çevir, 3: kaydet
  let wizTimer = null;
  let wizCountdown = 0;
  let wizPeakAngle = 0;
  let suggestedAngle = 35;

  function lsGet(k) {
    try { return localStorage.getItem(k); } catch { return null; }
  }
  function lsSet(k, v) {
    try { localStorage.setItem(k, v); } catch {}
  }

  function clearWizardTimers() {
    clearInterval(wizTimer);
    wizTimer = null;
  }

  function render() {
    if (!modalEl) return;
    const s = GGS.settings;
    const canVibrate = typeof navigator.vibrate === 'function';
    const smoothWarn = s.smoothing > 0.6 ? ' <span class="warn-inline">(0.6 üstü gecikme ekleyebilir)</span>' : '';

    modalEl.innerHTML =
      '<div class="settings-card">' +
        '<div class="settings-head">' +
          '<h2 class="display">Kumanda Ayarları</h2>' +
          '<button type="button" class="small" data-act="close">Kapat</button>' +
        '</div>' +

        '<div class="preview-box">' +
          '<div class="preview-wheel"><div class="wheel-mark"></div></div>' +
          '<div class="preview-bars">' +
            '<div class="bar-label">Direksiyon (Roll): <b id="pvRoll">0°</b></div>' +
            '<div class="h-bar"><div id="pvRollPin" class="h-pin"></div></div>' +
            '<div id="pvWarn" class="warn-inline"></div>' +
          '</div>' +
          '<div class="preview-vcol">' +
            '<div class="v-bar"><div id="pvPitchPin" class="v-pin"></div></div>' +
            '<div class="bar-label">Pitch <b id="pvPitch">0°</b></div>' +
          '</div>' +
        '</div>' +

        '<div id="wizardBox" class="wizard-box"></div>' +

        '<div class="settings-grid">' +
          '<div class="setting-row">' +
            '<span>Kontrol tipi</span>' +
            '<div class="seg">' +
              `<button type="button" class="seg-btn ${s.controlMode === 'tilt' ? 'on' : ''}" data-mode="tilt">Eğme</button>` +
              `<button type="button" class="seg-btn ${s.controlMode === 'touch' ? 'on' : ''}" data-mode="touch">Dokunmatik</button>` +
            '</div>' +
          '</div>' +

          '<div class="setting-row">' +
            '<span>Hassasiyet</span>' +
            '<div class="seg">' +
              `<button type="button" class="seg-btn ${s.sensitivity === 'low' ? 'on' : ''}" data-sens="low">Düşük (45°)</button>` +
              `<button type="button" class="seg-btn ${s.sensitivity === 'medium' ? 'on' : ''}" data-sens="medium">Orta (35°)</button>` +
              `<button type="button" class="seg-btn ${s.sensitivity === 'high' ? 'on' : ''}" data-sens="high">Yüksek (25°)</button>` +
            '</div>' +
          '</div>' +

          '<div class="setting-row">' +
            `<span>Ölü bölge: <b id="lblDead">${s.deadzone}°</b></span>` +
            `<input type="range" min="0" max="10" step="0.5" value="${s.deadzone}" data-range="deadzone">` +
          '</div>' +

          '<div class="setting-row">' +
            `<span>Yumuşatma: <b id="lblSmooth">${s.smoothing}</b>${smoothWarn}</span>` +
            `<input type="range" min="0" max="0.9" step="0.05" value="${s.smoothing}" data-range="smoothing">` +
          '</div>' +

          '<div class="setting-row">' +
            '<span>Sensör kaynağı</span>' +
            '<div class="seg">' +
              `<button type="button" class="seg-btn ${s.source === 'accel' ? 'on' : ''}" data-source="accel">İvmeölçer</button>` +
              `<button type="button" class="seg-btn ${s.source === 'gyro' ? 'on' : ''}" data-source="gyro">Jiroskop</button>` +
            '</div>' +
          '</div>' +

          '<div class="setting-row">' +
            '<span>Yön ters çevirme</span>' +
            '<div class="seg">' +
              `<button type="button" class="seg-btn ${s.invertRoll ? 'on' : ''}" data-toggle="invertRoll">Roll Ters</button>` +
              `<button type="button" class="seg-btn ${s.invertPitch ? 'on' : ''}" data-toggle="invertPitch">Pitch Ters</button>` +
            '</div>' +
          '</div>' +

          '<div class="setting-row">' +
            '<span>Titreşim</span>' +
            (canVibrate
              ? `<button type="button" class="seg-btn ${s.vibrate ? 'on' : ''}" data-toggle="vibrate">${s.vibrate ? 'Açık' : 'Kapalı'}</button>`
              : '<span class="muted small">Bu cihaz desteklemiyor</span>') +
          '</div>' +
        '</div>' +
      '</div>';

    bindEvents();
    renderWizard();
  }

  function renderWizard() {
    const box = modalEl && modalEl.querySelector('#wizardBox');
    if (!box) return;
    if (wizStep === 0) {
      box.innerHTML =
        `<div class="wiz-row"><span>Maksimum açı: <b>${Math.round(GGS.settings.maxAngle)}°</b></span>` +
        '<button type="button" class="small" data-wiz="start">Kalibrasyon Sihirbazı</button></div>';
    } else if (wizStep === 1) {
      box.innerHTML =
        '<p class="wiz-title">1/3 — Telefonu rahat tuttuğun gibi sabit tut</p>' +
        `<p class="wiz-big">${wizCountdown.toFixed(1)} sn</p>` +
        '<button type="button" class="small" data-wiz="cancel">İptal</button>';
    } else if (wizStep === 2) {
      box.innerHTML =
        '<p class="wiz-title">2/3 — Şimdi telefonu sonuna kadar sağa çevir</p>' +
        `<p class="wiz-big" id="wizPeak">${Math.round(wizPeakAngle)}°</p>` +
        '<div class="row">' +
          '<button type="button" class="big display" data-wiz="measureDone">Ölçümü tamamla</button>' +
          '<button type="button" class="small" data-wiz="cancel">İptal</button>' +
        '</div>';
    } else if (wizStep === 3) {
      box.innerHTML =
        `<p class="wiz-title">3/3 — Önerilen maksimum açı: <b>${suggestedAngle}°</b></p>` +
        '<div class="row">' +
          '<button type="button" class="big display" data-wiz="save">Kaydet</button>' +
          '<button type="button" class="small" data-wiz="cancel">İptal</button>' +
        '</div>';
    }

    box.querySelectorAll('[data-wiz]').forEach((btn) => {
      btn.addEventListener('click', () => handleWizardAction(btn.dataset.wiz));
    });
  }

  function handleWizardAction(act) {
    if (act === 'cancel') {
      clearWizardTimers();
      wizStep = 0;
      renderWizard();
      return;
    }
    if (act === 'start') {
      clearWizardTimers();
      wizStep = 1;
      wizCountdown = 3.0;
      renderWizard();
      wizTimer = setInterval(() => {
        wizCountdown = Math.max(0, wizCountdown - 0.1);
        const big = modalEl && modalEl.querySelector('.wiz-big');
        if (big) big.textContent = `${wizCountdown.toFixed(1)} sn`;
        if (wizCountdown <= 0) {
          clearWizardTimers();
          GGS.calibrate();
          wizStep = 2;
          wizPeakAngle = 0;
          renderWizard();
        }
      }, 100);
      return;
    }
    if (act === 'measureDone') {
      suggestedAngle = Math.round(Math.max(20, Math.min(55, wizPeakAngle || GGS.settings.maxAngle)));
      wizStep = 3;
      renderWizard();
      return;
    }
    if (act === 'save') {
      GGS.updateSettings({ sensitivity: 'custom', maxAngle: suggestedAngle });
      wizStep = 0;
      render();
    }
  }

  function bindEvents() {
    modalEl.querySelector('[data-act="close"]').addEventListener('click', close);

    modalEl.querySelectorAll('[data-mode]').forEach((b) => {
      b.addEventListener('click', () => {
        GGS.setControlMode(b.dataset.mode);
        render();
      });
    });

    modalEl.querySelectorAll('[data-sens]').forEach((b) => {
      b.addEventListener('click', () => {
        GGS.updateSettings({ sensitivity: b.dataset.sens });
        render();
      });
    });

    modalEl.querySelectorAll('[data-source]').forEach((b) => {
      b.addEventListener('click', () => {
        GGS.updateSettings({ source: b.dataset.source });
        render();
      });
    });

    modalEl.querySelectorAll('[data-toggle]').forEach((b) => {
      b.addEventListener('click', () => {
        const key = b.dataset.toggle;
        GGS.updateSettings({ [key]: !GGS.settings[key] });
        render();
      });
    });

    modalEl.querySelectorAll('[data-range]').forEach((inp) => {
      inp.addEventListener('input', () => {
        const key = inp.dataset.range;
        const val = Number(inp.value);
        GGS.updateSettings({ [key]: val });
        if (key === 'deadzone') modalEl.querySelector('#lblDead').textContent = `${val}°`;
        if (key === 'smoothing') modalEl.querySelector('#lblSmooth').textContent = String(val);
      });
    });
  }

  function tickPreview() {
    if (!openFlag || !modalEl) return;
    const steer = GGS.readSteer();
    const pitchOut = GGS.readPitch();
    const wheel = modalEl.querySelector('.preview-wheel');
    const rollPin = modalEl.querySelector('#pvRollPin');
    const pitchPin = modalEl.querySelector('#pvPitchPin');
    const rollLbl = modalEl.querySelector('#pvRoll');
    const pitchLbl = modalEl.querySelector('#pvPitch');
    const warnEl = modalEl.querySelector('#pvWarn');

    if (wheel) wheel.style.transform = `rotate(${steer * 90}deg)`;
    if (rollPin) rollPin.style.left = `${50 + steer * 50}%`;
    if (pitchPin) pitchPin.style.top = `${50 - pitchOut * 50}%`;
    if (rollLbl) rollLbl.textContent = `${GGS.roll.toFixed(1)}°`;
    if (pitchLbl) pitchLbl.textContent = `${GGS.pitch.toFixed(1)}°`;
    if (warnEl) warnEl.textContent = GGS.getLastWarning();

    if (wizStep === 2) {
      wizPeakAngle = Math.max(wizPeakAngle, Math.abs(GGS.roll));
      const pk = modalEl.querySelector('#wizPeak');
      if (pk) pk.textContent = `${Math.round(wizPeakAngle)}°`;
    }

    rafId = requestAnimationFrame(tickPreview);
  }

  function open() {
    if (!modalEl) modalEl = document.getElementById('settingsModal');
    if (!modalEl) return;
    openFlag = true;
    wizStep = 0;
    clearWizardTimers();
    render();
    modalEl.classList.remove('hidden');
    cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(tickPreview);
  }

  function close() {
    openFlag = false;
    clearWizardTimers();
    cancelAnimationFrame(rafId);
    if (modalEl) modalEl.classList.add('hidden');
  }

  function showSensorNotice() {
    if (document.body.classList.contains('need-landscape')) return;
    if (lsGet(NOTICE_KEY) === '1') return;
    lsSet(NOTICE_KEY, '1');
    const el = document.getElementById('sensorNotice');
    if (!el) return;
    el.classList.remove('hidden');
    const closeBtn = el.querySelector('button');
    if (closeBtn) {
      closeBtn.onclick = () => el.classList.add('hidden');
    }
  }

  GGS.onPermissionDenied(showSensorNotice);

  window.GGSettings = {
    open,
    close,
    isOpen: () => openFlag,
    showSensorNotice,
  };
})();
