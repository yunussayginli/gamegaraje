// Birimler metre, saniye ve radyan. Çizim ve ağ bağımlılığı yok.
export const radius = 2700;
export const step = 1 / 60;
const cruise = 0.62;
const gravity = 9.81;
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

export class Flight {
  constructor(index, time = 0) {
    this.index = index;
    this.state = {};
    route(time, index, this.state);
    this.previous = { ...this.state };
    this.manual = false;
    this.stalled = false;
    this.notice = '';
    this.recovery = 0;
    this.resets = 0;
    this.neutral();
  }

  neutral() {
    this.roll = this.pitch = 0;
    this.throttle = cruise;
    this.boost = false;
    this.boostPulse = 0;
    this.age = 0;
  }

  input({ roll, pitch, throttle, boost, age = 0 }) {
    if (!Number.isFinite(roll) || !Number.isFinite(pitch) || !Number.isFinite(throttle) ||
        !Number.isFinite(age) || age < 0 || age >= 0.65 || (boost !== 0 && boost !== 1)) return false;
    this.roll = clamp(roll, -1, 1);
    this.pitch = clamp(pitch, -1, 1);
    this.throttle = clamp(throttle, 0, 1);
    // İki çizim arasında basılıp bırakılan HIZ sinyalini de uygula.
    if (boost === 1 && !this.boost) this.boostPulse = 0.15;
    this.boost = boost === 1;
    if (this.recovery <= 0 && (this.boost || this.throttle !== cruise ||
        Math.abs(this.roll) + Math.abs(this.pitch) >= 0.025)) this.manual = true;
    this.age = age;
    return true;
  }

  reset(time, message) {
    this.manual = this.stalled = false;
    this.neutral();
    this.recovery = 1.6;
    this.notice = message;
    this.resets++;
    route(time, this.index, this.state);
    Object.assign(this.previous, this.state);
  }

  update(time, heightAt, competitive = false) {
    const s = this.state;
    Object.assign(this.previous, s);
    this.age += step;
    if (this.age > 0.65) this.neutral();
    if (this.recovery > 0) this.recovery = Math.max(0, this.recovery - step);
    if (!this.manual) {
      route(time, this.index, s);
      if (this.recovery === 0) this.notice = '';
      return;
    }

    // Düşük hızda kaldırma ve kumanda etkisi azalır, yüksek hızda dönüş genişler.
    const authority = clamp((s.speed - 28) / 48, 0.18, 1) * Math.min(1, 120 / s.speed);
    this.stalled = s.speed < (this.stalled ? 61 : 50);
    const targetBank = this.roll * 1.3 * authority;
    const targetPitch = this.stalled ? -0.41 : this.pitch * 0.79 * authority;
    s.bank += clamp((targetBank - s.bank) * 5.5, -2.5, 2.5) * step;
    s.pitch += clamp((targetPitch - s.pitch) * 3.4, -1.45, 1.45) * step;
    const lift = gravity * Math.min(1, (s.speed / 73) ** 2) * (this.stalled ? 0.36 : 1);
    const thrust = this.boost || this.boostPulse > 0 ? 42 : 1.5 + 26 * this.throttle;
    this.boostPulse = Math.max(0, this.boostPulse - step);
    const drag = 0.00143 * s.speed ** 2 + Math.abs(s.bank) * 1.8;
    s.speed = clamp(s.speed + (thrust - drag - gravity * Math.sin(s.pitch)) * step, 28, 188);
    s.yaw -= 3.6 * lift * Math.sin(s.bank) / s.speed * step;
    const distance = s.speed * Math.cos(s.pitch) * step;
    s.x -= Math.sin(s.yaw) * distance;
    s.z -= Math.cos(s.yaw) * distance;
    const sink = (gravity - lift * Math.cos(s.bank)) * 1.55;
    s.y += (s.speed * Math.sin(s.pitch) - sink) * step;
    if (s.y > 2800) {
      s.y = 2800;
      s.pitch = Math.min(0, s.pitch);
    }
    this.notice = this.stalled ? 'Hız kaybı · Gaz ver' : s.y >= 2799 ? 'İrtifa sınırı' : '';
    if (competitive) {
      const edge = Math.hypot(s.x, s.z);
      if (edge > 5500) this.notice = 'Sınır · Geri dön';
      return edge > 6700 || s.y <= Math.max(0, heightAt(s.x, s.z)) + 5;
    }
    if (Math.hypot(s.x, s.z) > 6700) this.reset(time, 'Sınır · Rotaya dönüş');
    else if (s.y <= Math.max(0, heightAt(s.x, s.z)) + 5) this.reset(time, 'Temas · Rotaya dönüş');
  }
}
