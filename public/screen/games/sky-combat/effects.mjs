import * as T from 'three';
import { sockets } from './aircraft.mjs';
import { plumes } from './plumes.mjs';
import { sharedAudio } from './audio.mjs';

// Tek havuz ve iki çizim grubu. Görsel nesneler oyun durumuna müdahale etmez.
export function effects(scene, controls, api, points = sockets()) {
  const jets = plumes(scene, points);
  const origin = new T.Vector3(), angles = new T.Euler(0, 0, 0, 'YXZ');
  const capacity = 768;
  let budget = 512;
  const mesh = new T.InstancedMesh(new T.IcosahedronGeometry(1, 0),
    new T.MeshBasicMaterial({ toneMapped: false }), capacity + 32);
  mesh.frustumCulled = false;
  mesh.count = 0;
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  scene.add(mesh);
  const clouds = new T.InstancedMesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({
    transparent: true, depthWrite: false,
    vertexShader: `
      varying vec2 vUv;
      varying vec3 tint;
      varying float opacity;
      void main() {
        vUv = uv;
        tint = instanceColor;
        vec4 center = modelViewMatrix * instanceMatrix[3];
        opacity = smoothstep(8., 45., -center.z) * instanceMatrix[2].z;
        center.xy += position.xy * instanceMatrix[0].x;
        gl_Position = projectionMatrix * center;
      }`,
    fragmentShader: `
      varying vec2 vUv;
      varying vec3 tint;
      varying float opacity;
      void main() {
        float r = length(vUv - .5) * 2.;
        gl_FragColor = vec4(tint, opacity * (1. - smoothstep(.08, 1., r)));
        #include <colorspace_fragment>
      }`,
  }), capacity);
  clouds.frustumCulled = false;
  clouds.count = 0;
  clouds.instanceMatrix.setUsage(T.DynamicDrawUsage);
  scene.add(clouds);
  const items = Array.from({ length: capacity }, () => ({ ttl: 0 }));
  const transform = new T.Object3D(), color = new T.Color();
  const axis = new T.Vector3(0, 0, 1), delta = new T.Vector3();
  let cursor = 0, nextTrail = 0;
  const audio = sharedAudio(controls);
  let calm = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (controls) {
    try { calm = JSON.parse(localStorage.getItem('sky-calm')) ?? calm; } catch {}
    const motion = document.createElement('button');
    const refresh = () => { motion.textContent = calm ? 'Efektler · Az' : 'Efektler · Tam'; };
    motion.onclick = () => {
      calm = !calm;
      try { localStorage.setItem('sky-calm', String(calm)); } catch {}
      refresh();
    };
    refresh();
    controls.prepend(motion);
  }

  function emit(a, tint, size, ttl, vx = 0, vy = 0, vz = 0, length = 0, delay = 0, debris = false) {
    const item = items[cursor++ % budget];
    item.delay = delay;
    item.debris = debris;
    item.x = a.x; item.y = a.y; item.z = a.z;
    item.tint = tint; item.size = size; item.ttl = item.total = ttl;
    item.vx = vx; item.vy = vy; item.vz = vz; item.length = length;
  }
  function event(kind, p, q) {
    let a = p.flight?.state || p;
    const mount = kind === 'fire' ? points.Flash : kind === 'launch' ? points.Launch : kind === 'flare' ? points.Flare : null;
    if (mount && p.flight) {
      angles.set(a.pitch, a.yaw, -a.bank);
      a = origin.copy(mount).applyEuler(angles).add(a);
    }
    audio.event(kind, p);
    if (kind === 'hit') {
      if (api && !q.haptic) {
        api.sendTo(q.id, 'vibrate', { ms: 45 });
        q.haptic = 0.25;
      }
      emit(q.flight.state, 0xffe58f, 7, 0.13);
    } else if (kind === 'fire') {
      const b = q?.flight.state;
      if (b) delta.set(b.x - a.x, b.y - a.y, b.z - a.z);
      else delta.set(-Math.sin(angles.y) * Math.cos(angles.x), Math.sin(angles.x),
        -Math.cos(angles.y) * Math.cos(angles.x)).multiplyScalar(600);
      const length = delta.length();
      delta.normalize();
      emit(a, 0xffad38, 0.35, 0.085, delta.x, delta.y, delta.z, length);
      emit(a, 0xfff6d6, 0.16, 0.065, delta.x, delta.y, delta.z, length);
      emit(a, 0xffef99, 2, 0.09);
    } else if (kind === 'puff') emit(a, 0xb8c7cb, 6, 0.35);
    else if (kind !== 'lock') {
      const burst = kind === 'destroy', flare = kind === 'flare';
      if (burst || kind === 'impact') {
        emit(a, 0xfff8ca, calm ? 7 : 14, .16);
        for (let i = 0; i < (calm ? 4 : burst ? 16 : 8); i++) {
          emit(a, 0x373a42, burst ? 11 : 6, 1.65, (Math.random()-.5)*18, 9 + Math.random()*9,
            (Math.random()-.5)*18, 0, .16 + Math.random()*.34);
          if (burst) emit(a, 0x533c33, 1, 1.3, (Math.random()-.5)*55, Math.random()*30,
            (Math.random()-.5)*55, 0, .04, true);
        }
      }
      const count = (burst ? 36 : flare ? 16 : 8) * (calm ? 0.5 : 1);
      const scatter = (n) => (Math.random() - 0.5) * n;
      for (let i = 0; i < count; i++) {
        emit(a, i % 3 === 0 ? 0xffedaa : flare ? 0xffac56 : 0xff652b,
          burst ? 9 : flare ? 2.5 : 4, burst || flare ? 0.9 : 0.3,
          scatter(75), scatter(50), scatter(75), 0, burst ? Math.random()*.24 : 0);
      }
    }
  }
  function place(a, tint, size, length = 0) {
    transform.position.set(a.x, a.y, a.z);
    transform.scale.setScalar(size);
    transform.quaternion.identity();
    if (length) {
      delta.set(a.vx, a.vy, a.vz);
      transform.position.addScaledVector(delta, length / 2);
      transform.quaternion.setFromUnitVectors(axis, delta);
      transform.scale.z = length / 2;
    }
    transform.updateMatrix();
    mesh.setMatrixAt(mesh.count, transform.matrix);
    mesh.setColorAt(mesh.count++, color.setHex(tint));
  }
  function draw(match, dt, now, fleet) {
    mesh.count = clouds.count = 0;
    const trail = now >= nextTrail;
    if (trail) nextTrail = now + (calm ? 0.12 : 0.045);
    jets(match.pilots, fleet, now, calm, trail, emit);
    for (const s of match.shots) {
      if (!s.active) continue;
      place(s, 0xffaa46, 2.5);
      if (trail) {
        emit(s, 0xffde93, 5, .16);
        emit(s, 0xe4e9e9, 3.2, .95, 0, 2);
      }
    }
    for (const p of match.pilots) {
      if (!p.connected || !p.hp) continue;
      p.haptic = Math.max(0, (p.haptic || 0) - dt);
      if (trail && p.hp <= match.r.health * 0.3) emit(p.flight.state, 0x373a42, 3, 1.1, 0, 7);
    }
    for (let i = 0; i < budget; i++) {
      const a = items[i];
      if (a.ttl <= 0) continue;
      if (a.delay > 0) { a.delay -= dt; continue; }
      const fraction = a.ttl / a.total;
      if (a.debris) {
        place(a, a.tint, a.size * fraction);
        a.vy -= 49 * dt;
      } else if (a.length) place(a, a.tint, a.size * fraction, a.length);
      else {
        const smoke = a.tint === 0x373a42 || a.tint === 0xe4e9e9;
        const vapor = a.tint === 0xb6d2e7 || a.tint === 0xc9e6fc;
        const size = a.size * (smoke || vapor ? 2 - fraction : 0.4 + fraction);
        transform.matrix.makeScale(size, size, fraction * (vapor ? .28 : smoke ? .55 : 1));
        transform.matrix.setPosition(a.x, a.y, a.z);
        clouds.setMatrixAt(clouds.count, transform.matrix);
        clouds.setColorAt(clouds.count++, color.setHex(a.tint));
      }
      if (!a.length) { a.x += a.vx * dt; a.y += a.vy * dt; a.z += a.vz * dt; }
      a.ttl -= dt;
    }
    if (mesh.count) mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
    mesh.visible = !!mesh.count;
    if (clouds.count) clouds.instanceMatrix.needsUpdate = clouds.instanceColor.needsUpdate = true;
    clouds.visible = !!clouds.count;
  }
  function limit(count) {
    budget = Math.min(count, capacity);
    for (let i = budget; i < capacity; i++) items[i].ttl = 0;
  }
  return { event, draw, limit, get count() { return mesh.count + clouds.count; },
    get calm() { return calm; }, audio, dispose: audio.dispose };
}
