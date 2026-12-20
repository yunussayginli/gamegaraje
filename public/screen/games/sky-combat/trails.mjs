import * as T from 'three';

// Pilot başına dört hat, her füze yuvası için bir hat. Örnekler dünya uzayında kalır.
const capacity = 48;
const channels = 8 * 4 + 32;

export function trails(scene) {
  const material = new T.ShaderMaterial({
    transparent: true, depthWrite: false, side: T.DoubleSide,
    vertexShader: `
      varying vec2 strip;
      varying float alpha;
      void main() {
        // İlk iki sütun uç noktalar ve yarıçaplar, üçüncü sütun opaklıklar.
        vec4 a = instanceMatrix[0], b = instanceMatrix[1];
        vec3 start = (viewMatrix * vec4(a.xyz,1.)).xyz;
        vec3 end = (viewMatrix * vec4(b.xyz,1.)).xyz;
        vec3 axis = cross(end-start,start);
        vec3 side = axis * inversesqrt(max(.0001,dot(axis,axis)));
        vec3 center = mix(start,end,uv.x);
        float lateral = position.y * 2.;
        vec3 p = center + side * lateral * mix(a.w,b.w,uv.x);
        float depth = -center.z;
        alpha = mix(instanceMatrix[2].x,instanceMatrix[2].y,uv.x)
          * smoothstep(3.,13.,depth) * (1.-smoothstep(1250.,3200.,depth));
        strip = vec2(lateral,instanceMatrix[2].z);
        gl_Position = projectionMatrix * vec4(p,1.);
      }`,
    fragmentShader: `
      varying vec2 strip;
      varying float alpha;
      void main() {
        float mask = 1.-smoothstep(.0,1.,abs(strip.x));
        vec3 color = mix(vec3(.72,.88,1.),vec3(.82,.77,.68),max(0.,strip.y));
        if (strip.y < 0.) color = mix(color,vec3(.023,.026,.03),-strip.y);
        gl_FragColor = vec4(color,mask*alpha);
        #include <colorspace_fragment>
      }`,
  });
  material.forceSinglePass = true;
  const mesh = new T.InstancedMesh(new T.PlaneGeometry(), material, channels * (capacity-1));
  mesh.name = 'Vapor';
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.frustumCulled = mesh.visible = false;
  mesh.count = 0;
  scene.add(mesh);
  const tracks = Array.from({ length: channels }, () => ({
    head: 0, count: 0, owner: null,
    nodes: Array.from({ length: capacity }, () => new T.Vector3()),
  }));

  let points = capacity;
  function limit(value) {
    points = Math.max(4, Math.min(capacity, Math.floor(value)));
    for (const line of tracks) line.count = Math.min(line.count, points);
  }
  function reset(line) {
    line.owner = null;
    line.count = 0;
  }
  function clear(owner) {
    for (const line of tracks) if (!owner || line.owner === owner) reset(line);
    if (!owner) {
      mesh.visible = false;
      mesh.count = 0;
    }
  }
  function sample(index, owner, position, now, width, alpha, duration, ttl, soot = 0) {
    const line = tracks[index];
    const last = line.nodes[line.head];
    if (line.owner !== owner || line.life !== owner.life || line.reset !== owner.flight.resets ||
        ttl > line.ttl || now - last.time > .22) reset(line);
    line.owner = owner;
    line.life = owner.life;
    line.reset = owner.flight.resets;
    line.ttl = ttl;
    // Güncel uç her karede hareket eder. Eski örnekler sınırlı hızda halkaya alınır.
    if (!line.count || now - line.stamp >= duration / (points - 2)) {
      line.head = (line.head + 1) % capacity;
      line.count = Math.min(line.count + 1, points);
      line.stamp = now;
    }
    const node = line.nodes[line.head];
    node.copy(position);
    node.time = now;
    node.width = width;
    node.alpha = alpha;
    node.soot = soot;
    node.duration = duration;
  }
  function draw(now) {
    mesh.count = 0;
    const buffer = mesh.instanceMatrix.array;
    for (let i = 0; i < tracks.length; i++) {
      const line = tracks[i], p = line.owner;
      if (!p) continue;
      if (!p.connected || p.life !== line.life || p.flight.resets !== line.reset) {
        reset(line);
        continue;
      }
      let newer;
      for (let j = 0; j < line.count; j++) {
        const node = line.nodes[(line.head - j + capacity) % capacity];
        const t = (now-node.time) / node.duration;
        if (t >= 1) { line.count = j; break; }
        node.radius = node.width * (.56 + 1.7*t);
        node.opacity = node.alpha * (1-t)**2 * Math.min(1, (line.count - j - 1)*.5);
        if (newer) {
          const offset = mesh.count++ * 16;
          newer.toArray(buffer, offset);
          node.toArray(buffer, offset+4);
          buffer[offset+3] = newer.radius;
          buffer[offset+7] = node.radius;
          buffer[offset+8] = newer.opacity;
          buffer[offset+9] = node.opacity;
          buffer[offset+10] = i >= 32 ? 1 : -node.soot;
        }
        newer = node;
      }
      if (!line.count) reset(line);
    }
    mesh.visible = mesh.count > 0;
    if (mesh.visible) {
      mesh.instanceMatrix.clearUpdateRanges();
      mesh.instanceMatrix.addUpdateRange(0, mesh.count * 16);
      mesh.instanceMatrix.needsUpdate = true;
    }
  }
  return { sample, draw, clear, limit };
}
