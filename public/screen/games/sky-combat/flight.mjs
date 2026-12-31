import { Dynamics, step } from './fdm/engine.mjs';
import { assist, beginRoll, minRollSpeed } from './fdm/assist.mjs';

export { step };

// Birimler metre, saniye ve radyan. Çizim ve ağ bağımlılığı yok.
export const radius = 2700;
const cruise = 0.62;
const clamp = (x, low, high) => Math.max(low, Math.min(high, x));

export class FlightClock {
  time = 0;
  pending = 0;

  advance(delta, update) {
    // Uyuyan sekmede geçen zamanı tek karede telafi etmeye çalışma.
    this.pending += clamp(delta, 0, 0.2);
    while (this.pending + 1e-10 >= step) {
      this.pending -= step;
      this.time += step;
      update(this.time);
    }
    return Math.max(0, this.pending / step);
  }
}

export function route(time, index, out) {
  const rank = Math.ceil(index / 2);
  const offset = (index % 2 ? -1 : 1) * rank * 22;
  const angle = (time * 111 + rank * 49) / radius - 0.43;
  const r = radius + offset + 64 * Math.sin(angle * 5);
  out.x = Math.cos(angle) * r;
  out.y = 1060 + Math.sin(angle * 4) * 86 + rank * 3;
  out.z = -Math.sin(angle) * r;
  out.yaw = angle - Math.atan2(320 * Math.cos(angle * 5), r);
  out.pitch = 0.046 * Math.cos(angle * 4);
  out.bank = -0.17 - 0.24 * Math.sin(5 * angle);
  out.speed = 111;
}

// Gövde emniyet payına ek olarak yatışta kanatları ve eğimde burun/kuyruğu denetle.
function contact(s, heightAt) {
  if (s.y <= Math.max(0, heightAt(s.x, s.z)) + 5) return true;
  const { qx: x, qy: y, qz: z, qw: w } = s;
  const dx = 5.85*(1-2*(y*y+z*z)), dy = 11.7*(x*y+w*z), dz = 11.7*(x*z-w*y);
  if (s.y+dy <= Math.max(0, heightAt(s.x+dx, s.z+dz)) ||
      s.y-dy <= Math.max(0, heightAt(s.x-dx, s.z-dz))) return true;
  const bx = 2*(x*z+w*y), by = 2*(y*z-w*x), bz = 1-2*(x*x+y*y);
  return s.y-8.86*by <= Math.max(0, heightAt(s.x-8.86*bx, s.z-8.86*bz)) ||
    s.y+8.3*by <= Math.max(0, heightAt(s.x+8.3*bx, s.z+8.3*bz));
}

export class Flight {
  constructor(index, time = 0) {
    this.index = index;
    this.dynamics = new Dynamics();
    this.goal = {};
    this.controls = { aileron: 0, elevator: 0, rudder: 0 };
    this.auto = { boost: false };
    route(time, index, this.goal);
    this.state = this.dynamics.reset(this.goal);
    this.previous = { ...this.state };
    this.manual = false;
    this.stalled = false;
    this.notice = '';
    this.recovery = 0;
    this.resets = 0;
    this.checkSpawn = true;
    this.neutral();
  }

  neutral() {
    this.roll = this.pitch = 0;
    this.throttle = cruise;
    this.boost = false;
    this.boostPulse = 0;
    this.rollHeld = false;
    this.rollWarning = 0;
    this.controls.remaining = 0;
    this.age = 0;
  }

  input({ roll, pitch, throttle, boost, tonneau = 0, age = 0 }) {
    if (!Number.isFinite(roll) || !Number.isFinite(pitch) || !Number.isFinite(throttle) ||
        (tonneau !== 0 && tonneau !== -1 && tonneau !== 1) ||
        !Number.isFinite(age) || age < 0 || age >= 0.65 || (boost !== 0 && boost !== 1)) return false;
    this.roll = clamp(roll, -1, 1);
    this.pitch = clamp(pitch, -1, 1);
    this.throttle = clamp(throttle, 0, 1);
    // İki çizim arasında basılıp bırakılan HIZ sinyalini de uygula.
    if (boost === 1 && !this.boost) this.boostPulse = 0.15;
    this.boost = boost === 1;
    if (tonneau && !this.rollHeld && !this.recovery && !this.controls.remaining) {
      if (beginRoll(this.state, tonneau, this.controls)) {
        this.manual = true;
        this.rollWarning = 0;
      } else this.rollWarning = 1.3;
    }
    this.rollHeld = !!tonneau;
    if (this.recovery <= 0 && (this.boost || this.throttle !== cruise ||
        Math.abs(this.roll) + Math.abs(this.pitch) >= 0.025)) this.manual = true;
    this.age = age;
    return true;
  }

  relocate(pose) {
    this.dynamics.reset(pose);
    this.controls.aileron = this.controls.elevator = this.controls.rudder = 0;
    Object.assign(this.previous, this.state);
    this.resets++;
    this.checkSpawn = true;
    this.stalled = false;
    this.neutral();
  }

  reset(time, message) {
    route(time, this.index, this.goal);
    this.relocate(this.goal);
    this.manual = false;
    this.recovery = 1.6;
    this.notice = message;
  }

  // Tek kişilik gösteride rota yalnızca ileri bakış hedefidir.
  autopilot(time) {
    route(time + 4, this.index, this.goal);
    const s = this.state, a = this.auto;
    const dx = this.goal.x-s.x, dz = this.goal.z-s.z;
    const error = Math.atan2(-dx, -dz) - s.yaw;
    a.roll = clamp(-3*Math.atan2(Math.sin(error), Math.cos(error)), -1, 1);
    a.pitch = clamp(Math.atan2(this.goal.y-s.y, Math.hypot(dx, dz))/.58, -1, 1);
    a.throttle = clamp(cruise + (111-s.speed)*.09, 0, 1);
    return a;
  }

  update(time, heightAt, competitive = false) {
    const s = this.state;
    if (this.checkSpawn) {
      this.checkSpawn = false;
      if (contact(s, heightAt)) {
        if (competitive) return true;
        return this.reset(time, 'Temas · Rotaya dönüş');
      }
    }
    Object.assign(this.previous, s);
    this.age += step;
    if (this.age > .65) this.neutral();
    this.recovery = Math.max(0, this.recovery - step);
    const input = this.manual ? this : this.autopilot(time);
    this.dynamics.advance(assist(s, input, this.controls));
    this.boostPulse = Math.max(0, this.boostPulse - step);
    this.stalled = s.alpha >= (this.stalled ? .19 : .23);
    this.rollWarning = Math.max(0, this.rollWarning - step);
    if (!this.recovery) {
      this.notice = this.stalled ? 'Hız kaybı · Gaz ver' : s.y >= 2670 ? 'İrtifa sınırı' :
        this.rollWarning ? 'Tono için ' + Math.round(minRollSpeed * 3.6) + ' km/sa · Uçağı düzelt' :
        this.controls.remaining ? (this.controls.remaining > 0 ? 'Sağ tono' : 'Sol tono') : '';
    }
    const edge = Math.hypot(s.x, s.z);
    if (competitive) {
      if (edge > 5500) this.notice = 'Sınır · Geri dön';
      return edge > 6700 || contact(s, heightAt);
    }
    if (edge > 6700) this.reset(time, 'Sınır · Rotaya dönüş');
    else if (contact(s, heightAt)) this.reset(time, 'Temas · Rotaya dönüş');
  }

  dispose() {
    this.dynamics.dispose();
  }
}
