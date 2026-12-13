// GameGaraje — ortak sensör modülü (ivmeölçer / jiroskop, düşük geçiren filtre, tepki eğrisi)
(function (root) {
  const STORAGE_KEY = 'gg_settings';
  const PRESET_ANGLES = { low: 45, medium: 35, high: 25 };
  const DEFAULTS = {
    sensitivity: 'medium',
    maxAngle: 35,
    deadzone: 3,
    exponent: 1.25,
    smoothing: 0.35,
    invertRoll: false,
    invertPitch: false,
    controlMode: 'tilt', // 'tilt' | 'touch'
    source: 'accel',     // 'accel' | 'gyro'
    vibrate: true,
    rollOffset: 0,
    pitchOffset: 0,
    sign: 0,
  };

  function lsGet(key) {
    try { return root.localStorage ? root.localStorage.getItem(key) : null; } catch { return null; }
  }
  function lsSet(key, val) {
    try { if (root.localStorage) root.localStorage.setItem(key, val); } catch {}
  }

  function clamp(v, a, b) {
    return Math.max(a, Math.min(b, v));
  }

  function wrapAngle(a) {
    let d = a;
    while (d > 180) d -= 360;
    while (d < -180) d += 360;
    return d;
  }

  function loadSettings() {
    const out = { ...DEFAULTS };
    const raw = lsGet(STORAGE_KEY);
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          for (const k of Object.keys(DEFAULTS)) {
            if (parsed[k] !== undefined) out[k] = parsed[k];
          }
        }
      } catch {}
    } else {
      // v0.1 ayarlarını taşı
      const oldMode = lsGet('gg_mode');
      const oldOffset = Number(lsGet('gg_offset'));
      const oldPitch = Number(lsGet('gg_pitch_offset'));
      const oldSign = Number(lsGet('gg_sign'));
      if (oldMode === 'tilt' || oldMode === 'touch') out.controlMode = oldMode;
      if (Number.isFinite(oldOffset)) out.rollOffset = oldOffset;
      if (Number.isFinite(oldPitch)) out.pitchOffset = oldPitch;
      if (oldSign === 1 || oldSign === -1) out.sign = oldSign;
    }
    out.maxAngle = clamp(Number(out.maxAngle) || 35, 15, 65);
    out.deadzone = clamp(Number(out.deadzone) || 0, 0, 12);
    out.exponent = clamp(Number(out.exponent) || 1.25, 1.0, 2.0);
    out.smoothing = clamp(Number(out.smoothing) ?? 0.35, 0, 0.9);
    return out;
  }

  function saveSettings(s) {
    lsSet(STORAGE_KEY, JSON.stringify(s));
  }

  function getScreenAngle() {
    if (typeof screen !== 'undefined' && screen.orientation && typeof screen.orientation.angle === 'number') {
      return ((screen.orientation.angle % 360) + 360) % 360;
    }
    const winAngle = typeof root.orientation === 'number' ? root.orientation : 0;
    return ((winAngle % 360) + 360) % 360;
  }

  // Saf eksen dönüşümü (Node birim testleri tarafından da kullanılır)
  function computeAxes(g, angleDeg, currentSign) {
    const a = (angleDeg * Math.PI) / 180;
    const cos = Math.cos(a);
    const sin = Math.sin(a);
    const sx = g.x * cos - g.y * sin;
    const sy = g.x * sin + g.y * cos;
    const sz = g.z || 0;

    let sign = currentSign;
    if (!sign && Math.abs(sy) > 3) sign = sy > 0 ? 1 : -1;
    const effSign = sign || 1;

    const planeMag = Math.hypot(sx, sy);
    const flat = planeMag < 2.5;
    const roll = flat ? null : (Math.atan2(-sx * effSign, sy * effSign) * 180) / Math.PI;
    const pitch = (Math.atan2(-sz * effSign, Math.max(0.01, planeMag)) * 180) / Math.PI;

    return { sx, sy, sz, sign, flat, roll, pitch };
  }

  function applyCurve(deg, maxAngle, deadzone, exponent) {
    const abs = Math.abs(deg);
    if (abs <= deadzone) return 0;
    const span = Math.max(1, maxAngle - deadzone);
    const norm = Math.min(1, (abs - deadzone) / span);
    const out = Math.pow(norm, exponent);
    return Math.round(clamp(Math.sign(deg) * out, -1, 1) * 1000) / 1000;
  }

  const settings = loadSettings();
  const modeListeners = new Set();
  const denyListeners = new Set();

  let started = false;
  let rawRoll = 0;
  let rawPitch = 0;
  let filteredRoll = 0;
  let filteredPitch = 0;
  let sampleCount = 0;
  let lastHzTime = typeof performance !== 'undefined' ? performance.now() : Date.now();
  let lastValidRoll = 0;

  const debug = {
    ax: 0, ay: 0, az: 0,
    sx: 0, sy: 0, sz: 0,
    screenAngle: 0,
    rawRoll: 0, rawPitch: 0,
    roll: 0, pitch: 0,
    steer: 0, pitchOut: 0,
    hz: 0,
    flatWarning: false,
    available: false,
    source: settings.source,
  };

  function updateFiltered(newRoll, newPitch) {
    const deltaRoll = wrapAngle(newRoll - settings.rollOffset);
    const deltaPitch = wrapAngle(newPitch - settings.pitchOffset);
    const alpha = clamp(Number(settings.smoothing) || 0, 0, 0.9);
    filteredRoll = alpha * filteredRoll + (1 - alpha) * deltaRoll;
    filteredPitch = alpha * filteredPitch + (1 - alpha) * deltaPitch;

    const r = filteredRoll * (settings.invertRoll ? -1 : 1);
    const p = filteredPitch * (settings.invertPitch ? -1 : 1);
    GGSensors.roll = r;
    GGSensors.pitch = p;

    debug.rawRoll = newRoll;
    debug.rawPitch = newPitch;
    debug.roll = r;
    debug.pitch = p;
    debug.steer = GGSensors.readSteer();
    debug.pitchOut = GGSensors.readPitch();
  }

  function tickHz() {
    sampleCount += 1;
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const elapsed = now - lastHzTime;
    if (elapsed >= 500) {
      debug.hz = Math.round((sampleCount * 1000) / elapsed);
      sampleCount = 0;
      lastHzTime = now;
    }
  }

  function onMotion(e) {
    const g = e.accelerationIncludingGravity;
    if (!g || g.x == null) return;
    GGSensors.available = true;
    debug.available = true;
    tickHz();

    const angle = getScreenAngle();
    const res = computeAxes(g, angle, settings.sign);
    if (res.sign && res.sign !== settings.sign) {
      settings.sign = res.sign;
      saveSettings(settings);
    }

    debug.ax = g.x || 0;
    debug.ay = g.y || 0;
    debug.az = g.z || 0;
    debug.sx = res.sx;
    debug.sy = res.sy;
    debug.sz = res.sz;
    debug.screenAngle = angle;

    GGSensors.flatWarning = res.flat;
    debug.flatWarning = res.flat;

    if (settings.source === 'accel') {
      if (!res.flat && res.roll !== null) {
        rawRoll = res.roll;
        lastValidRoll = res.roll;
      } else {
        rawRoll = lastValidRoll;
      }
      rawPitch = res.pitch;
      updateFiltered(rawRoll, rawPitch);
    }
  }

  function orientationAxes({ beta, gamma }, angle) {
    if (!Number.isFinite(beta) || !Number.isFinite(gamma)) return null;
    if (angle === 90) return { roll: -beta, pitch: gamma };
    if (angle === 270) return { roll: beta, pitch: -gamma };
    if (angle === 180) return { roll: -gamma, pitch: -beta };
    return { roll: gamma, pitch: beta };
  }

  // Z-X-Y dönüşümünde dünya yukarısının cihaz eksenlerindeki izdüşümü.
  // Alfa dünya dikeyinde döner, yatış ve yunuslamayı etkilemez.
  function flightAxes({ beta, gamma }, angle) {
    if (!Number.isFinite(beta) || !Number.isFinite(gamma) ||
        Math.abs(beta) > 180 || Math.abs(gamma) > 90) return null;
    const rad = Math.PI / 180;
    const x = -Math.cos(beta * rad) * Math.sin(gamma * rad);
    const y = Math.sin(beta * rad);
    const z = Math.cos(beta * rad) * Math.cos(gamma * rad);
    const a = angle * rad;
    const right = x * Math.cos(a) - y * Math.sin(a);
    const top = x * Math.sin(a) + y * Math.cos(a);
    // Sağ kenar aşağıdaysa pozitif yatış, üst kenar aşağıdaysa negatif yunuslama.
    return {
      roll: Math.atan2(-right, Math.hypot(top, z)) / rad,
      pitch: Math.atan2(top, z) / rad,
    };
  }

  // Uçuş merkezi oturuma özeldir, direksiyon kalibrasyonunu değiştirmez.
  function createFlightTilt() {
    let sample, center, angle;
    let roll = 0, pitch = 0;
    let settleUntil = 0;
    function rotate(now = performance.now()) {
      center = sample = null;
      angle = getScreenAngle();
      roll = pitch = 0;
      settleUntil = now + 250;
    }
    function calibrate() {
      center = sample;
      roll = pitch = 0;
    }
    function accept(event, now = performance.now()) {
      const nextAngle = getScreenAngle();
      if (angle !== undefined && angle !== nextAngle) rotate(now);
      if (now < settleUntil) return false;
      const axes = flightAxes(event, nextAngle);
      if (!axes) return false;
      sample = axes;
      if (!center) calibrate();
      angle = nextAngle;
      const smoothing = settings.smoothing;
      roll = smoothing * roll + (1 - smoothing) * wrapAngle(sample.roll - center.roll);
      pitch = smoothing * pitch + (1 - smoothing) * wrapAngle(sample.pitch - center.pitch);
      return true;
    }
    function read() {
      const curve = (v) => applyCurve(v, settings.maxAngle, settings.deadzone, settings.exponent);
      return { roll: curve(settings.invertRoll ? -roll : roll), pitch: curve(settings.invertPitch ? -pitch : pitch) };
    }
    return { accept, calibrate, rotate, read };
  }

  function onOrientation(e) {
    if (settings.source !== 'gyro') return;
    const angle = getScreenAngle();
    const axes = orientationAxes(e, angle);
    if (!axes) return;
    GGSensors.available = true;
    debug.available = true;
    tickHz();
    rawRoll = axes.roll;
    rawPitch = axes.pitch;
    GGSensors.flatWarning = false;
    debug.flatWarning = false;
    debug.screenAngle = angle;
    updateFiltered(rawRoll, rawPitch);
  }

  function notifyMode() {
    for (const fn of modeListeners) fn(settings.controlMode);
  }

  function notifyDenied() {
    for (const fn of denyListeners) fn();
  }

  const GGSensors = {
    available: false,
    permissionDenied: false,
    flatWarning: false,
    roll: 0,
    pitch: 0,
    settings,
    debug,
    PRESET_ANGLES,
    computeAxes,
    createFlightTilt,
    applyCurve,
    wrapAngle,

    // iOS izin isteği mutlaka kullanıcı dokunuşu içinde çağrılmalı
    async start() {
      try {
        if (typeof DeviceMotionEvent !== 'undefined' && typeof DeviceMotionEvent.requestPermission === 'function') {
          const r = await DeviceMotionEvent.requestPermission();
          if (r !== 'granted') {
            GGSensors.permissionDenied = true;
            GGSensors.setControlMode('touch');
            notifyDenied();
            return false;
          }
        }
      } catch {
        GGSensors.permissionDenied = true;
        GGSensors.setControlMode('touch');
        notifyDenied();
        return false;
      }

      if (!started && typeof root.addEventListener === 'function') {
        started = true;
        root.addEventListener('devicemotion', onMotion);
        root.addEventListener('deviceorientation', onOrientation);
        setTimeout(() => {
          if (!GGSensors.available && settings.controlMode === 'tilt') {
            GGSensors.setControlMode('touch');
            notifyDenied();
          }
        }, 1500);
      }
      return true;
    },

    calibrate() {
      if (Math.abs(debug.sy) > 3 && !settings.sign) {
        settings.sign = debug.sy > 0 ? 1 : -1;
      }
      settings.rollOffset = rawRoll;
      settings.pitchOffset = rawPitch;
      filteredRoll = 0;
      filteredPitch = 0;
      GGSensors.roll = 0;
      GGSensors.pitch = 0;
      saveSettings(settings);
    },

    updateSettings(patch) {
      if (!patch || typeof patch !== 'object') return;
      Object.assign(settings, patch);
      if (patch.sensitivity && PRESET_ANGLES[patch.sensitivity]) {
        settings.maxAngle = PRESET_ANGLES[patch.sensitivity];
      }
      settings.maxAngle = clamp(Number(settings.maxAngle) || 35, 15, 65);
      settings.deadzone = clamp(Number(settings.deadzone) || 0, 0, 12);
      settings.exponent = clamp(Number(settings.exponent) || 1.25, 1.0, 2.0);
      settings.smoothing = clamp(Number(settings.smoothing) ?? 0.35, 0, 0.9);
      debug.source = settings.source;
      saveSettings(settings);
      if (patch.controlMode) notifyMode();
    },

    setControlMode(mode) {
      if (mode !== 'tilt' && mode !== 'touch') return;
      settings.controlMode = mode;
      saveSettings(settings);
      notifyMode();
    },

    toggleControlMode() {
      GGSensors.setControlMode(settings.controlMode === 'tilt' ? 'touch' : 'tilt');
    },

    getControlMode() {
      return settings.controlMode;
    },

    onModeChange(fn) {
      modeListeners.add(fn);
      return () => modeListeners.delete(fn);
    },

    onPermissionDenied(fn) {
      denyListeners.add(fn);
      return () => denyListeners.delete(fn);
    },

    readSteer() {
      return applyCurve(GGSensors.roll, settings.maxAngle, settings.deadzone, settings.exponent);
    },

    readRoll() {
      return GGSensors.readSteer();
    },

    readPitch() {
      return applyCurve(GGSensors.pitch, settings.maxAngle, settings.deadzone, settings.exponent);
    },

    getRawRoll() {
      return rawRoll;
    },

    getLastWarning() {
      return GGSensors.flatWarning ? 'Telefonu biraz dik tut' : '';
    },
  };

  root.GGSensors = GGSensors;
})(typeof window !== 'undefined' ? window : globalThis);
