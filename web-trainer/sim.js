// Модель авто: датчики, живлення, шини, пам'ять помилок. Без DOM, працює і в Node.
// Ланцюжок «датчик → напруга на піні → перевірка → код → лампа» узято з EcuDiagSim (MIT, Alexander Rubtsov).
// Стан `s` це звичайний JSON: його можна зберегти, скопіювати для проби й повернути назад.
(root => {
const UNITS = {
  '01': { j: 'J623', n: 'Двигун', en: 'Engine', bus: 'pwr', lost: 'U0100' },
  '02': { j: 'J743', n: 'Коробка DSG', en: 'Auto Trans', bus: 'mig', lost: 'U0101' },
  '03': { j: 'J104', n: 'Гальма ABS/ESC', en: 'ABS Brakes', bus: 'run', lost: 'U0121' },
  '08': { j: 'J979', n: 'Клімат', en: 'Auto HVAC', bus: 'con', lost: 'U0164' },
  '09': { j: 'J519', n: 'Бортова мережа', en: 'Cent. Elect.', bus: 'con', lost: 'U0140' },
  '15': { j: 'J234', n: 'Подушки безпеки', en: 'Airbags', bus: 'pwr', lost: 'U0151' },
  '16': { j: 'J527', n: 'Кермова колонка', en: 'Steering wheel', bus: 'con', lost: 'U0212' },
  '17': { j: 'J285', n: 'Панель приладів', en: 'Instruments', bus: 'con', lost: 'U0155' },
  '19': { j: 'J533', n: 'Шлюз', en: 'CAN Gateway', bus: 'diag', lost: '' },
  '42': { j: 'J386', n: 'Двері водія', en: 'Door Elect, Driver', bus: 'con', lost: 'U0199' },
  '44': { j: 'J500', n: 'Підсилювач керма', en: 'Steering Assist', bus: 'run', lost: 'U0131' },
  '52': { j: 'J387', n: 'Двері пасажира', en: 'Door Elect, Pass.', bus: 'con', lost: 'U0200' },
  '5F': { j: 'J794', n: 'Мультимедіа', en: 'Information Electr.', bus: 'inf', lost: 'U0184' },
};
const ORDER = ['01', '02', '03', '08', '09', '15', '16', '17', '19', '42', '44', '52', '5F']; // ключі-числа JS сортує по-своєму
const BUSES = { pwr: 'Силовий CAN', run: 'Ходовий CAN', con: 'CAN комфорту', mig: 'CAN коробки', inf: 'CAN мультимедіа' };
const WHEEL = { FL: ['C0035', 'G47', 'переднього лівого'], FR: ['C0040', 'G45', 'переднього правого'], RL: ['C0045', 'G46', 'заднього лівого'], RR: ['C0050', 'G44', 'заднього правого'] };
const CODE_BLANK = '000000', COD03 = '1F4A6B', BITS09 = [
  { b: 0, i: 1, n: 'Контроль перегорілих ламп', en: 'Lamp monitoring active' },
  { b: 1, i: 0, n: 'Автоматичне замикання дверей на ходу', en: 'Auto-Lock while driving active' },
  { b: 1, i: 3, n: 'Денні вогні: активні', en: 'Daytime Running Lights active' },
  { b: 2, i: 2, n: 'Задні ліхтарі світять разом з денними вогнями', en: 'Rear lights with DRL active' },
  { b: 2, i: 3, n: 'Задній протитуманний ліхтар: лише лівий', en: 'Rear fog light left only' },
  { b: 3, i: 6, n: 'Вікна закриваються з пульта', en: 'Convenience closing via remote active' },
];
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

function make(o = {}) {
  return { t: 0, clock: Date.UTC(2026, 11, 14, 10, 20), km: 48210, amb: 15, T: 88, ign: 0, eng: 0, crank: 0, mode: 'idle', rpm: 0, v: 0, sw: 0, rest: 12.6, chg: 0, asleep: 0, trip: 1,
    f: {}, unplug: {}, plug: {}, swap: {}, dtc: {}, tm: {}, st: 1, lt: 3, cod: { '03': COD03, '09': '02090040' }, sfd: 0, sas: { ok: 1, off: 0 }, done: {}, files: [], after: null, gaps: 0, ...o };
}
// ---------- живлення й шини
const ectR = T => 1750 * Math.exp(3600 * (1 / (T + 273.15) - 1 / 303.15)); // 30 °C: 1,5–2,0 кΩ, 80 °C: 275–375 Ω (норма G62)
function volt(s) {
  if (s.crank > 0) return s.rest - (s.f.gnd ? .7 : 2);
  if (s.eng) return s.f.alt ? clamp(12.1 - s.eng / 2400, 11.2, 12.1) : 14.2;
  if (s.chg) return 13.4;
  return s.rest - (s.ign ? .3 : 0);
}
const power = (s, u) => !(u === '03' && s.f.fuse03) && !(u === '42' && s.f.door42) && !s.unplug[u];
const shorted = (s, b) => !!(s.f.short && UNITS[s.f.short.u].bus === b && !s.unplug[s.f.short.u]);
const alive = (s, u) => u === '19' ? true : power(s, u) && !shorted(s, UNITS[u].bus);
// ---------- датчики: що насправді і що бачить блок
function ect(s) {
  const f = s.f.g62, r = ectR(s.T); let V;
  if (s.plug.g62 === 'bridge') V = f && f.at !== 'sensor' && f.k === 'open' ? 5 : 0;
  else if (s.plug.g62 === 'off') V = f && f.at !== 'sensor' && f.k === 'low' ? 0 : 5;
  else V = f ? (f.k === 'open' ? 5 : f.k === 'low' ? 0 : 5 * r / (r + 1000)) : 5 * r / (r + 1000);
  const bad = V > 4.8 || V < .2, R = 1000 * V / (5.0001 - V), raw = V > 4.8 ? -40 : V < .2 ? 140 : 1 / (Math.log(R / 1750) / 3600 + 1 / 303.15) - 273.15;
  return { V, raw, calc: bad ? 80 : raw, bad };
}
function wheel(s, w) {
  const f = s.f.wss; let gone = !!s.plug['w' + w];
  if (f && f.w === w) gone = gone || f.k === 'open' || (f.k === 'int' && (s.wiggle > 0 || (s.mode === 'bump' && s.v > 15 && s.t % 9 < 1.6)));
  return gone ? 0 : s.v;
}
const wheelGone = (s, w) => !!s.plug['w' + w] || !!(s.f.wss && s.f.wss.w === w && (s.f.wss.k === 'open' || s.wiggle > 0 || (s.mode === 'bump' && s.v > 15 && s.t % 9 < 1.6)));
const crankOk = s => !s.f.g28;
const oilBar = s => !s.eng ? 0 : s.f.oilpump ? .1 : s.rpm > 2000 ? 3.3 : 1.5;
const oilSeen = s => s.f.g10 ? 0 : oilBar(s);
const missCyl = s => { const f = s.f.miss; if (!f || !s.eng) return 0; const sw = s.swap[f.at]; return sw && (f.c === sw[0] || f.c === sw[1]) ? (f.c === sw[0] ? sw[1] : sw[0]) : f.c; };
const airTrue = s => !s.eng ? 0 : s.rpm * (s.v > 5 ? .0068 : .0034);
const airSeen = s => s.plug.g70 ? 0 : airTrue(s) * (s.f.maf ? .66 : 1);
const lean = s => { let e = 3; if (s.f.vac) e += s.rpm > 1400 ? 5 : 23; if (s.f.maf && !s.plug.g70) e += s.rpm > 1400 ? 21 : 13; return e; };
const steer = s => s.sw - s.sas.off;
const sleepA = s => s.asleep ? .018 + (s.f.drain ? .41 : 0) : s.ign ? 24 : 6.4;

// ---------- пам'ять помилок
const running = s => s.eng > 3, on = s => s.ign && !s.crank;
const MON = [
  { u: '01', c: 'P0118', t: 'Датчик температури рідини G62: сигнал зависокий', en: 'Engine Coolant Temp. Sensor 1: Circuit High', need: on, bad: s => ect(s).V > 4.8, sec: .5, mil: 1 },
  { u: '01', c: 'P0117', t: 'Датчик температури рідини G62: сигнал занизький', en: 'Engine Coolant Temp. Sensor 1: Circuit Low', need: on, bad: s => ect(s).V < .2, sec: .5, mil: 1 },
  { u: '01', c: 'P0217', t: 'Перегрів двигуна', en: 'Engine Over Temperature', need: running, bad: s => ect(s).raw > 118 && !ect(s).bad, sec: 3, mil: 1 },
  { u: '01', c: 'P0128', t: 'Термостат: двигун не досягає робочої температури', en: 'Coolant Thermostat: Temp. Below Regulating Temp.', need: s => s.eng > 600 && s.v > 30, bad: s => ect(s).raw < 75 && !ect(s).bad, sec: 20, trips: 2, mil: 1 },
  { u: '01', c: 'P0335', t: 'Датчик обертів колінвала G28: немає сигналу', en: 'Crankshaft Position Sensor A Circuit', need: s => s.crank > 0 || s.eng, bad: s => !crankOk(s), sec: .6, mil: 1 },
  { u: '01', c: 'P0171', t: 'Суміш занадто бідна, банк 1', en: 'System Too Lean, Bank 1', need: s => running(s) && s.T > 70, bad: s => s.st + s.lt > 22, sec: 6, trips: 2, mil: 1 },
  { u: '01', c: 'P0101', t: 'Витратомір повітря G70: неправдоподібний сигнал', en: 'Mass Air Flow Sensor: Range/Performance', need: s => running(s) && s.v > 30, bad: s => !s.plug.g70 && !!s.f.maf, sec: 6, trips: 2, mil: 1 },
  { u: '01', c: 'P0102', t: 'Витратомір повітря G70: сигнал занизький', en: 'Mass Air Flow Sensor: Circuit Low', need: running, bad: s => !!s.plug.g70, sec: 1, mil: 1 },
  ...[1, 2, 3, 4].map(n => ({ u: '01', c: 'P030' + n, t: `Пропуски запалювання, циліндр ${n}`, en: `Cylinder ${n} Misfire Detected`, need: running, bad: s => missCyl(s) === n, sec: 5, mil: 1 })),
  { u: '01', c: 'P0522', t: 'Датчик тиску оливи G10: сигнал занизький', en: 'Engine Oil Pressure Sensor: Circuit Low', need: on, bad: s => !!s.f.g10, sec: 2, oil: 1 },
  { u: '01', c: 'P0524', t: 'Тиск оливи занизький', en: 'Engine Oil Pressure Too Low', need: running, bad: s => !s.f.g10 && oilBar(s) < .4, sec: 2, oil: 1 },
  { u: '01', c: 'P0620', t: 'Генератор: немає зв’язку по лінії керування', en: 'Generator Control Circuit', need: running, bad: s => s.f.alt?.at === 'lin', sec: 3 },
  { u: '01', c: 'P0562', t: 'Напруга бортової мережі занизька', en: 'System Voltage Low', need: running, bad: s => volt(s) < 11.9, sec: 5 },
  { u: '02', c: 'P0500', t: 'Немає сигналу швидкості від ABS', en: 'Vehicle Speed Sensor', need: running, bad: s => !alive(s, '03'), sec: 2 },
  ...Object.entries(WHEEL).map(([w, [c, g, n]]) => ({ u: '03', c, t: `Датчик ${n} колеса ${g}: обрив, немає сигналу`, en: 'Wheel Speed Sensor: Circuit Open', need: on, bad: s => wheelGone(s, w), sec: .3, abs: 1 })),
  { u: '03', c: 'U3000', t: 'Блок керування не закодований', en: 'Control Module Not Coded', need: on, bad: s => s.cod['03'] === CODE_BLANK, sec: .3, abs: 1 },
  { u: '03', c: 'C1-WRONG', t: 'Кодування не відповідає комплектації авто', en: 'Coding Implausible', need: on, bad: s => s.cod['03'] !== CODE_BLANK && s.cod['03'] !== COD03, sec: .3, abs: 1, local: 1 },
  { u: '03', c: 'C0460', t: 'Датчик кута керма G85: немає базового налаштування', en: 'Steering Angle Sensor: No Basic Setting', need: on, bad: s => !s.sas.ok, sec: .3, esc: 1 },
  { u: '03', c: 'C0461', t: 'Датчик кута керма G85: неправдоподібний кут', en: 'Steering Angle Sensor: Implausible', need: s => s.v > 30, bad: s => s.sas.ok && Math.abs(steer(s)) > 4, sec: 4, esc: 1, local: 1 },
  { u: '09', c: 'L-LAMP', t: 'Ліва фара MX1: обрив кола', en: 'Left Headlamp: Open Circuit', need: on, bad: s => !!s.f.lamp, sec: .5, bulb: 1, local: 1 },
  ...['01', '02', '03', '08', '09', '15', '16', '17', '42', '44', '52', '5F'].map(x => ({ u: '19', c: UNITS[x].lost, t: `Немає зв’язку з блоком ${x} (${UNITS[x].n})`, en: `Lost Communication: ${UNITS[x].en}`, need: on, bad: s => !alive(s, x), sec: 1 })),
  ...[['01', '03'], ['44', '03'], ['17', '03'], ['17', '42'], ['17', '09'], ['09', '17'], ['09', '42'], ['09', '52'], ['42', '09'], ['52', '09']].map(([u, x]) => ({ u, c: UNITS[x].lost, t: `Немає зв’язку з блоком ${x} (${UNITS[x].n})`, en: `Lost Communication: ${UNITS[x].en}`, need: on, bad: s => !power(s, x) || shorted(s, UNITS[x].bus), sec: 1, self: 1 })),
];
MON.push({ u: '*', c: 'U3003', t: 'Напруга живлення занизька', en: 'Battery Voltage: Below Limit' });
const info = (u, c) => MON.find(m => m.u === u && m.c === c) || MON.find(m => m.c === c) || { t: c, en: '' };
const label = c => ({ 'L-LAMP': 'навч. 01', 'C1-WRONG': 'навч. 02', C0461: 'навч. 03' })[c] || c;
const frame = s => ({ at: s.clock + s.t * 1000, km: Math.round(s.km), v: Math.round(s.v), rpm: Math.round(s.rpm / 10) * 10, T: Math.round(ect(s).calc), V: +volt(s).toFixed(1), amb: s.amb });
function setCode(s, u, c, o = {}) { (s.dtc[u] = s.dtc[u] || {})[c] = { now: 0, conf: 1, n: 1, trip: 0, fr: frame(s), ...o }; }
function monitor(s, dt) {
  for (const m of MON) {
    if (!m.need || m.u !== '19' && !power(s, m.u) || !m.need(s)) continue;
    const k = m.u + m.c, d = s.dtc[m.u]?.[m.c];
    if (m.bad(s)) {
      s.tm[k] = Math.max(0, s.tm[k] || 0) + dt; if (s.tm[k] < m.sec || d?.now && d.trip === s.trip) continue;
      const box = s.dtc[m.u] = s.dtc[m.u] || {};
      if (!d) box[m.c] = { now: 1, conf: (m.trips || 1) < 2 ? 1 : 0, n: 1, trip: s.trip, fr: frame(s) };
      else { if (!d.now || d.trip !== s.trip) d.n++; if (d.trip !== s.trip) d.conf = 1; d.now = 1; d.trip = s.trip; d.last = s.clock + s.t * 1000; }
    } else { s.tm[k] = Math.min(0, s.tm[k] || 0) - dt; if (d?.now && s.tm[k] <= -1.5) d.now = 0; }
  }
}
const codes = (s, u) => Object.entries(s.dtc[u] || {}).map(([c, d]) => ({ c, ...d, m: info(u, c) }));
const allCodes = s => ORDER.filter(u => alive(s, u)).flatMap(u => codes(s, u).map(d => ({ u, ...d })));
function clear(s, u) { for (const x of u ? [u] : ORDER) if (alive(s, x)) { delete s.dtc[x]; for (const k in s.tm) if (k.startsWith(x)) s.tm[k] = 0; } }
function status(s, u) { if (!alive(s, u)) return ['Не відповідає', 'Cannot be reached 1100', 'dead']; return codes(s, u).length ? ['Несправність', 'Malfunction 0010', 'bad'] : ['OK', 'OK 0000', 'ok']; }

// ---------- лампи на приладці
function lamps(s) {
  if (!s.ign) return {}; const has = f => (u => codes(s, u).some(d => d.conf && f(d, d.m))), cl = !shorted(s, 'con');
  if (!cl) return { mil: 1, abs: 1, esc: 1, bat: 1, bulb: 0, fail: 1 };
  const abs = !alive(s, '03') || has((d, m) => m.abs && d.trip === s.trip)('03'), m = missCyl(s);
  return { mil: has((d, m) => m.mil)('01') ? 1 : 0, flash: m ? 1 : 0, abs: abs ? 1 : 0, esc: abs || has((d, m) => m.esc && d.trip === s.trip)('03') ? 1 : 0, bat: s.eng ? (s.f.alt ? 1 : 0) : 1,
    oil: s.eng && oilSeen(s) < .4 || s.f.g10 ? 1 : 0, temp: ect(s).calc > 114 ? 1 : 0, bulb: s.f.lamp ? 1 : 0, air: !alive(s, '15') ? 1 : 0, door: !alive(s, '42') ? 1 : 0 };
}
// ---------- час
function ign(s, x) { if (x && !s.ign) { s.trip++; s.asleep = 0; } s.ign = x ? 1 : 0; if (!x) { s.eng = 0; s.crank = 0; s.rpm = 0; s.v = 0; s.mode = 'idle'; } }
function start(s) { if (!s.ign) ign(s, 1); if (s.eng) return; s.chg = 0; s.crank = 2.2; }
function step(s, dt) {
  s.t += dt; if (s.wiggle > 0) s.wiggle -= dt;
  if (s.crank > 0) { s.rpm = s.f.gnd ? 85 : 230; s.crank -= dt; monitor(s, dt); if (s.crank <= 0) { s.crank = 0; s.rpm = 0; if (crankOk(s) && !s.f.gnd && s.rest > 11) { s.eng = .01; s.mode = 'idle'; } } return; }
  if (s.eng) {
    if (!crankOk(s)) { monitor(s, 1); s.eng = 0; s.rpm = 0; s.v = 0; return; }
    s.eng += dt; const goal = { idle: [s.T < 50 ? 1100 : 780, 0], rev: [2500, 0], d50: [1650, 50], bump: [1450, 38], d90: [2150, 90] }[s.mode];
    s.v += clamp(goal[1] - s.v, -9 * dt, 4 * dt); s.rpm += clamp(goal[0] - s.rpm, -900 * dt, 900 * dt); s.km += s.v * dt / 3600;
    let eq = 90 + (s.v < 5 ? 3 : 0), k = .22; if (s.f.thermo) { eq = s.v > 20 ? 61 : 74; } if (s.f.pump) { eq = 135; k = .45; } s.T += clamp(eq - s.T, -k * dt, k * dt);
    const e = lean(s), want = clamp(e - s.lt, -25, 25); s.st += (want - s.st) * Math.min(1, dt / 2); s.lt = clamp(s.lt + s.st * dt / 60, -25, 25);
    if (s.v > 20) s.sw = 0; if (s.after && s.v > 20) s.after.drive = (s.after.drive || 0) + dt;
  } else { s.rpm = 0; s.v = 0; s.T += clamp(s.amb - s.T, -.01 * dt, .01 * dt); }
  if (s.ign) { monitor(s, dt); if (!s.eng && !s.chg && !s.crank) s.rest = Math.max(10.5, s.rest - dt * .00012); }
}
function run(s, sec, dt = .5) { for (let i = 0; i < sec / dt; i++) step(s, dt); return s; }
function trip(s, sec = 60, mode = 'd50') { ign(s, 1); run(s, 2); start(s); run(s, 6); if (s.eng) { s.mode = mode; run(s, sec); s.mode = 'idle'; run(s, 14); } ign(s, 0); run(s, 1); return s; }
const later = (s, h) => { s.clock += h * 3600e3; return s; };

root.Sim = { UNITS, ORDER, BUSES, WHEEL, BITS09, CODE_BLANK, COD03, MON, make, volt, power, alive, shorted, ect, ectR, wheel, wheelGone, oilBar, oilSeen, missCyl, airTrue, airSeen, steer, sleepA, lamps, codes, allCodes, clear, status, setCode, frame, info, label, ign, start, step, run, trip, later };
})(typeof window === 'undefined' ? globalThis : window);
