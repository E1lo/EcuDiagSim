// Тренажер: стан кейса, сканер, виміри, бали, меню, збереження, наставник. Малює тільки те, що змінилось.
{
const S = Sim, $ = id => document.getElementById(id), KEY = 'diag1', PENS = window.PEN;
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const plain = x => JSON.parse(JSON.stringify(x)), num = (x, d = 1) => x.toFixed(d).replace('.', ',').replace('-', '−'), byId = id => Parts.find(p => p.id === id);
const lsGet = k => { try { return JSON.parse(localStorage.getItem(KEY + k)); } catch { return null; } }, lsSet = (k, v) => { try { localStorage.setItem(KEY + k, JSON.stringify(v)); } catch { } };
const dt = ms => { const d = new Date(ms), p = x => String(x).padStart(2, '0'); return `${p(d.getUTCDate())}.${p(d.getUTCMonth() + 1)}.${d.getUTCFullYear()} ${p(d.getUTCHours())}:${p(d.getUTCMinutes())}`; };
const save = Object.assign({ best: {}, tried: {}, cars: 0, at: 0 }, lsGet('') || {}), hist = new DiagHistory(KEY);
let c = null, s = null, mode = 'проба', pen = [], outer = null, fixed = false, over = false, hinted = 0, free = false, remote = null, stateDoc = null, note = null, linked = false;
const ui = { tab: 'scan', u: null, sub: 'codes', part: null, zone: 'all', busId: 'con', scan: null, code: null, draft: null };
let ring = [], ringKey = '';

// ---------- журнал, бали
const log = t => { hist.step(t, !!outer); lines.unshift([t, 0]); lines.length = Math.min(lines.length, 80); };
let lines = [];
const did = k => { if (!s.done[k]) { s.done[k] = Math.round(s.t) || 1; steps(); left(); } };
function miss(code, text, once = true) {
  if (free || over || once && pen.some(p => p.code === code && !p.free)) return; const f = mode === 'проба' || !!outer;
  if (once && f && pen.some(p => p.code === code)) return;
  pen.push({ code, text, free: f }); hist.miss(code, text, !!outer); lines.unshift([text, f ? 0 : 1]);
  toast(f ? 'У заліку це була б помилка' : `Помилка, −${PENS[code][0]}`, text, 1); mentor.auto(text);
}
let toastT = 0;
function toast(h, t, bad) { const el = $('toast'); el.className = bad ? 'miss' : ''; el.innerHTML = `<b>${esc(h)}</b><p>${esc(t)}</p><button>Зрозуміло</button>`; el.hidden = false; el.querySelector('button').onclick = () => { el.hidden = true; }; clearTimeout(toastT); toastT = setTimeout(() => { el.hidden = true; }, Math.max(9000, 4000 + (h + t).length * 75)); }

// ---------- кроки роботи
const isCode = () => !!c.code, groupDone = g => g.some(k => s.done[k]);
function after() { // що треба зробити після ремонту
  const a = s.after || {};
  if (c.id === 'ground') return [['vfunc', 'Завести машину', a.start]]; if (c.sleepCheck) return [['vfunc', 'Ще раз поміряти струм сну', a.sleep]];
  if (c.id === 'bit') return [['vfunc', 'Перевірити функцію на машині', a.func], ['vscan', 'Контрольний автоскан', a.scan], ['savenew', 'Зберегти новий скан', a.saved]];
  return [['vclear', 'Стерти коди', a.clear], ['vdrive', 'Пробна поїздка', (a.drive || 0) >= 25], ['vscan', 'Контрольний автоскан', a.scan], ...(c.id === 'absnew' ? [['savenew', 'Зберегти новий скан', a.saved]] : [])];
}
function steps() {
  if (!c || free) return []; const L = [{ t: 'Повний автоскан, збережений у файл', d: s.done.scan && s.done.saved }];
  if (c.codes.length) L.push({ t: 'Стоп-кадр потрібного коду', d: frames() });
  if (c.code === '09') L.push({ t: 'Старе кодування в блокноті', d: s.done.backup }); if (c.proof.length) L.push({ t: 'Доказ: виміром чи порівнянням', d: c.proof.every(groupDone) });
  L.push({ t: c.fix[0] === 'none' ? 'Рішення: що ремонтувати' : isCode() ? 'Правильний запис у блок' : 'Ремонт причини', d: fixed }, { t: 'Перевірка після роботи', d: fixed && after().every(x => x[2]) });
  if (!outer) hist.goals(L); return L;
}
const frames = () => c.codes.filter(k => s.done['frz.' + k]).length >= (c.needFrames || 1);

// ---------- завантаження й збереження
function load(k, m, o = {}) {
  if (outer) outer = null; c = k; free = k.id === 'free'; mode = free ? 'проба' : m; s = o.s || k.prep(); pen = o.pen || []; fixed = !!o.fixed; over = !!o.over; hinted = o.hinted || 0; lines = o.lines || []; ring = [];
  Object.assign(ui, { tab: 'scan', u: null, sub: 'codes', part: null, scan: null, code: null, draft: null, busId: 'con' }, o.ui || {});
  if (!o.s || !hist.resume(o.att)) hist.open(k, mode, free ? 'Полігон' : CHN(k)); if (!free) save.tried[k.id] = 1; save.last = k.id; mentor.clear(); $('toast').hidden = true; draw(); zone(ui.zone); if (!o.s) keep();
}
const CHN = k => k.ch === 6 ? 'Зміна' : `${k.ch + 1}. ${Chapters[k.ch]}`;
const FREE = { id: 'free', t: 'Полігон', car: 'Octavia A8. Ламай що хочеш, оцінок немає', story: 'Увімкни поломку в списку нижче і стеж за ланцюжком: що бачить датчик, який код пише блок, яка лампа загоряється, хто ще скаржиться.', codes: [], proof: [], fix: [''], prep: () => S.make({ ign: 1 }) };
const caseOf = x => x.id === 'free' ? FREE : x.id === 'shift' ? shiftCase(x.seed) : Cases.find(k => k.id === x.id);
let keepT = 0;
function keep() { if (!keepT) keepT = setTimeout(keepNow, 1500); }
function keepNow() { clearTimeout(keepT); keepT = 0; if (!c || outer) return; save.at = Date.now(); const x = { at: save.at, id: c.id, seed: c.seed, title: c.t, mode, s, pen, fixed, over, hinted, lines: lines.slice(0, 40), ui: { ...ui, draft: null }, att: hist.cur && hist.cur.id }; app.saved = x; lsSet('-state', x); lsSet('', save); if (stateDoc) stateDoc(x); if (remote) remote(); }
addEventListener('pagehide', keepNow); addEventListener('visibilitychange', () => { if (document.hidden) keepNow(); });
function resume(x) { const k = x && caseOf(x); if (!k || !x.s) return false; load(k, x.mode, plain(x)); return true; }

// ---------- проба всередині заліку
function pause() {
  if (outer) { const o = outer; outer = null; s = o.s; pen = o.pen; fixed = o.fixed; ui.scan = o.scan; log('Повернувся до заліку'); toast('Залік іде далі', 'Машина знову така, якою була до проби.'); }
  else { log('Поставив залік на паузу: проба'); outer = { s: plain(s), pen: plain(pen), fixed, scan: ui.scan }; toast('Пауза: проба', 'Роби що хочеш, це не помилки. Потім повернись, і машина стане такою, як була.'); }
  ring = []; draw();
}

// ---------- дії
const act = {
  charger() { s.chg = s.chg ? 0 : 1; if (s.eng) { s.chg = 0; return toast('Мотор працює', 'Зарядний під’єднують на заглушеній.'); } log(s.chg ? 'Під’єднав зарядний' : 'Зняв зарядний'); draw(); },
  ign() { const x = !s.ign; S.ign(s, x); log(x ? 'Увімкнув запалювання' : 'Вимкнув запалювання'); draw(); },
  start() { if (s.eng) { S.ign(s, 0); log('Заглушив'); return draw(); } guard(); const plugged = s.chg; S.start(s); log(plugged ? 'Зняв зарядний і крутить стартером' : 'Крутить стартером'); draw(); },
  mode(m) { if (!s.eng) return toast('Мотор не працює', 'Спершу заведи.'); if (s.sw && m[0] !== 'r' && m !== 'idle') s.sw = 0; s.mode = m; log({ idle: 'Холості', rev: 'Тримає 2500 об/хв', d50: 'Їде 50 км/год', bump: 'Їде по ямах', d90: 'Їде 90 км/год' }[m]); draw(); },
  drive() { // перемотана поїздка: місто, ями, траса
    guard(); if (!s.eng) { S.start(s); S.run(s, 5); } if (!s.eng) { log('Пробна поїздка: не завелась'); toast('Не завелась', 'Поїздки не вийшло. Причина ще на місці.'); return draw(); }
    s.sw = 0; let stop = ''; for (const [m, n] of [['idle', 15], ['d50', 60], ['bump', 60], ['d90', 90], ['idle', 20]]) { s.mode = m; for (let i = 0; i < n * 2 && !stop; i++) { S.step(s, .5); if (s.T > 119) stop = 'hot'; } }
    s.mode = 'idle'; if (stop) { miss('hot', 'Поїхав на машині, яка перегрівається'); S.ign(s, 0); log('Пробна поїздка перервана: перегрів'); toast('Довелось зупинитись', 'Рідина понад 119 °C. Заглушив мотор.'); }
    else { const L = lampNames(); log('Пробна поїздка: місто, ями, траса. ' + (L.length ? 'Горить: ' + L.join(', ') : 'Лампи не горять')); toast('Поїздка завершена', L.length ? 'Горить: ' + L.join(', ') : 'Лампи не горять. Повертаємось у бокс.'); } draw();
  },
  lock() { S.ign(s, 0); s.asleep = 1; S.later(s, 2); s.T = Math.max(s.amb, s.T - 60); log('Закрив машину й почекав дві години'); toast('Минуло дві години', 'Машина закрита, блоки заснули. Будь-яка дія зі сканером або запалюванням їх розбудить.'); draw(); },
  wheel() { s.sw = s.sw ? 0 : 0; log('Поставив кермо прямо'); draw(); },
  scan() { if (!s.ign) return toast('Сканер не бачить блоків', 'Увімкни запалювання.'); if (!s.chg && !s.eng && !c.sleepCheck) miss('charger', 'Сканував без зарядного: запалювання ввімкнене довго, напруга падає'); wake(); did('scan'); s.done.saved = 0; ui.scan = snap(); ui.u = null;
    if (s.after) { const clean = !S.allCodes(s).length && ui.scan.every(x => x.st[2] !== 'dead'); s.after.saved = 0; s.after.scan = clean; } log('Автоскан: ' + (ui.scan.filter(x => x.st[2] !== 'ok').map(x => x.u + ' ' + x.st[0].toLowerCase()).join(', ') || 'усі блоки OK')); draw(); },
  save() { const n = `скан-${s.files.length + 1}.txt`; s.files.push({ n, t: ui.scan.map(x => `${x.u}-${S.UNITS[x.u].en} -- ${x.st[1]}${x.cod ? '   Coding: ' + x.cod : ''}${x.codes.map(d => `\n   ${S.label(d.c)} ${d.m.t} (${d.now ? 'постійний' : 'спорадичний'}, ${d.n})`).join('')}`).join('\n') }); did('saved'); if (s.after && s.after.scan) s.after.saved = 1; log('Зберіг скан у файл'); draw(); },
  unit(u) { if (!S.alive(s, u)) { log(`Блок ${u} не відповідає`); did('dead.' + u); } ui.u = u; ui.sub = 'codes'; ui.code = null; ui.draft = null; ui.tab = 'scan'; draw(); },
  frame(k) { const [u, code] = [k.slice(0, 2), k.slice(2)]; ui.code = ui.code === k ? null : k; if (ui.code) { did('frz.' + k); const d = s.dtc[u] && s.dtc[u][code]; if (d && c.fix) { const f = s.f.miss; if (f && S.missCyl(s) && S.missCyl(s) !== f.c && code === 'P030' + S.missCyl(s)) did('moved'); } log(`Стоп-кадр ${S.label(code)} у блоці ${u}`); } draw(); },
  sub(x) { ui.sub = x; ring = []; if (x === 'live') log(`Живі дані блока ${ui.u}`); draw(); },
  clear(u) { if (!s.ign) return toast('Немає зв’язку', 'Увімкни запалювання.'); const had = S.allCodes(s).length; if (!s.done.saved && had && !s.after) miss('nosave', 'Стер коди без збереженого скану'); if (!fixed && had) miss('clear', 'Стер коди до того, як знайшов причину'); S.clear(s, u); log(u ? `Стер коди в блоці ${u}` : 'Стер коди в усіх блоках'); if (s.after) { s.after.clear = 1; s.after.drive = 0; s.after.scan = 0; } ui.code = null; draw(); },
  test(pid, tid) { const p = byId(pid), t = p.tests.find(t => t.id === tid), n = t.need; if (n === 'ign' && !s.ign) return toast('Потрібне запалювання', 'Цей вимір роблять з увімкненим запалюванням.'); if (n === 'eng' && !s.eng) return toast('Потрібен заведений мотор', 'Заведи й повтори.');
    if (n === 'off' && (s.eng || s.crank)) return toast('Спершу заглуши', 'На заведеному моторі цього не роблять.');
    if (n === 'crank') { if (s.eng) return toast('Спершу заглуши', 'Для прокрутки мотор має стояти.'); guard(); if (!s.ign) S.ign(s, 1); s.chg = 0; s.crank = 2; S.step(s, .5); }
    if (pid === 'g10' && tid === 'mech') guard();
    const name = typeof t.n === 'function' ? t.n(s) : t.n, r = t.run(s); if (n === 'crank') { S.run(s, 3); if (s.eng) S.ign(s, 0); }
    if (pid === 'bat' && tid === 'rest') did(s.eng ? 'bat.eng' : s.chg || s.ign ? 'bat.x' : 'bat.rest'); else if (pid === 'bat' && tid === 'clamp') { if (s.asleep && !s.chg) { did('sleep.clamp'); if (s.after) s.after.sleep = 1; } } else if (pid === 'sc' && tid === 'mv') { if (s.asleep) did('sleep.mv'); } else did(pid + '.' + tid);
    (s.res = s.res || []).unshift([pid, name, r[0], r[1] || '']); s.res.length = Math.min(s.res.length, 40); log(`${p.code || p.n}: ${name}: ${r[0]}`); draw(); },
  fix(pid, fid) { const p = byId(pid), f = p.fixes.find(f => f.id === fid); if (free) { f.ok(s) ? f.fix(s) : 0; log(f.n); return draw(); } if (fixed) return toast('Причину вже усунено', 'Тепер перевір роботу.'); S.ign(s, 0);
    if (!s.done.scan) miss('noscan', 'Почав ремонт без повного автоскану'); if (fid === 'big') { miss('fusebig', 'Поставив завеликий запобіжник: тепер горітиме дріт, а не він', false); return draw(); }
    if (!f.ok(s)) { miss('good', `Зайвий ремонт «${f.n}»: там усе було справне, скарга лишилась`, false); return draw(); }
    if (!c.proof.every(groupDone)) miss('guess', 'Ремонт правильний, але без доказу: ти вгадав'); f.fix(s); done(f.n); },
  none() { if (fixed) return; if (c.fix[0] !== 'none') return miss('good', 'Вирішив, що ремонт не потрібен, а причина ще в машині', false), draw(); if (!s.done.scan) miss('noscan', 'Прийняв рішення без повного автоскану'); if (!c.proof.every(groupDone)) miss('guess', 'Рішення правильне, але без доказу: живлення ти не перевірив'); done('Рішення: міняти нічого не треба'); },
  unplug(u) { s.unplug[u] = s.unplug[u] ? 0 : 1; if (s.f.short && s.unplug[s.f.short.u]) did('bus.unplug.' + u); log((s.unplug[u] ? 'Від’єднав блок ' : 'Під’єднав назад блок ') + u); draw(); },
  busm(k) { did(`bus.${k}.${ui.busId}`); s.done['v' + k + ui.busId] = 1; log(`${S.BUSES[ui.busId]}: ${k === 'ohm' ? 'опір H–L ' + ohmTxt() : 'осцилограма'}`); draw(); },
  file(i) { ui.file = ui.file === i ? null : i; did('files'); if (ui.file !== null) log('Відкрив файл ' + s.files[i].n); draw(); },
  // кодування
  backup() { did('backup'); s.done['bak' + ui.u] = s.cod[ui.u]; log(`Скопіював кодування блока ${ui.u} у блокнот`); draw(); },
  sfd() { s.sfd = s.t + 5400; log('Розблокував SFD онлайн'); toast('SFD відкрито на 90 хвилин', 'ODIS отримав дозвіл із сервера. Тепер блок прийме запис.'); draw(); },
  bit(b, i) { const a = bytes(ui.draft || s.cod['09']); a[b] ^= 1 << i; ui.draft = hex(a); draw(); },
  draft(x) { ui.draft = x; draw(); },
  exit() { ui.draft = null; log('Закрив помічника без запису (Exit)'); toast('Закрито без запису', 'Exit нічого не надсилає в блок.'); draw(); },
  write() { const u = ui.u, x = ui.draft; if (!x || x === s.cod[u]) return toast('Нічого не змінено', 'Новий рядок такий самий, як старий.'); if (u === '09' && !(s.sfd > s.t)) { log('Запис відхилено: SFD'); return toast('Блок відхилив запис', 'SFD закритий. Читати можна, писати лише після онлайн-розблокування.'); }
    if (!s.chg) miss('chargerw', 'Писав у блок без зарядного на АКБ'); if (s.cod[u] !== S.CODE_BLANK && !s.done['bak' + u]) miss('backup', 'Записав нове кодування, не скопіювавши старого'); if (!s.done.scan) miss('noscan', 'Почав писати в блок без повного автоскану');
    s.cod[u] = x; ui.draft = null; log(`Записав у блок ${u}: ${x} (Do It!)`); const T = c.target, good = T && T.u === u && x === want(); if (T && !good && x !== s.done['bak' + u]) miss('wrongbit', T.str ? 'Записав рядок, який не від цієї машини' : 'Записав зайве: змінити треба було один біт', false); else if (!free) toast('Записано', 'Блок підтвердив новий рядок.'); coded(); draw(); },
  func() { const ok = (parseInt(s.cod['09'].slice(4, 6), 16) >> 2) & 1; log('Перевірив задні ліхтарі разом із денними вогнями: ' + (ok ? 'світять' : 'не світять')); toast(ok ? 'Задні ліхтарі світять' : 'Ззаду темно', ok ? 'Функція працює на машині.' : 'Змін поки не видно.'); if (s.after && ok) s.after.func = 1; draw(); },
  sas() { if (!s.ign || s.v > 0) return toast('Умови не виконані', 'Машина стоїть, запалювання ввімкнене.'); if (!s.chg && !s.eng) miss('chargerw', 'Робив базове налаштування без зарядного'); if (Math.abs(s.sw) > 3) miss('crooked', 'Базове налаштування з повернутим кермом', false); s.sas = { ok: 1, off: s.sw }; log(`Базове налаштування кута керма при ${Math.round(s.sw)}°`); toast('Налаштування завершено', 'Блок запам’ятав нинішнє положення як пряме.'); coded(); draw(); },
  // кінець
  hint() { if (hinted >= c.hint.length) return; if (!hinted && !free) miss('hint', 'Узяв підказку'); toast('Підказка', c.hint[hinted++]); steps(); log('Підказка ' + hinted); draw(); },
  give() { if (!fixed) return toast('Ще рано', 'Скарга клієнта не вирішена. Знайди причину й усунь її.'); if (outer) return toast('Зараз пауза', 'Повернись до заліку, щоб здати машину.'); if (c.codes.length && !frames()) miss('frame', 'Не відкрив стоп-кадр головного коду'); for (const [k, t, ok] of after()) if (!ok) miss(k, 'Віддав машину, пропустивши: ' + t.toLowerCase()); c.quiz ? quiz() : result(); },
};
const bytes = h => h.match(/../g).map(x => parseInt(x, 16)), hex = a => a.map(x => x.toString(16).toUpperCase().padStart(2, '0')).join('');
const want = () => { const T = c.target; if (T.str) return T.str; const a = bytes(c.prep().cod['09']); for (const [b, i, v] of T.bits) a[b] = v ? a[b] | 1 << i : a[b] & ~(1 << i); return hex(a); };
function coded() { if (free || fixed) return; const okC = !c.target || s.cod[c.target.u] === want(), okS = !c.sas || s.sas.ok && Math.abs(s.sas.off) <= 3; if (!okC || !okS) return; if (c.proof.length && !c.proof.every(groupDone)) miss('guess', c.sas && !c.target ? 'Не подивився кут керма в живих даних' : 'Не відкрив файли, щоб звірити рядок'); done('Запис у блок правильний'); }
function done(t) { fixed = true; s.after = {}; log(t); toast(c.fix[0] === 'none' ? 'Правильне рішення' : 'Причину усунено', 'Робота ще не закінчена. Доведи, що машина справна, і віддай клієнту.'); draw(); keepNow(); }
const wake = () => { s.asleep = 0; };
function guard() { if (c.oilSafe && !s.done['g10.level'] && !fixed) miss('oilrun', 'Завів мотор з червоною маслянкою, не перевіривши рівень оливи'); }
const snap = () => S.ORDER.map(u => ({ u, st: S.status(s, u), codes: S.alive(s, u) ? plain(S.codes(s, u)) : [], cod: S.alive(s, u) ? s.cod[u] || '' : '' }));

// ---------- кінець кейса
function quiz() { const [q, a, ok] = c.quiz, idx = a.map((_, i) => i).sort((x, y) => (x * 7 + c.id.length * 3) % 5 - (y * 7 + c.id.length * 3) % 5); dlg(`<h2>Останнє питання</h2><p>${esc(q)}</p><div class="list">${idx.map(i => `<button data-q="${i}">${esc(a[i])}</button>`).join('')}</div>`); $('dlg').querySelectorAll('[data-q]').forEach(b => { b.onclick = () => { const good = +b.dataset.q === ok; log(`Питання: ${q} Відповідь: ${a[+b.dataset.q]}`); if (!good) miss('quiz', `Питання: відповів «${a[+b.dataset.q]}», правильно «${a[ok]}»`); result(); }; }); }
const score = () => Math.max(0, 100 - pen.filter(p => !p.free).reduce((x, p) => x + PENS[p.code][0], 0));
function result() {
  const exam = mode === 'залік', sc = score(); steps(); hist.finish(sc); over = true; S.ign(s, 0); $('toast').hidden = true;
  if (exam) { save.best[c.id] = Math.max(save.best[c.id] || 0, sc); if (c.id === 'shift') save.cars++; } mentor.finish(sc); keepNow(); draw();
  const next = Cases[Cases.indexOf(c) + 1], P = pen;
  dlg(`<h2>${exam ? 'Залік: ' : 'Проба: '}${esc(c.t)}</h2>${exam ? `<div class="big">${sc}</div>` : ''}<p>${exam ? sc >= 90 ? 'Чиста робота.' : sc >= 70 ? 'Машину полагоджено, але порядок ще хитається.' : 'Машина їде, та на СТО такий ремонт коштував би дорого. Прочитай розбір і повтори.' : 'Проба не оцінюється. Коли все ясно, здай цю машину на залік.'}</p>
${P.length ? `<h3>${exam ? 'Де втратив бали' : 'За що зняли б бали'}</h3><ul class="pen">${P.map(p => `<li><b>${p.free && exam ? 'проба' : '−' + PENS[p.code][0]}</b><span>${esc(p.text)}</span></li>`).join('')}</ul>` : ''}<h3>Розбір</h3><p>${esc(c.why)}</p><p data-mentor></p>
<div class="row">${exam && sc >= 90 || !exam ? '' : '<button class="go" data-r="залік">Повторити залік</button>'}${exam ? '' : '<button class="go" data-r="залік">Здати на залік</button>'}${c.id === 'shift' ? '<button data-r="next">Наступна машина</button>' : next ? '<button data-r="nextc">Далі: ' + esc(next.t) + '</button>' : ''}<button data-r="menu">Меню</button></div>`);
  mentor.show(); $('dlg').querySelectorAll('[data-r]').forEach(b => { b.onclick = () => { const r = b.dataset.r; closeDlg(); r === 'menu' ? menu() : r === 'next' ? load(shiftCase(seed()), mode) : r === 'nextc' ? load(next, 'проба') : load(c, r); }; });
}
const seed = () => Math.floor(Math.random() * 1e9);

// ---------- вікна
function dlg(h) { const d = $('dlg'); d.firstElementChild.innerHTML = h; d.hidden = false; d.scrollTop = 0; $('app').inert = true; const b = d.querySelector('button'); if (b) b.focus({ preventScroll: true }); }
function closeDlg() { $('dlg').hidden = true; $('app').inert = false; menuOpen = false; }
let menuOpen = false;
function menu() {
  const x = app.saved; menuOpen = true;
  const row = k => `<button data-c="${k.id}"><span>${esc(k.t)}</span><small>${save.best[k.id] != null ? save.best[k.id] + ' зі 100' : save.tried[k.id] ? 'пробував' : ''}</small></button>`;
  dlg(`<h2>Тренажер діагностики</h2><p>Машина приїжджає зі скаргою. Знайди причину, доведи її виміром, полагодь і перевір.</p>
${note && note.text ? `<div class="card"><h3>Порада від наставника</h3><p>${esc(note.text)}</p>${note.levels.map(caseById).filter(Boolean).map(k => `<button data-c="${k.id}">${esc(k.t)}</button>`).join(' ')}</div>` : ''}
<div class="row">${x && !x.over ? `<button class="go" data-m="cont">Продовжити: ${esc(x.title)} (${esc(x.mode)})</button>` : ''}<button ${x && !x.over ? '' : 'class="go"'} data-m="shift">Зміна на СТО: випадкова машина</button><button data-m="free">Полігон: ламай і дивись</button></div>
<div class="chs">${Chapters.map((h, i) => `<section><h3>${i + 1}. ${esc(h)}</h3><div class="list">${Cases.filter(k => k.ch === i).map(row).join('')}</div></section>`).join('')}</div>
<footer>Проба: вчишся вільно, промахи не рахуються. Залік: сто балів, помилки знімають бали й потрапляють в історію. ${linked ? 'Прогрес зберігається в базі.' : 'Прогрес зберігається в цьому браузері.'}<br>Машина, цифри й частина кодів навчальні. Для справжньої бери схему за VIN. Логіка датчиків і уроків за <a href="https://github.com/Alexxfromgit/EcuDiagSim">EcuDiagSim</a> (MIT, Alexander Rubtsov).</footer>`);
  menuOpen = true; const D = $('dlg'); D.querySelectorAll('[data-c]').forEach(b => { b.onclick = () => pickMode(caseById(b.dataset.c)); }); D.querySelectorAll('[data-m]').forEach(b => { b.onclick = () => { const m = b.dataset.m; closeDlg(); if (m === 'cont') { if (!(c && !app.stale)) resume(app.saved); app.stale = false; draw(); } else if (m === 'free') load(FREE, 'проба'); else pickMode(shiftCase(seed())); }; });
}
const caseById = id => Cases.find(k => k.id === id);
function pickMode(k) { closeDlg(); dlg(`<h2>${esc(k.t)}</h2><p><small>${esc(k.car)}</small></p><p>${esc(k.story)}</p><div class="row"><button class="go" data-r="проба">Проба: розібратись</button><button data-r="залік">Залік: на оцінку</button><button data-r="">Назад</button></div>`); $('dlg').querySelectorAll('[data-r]').forEach(b => { b.onclick = () => { closeDlg(); b.dataset.r ? load(k, b.dataset.r) : menu(); }; }); }
function ref() { dlg(`<div class="row"><h2 style="margin-right:auto">Довідник</h2><button data-x>Закрити</button></div><h3>Порядок роботи</h3><ol>${REF.order.map(x => `<li>${esc(x)}</li>`).join('')}</ol><div class="chs"><section><h3>Норми</h3><dl>${REF.norms.map(([a, b]) => `<dt>${esc(a)}</dt><dd>${esc(b)}</dd>`).join('')}</dl></section><section><h3>Слова</h3>${REF.words.map(([a, e, t]) => `<p><b>${esc(a)}</b> <small lang="en">${esc(e)}</small><br>${esc(t)}</p>`).join('')}</section></div>`); $('dlg').querySelector('[data-x]').onclick = closeDlg; }
function history() {
  const W = hist.summary().weakTopics, D = t => new Date(t).toLocaleString('uk-UA', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  dlg(`<div class="row"><h2 style="margin-right:auto">Історія й помилки</h2><button data-x>Закрити</button></div><p>${linked ? hist.err ? 'База зараз недоступна. Історія збережена в браузері й відправиться пізніше.' : 'Історія пишеться в базу за кілька секунд після дії. Звідти її може читати наставник.' : 'База не під’єднана. Скопіюй звіт і встав наставнику в чат.'}</p><button class="go" data-copy>Скопіювати звіт для наставника</button>
<h3>Де найчастіше помилка</h3>${W.length ? `<ul class="pen">${W.map(w => `<li><b>${w.count}</b><span>${esc(w.topic)}<br><small>${esc(w.levels.join('; '))}</small></span></li>`).join('')}</ul>` : '<p>У заліках помилок ще немає.</p>'}<h3>Спроби</h3>${hist.list.slice(0, 25).map(a => `<details class="card"><summary>${esc(a.title)} · ${esc(a.mode)}${a.score != null ? ' · ' + (+a.score) : ' · ' + esc(a.status)} · ${esc(D(a.start))}</summary>${a.mistakes.map(m => `<p><b>${esc(m.what)}</b></p>`).join('')}<p>${esc(a.steps.map(x => x.what).join(' → '))}</p></details>`).join('') || '<p>Ще порожньо.</p>'}`);
  $('dlg').querySelector('[data-x]').onclick = closeDlg; $('dlg').querySelector('[data-copy]').onclick = async e => { const t = hist.report(); try { await navigator.clipboard.writeText(t); e.target.textContent = 'Скопійовано'; } catch { const a = document.createElement('textarea'); a.value = t; a.style.cssText = 'width:100%;height:200px'; e.target.after(a); a.select(); e.target.textContent = 'Виділено, натисни Cmd+C'; } };
}

// ---------- малювання
const B = (a, t, o = '') => `<button data-a="${a}" ${o}>${t}</button>`;
function draw() { if (!c) return; keep(); $('mTry').setAttribute('aria-pressed', mode === 'проба' || !!outer); $('mExam').setAttribute('aria-pressed', mode === 'залік' && !outer); $('mExam').hidden = free; left(); drive(); pane(); marks(); tick2(); }
const FAULTS = [['Обрив датчика температури G62', { g62: { k: 'open', at: 'wire' } }], ['Замикання G62 на масу', { g62: { k: 'low', at: 'sensor' } }], ['Обрив датчика колеса G47', { wss: { w: 'FL', k: 'open', at: 'wire' } }], ['Контакт G44 пропадає на ямах', { wss: { w: 'RR', k: 'int', at: 'plug' } }], ['Згорів запобіжник ABS', { fuse03: 1 }], ['Замкнуло CAN комфорту біля 52', { short: { u: '52' } }], ['Замкнуло ходовий CAN біля 44', { short: { u: '44' } }], ['Обрив маси у дверях водія', { door42: 1 }], ['Немає сигналу G28', { g28: { at: 'sensor' } }], ['Пропуски в циліндрі 3', { miss: { c: 3, at: 'coil' } }], ['Тріщина впускного патрубка', { vac: 1 }], ['Брудний витратомір', { maf: 1 }], ['Мертвий насос рідини', { pump: 1 }], ['Обрив LIN генератора', { alt: { at: 'lin' } }], ['Обрив датчика тиску оливи', { g10: { at: 'wire' } }], ['Мертвий насос оливи', { oilpump: 1 }], ['Поганий контакт маси мотора', { gnd: 1 }]];
const faultOn = f => Object.keys(f).every(k => JSON.stringify(s.f[k]) === JSON.stringify(f[k]));
const LAMP = [['mil', 'CHECK', 'y'], ['abs', 'ABS', 'y'], ['esc', 'ESC', 'y'], ['bat', 'АКБ', 'r'], ['oil', 'ОЛИВА', 'r'], ['temp', 'ПЕРЕГРІВ', 'r'], ['bulb', 'СВІТЛО', 'y'], ['air', 'AIRBAG', 'y'], ['door', 'ДВЕРІ', 'y']];
const lampNames = () => { const L = S.lamps(s); return LAMP.filter(l => L[l[0]]).map(l => l[1]); };
function chain() {
  const L = S.allCodes(s), f = Object.keys(s.f); if (!f.length) return '<p>Поломок немає. Увімкни одну зі списку.</p>'; const see = { g62: () => `Блок 01 бачить ${num(S.ect(s).V, 2)} В, тобто ${Math.round(S.ect(s).raw)} °C, і рахує з ${Math.round(S.ect(s).calc)} °C`, wss: () => 'Блок 03 не отримує імпульсів від колеса', fuse03: () => 'Блок 03 без живлення, решта його не чує', short: () => 'На цій шині ніхто не може говорити', door42: () => 'Блок 42 має плюс, але не має маси', g28: () => 'Блок 01 думає, що мотор стоїть', miss: () => 'Колінвал сповільнюється на одному циліндрі', vac: () => 'Кисню більше, ніж порахував витратомір', maf: () => 'Витратомір показує третину менше', pump: () => 'Рідина не рухається, мотор гріється', alt: () => 'Генератор не чує наказу заряджати', g10: () => 'На вході блока 0 В, менше за можливий мінімум', oilpump: () => 'Тиску немає насправді', gnd: () => 'Струм стартера губиться на контакті. Блоки цього не бачать' };
  return `<ol>${f.map(k => `<li>${esc(see[k] ? see[k]() : k)}</li>`).join('')}<li>${L.length ? 'Коди: ' + L.map(d => esc(d.u + ' ' + S.label(d.c))).join(', ') : 'Кодів поки немає. Може, треба завести або поїхати'}</li><li>${lampNames().length ? 'Лампи: ' + lampNames().join(', ') : 'Лампи не горять'}</li></ol>`;
}
function left() {
  if (!c) return; const L = steps(), exam = mode === 'залік' && !outer;
  $('left').innerHTML = `<h2>${esc(c.t)}</h2><small>${esc(c.car)}</small><p>${esc(c.story)}</p>${free ? `<h3>Ланцюжок</h3><div id="chain">${chain()}</div><h3>Поломки</h3><div class="list">${FAULTS.map(([n, f], i) => `<button style="display:block" data-f="${i}" aria-pressed="${faultOn(f)}">${n}</button>`).join('')}</div>` : `
<h3>${exam ? 'Що вже зроблено' : 'Порядок роботи'}</h3><ol class="g">${L.filter(g => !exam || g.d).map(g => `<li class="${g.d ? 'd' : ''}">${esc(g.t)}</li>`).join('')}</ol>${exam && L.some(g => !g.d) ? '<small>Порядок на заліку тримаєш сам. Зроблені кроки з’являються тут.</small>' : ''}
<div class="list" style="margin-top:14px">${over ? '<button class="go" style="display:block" data-a="again">Почати цю машину знову</button>' : B('give', 'Віддати машину клієнту', 'class="go" style="display:block"') + (mode === 'залік' ? B('pause', outer ? 'Повернутись до заліку' : 'Пауза: спробувати без оцінки', 'style="display:block"') : '') + B('hint', hinted >= c.hint.length ? 'Підказок більше немає' : hinted ? 'Друга підказка' : exam ? 'Підказка (−10)' : 'Підказка', `style="display:block" ${hinted >= c.hint.length ? 'disabled' : ''}`) + B('none', 'Рішення: ремонт не потрібен', 'style="display:block"')}</div>${hinted ? `<div class="card">${c.hint.slice(0, hinted).map(h => `<p>${esc(h)}</p>`).join('')}</div>` : ''}`}<div id="mentor" hidden></div>`; mentor.draw();
}
function drive() {
  const m = (k, t) => B('mode', t, `data-v="${k}" aria-pressed="${!!s.eng && s.mode === k}"`);
  $('drive').innerHTML = B('ign', 'Запалювання', `aria-pressed="${!!s.ign}"`) + B('start', s.eng ? 'Заглушити' : 'Завести', `aria-pressed="${!!s.eng}"`) + (s.eng ? m('idle', 'Холості') + m('rev', '2500 об/хв') + m('d50', '50 км/год') + m('bump', 'По ямах') + m('d90', '90 км/год') : B('charger', 'Зарядний', `aria-pressed="${!!s.chg}"`) + B('lock', 'Закрити й чекати 2 год') + (s.sw ? B('wheel', `Кермо ${num(s.sw, 0)}°: вирівняти`) : '')) + B('drive', 'Пробна поїздка');
}
const LIVE = {
  '01': [['Оберти', 'Engine speed', () => Math.round(crankSeen()) + ' об/хв'], ['Температура з датчика', 'Coolant temp., raw', () => num(S.ect(s).raw, 0) + ' °C'], ['Напруга на вході G62', 'G62 voltage', () => num(S.ect(s).V, 2) + ' В'], ['Температура для розрахунків', 'Coolant temp., calculated', () => num(S.ect(s).calc, 0) + ' °C'], ['Повітря', 'Air mass', () => num(S.airSeen(s)) + ' г/с'], ['Повітря за моделлю', 'Air mass, calculated', () => num(S.airTrue(s)) + ' г/с'], ['Коротка корекція', 'Short term fuel trim', () => num(s.eng ? s.st : 0) + ' %'], ['Довга корекція', 'Long term fuel trim', () => num(s.lt) + ' %'], ['Пропуски, циліндри 1–4', 'Misfire counter', () => [1, 2, 3, 4].map(n => S.missCyl(s) === n ? 80 + Math.round(s.t % 20) : 0).join(' · ')], ['Тиск оливи', 'Oil pressure', () => num(S.oilSeen(s)) + ' бар'], ['Напруга бортмережі', 'Terminal 30', () => num(S.volt(s)) + ' В']],
  '03': [...['FL', 'FR', 'RL', 'RR'].map(w => [`Колесо ${{ FL: 'переднє ліве', FR: 'переднє праве', RL: 'заднє ліве', RR: 'заднє праве' }[w]} (${S.WHEEL[w][1]})`, 'Wheel speed', () => Math.round(S.wheel(s, w)) + ' км/год']), ['Кут керма', 'Steering angle', () => num(S.steer(s), 0) + '°'], ['Базове налаштування кута', 'Basic setting', () => s.sas.ok ? 'виконано' : 'немає'], ['Живлення блока', 'Terminal 30', () => num(S.volt(s)) + ' В']],
  '09': [['Напруга', 'Terminal 30', () => num(S.volt(s)) + ' В'], ['Клема 15', 'Terminal 15', () => s.ign ? 'увімкнена' : 'вимкнена'], ['Ліва фара', 'Headlamp, left', () => s.f.lamp ? 'коло розірване' : 'OK'], ['Права фара', 'Headlamp, right', () => 'OK']],
  '17': [['Швидкість від ABS', 'Vehicle speed', () => S.alive(s, '03') ? Math.round(s.v) + ' км/год' : 'немає даних'], ['Пробіг', 'Mileage', () => Math.round(s.km) + ' км']],
  '19': S.ORDER.filter(u => u !== '19').map(u => [`${u} ${S.UNITS[u].n}`, S.BUSES[S.UNITS[u].bus], () => S.alive(s, u) ? '1 (на зв’язку)' : '0 (немає)']),
};
const crankSeen = () => s.f.g28 ? 0 : s.rpm, liveOf = u => LIVE[u] || [['Напруга живлення', 'Terminal 30', () => num(S.volt(s)) + ' В'], ['Стан', 'Status', () => 'працює']];
const GR = { '03': [['G47', '#ffd21f', () => S.wheel(s, 'FL')], ['G45', '#7ee787', () => S.wheel(s, 'FR')], ['G46', '#74b4ec', () => S.wheel(s, 'RL')], ['G44', '#ff8fc4', () => S.wheel(s, 'RR')]], '01': [['коротка корекція', '#ffd21f', () => s.eng ? s.st : 0], ['довга корекція', '#7ee787', () => s.lt]] };
function codeCard(u, d) {
  const k = u + d.c, o = ui.code === k, st = d.now ? 'постійний (Static)' : 'спорадичний (Intermittent)', f = d.fr;
  return `<button class="code" data-a="frame" data-v="${k}" aria-expanded="${o}"><b>${S.label(d.c)}</b> ${st}${d.conf ? '' : ', не підтверджений'}<span>${esc(d.m.t)}</span><small lang="en">${esc(d.m.en)}</small></button>${o ? `<div class="card"><h3>Стоп-кадр <small lang="en">Freeze Frame</small></h3><dl><dt>Дата</dt><dd>${dt(f.at)}</dd><dt>Пробіг</dt><dd>${Math.round(f.km)} км</dd><dt>Частота (Fault Frequency)</dt><dd>${d.n}</dd><dt>Швидкість</dt><dd>${f.v} км/год</dd><dt>Оберти</dt><dd>${f.rpm} об/хв</dd><dt>Рідина</dt><dd>${num(f.T, 0)} °C</dd><dt>Надворі</dt><dd>${num(f.amb, 0)} °C</dd><dt>Напруга</dt><dd>${num(f.V)} В</dd></dl><small>Зараз на машині: ${dt(s.clock + s.t * 1000)}, ${Math.round(s.km)} км</small></div>` : ''}`;
}
function scanPane() {
  const u = ui.u; if (!u) { const R = ui.scan; return `<div class="row">${B('scan', 'Автоскан<span class="en" style="color:inherit" lang="en">Auto-Scan</span>', 'class="go"')}${R ? B('save', s.done.saved ? 'Збережено у файл' : 'Зберегти у файл', s.done.saved ? 'disabled' : '') : ''}${s.done.scan ? B('clear', 'Стерти всі коди') : ''}</div>${R ? '<p><small>Натисни блок, щоб відкрити коди, живі дані й кодування.</small></p>' : '<p>Увімкни запалювання й запусти автоскан. Він опитає всі блоки й покаже, хто відповідає і хто має коди.</p>'}<div class="list">${(R || S.ORDER.map(u => ({ u, st: ['', '', ''], codes: [] }))).map(x => `<button data-a="unit" data-v="${x.u}"><b>${x.u}</b><span>${S.UNITS[x.u].n}<span class="en" lang="en">${S.UNITS[x.u].en}</span></span><span class="st ${x.st[2]}">${x.st[0]}${x.codes.length ? ', кодів ' + x.codes.length : ''}</span></button>`).join('')}</div>${files()}`; }
  const U = S.UNITS[u], head = `<div class="row">${B('unit0', '← Усі блоки')}</div><h2 style="margin-top:12px">${u} ${U.n}</h2><small lang="en">${U.en}, ${U.j}</small>`;
  if (!s.ign) return head + '<p>Запалювання вимкнене, блок мовчить.</p>'; if (!S.alive(s, u)) return head + `<div class="card"><h3>Блок не відповідає</h3><p lang="en">Cannot be reached 1100</p><p>Мертвий блок не розкаже, що з ним. Перевір його плюс, масу і шину: натисни його на схемі.</p></div>`;
  const tabs = [['codes', 'Коди'], ['live', 'Живі дані'], ...(s.cod[u] ? [['code', 'Кодування']] : []), ...(u === '03' ? [['base', 'Баз. налашт.']] : [])];
  let h = head + `<div class="row" style="margin:10px 0">${tabs.map(([k, t]) => B('sub', t, `data-v="${k}" aria-pressed="${ui.sub === k}"`)).join('')}</div>`;
  if (ui.sub === 'codes') { const L = S.codes(s, u); h += L.length ? L.map(d => codeCard(u, d)).join('') + `<p>${B('clear', 'Стерти коди цього блока<span class="en" lang="en">Clear Codes</span>', `data-v="${u}"`)}</p>` : '<p>Кодів немає.</p>'; }
  if (ui.sub === 'live') h += (GR[u] ? `<svg class="graph" id="graph" viewBox="0 0 120 100" preserveAspectRatio="none" aria-hidden="true"></svg><p class="key">${GR[u].map(g => `<span><i style="background:${g[1]}"></i>${g[0]}</span>`).join('')}<span id="grng"></span></p>${s.eng ? '' : '<p><small>Заведи мотор або поїдь, і лінії оживуть.</small></p>'}` : '') + `<table class="live"><tbody>${liveOf(u).map((r, i) => `<tr><td>${esc(r[0])}<span class="en" lang="en">${esc(r[1])}</span></td><td data-live="${i}"></td></tr>`).join('')}</tbody></table>`;
  if (ui.sub === 'code') h += codePane(u); if (ui.sub === 'base') h += `<p>Датчик кута керма G85. Блок запам’ятає нинішнє положення як «прямо».</p><p>Умови: машина стоїть рівно, запалювання ввімкнене, кермо прямо.</p>${B('sas', 'Запустити базове налаштування<span class="en" style="color:inherit" lang="en">Basic Settings – 04, Go!</span>', 'class="go"')}`;
  return h;
}
function codePane(u) {
  const cur = s.cod[u], d = ui.draft || cur, bak = s.done['bak' + u]; let h = `<p>Поточний рядок <small lang="en">Coding</small></p><pre>${cur}</pre><div class="row">${B('backup', bak === cur ? 'У блокноті є копія' : 'Скопіювати в блокнот')}${u === '09' && !(s.sfd > s.t) ? B('sfd', 'Розблокувати SFD онлайн (ODIS)') : ''}${u === '09' && c.id === 'bit' ? B('func', 'Перевірити функцію на машині') : ''}</div>${bak ? `<p><small>Блокнот: ${u} = ${bak}</small></p>` : ''}`;
  if (u === '09') { h += `<h3>Помічник <small lang="en">Long Coding Helper</small></h3>${S.BITS09.map(x => `<label class="bit"><input type="checkbox" data-bit="${x.b},${x.i}" ${bytes(d)[x.b] >> x.i & 1 ? 'checked' : ''}><span>Байт ${x.b}, біт ${x.i}: ${x.n}<span class="en" lang="en">${x.en}</span></span></label>`).join('')}${c.id === 'bit' ? `<p>${B('draft', 'Вставити рядок від знайомого: 0F0D0C48', 'data-v="0F0D0C48"')}</p>` : ''}`; }
  else h += `<h3>Новий рядок</h3><div class="list">${[...new Set(s.files.flatMap(f => (f.t.match(/03-[^\n]*Coding: (\w+)/) || []).slice(1)))].filter(x => x !== S.CODE_BLANK).map(x => B('draft', `Узяти з файлу: ${x}`, `data-v="${x}" style="display:block" aria-pressed="${ui.draft === x}"`)).join('') || '<p>Збережених рядків немає.</p>'}</div>${files()}`;
  return h + `<p>Буде записано</p><pre>${d}</pre><div class="row">${B('write', 'Записати<span class="en" style="color:inherit" lang="en">Do It!</span>', 'class="go"')}${B('exit', 'Вийти без запису<span class="en" lang="en">Exit</span>')}</div><p><small>Рядок і назви бітів навчальні.</small></p>`;
}
const files = () => s.files.length ? `<h3>Файли</h3><div class="list">${s.files.map((f, i) => `<button style="display:block" data-a="file" data-v="${i}">${esc(f.n)}</button>${ui.file === i ? `<pre>${esc(f.t)}</pre>` : ''}`).join('')}</div>` : '';
function partPane() {
  const p = ui.part && byId(ui.part), Z = { eng: 'Мотор', cab: 'Салон', body: 'Колеса' }; if (!p) return `<p>Натисни деталь на схемі або вибери тут.</p>${Object.keys(Z).map(z => `<h3>${Z[z]}</h3><div class="row">${Parts.filter(p => p.zone === z).map(p => B('part', `${p.id[0] === 'u' ? p.id.slice(1) + ' ' : ''}${esc(p.n)}`, `data-v="${p.id}"`)).join('')}</div>`).join('')}`;
  const R = (s.res || []).filter(r => r[0] === p.id), NEED = { ign: 'запалювання', eng: 'мотор працює', off: 'мотор стоїть', crank: 'крутить стартером' };
  return `<div class="row">${B('part0', '← Усі деталі')}</div><h2 style="margin-top:12px">${esc(p.n)}</h2><small>${p.code}</small><p>${esc(p.about)}</p>${R.length ? `<div class="card" aria-live="polite">${R.slice(0, 5).map(r => `<p>${esc(r[1])}: <b>${esc(r[2])}</b>${r[3] ? `<br><small>${esc(r[3])}</small>` : ''}</p>`).join('')}</div>` : ''}<h3>Перевірити</h3><div class="list">${p.tests.map(t => `<button data-a="test" data-v="${t.id}" style="display:block">${esc(typeof t.n === 'function' ? t.n(s) : t.n)}${NEED[t.need] ? `<span class="en">${NEED[t.need]}</span>` : ''}</button>`).join('')}</div>${p.id[0] === 'u' && p.id !== 'u19' ? `<p>${B('unplug', s.unplug[p.id.slice(1)] ? 'Під’єднати блок назад' : 'Від’єднати блок', `data-v="${p.id.slice(1)}"`)}</p>` : ''}<h3>Полагодити</h3><div class="list">${p.fixes.map(f => `<button data-a="fix" data-v="${f.id}" style="display:block">${esc(f.n)}</button>`).join('')}</div>`;
}
const ohmTxt = () => S.shorted(s, ui.busId) ? '0,4 Ω' : '60 Ω';
const MSG = [['100', '01', 'Оберти, педаль', 10, () => Math.round(crankSeen()) + ' об/хв'], ['300', '01', 'Температура, лампа Check', 100, () => Math.round(S.ect(s).calc) + ' °C'], ['370', '15', 'Подушки', 100, () => 'готові'], ['0B0', '03', 'Швидкості коліс', 10, () => ['FL', 'FR', 'RL', 'RR'].map(w => Math.round(S.wheel(s, w))).join(' ')], ['0B1', '03', 'Швидкість авто, лампи ABS', 20, () => Math.round(s.v) + ' км/год'], ['0B2', '44', 'Кут керма', 20, () => num(S.steer(s), 0) + '°'], ['350', '09', 'Клема 15, світло', 100, () => s.ign ? '15 увімкнена' : '15 вимкнена'], ['358', '16', 'Важелі', 100, () => 'спокій'], ['35C', '08', 'Клімат', 200, () => 'увімкнено'], ['3A0', '42', 'Двері водія', 200, () => 'зачинені'], ['3A1', '52', 'Двері пасажира', 200, () => 'зачинені'], ['3C0', '17', 'Пробіг, час', 500, () => Math.round(s.km) + ' км'], ['1A0', '02', 'Передача', 20, () => s.v > 5 ? 'D' : 'P'], ['5A0', '5F', 'Екран', 500, () => 'увімкнено']];
function scope() {
  const sh = S.shorted(s, ui.busId), live = S.ORDER.some(u => S.UNITS[u].bus === ui.busId && S.alive(s, u)), bits = [1, 0, 1, 1, 0, 0, 1, 0, 1, 0, 0, 1, 1, 1, 0, 1, 0, 0, 1, 0], y = v => 190 - v * 38; let h = '', l = '';
  bits.forEach((b, i) => { const k = b && live && !sh && s.ign, x0 = 40 + i * 18, H = y(sh ? 2.5 : k ? 3.5 : 2.5) - (sh ? 1 : 0), L = y(sh ? 2.5 : k ? 1.5 : 2.5) + (sh ? 1 : 0); h += `${i ? 'L' : 'M'}${x0} ${H}L${x0 + 18} ${H}`; l += `${i ? 'L' : 'M'}${x0} ${L}L${x0 + 18} ${L}`; });
  return `<svg viewBox="0 0 410 200" style="width:100%;background:#0c1116;border-radius:8px" role="img" aria-label="Осцилограма CAN">${[1, 2, 3, 4].map(v => `<path d="M40 ${y(v)}H400" stroke="#33414e"/><text x="10" y="${y(v) + 5}" fill="#aeb8c2" font-size="14">${v} В</text>`).join('')}<path d="${h}" fill="none" stroke="#ffd21f" stroke-width="2.5"/><path d="${l}" fill="none" stroke="#7ee787" stroke-width="2.5"/><text x="340" y="20" fill="#ffd21f" font-size="15">CAN-H</text><text x="340" y="192" fill="#7ee787" font-size="15">CAN-L</text></svg>`;
}
function busPane() {
  const b = ui.busId, un = S.ORDER.filter(u => S.UNITS[u].bus === b);
  return `<div class="row">${Object.entries(S.BUSES).map(([k, n]) => B('bus', n, `data-v="${k}" aria-pressed="${k === b}"`)).join('')}</div><h3>Виміри біля шлюзу</h3><div class="row">${B('busm', 'Осцилограф', 'data-v="scope"')}${B('busm', 'Опір між CAN-H і CAN-L', 'data-v="ohm"')}</div>${s.done['vscope' + b] ? scope() : ''}${s.done['vohm' + b] ? `<div class="card"><p>Опір: <b>${ohmTxt()}</b></p><small>Живлення на час виміру зняте. Норма дивись у Довіднику.</small></div>` : ''}
<h3>Хто на цій шині</h3><div class="list">${un.map(u => `<button data-a="unplug" data-v="${u}" aria-pressed="${!!s.unplug[u]}"><b>${u}</b><span>${S.UNITS[u].n}</span><span class="st" style="color:inherit">${s.unplug[u] ? 'від’єднаний' : 'від’єднати'}</span></button>`).join('')}</div>
<h3>Повідомлення</h3><table class="live"><tbody>${MSG.map((m, i) => un.includes(m[1]) ? `<tr><td>${m[0]} від ${m[1]}: ${m[2]}<span class="en">кожні ${m[3]} мс</span></td><td data-msg="${i}"></td></tr>` : '').join('')}</tbody></table><small>Номери повідомлень навчальні.</small>`;
}
function pane() { const y = $('right').scrollTop, k = ui.tab + ui.u + ui.sub + ui.part + ui.busId; $('tabs').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.t === ui.tab)); $('pane').innerHTML = { scan: scanPane, part: partPane, bus: busPane, log: () => `<ul id="log">${lines.map(l => `<li class="${l[1] ? 'miss' : ''}">${esc(l[0])}</li>`).join('') || '<li>Тут з’являться твої дії.</li>'}</ul>` }[ui.tab](); $('right').scrollTop = k === pane.k ? y : 0; pane.k = k; }
function marks() { const M = {}; if (ui.scan) for (const x of ui.scan) M['u' + x.u] = x.st[2]; $('car').querySelectorAll('.p').forEach(g => { const id = g.dataset.p; g.setAttribute('class', `p${id[0] === 'u' ? ' u' : ''} ${M[id] || ''} ${ui.part === id && ui.tab === 'part' || ui.u && id === 'u' + ui.u && ui.tab === 'scan' ? 'sel' : ''}`); }); $('car').querySelectorAll('[data-bus]').forEach(p => p.setAttribute('class', ui.tab === 'bus' && p.dataset.bus === ui.busId ? 'sel' : '')); }
function zone(z) { ui.zone = z; drawCar.zone($('car'), z); $('zones').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.z === z)); }
const txt = (el, t) => { if (el && el.textContent !== t) el.textContent = t; };
let lampKey = '';
function tick2() { // оновлення чисел без перебудови сторінки
  if (!c) return; txt($('dV'), String(S.alive(s, '03') && !S.shorted(s, 'con') ? Math.round(s.v) : 0)); txt($('dR'), String(Math.round((s.eng || s.crank ? crankSeen() : 0) / 10) * 10)); txt($('dT'), s.ign && !S.shorted(s, 'con') ? num(S.ect(s).calc, 0) : '–'); txt($('dU'), num(S.volt(s)));
  const L = S.lamps(s), k = JSON.stringify(L); if (k !== lampKey) { lampKey = k; $('lamps').innerHTML = LAMP.map(([id, n, col]) => `<i class="${L[id] ? col : ''} ${id === 'mil' && L.flash && L.mil ? 'fl' : ''}">${n}</i>`).join(''); }
  if (ui.tab === 'scan' && ui.u && ui.sub === 'live' && s.ign && S.alive(s, ui.u)) {
    const R = liveOf(ui.u); $('pane').querySelectorAll('[data-live]').forEach(e => txt(e, R[+e.dataset.live][2]()));
    if (ui.u === '01') { if (s.eng) did('live.01V'); if (s.crank) did('live.01rpm'); if (s.eng > 6 && s.mode === 'idle' && s.rpm < 1200) did('live.01idle'); if (s.eng > 6 && s.rpm > 1500) did('live.01rev'); const f = s.f.miss; if (f && S.missCyl(s) && S.missCyl(s) !== f.c) did('moved'); }
    if (ui.u === '03') { did('live.03sw'); if (s.v > 15 && ['FL', 'FR', 'RL', 'RR'].some(w => !S.wheel(s, w))) did('live.03drop'); }
    const G = GR[ui.u], g = $('graph'); if (G && g) { if (ringKey !== ui.u) { ring = []; ringKey = ui.u; } if (s.t !== tick2.t) { ring.push(G.map(x => x[2]())); if (ring.length > 120) ring.shift(); } tick2.t = s.t; const [a, b] = ui.u === '03' ? [0, 100] : [-30, 30]; g.innerHTML = G.map((x, i) => `<path stroke="${x[1]}" d="${ring.map((r, j) => `${j ? 'L' : 'M'}${j} ${(96 - (r[i] - a) / (b - a) * 92).toFixed(1)}`).join('')}"/>`).join(''); txt($('grng'), ui.u === '03' ? 'шкала 0…100 км/год' : 'шкала −30…30 %'); }
  }
  if (ui.tab === 'bus') $('pane').querySelectorAll('[data-msg]').forEach(e => { const m = MSG[+e.dataset.msg]; txt(e, s.ign && S.alive(s, m[1]) ? m[4]() : 'мовчить'); }); if (free && $('chain')) { const h = chain(); if (h !== tick2.c) { tick2.c = h; $('chain').innerHTML = h; } }
}
let last = performance.now(), wasEng = 0;
setInterval(() => { // модель рахує 4 рази на секунду; у спокої й у фоні нічого не робить
  const now = performance.now(), d = Math.min(1, (now - last) / 1000); last = now; if (!c || document.hidden || !$('dlg').hidden) return; if (hist.live) hist.live.sec += d; if (!s.ign && !s.eng && !s.crank) return;
  const n = S.allCodes(s).length; S.step(s, d); const e = s.eng ? 1 : s.crank ? 2 : 0;
  if (s.eng && s.T > 121 && !free) { miss('hot', 'Тримав заведеним мотор, який перегрівся понад 120 °C'); S.ign(s, 0); toast('Заглушив мотор', 'Рідина понад 120 °C.'); draw(); }
  if (e !== wasEng) { if (wasEng === 2 && !e) { log('Не завелась'); toast('Не завелась', s.f.gnd ? 'Стартер крутить ледь-ледь.' : 'Стартер крутить бадьоро, але мотор не схоплює.'); } if (e === 1 && s.after) s.after.start = 1; wasEng = e; draw(); } else if (n !== S.allCodes(s).length && ui.tab === 'scan' && ui.u && ui.sub === 'codes') draw(); tick2();
}, 250);

// ---------- наставник усередині гри
const mentor = {
  api: null, on: false, busy: false, text: '', last: 0,
  async init() { try { this.api = window.claude && window.claude.use ? await window.claude.use('sample') : null; } catch { } this.on = !!lsGet('-mentor'); this.draw(); },
  clear() { this.text = ''; },
  draw() { const el = $('mentor'); if (!el) return; const a = document.activeElement, keepV = $('mAsk') ? $('mAsk').value : ''; el.hidden = !this.api; if (!this.api) return; el.innerHTML = `<h3>Наставник</h3><label class="row"><input type="checkbox" id="mAuto" ${this.on ? 'checked' : ''}> сам коментує помилки</label><p data-mentor></p><form class="row" id="mForm"><input type="text" id="mAsk" maxlength="300" placeholder="Спитай про цю машину" aria-label="Питання наставнику"><button>Спитати</button></form>`; $('mAsk').value = keepV; if (a && a.id === 'mAsk') $('mAsk').focus(); this.show(); $('mAuto').onchange = e => { this.on = e.target.checked; lsSet('-mentor', this.on ? 1 : 0); if (this.on) this.ask('Коротко скажи, з чого почати, не розкриваючи відповідь.'); }; $('mForm').onsubmit = e => { e.preventDefault(); const q = $('mAsk').value.trim(); $('mAsk').value = ''; this.ask(q || 'Я застряг. Який наступний крок?'); }; },
  show() { document.querySelectorAll('[data-mentor]').forEach(e => { e.textContent = this.text; }); },
  auto(t) { if (this.on && Date.now() - this.last > 20000) this.ask(`Щойно сталося: «${t}». Поясни, чому це помилка на СТО і як робити правильно.`, 1); },
  finish(sc) { this.text = ''; if (this.on && pen.some(p => !p.free)) this.ask(`Залік завершено, ${sc} зі 100. Розбери помилки: що спільного і що потренувати.`, 1); },
  async ask(q, auto) {
    if (!this.api || this.busy) return; this.busy = true; this.last = Date.now(); const att = hist.cur, put = t => { this.text = t; this.show(); }; put('Думаю…');
    const ctx = JSON.stringify({ машина: c.car, скарга: c.story, режим: outer ? 'проба посеред заліку' : mode, причина_секретно: free ? s.f : c.why, усунено: fixed, кроки: steps().map(g => [g.t, !!g.d]), помилки: pen.map(p => p.text), останні_дії: lines.slice(0, 20).map(l => l[0]).reverse(), слабкі_теми: hist.summary().weakTopics.slice(0, 4).map(w => w.topic + ' × ' + w.count) });
    try {
      const r = await this.api(`Ти наставник з діагностики авто для початківця. Він грає в тренажер: сканер, живі дані, виміри, ремонт. Пиши українською, на «ти», звичайним текстом без розмітки, до 70 слів, простою мовою, одне нове поняття за раз. Хвали лише за справді правильне. Поки причину не усунено, ніколи не називай несправну деталь: підкажи наступну перевірку. Не вигадуй того, чого немає в даних.\n\nДані гри: ${ctx}\n\nПитання: ${q}`, { onText: ({ text }) => put(text), cache: false });
      put(r.text); if (att) { att.mentor = [...(att.mentor || []), { sec: Math.round(att.sec), q: auto ? 'сам' : q, a: r.text.slice(0, 900) }].slice(-12); hist.touch(att); }
    } catch (e) { const k = e && e.code; put(k === 'rate_limited' ? 'Забагато питань поспіль. Спробуй за хвилину.' : k === 'not_granted' ? 'Доступ до Claude не дозволено. Історія все одно пишеться.' : 'Не вийшло відповісти. Спробуй ще раз.'); if (k === 'not_granted') this.on = false; }
    this.busy = false;
  },
};

// ---------- події
const extra = { again: () => load(c, mode), pause, unit0: () => { ui.u = null; draw(); }, part0: () => { ui.part = null; draw(); }, part: v => { ui.part = v; const z = byId(v).zone; if (z !== 'body' && ui.zone !== 'all' && ui.zone !== z) zone(z); draw(); }, bus: v => { ui.busId = v; draw(); }, test: v => act.test(ui.part, v), fix: v => act.fix(ui.part, v), file: v => act.file(+v) };
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b && $('app').contains(b)) { const a = b.dataset.a; if (over && !['again', 'unit', 'unit0', 'part', 'part0', 'bus', 'sub', 'file', 'frame'].includes(a)) return toast('Цю машину вже здано', 'Почни її знову або вибери іншу в меню.'); (extra[a] || act[a])(b.dataset.v); } });
$('pane').addEventListener('change', e => { if (e.target.dataset.bit) act.bit(...e.target.dataset.bit.split(',').map(Number)); });
$('left').addEventListener('click', e => { const b = e.target.closest('[data-f]'); if (!b) return; const f = FAULTS[+b.dataset.f][1], on = faultOn(f); for (const k in f) { if (on) delete s.f[k]; else s.f[k] = plain(f[k]); } if (on) { S.clear(s); s.T = Math.min(s.T, 90); } log((on ? 'Полагодив: ' : 'Зламав: ') + FAULTS[+b.dataset.f][0]); draw(); });
const pick = g => { ui.part = g.dataset.p; ui.tab = 'part'; draw(); if (innerWidth <= 980) $('right').scrollIntoView(); };
drawCar($('car')); $('car').addEventListener('click', e => { const g = e.target.closest('.p'); if (g) pick(g); }); $('zones').onclick = e => { const b = e.target.closest('button'); if (b) { zone(b.dataset.z); keep(); } }; $('tabs').onclick = e => { const b = e.target.closest('button'); if (b) { ui.tab = b.dataset.t; draw(); } };
$('mTry').onclick = () => { if (mode === 'залік' && !over) { if (!outer) pause(); } else load(c, 'проба'); }; $('mExam').onclick = () => { if (outer) pause(); else if (mode !== 'залік' || over) load(c, 'залік'); }; $('bMenu').onclick = menu; $('bRef').onclick = ref; $('bHist').onclick = history;
addEventListener('keydown', e => { if (e.key === 'Escape' && !$('dlg').hidden && c && $('dlg').querySelector('[data-x],[data-m]')) closeDlg(); });

const app = window.app = { act, extra, ui, get s() { return s; }, get c() { return c; }, get pen() { return pen; }, get fixed() { return fixed; }, score, load, menu, closeDlg, hist, shiftCase, after, steps, mentor, saved: lsGet('-state'), stale: false };
async function boot() {
  const x = app.saved; if (!resume(x)) { load(Cases[0], 'проба'); app.saved = null; clearTimeout(keepT); keepT = 0; } menu(); mentor.init(); app.start = Math.round(performance.now());
  try {
    const cl = window.claude; if (!cl || !cl.use) return; const db = await cl.use('db'), user = await cl.use('user'), id = user && await user.id(); if (!db || !id) return;
    const path = 'data/users/' + id, col = db.collection(path), pd = col.doc('progress'), p = await pd.get(); if (!p.exists && p.metadata && p.metadata.fromCache) return;
    if (p.exists) { const d = p.data(); for (const k in d.best || {}) save.best[k] = Math.max(save.best[k] || 0, d.best[k]); for (const k in d.tried || {}) save.tried[k] = 1; save.cars = Math.max(save.cars, d.cars || 0); }
    const writer = (doc, get) => { let busy = false, next = null; return async v => { next = v || 1; if (busy) return; busy = true; while (next) { const x = next; next = null; try { await doc.set(plain(get(x))); } catch { } } busy = false; }; };
    let was = ''; const wp = writer(pd, () => ({ best: save.best, tried: save.tried, cars: save.cars })); remote = () => { const k = JSON.stringify([save.best, save.tried, save.cars]); if (k !== was) { was = k; wp(); } };
    const sd = col.doc('state'), far = await sd.get(), F = far.exists && far.data(); if (F && F.json && menuOpen && (!app.saved || F.at > app.saved.at)) { try { app.saved = JSON.parse(F.json); app.stale = true; } catch { } }
    await hist.connect(db, path); linked = true; const ws = writer(sd, x => ({ at: x.at, title: x.title, mode: x.mode, json: JSON.stringify(x) })); let wt = 0, wx = null; stateDoc = x => { wx = x; if (!wt) wt = setTimeout(() => { wt = 0; ws(wx); }, 4000); }; remote();
    col.doc('note').onSnapshot(n => { if (!n.exists) return; const d = n.data(); note = { text: String(d.text || '').slice(0, 1500), levels: Array.isArray(d.levels) ? d.levels.map(String) : [] }; if (menuOpen) menu(); else if (d.at && d.at !== save.noteAt) toast('Нова порада від наставника', 'Відкрий меню, щоб прочитати.'); save.noteAt = d.at || ''; });
    if (menuOpen) menu();
  } catch (e) { console.warn('db', e); }
}
boot();
}
