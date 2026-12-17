import * as T from 'three';
import { buildValley } from './valley.mjs';
import { Flight, FlightClock } from './flight.mjs';
import { Deathmatch } from './deathmatch.mjs';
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
  const fx = effects(scene, controls, api, points);
  const match = new Deathmatch(valley.heightAt, fx.event);
  let nextPhone = 0;
  const fleet = [];
  const anchor = new T.Vector3();
  const goal = new T.Vector3(), look = new T.Vector3();
  const orientation = new T.Euler(0, 0, 0, 'YXZ');
  const clock = new FlightClock();
  let views = [], pilots = [], nextReadout = 0;
  let level = 2;
  function setDetail() {
    const factor = views.length > 4 ? .32 : views.length > 1 ? .43 : .6;
    const distance = Math.max(75, presets[level].lod * factor);
    for (const item of fleet) item.plane.levels[1].distance = distance;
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
    overlay.replaceChildren();
    for (const item of fleet) item.plane.visible = false;
    for (const pilot of pilots) {
      const { plane, paint } = fleet[pilot.slot];
      plane.visible = true;
      paint.color.set(pilot.color);
      if (!pilot.flight) pilot.flight = new Flight(pilot.slot, clock.time);
      if (pilot.pending) {
        const age = 0.65 - (pilot.expires - performance.now()) / 1000;
        pilot.flight.input({ ...pilot.pending, age: Math.max(0, age) });
        pilot.pending = null;
      }
    }
    match.sync(all);
    views = layout(pilots.length, divided).map((rect, i) => {
      const pilot = pilots[i];
      const existing = views.find((v) => v.pilot === pilot);
      const camera = existing?.camera || new T.PerspectiveCamera(59, 1, 0.4, 16000);
      const label = document.createElement('span');
      Object.assign(label.style, {
        left: rect.left * 100 + '%', top: rect.top * 100 + '%',
        width: rect.width * 100 + '%', height: rect.height * 100 + '%',
      });
      overlay.append(label);
      const hud = instruments(label, pilot, match);
      return { ...rect, pilot, hud, camera, focus: existing?.focus || new T.Vector3(), resets: existing?.resets ?? -1 };
    });
    valley.setViews(views.length);
    setDetail();
    fx.limit(Math.round(presets[level].particles * (views.length > 4 ? .75 : 1)));
    nextReadout = nextPhone = 0;
  }

  function quality(index) {
    level = index;
    const profile = presets[level];
    engine.quality(profile);
    valley.quality(index, profile);
    setDetail();
    for (const tex of maps) {
      tex.anisotropy = profile.anisotropy;
      tex.needsUpdate = true;
    }
    fx.limit(Math.round(profile.particles * (views.length > 4 ? .75 : 1)));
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
    const alpha = clock.advance(delta, update);
    if (clock.time >= nextPhone) {
      if (match.phase !== 'solo' && api) updatePhones(match, api);
      const rows = standings(match.pilots);
      for (const view of views) view.hud.refresh(rows);
      nextPhone = clock.time + 0.1;
    }
    const lerp = T.MathUtils.lerp;
    for (let i = 0; i < pilots.length; i++) {
      const pilot = pilots[i];
      const { plane } = fleet[pilot.slot];
      plane.visible = pilot.hp !== 0;
      fleet[pilot.slot].thrust = fleet[pilot.slot].animate(pilot.flight, delta, clock.time);
      const { previous: a, state: b, notice, manual } = pilot.flight;
      plane.position.set(lerp(a.x, b.x, alpha), lerp(a.y, b.y, alpha), lerp(a.z, b.z, alpha));
      plane.rotation.set(lerp(a.pitch, b.pitch, alpha), lerp(a.yaw, b.yaw, alpha),
        -lerp(a.bank, b.bank, alpha), 'YXZ');
      if (clock.time >= nextReadout) {
        const text = notice || (manual ? Math.round(b.speed * 3.6) + ' km/sa · ' + Math.round(b.y) + ' m' : 'Otomatik rota');
        if (pilot.status.textContent !== text) pilot.status.textContent = text;
        pilot.row.dataset.state = notice ? 'warning' : manual ? 'checked' : 'waiting';
      }
    }
    if (clock.time >= nextReadout) nextReadout = clock.time + 0.15;
    fx.draw(match, delta, clock.time, fleet);
    fx.audio.update(match, clock.time, views.length === 1 ? pilots[0] : null);
    anchor.copy(fleet[pilots[0].slot].plane.position);
    valley.update(clock.time, anchor);
    const screenAspect = renderer.domElement.clientWidth / renderer.domElement.clientHeight;
    for (let i = 0; i < views.length; i++) {
      const view = views[i], camera = view.camera;
      const target = fleet[view.pilot.slot].plane;
      const position = target.position;
      orientation.set(target.rotation.x * 0.81, target.rotation.y, 0);
      const aspect = screenAspect * view.width / view.height;
      const distance = view.pilot.hp === 0 ? 70 + (match.r.respawn - view.pilot.wait) * 16 : Math.max(points.Chase.z, 25 / aspect);
      const framing = distance / points.Chase.z;
      goal.copy(points.Chase).multiplyScalar(framing).applyEuler(orientation).add(position);
      look.copy(points.Focus);
      look.y *= framing;
      look.applyEuler(orientation).add(position);
      const resets = pilots[i]?.flight.resets ?? 0;
      const ease = view.resets !== resets ? 1 : 1 - Math.exp(-9 * delta);
      const f = view.pilot.flight;
      const fov = fx.calm ? 59 : 59 + T.MathUtils.clamp((f.state.speed - 111) * .046, -2, 3.5)
        + (f.boost ? 2.8 : 0);
      if (Math.abs(fov - camera.fov) > .035) {
        camera.fov = lerp(camera.fov, fov, 1 - Math.exp(-4 * delta));
        camera.updateProjectionMatrix();
      }
      camera.position.lerp(goal, ease);
      if (!fx.calm && view.pilot.hurt) camera.position.x += Math.sin(clock.time * 117) * view.pilot.hurt;
      valley.clearCamera(position, camera.position);
      view.focus.lerp(look, ease);
      camera.lookAt(view.focus);
      view.resets = resets;
    }
    engine.render(views, valley.prepare);
    for (const view of views) view.hud.project(view.camera);
  }
  return { configure, draw, match, quality, pauseAudio: fx.audio.pause, get particles() { return fx.count; }, dispose: fx.dispose };
}
