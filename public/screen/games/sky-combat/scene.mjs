import * as T from 'three';
import { buildValley } from './valley.mjs';
import { Flight, FlightClock } from './flight.mjs';
import { Deathmatch } from './deathmatch.mjs';
import { chaseCamera } from './chase.mjs';
import { effects } from './effects.mjs';
import { aircraft, coat, sockets } from './aircraft.mjs';
import { presets } from './quality.mjs';
import { instruments, updatePhones, standings } from './instruments.mjs';

export function layout(count, split) {
  if (!count) return [];
  const n = split ? count : 1;
  const columns = n === 1 ? 1 : n <= 4 ? 2 : n <= 6 ? 3 : 4;
  const rows = Math.ceil(n / columns);
  return Array.from({ length: n }, (_, i) => {
    const row = Math.floor(i / columns);
    const cells = Math.min(columns, n - row * columns);
    return {
      left: (i % columns) / cells, top: row / rows,
      width: 1 / cells, height: 1 / rows,
    };
  });
}

export function makeScene(engine, model, overlay, api, controls, textures) {
  const { scene, renderer } = engine;
  const valley = buildValley(scene, textures);
  const points = sockets(model);
  const fx = effects(scene, controls, api, points, engine.assets);
  const match = new Deathmatch(valley.heightAt, fx.event);
  let nextPhone = 0;
  const fleet = [];
  const anchor = new T.Vector3();
  const orientation = new T.Quaternion();
  const owners = new Set();
  const clock = new FlightClock();
  let views = [], pilots = [], nextReadout = 0;
  let level = 2;
  function setDetail() {
    const factor = views.length > 4 ? .32 : views.length > 1 ? .43 : .6;
    const distance = Math.max(75, presets[level].lod * factor);
    for (const item of fleet) item.plane.levels[1].distance = distance;
    const profile = presets[level], budget = views.length > 4 ? .75 : 1;
    fx.limit(Math.round(profile.particles * budget), Math.round(profile.trail * budget));
  }
  const maps = model.getObjectByName('Body').geometry.attributes.uv ? coat(model) : [];
  for (let i = 0; i < 8; i++) {
    const item = aircraft(model);
    valley.illuminate(item.plane);
    scene.add(item.plane);
    fleet.push(item);
  }

  function configure(roster, divided, all = roster) {
    pilots = roster;
    for (const pilot of owners) {
      if (!all.includes(pilot)) release(pilot);
    }
    overlay.replaceChildren();
    for (const item of fleet) item.plane.visible = false;
    for (const pilot of pilots) {
      const { plane, paint } = fleet[pilot.slot];
      plane.visible = true;
      paint.color.set(pilot.color);
      if (!pilot.flight) pilot.flight = new Flight(pilot.slot, clock.time);
      owners.add(pilot);
      if (pilot.pending) {
        const age = 0.65 - (pilot.expires - performance.now()) / 1000;
        pilot.flight.input({ ...pilot.pending, age: Math.max(0, age) });
        pilot.pending = null;
      }
    }
    match.sync(all);
    fx.sync(pilots);
    views = layout(pilots.length, divided).map((rect, i) => {
      const pilot = pilots[i];
      const existing = views.find((v) => v.pilot === pilot);
      const chase = existing?.chase || chaseCamera(points);
      const label = document.createElement('span');
      Object.assign(label.style, {
        left: rect.left * 100 + '%', top: rect.top * 100 + '%',
        width: rect.width * 100 + '%', height: rect.height * 100 + '%',
      });
      overlay.append(label);
      const hud = instruments(label, pilot, match);
      return { ...rect, pilot, hud, camera: chase.camera, chase };
    });
    valley.setViews(views.length);
    setDetail();
    nextReadout = nextPhone = 0;
  }

  function quality(index) {
    level = index;
    const profile = presets[level];
    engine.quality(profile);
    valley.quality(index, profile);
    setDetail();
    for (const tex of maps) {
      if (tex.anisotropy === profile.anisotropy) continue;
      tex.anisotropy = profile.anisotropy;
      tex.needsUpdate = true;
    }
    overlay.classList.toggle('vignette', level >= 2);
  }

  function update(time) {
    match.tick(time);
  }

  function draw(delta) {
    if (!pilots.length) return;
    const now = performance.now();
    for (const pilot of pilots) {
      if (pilot.expires && now >= pilot.expires) {
        pilot.flight.neutral();
        match.cancel(pilot);
        pilot.expires = 0;
      }
    }
    // HTML göstergelerini güncellemeden önce düzen boyutlarını oku.
    const canvas = renderer.domElement;
    const screenAspect = canvas.clientWidth / Math.max(1, canvas.clientHeight);
    const alpha = clock.advance(delta, update);
    let refreshHud = clock.time >= nextPhone;
    if (refreshHud) {
      if (match.phase !== 'solo' && api) updatePhones(match, api);
      nextPhone = clock.time + 0.1;
    }
    const lerp = T.MathUtils.lerp;
    for (let i = 0; i < pilots.length; i++) {
      const pilot = pilots[i];
      const { plane } = fleet[pilot.slot];
      // İmha ve dönüşte ekranı aynı karede yenile, telefonun 10 Hz sınırını koru.
      const visible = pilot.hp !== 0;
      if (plane.visible !== visible) refreshHud = true;
      plane.visible = visible;
      fleet[pilot.slot].thrust = fleet[pilot.slot].animate(pilot.flight, delta, clock.time);
      const { previous: a, state: b, notice, manual } = pilot.flight;
      plane.position.set(lerp(a.x, b.x, alpha), lerp(a.y, b.y, alpha), lerp(a.z, b.z, alpha));
      plane.rotation.order = 'YXZ';
      plane.quaternion.set(a.qx, a.qy, a.qz, a.qw).slerp(orientation.set(b.qx, b.qy, b.qz, b.qw), alpha);
      if (clock.time >= nextReadout) {
        const text = notice || (manual ? Math.round(b.speed * 3.6) + ' km/sa · ' + Math.round(b.y) + ' m' : 'Otomatik rota');
        if (pilot.status.textContent !== text) pilot.status.textContent = text;
        pilot.row.dataset.state = notice ? 'warning' : manual ? 'checked' : 'waiting';
      }
    }
    if (refreshHud) {
      const rows = standings(match.pilots);
      for (const view of views) view.hud.refresh(rows);
    }
    if (clock.time >= nextReadout) nextReadout = clock.time + 0.15;
    fx.draw(match, delta, clock.time, fleet);
    fx.audio.update(match, clock.time, views.length === 1 ? pilots[0] : null);
    anchor.copy(fleet[pilots[0].slot].plane.position);
    valley.update(clock.time, anchor, pilots);
    for (const view of views) {
      view.chase.update(view.pilot, fleet[view.pilot.slot].plane, screenAspect * view.width / view.height,
        delta, clock.time, fx.calm, valley.clearCamera);
    }
    engine.render(views, valley.prepare);
    for (const view of views) view.hud.project(view.camera);
  }
  function release(pilot) {
    pilot.flight.dispose();
    pilot.flight = null;
    owners.delete(pilot);
  }

  function dispose() {
    for (const pilot of owners) release(pilot);
    fx.dispose();
  }
  return { configure, draw, match, quality, pauseAudio: fx.audio.pause, get particles() { return fx.count; }, dispose };
}
