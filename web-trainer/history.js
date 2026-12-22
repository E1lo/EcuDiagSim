// Історія для наставника: спроби, помилки, кроки. Той самий формат, що й у «Стенді автоелектрика» (data/users/<id>/summary, lists/attempts).
{
const PEN = { // код: [бали, тема для наставника]
  noscan: [10, 'Почав ремонт без повного автоскану'], charger: [5, 'Сканував без зарядного на АКБ'], chargerw: [15, 'Писав у блок без зарядного на АКБ'], nosave: [10, 'Стер коди без збереженого скану'],
  clear: [15, 'Стер коди до пошуку причини'], frame: [5, 'Не відкрив стоп-кадр'], guess: [15, 'Вгадав ремонт без доказу виміром'], good: [20, 'Замінив справну деталь'], fusebig: [25, 'Завеликий номінал запобіжника'],
  vclear: [5, 'Після ремонту не стер коди'], vdrive: [10, 'Після ремонту не перевірив у русі'], vscan: [10, 'Після ремонту не зробив контрольний скан'], vfunc: [10, 'Не перевірив саму скаргу після ремонту'],
  backup: [25, 'Писав кодування без копії старого'], wrongbit: [25, 'Записав не те кодування'], crooked: [20, 'Базове налаштування з повернутим кермом'], savenew: [5, 'Не зберіг новий скан після кодування'],
  oilrun: [20, 'Завів мотор з червоною маслянкою, не перевіривши рівень'], hot: [10, 'Ганяв перегрітий мотор'], hint: [10, 'Узяв підказку'], quiz: [5, 'Неправильна відповідь на питання'],
};
const GUIDE = 'Історія гри «Тренажер діагностики». mode: «залік» означає спробу на оцінку, помилки в mistakes справжні. mode: «проба» означає вільні експерименти, їхні промахи лежать в experiments і НЕ є помилками. steps це дії по порядку, sec секунди від початку, probe: true позначає кроки всередині паузи «проба» під час заліку. Автоматичний порядок, який вимагає гра: зарядний, автоскан і збереження, стоп-кадр, доказ виміром, ремонт, стерти коди, поїздка, контрольний скан. weakTopics: спершу найчастіше. Машина й цифри навчальні.';
const clean = x => JSON.parse(JSON.stringify(x));
class History {
  constructor(key) {
    this.key = key; this.list = []; this.cur = null; this.db = null; this.dirty = new Set(); this.on = () => { };
    try { this.list = JSON.parse(localStorage.getItem(key + '-hist') || '[]'); } catch { }
    if (!Array.isArray(this.list)) this.list = [];
    addEventListener('visibilitychange', () => { if (document.hidden) this.flush(); }); addEventListener('pagehide', () => this.flush());
  }
  open(c, mode, chapter) { this.close(); this.cur = { id: new Date().toISOString().replace(/\D/g, '').slice(0, 14) + Math.random().toString(36).slice(2, 5), level: c.id, title: c.id === 'shift' ? 'Зміна: ' + c.story.slice(0, 60) : c.t, chapter, mode, status: 'триває', start: new Date().toISOString(), sec: 0, goals: [], mistakes: [], experiments: [], steps: [], hints: 0 }; }
  resume(id) { const a = this.list.find(a => a.id === id); if (!a) return false; this.close(); this.cur = a; if (a.status === 'кинуто') a.status = 'триває'; return true; }
  close() { const a = this.cur; if (a && a.steps.length && a.status === 'триває') { a.status = 'кинуто'; this.touch(a); } this.cur = null; }
  get live() { return this.cur && this.cur.status !== 'завершено' ? this.cur : null; }
  step(what, probe) { const a = this.live; if (!a) return; a.steps.push({ sec: Math.round(a.sec), what, ...(probe ? { probe: true } : {}) }); if (a.steps.length > 160) a.steps.splice(20, 1); this.touch(a); }
  miss(code, what, probe) { const a = this.live; if (!a) return; const free = probe || a.mode === 'проба'; (free ? a.experiments : a.mistakes).push({ sec: Math.round(a.sec), code, what, ...(free ? {} : { points: PEN[code][0] }) }); a.steps.push({ sec: Math.round(a.sec), what: (free ? 'Промах у пробі: ' : 'ПОМИЛКА: ') + what, ...(probe ? { probe: true } : {}) }); this.touch(a); }
  goals(list) { const a = this.live; if (!a) return; list.forEach((g, i) => { const o = a.goals[i] = a.goals[i] || { t: g.t, doneSec: null }; if (g.d && o.doneSec == null) o.doneSec = Math.round(a.sec); }); }
  finish(score) { const a = this.cur; if (!a) return; a.status = 'завершено'; a.end = new Date().toISOString(); if (a.mode === 'залік') a.score = score; this.touch(a); this.flush(); }
  touch(a) { if (!a) return; a.updated = new Date().toISOString(); if (!this.list.includes(a)) { this.list.unshift(a); this.list.length = Math.min(this.list.length, 80); } this.dirty.add(a.id); if (!this.tm) this.tm = setTimeout(() => this.flush(), 2000); }
  summary() {
    const ex = this.list.filter(a => a.mode === 'залік'), by = {}, L = {};
    for (const a of ex) for (const m of a.mistakes) { const b = by[m.code] = by[m.code] || { topic: PEN[m.code] ? PEN[m.code][1] : m.code, count: 0, levels: [], last: '' }; b.count++; if (!b.levels.includes(a.title)) b.levels.push(a.title); if (a.start > b.last) b.last = a.start; }
    for (const a of [...this.list].reverse()) if (a.level !== 'free' && a.level !== 'shift') { const o = L[a.level] = L[a.level] || { title: a.title, exams: 0, tries: 0, best: null, last: null, lastMistakes: [] }; if (a.mode === 'залік') { o.exams++; if (a.score != null) { o.best = Math.max(o.best || 0, a.score); o.last = a.score; } o.lastMistakes = a.mistakes.map(m => m.what); } else o.tries++; }
    return { guide: GUIDE, updated: new Date().toISOString(), weakTopics: Object.values(by).sort((a, b) => b.count - a.count), levels: L, shift: { cars: ex.filter(a => a.level === 'shift' && a.score != null).length }, recent: this.list.slice(0, 12).map(a => ({ id: a.id, title: a.title, mode: a.mode, status: a.status, score: a.score == null ? null : a.score, mistakes: a.mistakes.length, start: a.start })) };
  }
  async flush() {
    clearTimeout(this.tm); this.tm = 0; try { localStorage.setItem(this.key + '-hist', JSON.stringify(this.list)); } catch { this.list.length = Math.min(this.list.length, 30); }
    if (!this.db || this.busy || !this.dirty.size) return; this.busy = true; const ids = [...this.dirty]; this.dirty.clear();
    try { for (const id of ids) { const a = this.list.find(a => a.id === id); if (a) await this.db.collection(this.path + '/lists/attempts').doc(id).set(clean(a)); } await this.db.collection(this.path).doc('summary').set(clean(this.summary())); this.err = null; } catch (e) { this.err = e; ids.forEach(i => this.dirty.add(i)); setTimeout(() => this.flush(), 20000); }
    this.busy = false; this.on(); if (this.dirty.size && !this.err && !this.tm) this.tm = setTimeout(() => this.flush(), 2000);
  }
  async connect(db, path) {
    this.path = path; const s = await db.collection(path + '/lists/attempts').orderBy('start', 'desc').limit(80).get(), have = new Map(this.list.map(a => [a.id, a])), far = new Set();
    for (const d of s.docs) { const a = clean(d.data()); far.add(a.id); const b = have.get(a.id); if (!b) this.list.push(a); else if (b !== this.cur && (a.updated || '') > (b.updated || '')) Object.assign(b, a); }
    this.list.sort((a, b) => a.start < b.start ? 1 : -1); this.db = db; for (const a of this.list) if (!far.has(a.id)) this.dirty.add(a.id); this.flush();
  }
  report(n = 15) {
    const S = this.summary(), D = t => new Date(t).toLocaleString('uk-UA', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
    let t = `# Звіт гри «Тренажер діагностики», ${D(new Date())}\n\nЗалік це спроба на оцінку, помилки справжні. Проба це вільні експерименти, промахи там помилками не вважай.\n\n## Слабкі теми (тільки заліки)\n` + (S.weakTopics.map(w => `- ${w.topic}: ${w.count}. Машини: ${w.levels.join('; ')}`).join('\n') || '- поки немає') + '\n\n## Машини\n' + (Object.values(S.levels).map(l => `- ${l.title}: заліків ${l.exams}, проб ${l.tries}, найкраще ${l.best == null ? 'ще немає' : l.best}, востаннє ${l.last == null ? 'немає' : l.last}`).join('\n') || '- ще немає') + '\n\n## Останні спроби\n';
    for (const a of this.list.slice(0, n)) t += `\n### ${a.title} (${a.mode}, ${a.status}${a.score != null ? ', ' + a.score + ' зі 100' : ''}), ${D(a.start)}, ${Math.round(a.sec / 60)} хв\n` + (a.mistakes.length ? 'Помилки:\n' + a.mistakes.map(m => `- на ${m.sec} с: ${m.what}`).join('\n') + '\n' : a.mode === 'залік' ? 'Без помилок.\n' : '') + 'Дії: ' + a.steps.slice(-16).map(s => s.what).join(' → ') + '\n';
    return t;
  }
}
window.PEN = PEN; window.DiagHistory = History;
}
