const limit = (x, min, max) => Math.max(min, Math.min(max, x));

export const minRollSpeed = 70;

// Tono süresini hız ve atalet belirler. Bir tur bitmeden ikinci istek kabul edilmez.
export function beginRoll(s, direction, out) {
  if (out.remaining || (direction !== -1 && direction !== 1) ||
      s.speed < minRollSpeed || Math.abs(s.alpha) >= .23) return false;
  out.remaining = direction * 2*Math.PI;
  out.lastBank = s.bank;
  out.rollTicks = 240;
  return true;
}

function trackRoll(s, out) {
  // ±π geçişinde yalnızca bu adımın gerçek yatış farkını çıkar.
  const delta = s.bank - out.lastBank;
  const next = out.remaining - Math.atan2(Math.sin(delta), Math.cos(delta));
  out.lastBank = s.bank;
  out.rollTicks--;
  if (!out.rollTicks || next*out.remaining <= 0 || Math.abs(next) < .035) out.remaining = 0;
  else out.remaining = next;
}

// Yalnız yüzey ve itki komutları üretilir. Konum ve yönelimi JSBSim ilerletir.
export function assist(s, pilot, out) {
  const v = Math.max(25, s.speed);
  const path = Math.asin(limit(s.vy / v, -1, 1));
  const cos = Math.cos(s.bank), sin = Math.sin(s.bank);
  const gain = .5 * s.density * v*v * 24 / (2750*9.81);

  // q̄S / ağırlık ve kullanılabilir kaldırma, irtifa tutulan yatış açısını sınırlar.
  const envelope = Math.min(1.363, Math.acos(1 / Math.max(1.03, gain*.94)));
  const x = pilot.roll;
  const bank = envelope*x*(1 + .5*x*x*(1-x*x));
  const climb = Math.min(.58 * pilot.pitch, limit((2670-s.y)/240, -.4, .58),
    limit((v-48)/35, -.45, .58));

  if (out.remaining) trackRoll(s, out);
  // Tonoda ters uçuşta yük yönünü çevir. Dönüşte hız azaldıkça yükü hafiflet.
  const lift = Math.cos(path) + (climb-path)*v*.72/9.81;
  const demand = out.remaining ? limit(3*cos, -2, 3) :
    limit(lift / Math.max(.19, cos), -1.5, Math.min(4.5 + 1.8*sin*sin, gain*1.06));
  const alpha = limit((demand/gain - .17) / 4.5, -.18, .265);
  const q = (demand - cos*Math.cos(path)) * 9.81/v;
  const recovery = limit((s.alpha-.216)*12, 0, 1);
  // Gövde hızlarından yatış hızını hesapla. Ters komutta kanatçıklar önce dönüşü frenler.
  const rate = s.p + Math.tan(s.pitch)*(s.q*sin + s.r*cos);
  out.aileron = limit((out.remaining || bank-s.bank)*3.6 - .31*rate, -1, 1);
  out.elevator = limit(-(.5*alpha + 16.5*q/v + .23*(q-s.q)) / .32 + recovery*.62, -1, 1);
  out.rudder = limit(-.75*s.beta + .95*(s.r-9.81*sin/v) - .2*out.aileron, -1, 1);
  out.throttle = pilot.throttle;
  out.boost = pilot.boost || pilot.boostPulse > 0;
  return out;
}
