import { Vector3 } from 'three';

const point = new Vector3();
const two = (n) => String(n).padStart(2, '0');
const set = (el, value) => { if (el.textContent !== value) el.textContent = value; };

function status(p, match) {
  if (match.phase === 'countdown') return 'BAŞLIYOR · ' + Math.ceil(match.startIn);
  if (!p.hp) return 'DÖNÜŞ · ' + Math.ceil(p.wait);
  if (p.incoming) return 'FÜZE · FİŞEK AT';
  if (p.shield) return 'KORUMA · ' + Math.ceil(p.shield);
  if (p.noticeTime) return p.message;
  if (p.hp <= match.r.health * 0.3) return 'KRİTİK HASAR';
  return p.flight.notice;
}

function readout(p, match) {
  return {
    life: p.life, live: !!p.hp && match.phase === 'active',
    hp: p.hp, score: p.kills, hot: p.jam, heat: Math.round(p.heat / 5) * 5,
    ammo: p.ammo, cd: Math.ceil(p.ammo ? p.launch : p.reload),
    flares: p.charges, fc: Math.ceil(p.charges ? p.flare : p.supply),
    lock: Math.floor(p.lock * 10) * 10, target: p.target?.id || 0,
    alert: status(p, match), danger: p.incoming || p.hp <= match.r.health * 0.3,
  };
}

// Yalnız değişen kişisel veriyi, en fazla 10 Hz ile gönder.
export function updatePhones(match, api) {
  for (const p of match.pilots) {
    if (!p.connected) continue;
    const combat = readout(p, match);
    const text = timer(match);
    const key = text + JSON.stringify(combat);
    if (p.feedback === key) continue;
    p.feedback = key;
    api.setControllerHud(p.id, { combat, text });
  }
}

const bearings = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
const clamp = (n, bound) => Math.max(-bound, Math.min(bound, n));

export function compass(yaw) {
  const degrees = (360 - Math.round(yaw * 180 / Math.PI) % 360) % 360;
  const index = Math.floor(degrees / 45);
  return bearings[index] + ' · ' + String(degrees).padStart(3, '0') + ' · ' + bearings[(index + 1) % 8];
}

// Sıra, maç sonu tablosuyla aynı eleme ve kayıp kurallarını izler.
export function standings(pilots) {
  const sorted = pilots.filter((p) => p.connected)
    .sort((a, b) => b.kills - a.kills || a.deaths - b.deaths || a.id - b.id);
  let rank = 0;
  return sorted.map((pilot, i) => {
    const prev = sorted[i - 1];
    if (!prev || pilot.kills !== prev.kills || pilot.deaths !== prev.deaths) rank = i + 1;
    return { pilot, rank };
  });
}

// İleri yön yukarıda. Uzak pilotların yönü çemberin kenarında kalır.
export function radarPoint(own, other, radius, out) {
  const dx = other.x - own.x, dz = other.z - own.z;
  const scale = 46 / Math.max(radius, Math.hypot(dx, dz));
  const sin = Math.sin(own.yaw), cos = Math.cos(own.yaw);
  out.x = 50 + (cos * dx - sin * dz) * scale;
  out.y = 50 + (sin * dx + cos * dz) * scale;
  return out;
}

export function instruments(label, p, match) {
  const solo = match.phase === 'solo';
  function part(name, parent = label, text = '') {
    const el = document.createElement('div');
    el.className = 'air-' + name;
    el.textContent = text;
    parent.append(el);
    return el;
  }
  label.style.setProperty('--pilot', p.color);
  const board = part('board');
  part('title', board, solo ? 'PİLOT' : 'SKOR TABLOSU');
  const lines = Array.from({ length: solo ? 1 : 2 }, () => {
    const row = part('row', board);
    return { row, name: part('name', row), score: part('score', row) };
  });
  const clock = part('clock');
  part('title', clock, solo ? 'TEST UÇUŞU' : 'DEATHMATCH');
  const counter = part('time', clock);
  const heading = part('heading');
  const scales = part('scales');
  const speed = part('speed', scales), altitude = part('altitude', scales);
  const reticle = part('reticle');
  reticle.innerHTML = `<svg viewBox="-30 -30 60 60" fill="none" stroke="currentColor" stroke-width=".8" aria-hidden="true">
    <circle r="16"/><path d="M-27 0h17M10 0h17M0-25v15"/>
    <path class="confirm" d="M-10-10l6 6M10-10l-6 6M-10 10l6-6M10 10l-6-6"/>
    <path d="M-16-20h8M8-20h8M-16-10h8M8-10h8M-16 10h8M8 10h8M-16 20h8M8 20h8"/>
  </svg>`;
  const marker = part('marker'), name = part('enemy', marker), lock = part('lock', marker);
  const arrow = part('arrow', marker);
  const direction = part('direction', label, '▲');
  const radar = part('radar');
  part('ring', radar);
  part('own', radar);
  const dots = new Map();
  for (const q of match.pilots) if (q !== p && q.connected) dots.set(q, part('contact', radar));
  const stats = part('stats'), health = part('health', stats), bar = part('bar', stats);
  const gear = part('gear'), ammo = part('ammo', gear), defense = part('defense', gear);
  const heat = part('heat'), alert = part('alert');
  const plot = {};

  function refresh(rows) {
    const a = p.flight.state;
    const mine = rows.find((r) => r.pilot === p);
    lines.forEach(({ row, name, score }, i) => {
      // Küçük bölmelerde lider ve kendi sıran her zaman görünür.
      const entry = i === 1 && rows[0]?.pilot !== p ? mine : rows[i];
      row.hidden = !entry;
      if (!entry) return;
      const q = entry.pilot;
      row.classList.toggle('mine', q === p);
      set(name, (solo ? '' : entry.rank + '. ') + q.name.textContent + (!solo && p === q ? '  #' + q.id : ''));
      set(score, solo ? '#' + q.id : String(q.kills));
    });
    set(counter, solo ? (p.flight.manual ? 'Manuel' : 'Otomatik') : formatTime(match.remaining));
    set(heading, compass(a.yaw));
    set(speed, 'HIZ\n' + Math.round(a.speed * 3.6));
    set(altitude, 'İRTİFA\n' + Math.round(a.y));
    const percent = Math.round(100 * (solo ? p.flight.throttle : p.hp / match.r.health));
    set(health, (solo ? 'GAZ ' : 'GÖVDE BÜTÜNLÜĞÜ ') + '%' + percent);
    bar.style.setProperty('--value', percent + '%');
    stats.classList.toggle('critical', !solo && percent <= 30);
    if (solo) {
      set(ammo, 'SERBEST UÇUŞ');
      set(defense, '2. PİLOT BEKLENİYOR');
      set(alert, p.flight.notice);
      return;
    }
    const c = readout(p, match);
    set(ammo, 'FÜZE: ' + c.ammo + '/' + match.r.missiles + (c.cd ? ' · ' + c.cd + ' sn' : ''));
    set(defense, 'KARŞI TEDBİR: ' + (c.fc ? c.fc + ' sn' : 'HAZIR') + ' ×' + c.flares);
    set(heat, !p.hp || !c.heat ? '' : (c.hot ? 'SOĞUYOR' : 'ISI') + ' %' + c.heat);
    heat.classList.toggle('hot', c.hot);
    set(alert, c.alert);
    alert.classList.toggle('urgent', c.danger);
    if (p.target) {
      set(name, p.target.name.textContent.toLocaleUpperCase('tr-TR') + (p.lock === 1 ? ' · ' + Math.round(p.range) + ' m' : ''));
      set(lock, p.lock === 1 ? 'HEDEF KİLİTLİ' : Math.round(p.range) + ' m' +
        (p.lock ? ' · %' + Math.floor(p.lock * 100) : ''));
    }
    for (const [q, dot] of dots) {
      dot.hidden = !q.hp || !p.hp;
      if (dot.hidden) continue;
      radarPoint(a, q.flight.state, match.r.lockRange, plot);
      dot.style.left = plot.x.toFixed(1) + '%';
      dot.style.top = plot.y.toFixed(1) + '%';
      dot.classList.toggle('selected', q === p.target);
    }
  }

  function project(camera) {
    const a = p.flight.state;
    const alive = solo || p.hp > 0;
    direction.hidden = !alive || !p.hurt;
    if (p.hurt) direction.style.transform = 'rotate(' + p.direction + 'rad) translateY(-3em)';
    label.classList.toggle('damaged', p.hurt > 0.17);
    reticle.hidden = scales.hidden = !alive;
    if (alive) {
      reticle.classList.toggle('hit', !!p.hit);
      point.set(a.x - Math.sin(a.yaw) * Math.cos(a.pitch) * 500,
        a.y + Math.sin(a.pitch) * 500, a.z - Math.cos(a.yaw) * Math.cos(a.pitch) * 500).project(camera);
      reticle.style.left = (50 + point.x * 50).toFixed(1) + '%';
      reticle.style.top = (50 - point.y * 50).toFixed(1) + '%';
    }
    marker.hidden = !p.target || !alive;
    if (marker.hidden) return;
    const target = p.target.flight.state;
    point.set(target.x, target.y, target.z).applyMatrix4(camera.matrixWorldInverse);
    const behind = point.z >= -0.1;
    if (behind) point.z = -0.1;
    point.applyMatrix4(camera.projectionMatrix);
    if (behind && Math.abs(point.x) < 1) point.x = 5;
    const off = Math.abs(point.x) > 0.72 || Math.abs(point.y) > 0.44 || behind;
    const x = clamp(point.x, 0.72), y = clamp(point.y, 0.44);
    marker.style.left = (50 + x * 50).toFixed(1) + '%';
    marker.style.top = (50 - y * 50).toFixed(1) + '%';
    marker.classList.toggle('locked', p.lock === 1);
    marker.classList.toggle('off', off);
    marker.classList.toggle('distant', !off && p.range > 260);
    marker.style.setProperty('--progress', Math.floor(100 * p.lock) + '%');
    set(arrow, off ? (x < 0 ? '◀' : '▶') : '');
  }
  return { refresh, project };
}

function formatTime(remaining) {
  const t = Math.ceil(remaining);
  return two(Math.floor(t / 60)) + ':' + two(t % 60);
}

export function timer(match) {
  return 'HERKES TEK   ' + formatTime(match.remaining);
}
