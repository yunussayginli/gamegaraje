import * as T from 'three';
import { step } from './flight.mjs';

// Tek yüzey seti tüm uçaklarda ortaktır. ORM kanalları gölge, pürüz ve metal oranıdır.
export function coat(model) {
  const skin = model.getObjectByName('Body').material;
  if (skin.map) {
    skin.normalScale.setScalar(.85);
    skin.aoMapIntensity = .85;
    return [skin.map, skin.normalMap, skin.roughnessMap].filter(Boolean);
  }
  const size = 512;
  const arrays = [0, 1, 2].map(() => new Uint8Array(size * size * 4));
  let seed = 17;
  const random = () => (seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296;
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      const offset = (j * size + i) * 4;
      const u = (i + 64 * Math.floor(j / 128)) % 256;
      const v = j % 128;
      const joint = u < 2 || v < 2;
      const stud = (u === 6 && v % 18 < 2) || (v === 5 && u % 16 < 2);
      const plate = Math.sin(Math.floor(j / 128) * 7 + Math.floor((i + 64 * Math.floor(j / 128)) / 256));
      const stain = 6 * Math.sin(i * .17) * Math.sin(j * .028);
      const tone = Math.round(joint ? 163 : stud ? 125 : 228 + 10 * plate + stain + random() * 10);
      const [albedo, orm, normal] = arrays;
      albedo[offset] = albedo[offset+1] = albedo[offset+2] = tone;
      orm[offset] = joint ? 150 : 250;
      orm[offset+1] = 165 + plate * 25 + random() * 18;
      orm[offset+2] = stud ? 255 : 125 + random() * 25;
      normal[offset] = u === 0 ? 80 : u === 2 ? 174 : 126 + random() * 4;
      normal[offset+1] = v === 0 ? 82 : v === 2 ? 162 : 126 + random() * 4;
      normal[offset+2] = 250;
      albedo[offset+3] = orm[offset+3] = normal[offset+3] = 255;
    }
  }
  const maps = arrays.map((data) => {
    const tex = new T.DataTexture(data, size, size);
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    tex.minFilter = T.LinearMipmapLinearFilter;
    tex.magFilter = T.LinearFilter;
    tex.generateMipmaps = tex.needsUpdate = true;
    return tex;
  });
  maps[0].colorSpace = T.SRGBColorSpace;
  model.traverse((m) => {
    if (!m.isMesh || !m.geometry.attributes.uv) return;
    const mat = m.material;
    if (['Body', 'Trim', 'Steel'].includes(mat.name)) {
      mat.map = maps[0];
      mat.aoMap = mat.roughnessMap = mat.metalnessMap = maps[1];
      mat.normalMap = maps[2];
      mat.normalScale.setScalar(.55);
    }
  });
  return maps;
}

// Eski GLB sürümünün bağlantı noktaları. Yeni uçak kendi yerel koordinatlarını taşır.
const defaults = {
  JetL: [-1.12, -.08, 7.36], JetR: [1.12, -.08, 7.36],
  TipL: [-7.35, .18, 3.95], TipR: [7.35, .18, 3.95],
  Chase: [0, 7.5, 23], Focus: [0, 6.16, -6],
  Flash: [0, 0, -9], Launch: [-2, -.35, 0], Flare: [0, -.4, 7],
};

export function sockets(model) {
  const points = {};
  for (const [name, xyz] of Object.entries(defaults)) {
    points[name] = model?.getObjectByName(name)?.position.clone() || new T.Vector3(...xyz);
  }
  return points;
}

export function aircraft(model) {
  const plane = new T.LOD();
  const near = model.clone(), far = new T.Group();
  const distant = near.getObjectByName('Distant');
  const hinges = [];
  let exhaust;
  near.traverse((m) => {
    if (!m.isMesh) return;
    m.receiveShadow = m.castShadow = true;
    const type = m.material.name;
    if (type === 'Pilot' || type === 'Exhaust') m.material = m.material.clone();
    if (type === 'Pilot') {
      m.material.polygonOffset = true;
      m.material.polygonOffsetFactor = -1;
      m.material.polygonOffsetUnits = -2;
      m.castShadow = false;
    }
    if (type === 'Exhaust') exhaust = m.material;
    if (/^(Aileron|Elevator|Rudder|Flap)/.test(m.name)) {
      const axis = m.userData.axis || (m.name.startsWith('Rudder') ? [0, 1, 0] : [1, 0, 0]);
      hinges.push({ mesh: m, axis: new T.Vector3(...axis).normalize(), angle: 0 });
    }
    if (!distant && (m.name === 'Body' || m.name === 'Trim')) far.add(m.clone());
  });
  if (distant) far.add(distant);
  plane.addLevel(near, 0);
  plane.addLevel(far, 180, .12);
  const paint = near.getObjectByName('Pilot').material;
  let thrust = .3, resets;
  function animate(flight, dt, time) {
    const ease = 1 - Math.exp(-dt * 9);
    const gas = flight.throttle * .68;
    if (flight.resets !== resets) thrust = gas;
    resets = flight.resets;
    const burning = flight.boost || flight.boostPulse > 0;
    thrust += ((burning ? 1 : gas) - thrust) * ease;
    if (exhaust) {
      const boost = T.MathUtils.smoothstep(thrust, .68, .96);
      exhaust.emissiveIntensity = .24 + thrust * 2.4 + boost * (2.55 + .28 * Math.sin(time * 37));
      exhaust.emissive.setRGB(1 - .79*boost, .23 + .21*boost, .045 + .95*boost);
    }
    // Ayrı sapma ekseni yok. Son iki fizik örneği dönüş yönünü verir.
    const turn = T.MathUtils.clamp((flight.previous.yaw - flight.state.yaw) / step, -1, 1);
    for (const h of hinges) {
      const name = h.mesh.name;
      let target;
      if (name.startsWith('Rudder')) target = turn * .32;
      else if (name.startsWith('Flap')) target = T.MathUtils.clamp((96 - flight.state.speed) / 50, 0, 1) * .32;
      else if (name.startsWith('Elevator')) target = -flight.pitch * .31;
      else target = (name.endsWith('L') ? 1 : -1) * flight.roll * .35;
      h.angle += (target - h.angle) * ease;
      h.mesh.quaternion.setFromAxisAngle(h.axis, h.angle);
    }
    return thrust;
  }
  return { plane, paint, animate };
}
