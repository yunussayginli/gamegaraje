import * as T from 'three';

// Uçak başına iki çıkış, tüm filoda tek çizim. Isı dalgası yalnız alevin yüzeyini oynatır.
export function plumes(scene, points) {
  const radius = Math.abs(points.JetR.x) * .55;
  const shape = new T.CylinderGeometry(radius * .08, radius, 1, 24, 12, true);
  shape.translate(0, .5, 0).rotateX(Math.PI / 2);
  const material = new T.ShaderMaterial({
    transparent: true, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide,
    uniforms: { time: { value: 0 } },
    vertexShader: `
      varying float t, power, burn, pulse;
      uniform float time;
      void main(){
        t = position.z;
        power = instanceColor.r;
        burn = smoothstep(.68,.96,power);
        float phase = time*32. + instanceColor.g;
        pulse = sin(t*24.-phase+uv.x*12.566);
        vec3 pos = position;
        pos.xy *= 1. + burn*.23*sin(t*18.) + .077*pulse;
        pos.xy += t*.052*vec2(sin(phase+t*15.),cos(phase*1.17+t*11.));
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(pos,1.);
      }`,
    fragmentShader: `
      varying float t, power, burn, pulse;
      void main(){
        float cell = pow(.5+.5*cos(t*26.+pulse*.4),4.);
        vec3 core = mix(vec3(1.,.32,.035),vec3(.115,.43,1.),burn);
        vec3 c = mix(core,vec3(.18,.105,.91),smoothstep(.1,.8,t));
        c += cell*burn*vec3(.65,.36,.18);
        gl_FragColor=vec4(c,(.085+.21*power)*(1.-smoothstep(.04,1.,t))*(.91+.09*pulse));
        #include <colorspace_fragment>
      }`,
  });
  material.forceSinglePass = true;
  const mesh = new T.InstancedMesh(shape, material, 16);
  mesh.name = 'JetPlumes';
  mesh.count = 0;
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.frustumCulled = false;
  scene.add(mesh);
  const pos = new T.Vector3(), scale = new T.Vector3(), mat = new T.Matrix4(), color = new T.Color();
  return function draw(pilots, fleet, time, calm, trail, emit, lines, health) {
    mesh.count = 0;
    material.uniforms.time.value = time;
    for (const p of pilots) {
      if (!p.connected || p.hp === 0) continue;
      const { plane, thrust } = fleet[p.slot];
      const s = p.flight.state;
      const speed = T.MathUtils.smoothstep(s.speed, 78, 163);
      const high = T.MathUtils.smoothstep(s.y, 1740, 2370) * speed;
      const turn = T.MathUtils.smoothstep(Math.abs(s.bank), .4, 1.14) * speed;
      const burn = T.MathUtils.smoothstep(thrust, .68, .97);
      const strength = calm ? .4 : 1;
      const damaged = p.hp <= .4 * health;
      for (let side = -1; side <= 1; side += 2) {
        pos.copy(side < 0 ? points.JetL : points.JetR).applyQuaternion(plane.quaternion).add(plane.position);
        const length = .38 + thrust * 1.35 + burn * strength * (2.56 + .14 * Math.sin(39*time));
        mat.compose(pos, plane.quaternion, scale.set(1, 1, length));
        mesh.setMatrixAt(mesh.count, mat);
        mesh.setColorAt(mesh.count++, color.setRGB(thrust, side + 3*p.slot, 0));
        const index = p.slot * 4 + (side < 0 ? 0 : 1);
        if (damaged) {
          lines.sample(index, p, pos, time, 2.25, strength*.78, 1.36, undefined, 1);
        } else if (high > .02 || burn > .05) {
          lines.sample(index, p, pos, time, 1.05 + high*.94, strength*(.11*burn+.43*high), 1.85);
          if (trail) emit(p, pos, 0xb6d2e7, 1.4, .48, 'mist');
        }
        if (trail && damaged) {
          emit(p, pos, 0x34363d, p.hp <= .2 * health ? 3.4 : 2.1, 1.36, 'smoke', side, 4, 0);
        }
        if (turn > .015) {
          pos.copy(side < 0 ? points.TipL : points.TipR).applyQuaternion(plane.quaternion).add(plane.position);
          lines.sample(index+2, p, pos, time, .68+turn*.72, strength*turn*.72, .72);
          if (trail && turn > .22) emit(p, pos, 0xe2f2ff, 1.15, .32, 'mist');
        }
      }
    }
    mesh.visible = !!mesh.count;
    if (mesh.count) mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
  };
}
