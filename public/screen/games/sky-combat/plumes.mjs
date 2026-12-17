import * as T from 'three';

// Uçak başına iki çıkış, tüm filoda tek çizim. Isı dalgası yalnız alevin yüzeyini oynatır.
export function plumes(scene, points) {
  const radius = Math.abs(points.JetR.x) * .55;
  const shape = new T.ConeGeometry(radius, 1, 20, 6, true);
  shape.translate(0, .5, 0).rotateX(Math.PI / 2);
  const material = new T.ShaderMaterial({
    transparent: true, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide,
    uniforms: { time: { value: 0 } },
    vertexShader: `
      varying float t, power;
      uniform float time;
      void main(){
        t = position.z;
        power = instanceColor.r;
        vec3 pos = position;
        pos.xy *= 1.+.10*sin(t*23.-time*48.+uv.x*12.56);
        pos.xy += t*.045*vec2(sin(time*45.+t*12.),cos(time*55.+t*14.));
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(pos,1.);
      }`,
    fragmentShader: `
      varying float t, power;
      void main(){
        vec3 core = mix(vec3(1.,.44,.075),vec3(.57,.80,1.),power*power);
        vec3 c = mix(core,vec3(.38,.28,1.),smoothstep(0.,.75,t));
        gl_FragColor=vec4(c,(.19+.42*power)*(1.-t)*(1.-t));
      }`,
  });
  material.forceSinglePass = true;
  const mesh = new T.InstancedMesh(shape, material, 16);
  mesh.frustumCulled = false;
  scene.add(mesh);
  const pos = new T.Vector3(), scale = new T.Vector3(), mat = new T.Matrix4(), color = new T.Color();
  return function draw(pilots, fleet, time, calm, trail, emit) {
    mesh.count = 0;
    material.uniforms.time.value = time;
    for (const p of pilots) {
      if (!p.connected || p.hp === 0) continue;
      const { plane, thrust } = fleet[p.slot];
      const s = p.flight.state;
      const high = s.y > 1850 && s.speed > 110;
      const turn = Math.abs(s.bank) > .62 && s.speed > 75;
      for (let side = -1; side <= 1; side += 2) {
        pos.copy(side < 0 ? points.JetL : points.JetR).applyQuaternion(plane.quaternion).add(plane.position);
        const length = .42 + thrust * thrust * (calm ? 2 : 4.9 + .27 * Math.sin(59 * time));
        mat.compose(pos, plane.quaternion, scale.set(1, 1, length));
        mesh.setMatrixAt(mesh.count, mat);
        mesh.setColorAt(mesh.count++, color.setRGB(thrust, 0, 0));
        if (!trail) continue;
        if (high || thrust > .78) emit(pos, 0xb6d2e7, high ? 2.8 : 1.4, high ? 1.6 : .52);
        if (turn) {
          pos.copy(side < 0 ? points.TipL : points.TipR).applyQuaternion(plane.quaternion).add(plane.position);
          emit(pos, 0xc9e6fc, Math.min(s.speed / 100, 1.6), .54);
        }
      }
    }
    mesh.visible = !!mesh.count;
    if (mesh.count) mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
  };
}
