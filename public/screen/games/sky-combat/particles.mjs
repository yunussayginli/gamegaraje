import * as T from 'three';
import { noiseData } from './terrain.mjs';

const capacity = 768;
const glow = 0, smoke = 1, fire = 2, mist = 3;

// Aynı parçacık farklı kameralarda farklı büyüklükte ve ayrıntıda görünebilir.
function sprites(scene) {
  const grains = new T.DataTexture(noiseData, 256, 256, T.RedFormat);
  grains.wrapS = grains.wrapT = T.RepeatWrapping;
  grains.magFilter = T.LinearFilter;
  grains.minFilter = T.LinearMipmapLinearFilter;
  grains.generateMipmaps = grains.needsUpdate = true;
  const material = new T.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { grains: { value: grains } },
    vertexShader: `
      varying vec2 local;
      varying vec3 tint;
      varying float opacity, kind, age, detail, seed;
      void main() {
        vec4 center = modelViewMatrix * instanceMatrix[3];
        kind = instanceMatrix[1].x;
        age = instanceMatrix[1].y;
        seed = instanceMatrix[1].z;
        float d = -center.z;
        detail = 1.-smoothstep(270.,1050.,d);
        float size = instanceMatrix[0].x;
        opacity = instanceMatrix[2].z * smoothstep(max(1.,size*.6),max(6.,size*2.),d)
          * (1.-smoothstep(2000.,4500.,d));
        local = position.xy;
        tint = instanceColor;
        center.xy += local * size;
        gl_Position = projectionMatrix * center;
      }`,
    fragmentShader: `
      varying vec2 local;
      varying vec3 tint;
      varying float opacity, kind, age, detail, seed;
      uniform sampler2D grains;
      void main() {
        float r = length(local);
        if (r > 1. || opacity < .004) discard;
        float mask = 1.-smoothstep(.04,1.,r);
        vec3 color = tint;
        if (kind < .5) {
          color *= 1. + 3.*mask;
          mask = mask*mask;
        } else if (kind < 2.5) {
          float n = .5;
          if (detail > .01) {
            vec2 uv = local * (.033+.012*age) + vec2(seed,seed-.023*age);
            n = texture2D(grains,uv).r*.54 + texture2D(grains,uv*2.4).r*.31
              + texture2D(grains,uv*5.5).r*.15;
          }
          float turbulence = (n-.5)*detail;
          mask = (1.-smoothstep(.24,1.,r-.4*turbulence))*(.82+.46*turbulence);
          if (kind < 1.5) {
            color *= max(.12, 1.18 + .55*local.y + 1.6*turbulence);
          } else {
            float heat = clamp(1.-age-.57*r+.72*turbulence,0.,1.);
            color = mix(vec3(.12,.035,.018),vec3(3.5,.43,.025),smoothstep(.0,.48,heat));
            color += vec3(3.,2.85,1.3)*smoothstep(.4,.92,heat);
          }
        }
        gl_FragColor = vec4(color,opacity * mask);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  return batch(scene, 'Puffs', new T.PlaneGeometry(2, 2), material, capacity);
}

function batch(scene, name, geometry, material, count) {
  const mesh = new T.InstancedMesh(geometry, material, count);
  mesh.name = name;
  mesh.frustumCulled = mesh.visible = false;
  mesh.count = 0;
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.setColorAt(0, new T.Color());
  mesh.instanceColor.setUsage(T.DynamicDrawUsage);
  scene.add(mesh);
  return mesh;
}

function upload(mesh) {
  mesh.visible = !!mesh.count;
  if (!mesh.visible) return;
  for (const attr of [mesh.instanceMatrix, mesh.instanceColor]) {
    attr.clearUpdateRanges();
    attr.addUpdateRange(0, mesh.count * attr.itemSize);
    attr.needsUpdate = true;
  }
}

export function particles(scene) {
  const solid = batch(scene, 'Streaks', new T.IcosahedronGeometry(1, 0),
    new T.MeshBasicMaterial({ toneMapped: false }), capacity + 32);
  const clouds = sprites(scene);
  const items = Array.from({ length: capacity }, () => ({ ttl: 0, velocity: new T.Vector3(), pos: new T.Vector3() }));
  const pose = new T.Object3D(), axis = new T.Vector3(0, 0, 1), dir = new T.Vector3(), tint = new T.Color();
  let cursor = 0, budget = 512;
  function expire(item) {
    item.owner = null;
    item.ttl = 0;
  }
  function clear(owner) {
    for (const item of items) if (!owner || item.owner === owner) expire(item);
    if (!owner) {
      clouds.visible = solid.visible = false;
      clouds.count = solid.count = 0;
    }
  }
  function limit(count) {
    budget = T.MathUtils.clamp(Math.floor(count), 1, capacity);
    for (let i = budget; i < capacity; i++) expire(items[i]);
  }
  function emit(owner, point, color, radius, duration, type, x = 0, y = 0, z = 0, delay = 0, length = 0) {
    const item = items[cursor++ % budget];
    item.owner = owner;
    item.life = owner?.life;
    item.resets = owner?.flight.resets;
    item.pos.copy(point);
    item.velocity.set(x,y,z);
    item.color = color;
    item.radius = radius;
    item.ttl = item.duration = duration;
    item.type = type;
    item.delay = delay;
    item.length = length;
    item.seed = Math.random();
  }
  function place(point, color, size, velocity, length) {
    pose.position.copy(point);
    pose.scale.set(size, size, length * .5);
    pose.quaternion.setFromUnitVectors(axis, dir.copy(velocity).normalize());
    pose.updateMatrix();
    solid.setMatrixAt(solid.count, pose.matrix);
    solid.setColorAt(solid.count++, tint.setHex(color));
  }
  function puff(item, t) {
    const type = item.type;
    const mode = type === 'smoke' ? smoke : type === 'fire' ? fire : type === 'mist' ? mist : glow;
    const radius = item.radius * (mode === smoke ? .58+1.35*t : mode === fire ? .52+1.15*Math.sqrt(t) : 1-.38*t);
    const opacity = mode === smoke ? .72 * Math.min(1, 12*t) : mode === mist ? .26 : 1;
    pose.matrix.makeScale(radius, 1, opacity*(1-t));
    pose.matrix.elements[4] = mode;
    pose.matrix.elements[5] = t;
    pose.matrix.elements[6] = item.seed;
    pose.matrix.setPosition(item.pos);
    clouds.setMatrixAt(clouds.count, pose.matrix);
    clouds.setColorAt(clouds.count++, tint.setHex(item.color));
  }
  function draw(dt, shots) {
    solid.count = clouds.count = 0;
    for (const shot of shots) {
      if (!shot.active) continue;
      dir.set(shot.dx,shot.dy,shot.dz);
      place(shot, 0xffca70, .55, dir, 4.7);
    }
    for (let i = 0; i < budget; i++) {
      const item = items[i], p = item.owner;
      if (item.ttl <= 0) continue;
      if (p && (!p.connected || p.life !== item.life || p.flight.resets !== item.resets)) {
        expire(item);
        continue;
      }
      if (item.delay > 0 && (item.delay -= dt) > 0) continue;
      const t = 1 - item.ttl/item.duration;
      if (item.type === 'tracer') {
        const length = Math.min(item.length, 4 + item.length*.23);
        dir.copy(item.pos).addScaledVector(item.velocity, length*.5 + t*(item.length-length));
        place(dir, item.color, item.radius*(1-.65*t), item.velocity, length);
      } else if (item.type === 'debris' || item.type === 'spark') {
        place(item.pos, item.color, item.radius*(1-t), item.velocity, item.length*(1-.7*t));
        item.velocity.y -= (item.type === 'spark' ? 23 : 38)*dt;
      } else puff(item, t);
      if (item.type !== 'tracer') item.pos.addScaledVector(item.velocity, dt);
      item.ttl -= dt;
      if (item.ttl <= 0) expire(item);
    }
    upload(solid);
    upload(clouds);
  }
  return { emit, draw, clear, limit, get count() { return clouds.count + solid.count; } };
}
