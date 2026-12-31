import * as T from 'three';
import { chaseCamera } from '/screen/games/sky-combat/chase.mjs';

const output = document.querySelector('pre');
const scene = new T.Scene();
scene.background = new T.Color(0x7ab3cf);
scene.fog = new T.Fog(0x7ab3cf, 1500, 5800);
const renderer = new T.WebGLRenderer({ canvas: document.querySelector('canvas'), antialias: true });
const chase = chaseCamera({ Chase: new T.Vector3(0, 8, 30), Focus: new T.Vector3(0, 1, -6) });
const jet = new T.Group();
const material = new T.MeshNormalMaterial();
for (const [x,y,z,w,h,d] of [[0,0,0,2,1.4,16],[0,0,1,12,.25,3],[0,1,6,.3,3,2],[0,0,6,5,.25,1]]) {
  const part = new T.Mesh(new T.BoxGeometry(w,h,d), material);
  part.position.set(x,y,z);
  jet.add(part);
}
const ground = new T.Mesh(new T.PlaneGeometry(60000,60000), new T.MeshBasicMaterial({ color: 0x51764b }));
ground.rotation.x = -Math.PI/2;
const grid = new T.GridHelper(32000,320,0xdddddd,0x849762);
grid.position.y = .1;
scene.add(jet,ground,grid);
function resize() {
  renderer.setSize(innerWidth,innerHeight,false);
  chase.camera.aspect = innerWidth/innerHeight;
  chase.camera.updateProjectionMatrix();
}
addEventListener('resize',resize);
resize();

const keys = new Set(), pilot = { roll:0, pitch:0, throttle:.62, boost:false };
const flight = { state: null, resets:0 };
const worker = new Worker('./worker.mjs', { type:'module' });
let tonneau = 0;
let reset = true, prev, sent, frame, lastDraw, lastText = 0, total = 0, count = 0, cpu = 0, trip = 0, ticks = 0;
addEventListener('keydown', (event) => {
  keys.add(event.code);
  if (!event.repeat && (event.code === 'KeyQ' || event.code === 'KeyE')) {
    tonneau = event.code === 'KeyQ' ? -1 : 1;
  }
  if (event.code === 'KeyR') reset = true;
});
addEventListener('keyup', (event) => keys.delete(event.code));
addEventListener('blur', () => {
  keys.clear();
  tonneau = 0;
});
const axis = (a,b) => Number(keys.has(a)) - Number(keys.has(b));
function request(now) {
  const dt = reset ? 0 : Math.min(.2, (now-prev)/1000);
  prev = now;
  pilot.roll = axis('KeyD','KeyA');
  pilot.pitch = axis('KeyW','KeyS');
  pilot.throttle = reset ? .62 : T.MathUtils.clamp(pilot.throttle+axis('ArrowUp','ArrowDown')*dt*.4,0,1);
  pilot.boost = keys.has('ShiftLeft') || keys.has('ShiftRight');
  flight.boost = pilot.boost;
  if (reset) flight.resets++;
  sent = performance.now();
  worker.postMessage({ reset, dt, pilot, tonneau });
  tonneau = 0;
  reset = false;
}
worker.onerror = (e) => { output.textContent = 'Uçuş deneyi başlatılamadı veya durdu. ' + e.message; };
const deg = (r) => (r*180/Math.PI).toFixed(1);
worker.onmessage = ({ data }) => {
  if (data.ready) {
    lastText = performance.now();
    frame = requestAnimationFrame(request);
    return;
  }
  const now = performance.now(), s = flight.state = data.state;
  if (data.ticks) {
    cpu += data.cost;
    trip += now-sent-data.cost;
    ticks += data.ticks;
    count++;
  }
  jet.position.set(s.x,s.y,s.z);
  jet.rotation.order = 'YXZ';
  jet.quaternion.set(s.qx,s.qy,s.qz,s.qw);
  chase.update({flight,hp:1},jet,innerWidth/innerHeight,lastDraw ? (now-lastDraw)/1000 : 0,data.time,false,()=>{});
  lastDraw = now;
  renderer.render(scene,chase.camera);
  total++;
  if (now-lastText > 500 && count) {
    output.textContent = [
      'JSBSim · Swift · ' + data.time.toFixed(1) + ' sn' + (data.stopped ? ' · Temas, R ile sıfırla' : ''),
      'Hız ' + s.speed.toFixed(1) + ' m/sn   İrtifa ' + s.y.toFixed(1) + ' m    Gaz %' + Math.round(pilot.throttle*100),
      'Yatış ' + deg(s.bank) + '°   Burun ' + deg(s.pitch) + '°   Yön ' + deg(-s.yaw) + '°',
      'α ' + deg(s.alpha) + '°    β ' + deg(s.beta) + '°   Nz ' + s.nz.toFixed(2) + ' g',
      'İtki ' + Math.round(s.thrust) + ' N   Kaldırma ' + Math.round(s.lift) + ' N   Direnç ' + Math.round(s.drag) + ' N',
      'Kare ' + ((now-lastText)/total).toFixed(2) + ' ms   Adım ' + (cpu/ticks).toFixed(3) + ' ms',
      'Worker iletişim ve sıra ' + (trip/count).toFixed(2) + ' ms',
    ].join('\n');
    lastText = now;
    total = cpu = count = trip = ticks = 0;
  }
  if (data.stopped) output.textContent = 'Zemin teması · R ile sıfırla';
  frame = requestAnimationFrame(request);
};
addEventListener('pagehide', () => {
  cancelAnimationFrame(frame);
  worker.onmessage = null;
  worker.postMessage({ close:true });
  scene.traverse((node) => {
    node.geometry?.dispose();
    node.material?.dispose();
  });
  renderer.dispose();
}, {once:true});
