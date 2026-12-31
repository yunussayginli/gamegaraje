// WASM kodu ve salt okunur uçak tanımı ortak, FGFDMExec her uçakta bağımsız.
const node = typeof process !== 'undefined' && !!process.versions?.node;
const root = new URL('./swift.xml', import.meta.url);
const loader = '/screen/vendor/jsbsim/jsbsim_wasm.mjs';
let wasm, loading, attempts = 0;

async function initialize() {
  // Tarayıcı başarısız import sonucunu aynı belge boyunca URL ile hatırlar.
  const url = attempts ? loader + '?retry=' + attempts : loader;
  const [{ default: create }, xml] = await Promise.all([
    node ? import('@0x62/jsbsim-wasm/wasm/module') : import(url),
    node ? import('node:fs/promises').then((fs) => fs.readFile(root, 'utf8')) : fetch(root).then((res) => {
      if (!res.ok) throw new Error('Swift tanımı yüklenemedi.');
      return res.text();
    }),
  ]);
  const runtime = await create({ print() {} });
  runtime.FS.mkdirTree('/aircraft/swift');
  runtime.FS.writeFile('/aircraft/swift/swift.xml', xml);
  wasm = runtime;
}

export function loadDynamics() {
  loading ??= initialize().catch((cause) => {
    loading = null;
    attempts++;
    const error = new Error('JSBSim uçuş motoru yüklenemedi.', { cause });
    error.code = 'FDM_LOAD';
    throw error;
  });
  return loading;
}

// Node testlerinin eşzamanlı kurulumunu koru. Tarayıcıda başarısızlık modüle kilitlenmesin.
if (node) await loadDynamics();

export const step = 1 / 60;
const foot = 0.3048, pound = 4.4482216152605;
// Harita merkezi ekvator. 6,7 km yarıçapta WGS84 yerel doğu ve kuzey ölçekleri.
const east = 6378137, north = 6335439.327;
const cruiseThrust = 928;
const clamp = (v) => Math.max(-1, Math.min(1, v));

export function orientation(s) {
  // JSBSim gövdesi ileri/sağ/aşağı, oyun modeli sağ/yukarı/geri.
  // Three.js YXZ dönüşü, yerel NED açılarıyla aynı duruşu verir.
  const c1 = Math.cos(s.pitch/2), c2 = Math.cos(s.yaw/2), c3 = Math.cos(-s.bank/2);
  const s1 = Math.sin(s.pitch/2), s2 = Math.sin(s.yaw/2), s3 = Math.sin(-s.bank/2);
  s.qx = s1*c2*c3 + c1*s2*s3;
  s.qy = c1*s2*c3 - s1*c2*s3;
  s.qz = c1*c2*s3 - s1*s2*c3;
  s.qw = c1*c2*c3 + s1*s2*s3;
}

export class Dynamics {
  state = {};
  exec = null;

  reset({ x = 0, y = 1360, z = 0, speed = 111, yaw = 0, pitch = 0, bank = 0, alpha = 0 } = {}) {
    if (![x, y, z, speed, yaw, pitch, bank, alpha].every(Number.isFinite) ||
        speed <= 0 || speed > 400 || Math.max(Math.abs(x), Math.abs(z)) > 20000 ||
        y < 0 || y > 20000 || Math.abs(pitch) > Math.PI/2 || Math.abs(bank) > Math.PI ||
        Math.abs(alpha) > Math.PI/2) throw new RangeError('Geçersiz uçuş başlangıcı.');
    if (!wasm) throw new Error('Önce uçuş motorunu yükleyin.');
    this.dispose();
    const f = this.exec = new wasm.FGFDMExec();
    try {
      f.SetDebugLevel(0);
      f.SetRootDir('/');
      f.Setdt(step);
      if (!f.LoadModel('aircraft', 'engine', 'systems', 'swift', true)) throw new Error('Swift açılamadı.');
      f.SetPropertyValue('ic/lat-geod-rad', -z/north);
      f.SetPropertyValue('ic/long-gc-rad', x/east);
      f.SetPropertyValue('ic/h-sl-ft', y/foot);
      f.SetPropertyValue('ic/psi-true-rad', -yaw);
      f.SetPropertyValue('ic/phi-rad', bank);
      f.SetPropertyValue('ic/theta-rad', pitch);
      f.SetPropertyValue('ic/u-fps', speed*Math.cos(alpha)/foot);
      f.SetPropertyValue('ic/v-fps', 0);
      f.SetPropertyValue('ic/w-fps', speed*Math.sin(alpha)/foot);
      this.thrust = cruiseThrust;
      f.SetPropertyValue('external_reactions/drive/magnitude', this.thrust);
      if (!f.RunIC()) throw new Error('JSBSim başlangıç koşulları uygulanamadı.');
      this.state.yaw = yaw;
      return this.read();
    } catch (error) {
      this.dispose();
      throw error;
    }
  }

  advance({ elevator, aileron, rudder, throttle, boost }) {
    const f = this.exec;
    if (!f) throw new Error('Uçuş başlatılmadı.');
    if (!Number.isFinite(elevator) || !Number.isFinite(aileron) || !Number.isFinite(rudder) ||
        !Number.isFinite(throttle) || typeof boost !== 'boolean') throw new TypeError('Geçersiz uçuş komutu.');
    f.SetPropertyValue('fcs/aileron-cmd-norm', clamp(aileron));
    f.SetPropertyValue('fcs/elevator-cmd-norm', clamp(elevator));
    f.SetPropertyValue('fcs/rudder-cmd-norm', clamp(rudder));
    // Sabit kütleli oyun motoru. İtki birinci dereceden gecikmeyle CG'den uygulanır.
    const target = 60 + 1400*Math.max(0, clamp(throttle)) + (boost ? 850 : 0);
    this.thrust += (target-this.thrust) * (1-Math.exp(-step / (target > this.thrust ? .75 : .5)));
    f.SetPropertyValue('external_reactions/drive/magnitude', this.thrust);
    if (!f.Run()) throw new Error('JSBSim zaman adımı başarısız.');
    return this.read();
  }

  read() {
    const f = this.exec, s = this.state;
    s.x = f.GetPropertyValue('position/long-gc-rad') * east;
    s.y = f.GetPropertyValue('position/h-sl-ft') * foot;
    s.z = -f.GetPropertyValue('position/lat-geod-rad') * north;
    s.vx = f.GetPropertyValue('velocities/v-east-fps') * foot;
    s.vy = -f.GetPropertyValue('velocities/v-down-fps') * foot;
    s.vz = -f.GetPropertyValue('velocities/v-north-fps') * foot;
    s.speed = f.GetPropertyValue('velocities/vtrue-fps') * foot;
    const dy = -f.GetPropertyValue('attitude/psi-rad') - s.yaw;
    s.yaw += Math.atan2(Math.sin(dy), Math.cos(dy));
    s.bank = f.GetPropertyValue('attitude/phi-rad');
    s.pitch = f.GetPropertyValue('attitude/theta-rad');
    orientation(s);
    s.p = f.GetPropertyValue('velocities/p-rad_sec');
    s.q = f.GetPropertyValue('velocities/q-rad_sec');
    s.r = f.GetPropertyValue('velocities/r-rad_sec');
    s.alpha = f.GetPropertyValue('aero/alpha-rad');
    s.beta = f.GetPropertyValue('aero/beta-rad');
    s.nz = f.GetPropertyValue('accelerations/Nz');
    s.density = f.GetPropertyValue('atmosphere/rho-slugs_ft3') * 515.378818;
    s.thrust = this.thrust * pound;
    s.lift = f.GetPropertyValue('aero/swift/lift') * pound;
    s.drag = f.GetPropertyValue('aero/swift/drag') * pound;
    if (!Number.isFinite(s.x+s.y+s.z+s.vx+s.vy+s.vz+s.qw+s.speed+s.p+s.q+s.r+
        s.alpha+s.beta+s.nz+s.density+s.lift+s.drag)) throw new Error('JSBSim geçersiz durum üretti.');
    return s;
  }

  dispose() {
    this.exec?.delete();
    this.exec = null;
  }
}
