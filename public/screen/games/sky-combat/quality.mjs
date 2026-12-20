export const presets = [
  { name: 'Düşük', scale: .68, dpr: 1, shadow: 0, extent: 0, trees: .25, distance: 2800, particles: 160, lod: 170, anisotropy: 1,
    terrain: 1800, trail: 14, shadowInterval: 1, smoothing: 0 },
  { name: 'Orta', scale: .83, dpr: 1.25, shadow: 512, extent: 55, trees: .55, distance: 3800, particles: 320, lod: 250, anisotropy: 2,
    terrain: 2600, trail: 22, shadowInterval: 3, smoothing: .6 },
  { name: 'Yüksek', scale: 1, dpr: 1.5, shadow: 1024, extent: 85, trees: 1, distance: 4900, particles: 512, lod: 380, anisotropy: 4,
    terrain: 3600, trail: 34, shadowInterval: 2, smoothing: .78 },
  { name: 'Ultra', scale: 1.2, dpr: 2, shadow: 2048, extent: 115, trees: 1, distance: 6300, particles: 768, lod: 560, anisotropy: 8,
    terrain: 5400, trail: 48, shadowInterval: 1, smoothing: .85 },
];

export function savedQuality() {
  try {
    const saved = localStorage.getItem('sky-quality');
    if (/^[0-3]$/.test(saved)) return Number(saved);
  } catch {}
  return 2;
}

export function recommendation(level, fps, slow = 0) {
  const change = fps < 51 || slow > .15 ? -1 : fps >= 75 && slow < .02 ? 1 : 0;
  return Math.min(3, Math.max(0, level + change));
}

export function qualityMenu(controls, selectLevel) {
  const label = document.createElement('label');
  label.textContent = 'Görüntü';
  const select = document.createElement('select');
  for (const [i, profile] of presets.entries()) select.add(new Option(profile.name, String(i)));
  select.value = savedQuality();
  const note = document.createElement('small');
  label.append(select);
  controls.prepend(label, note);
  let elapsed, frames, slow, previous, suggested;
  function reset() {
    elapsed = frames = slow = 0;
    suggested = previous = Number(select.value);
    note.textContent = 'Ölçülüyor…';
  }
  reset();
  select.onchange = () => {
    const index = Number(select.value);
    selectLevel(index);
    try { localStorage.setItem('sky-quality', select.value); } catch {}
    reset();
  };
  return {
    reset,
    measure(dt) {
      if (dt <= 0 || dt > .25 || document.hidden) return;
      elapsed += dt;
      frames++;
      if (dt > 1/35) slow++;
      if (elapsed < 5) return;
      const fps = frames / elapsed;
      const candidate = recommendation(Number(select.value), fps, slow/frames);
      if (candidate === previous) suggested = candidate;
      previous = candidate;
      note.textContent = Math.round(fps) + ' FPS · Öneri ' + presets[suggested].name;
      elapsed = frames = slow = 0;
    },
  };
}
