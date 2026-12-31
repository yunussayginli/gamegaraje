import * as T from 'three';

const { clamp, lerp, smoothstep } = T.MathUtils;

export function chaseCamera(points) {
  const camera = new T.PerspectiveCamera(59, 1, .4, 16000);
  const orientation = new T.Euler(0, 0, 0, 'YXZ');
  const follow = new T.Quaternion(), heading = new T.Quaternion();
  // Dik yatışta ve ters uçuşta aşağıdaki kanatla kuyruk için de yer bırak.
  const arm = points.Chase.clone();
  arm.z = Math.max(26, arm.z);
  const focus = new T.Vector3();
  let previous = -1, distance = 0, roll = 0, entry = 0, power = 0;

  function update(pilot, plane, aspect, dt, time, calm, clearCamera) {
    const f = pilot.flight, dead = pilot.hp === 0;
    const reset = previous !== f.resets;
    const boost = !dead && (f.boost || f.boostPulse > 0);
    const speed = smoothstep(f.state.speed, 60, 188);
    if (reset) {
      // Konum atlamasında eski vadi üzerinden kaydırma yapma.
      entry = previous >= 0 && !calm ? 1 : 0;
      power = roll = 0;
    }
    entry = calm ? 0 : Math.max(0, entry-dt*1.4);
    power = calm ? 0 : lerp(power, boost ? 1 : 0, 1-Math.exp(-6*dt));
    const base = Math.max(arm.z, 25/aspect);
    const pull = dead ? Math.max(base, calm ? 58 : 85) : base + power*1.45;
    distance = reset || (calm && !dead) ? pull : lerp(distance, pull, 1-Math.exp(-(dead ? 3.6 : 10)*dt));
    const framing = (distance + 8*smoothstep(entry, 0, 1)) / arm.z;
    orientation.set(plane.rotation.x*.87, plane.rotation.y, 0);
    heading.setFromEuler(orientation);
    // Sadece yönü yumuşat. İleri hız ve düşük FPS takip mesafesini değiştirmez.
    if (reset || calm) follow.copy(heading);
    else follow.slerp(heading, 1-Math.exp(-14*dt));
    camera.position.copy(arm).multiplyScalar(framing).applyQuaternion(follow).add(plane.position);
    focus.copy(points.Focus);
    focus.y = Math.min(focus.y, 3) * framing;
    focus.applyQuaternion(follow).add(plane.position);
    if (!calm && !dead) {
      const kick = clamp((pilot.hurt || 0)/.35, 0, 1)**2;
      camera.position.x += (.26*kick+.026*power)*Math.sin(time*64);
      camera.position.y += (.17*kick+.018*power)*Math.sin(time*81);
    }
    clearCamera(plane.position, camera.position);
    camera.lookAt(focus);
    // Ters uçuşta ±π geçişi kamerayı karşı tarafa savurmasın.
    roll = calm ? 0 : lerp(roll, dead ? 0 : Math.sin(plane.rotation.z)*.094, 1-Math.exp(-6*dt));
    camera.rotateZ(roll);
    const goal = dead ? 59 : 56.65 + speed*6.7 + power*3.6;
    const fov = calm ? 59 : reset ? goal : lerp(camera.fov, goal, 1-Math.exp(-4.5*dt));
    if (Math.abs(fov-camera.fov) > .002 || (calm && camera.fov !== 59)) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
    previous = f.resets;
  }
  return { camera, update };
}
