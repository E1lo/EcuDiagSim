// Проходить кожну машину правильним шляхом у браузері через справжні кнопки дій і перевіряє 100 балів.
// Запуск: node test/solve.cjs [chromium|webkit]
const pw = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), root = path.join(__dirname, '..');
const PATH = { // що зробити між сканом і ремонтом
  ect: "T('g62','ohm');I();T('g62','five')", lamp: "T('lamp','look');I();T('lamp','volt')", oldv: "K();a.act.charger();T('bat','rest');St();W(5);T('bat','rest')", wss: "I();T('wFR','sup')", hot: "St();W(20);T('g62','pyro');T('pump','flow')", oil: "K();T('g10','level');T('g10','mech')", charge: "St();W(5);T('bat','rest');T('alt','lin');T('alt','lin2')",
  crank: "I();L('01');St();W(1);A.tick();W(4);T('g28','sup')", bump: "T('wRR','wiggle');T('wRR','look')", miss: "K();T('coil','swap');St();L('01');W(3);A.tick()", ground: "K();T('bat','crank');T('gnd','drop')", abs0: "I();T('u03','pwr');K();T('sb','short')", con: "a.act.busm('scope');a.act.busm('ohm');a.act.unplug('52')", door: "I();T('u42','pwr');T('u42','gnd')",
  vac: "St();L('01');W(10);A.tick();a.act.mode('rev');W(8);A.tick();K();T('hose','smoke')", maf: "St();L('01');W(10);A.tick();K();T('g70','look')", thermo: "St();W(150);T('g62','pyro');T('thermo','hose')", drain: "K();a.act.charger();a.act.lock();T('bat','clamp');T('sc','mv')", bit: "U('09');a.act.backup();a.act.sfd();a.act.bit(2,2);a.act.write()", absnew: "a.act.file(0);a.act.wheel();U('03');a.act.draft(Sim.COD03);a.act.write();a.act.sas()", sas: "L('03');A.tick();a.act.wheel();a.act.sas()",
};
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(root, q.url === '/' ? 'index.html' : q.url.split('?')[0]); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : 'text/html; charset=utf-8' }); r.end(d || ''); }); }).listen(0);
  const b = await pw[process.argv[2] || 'chromium'].launch(), p = await b.newPage({ viewport: { width: 1440, height: 820 } }), err = []; p.on('pageerror', e => err.push(e.message)); await p.route(/googleapis|gstatic/, r => r.abort()); await p.goto('http://localhost:' + srv.address().port); let bad = 0;
  const res = await p.evaluate(PATH => {
    const a = window.app, out = [], A = { tick: () => { a.ui.tab = 'scan'; a.act.sub('live'); } };
    const T = (x, y) => { a.ui.part = x; a.act.test(x, y); }, W = s => Sim.run(a.s, s), I = () => { if (!a.s.ign) a.act.ign(); }, K = () => { if (a.s.ign) a.act.ign(); }, St = () => { if (!a.s.eng) { a.act.start(); } }, U = u => a.act.unit(u), L = u => { a.act.unit(u); a.act.sub('live'); };
    const wait = St; const play = (c, body) => {
      a.closeDlg(); a.load(c, 'залік'); if (!a.s.chg) a.act.charger(); I(); a.act.scan(); a.act.save(); for (const k of c.codes) if (a.s.dtc[k.slice(0, 2)] && Sim.alive(a.s, k.slice(0, 2)) && a.s.dtc[k.slice(0, 2)][k.slice(2)]) a.act.frame(k);
      const St = () => { wait(); if (c.id !== 'crank') Sim.run(a.s, 4); }; new Function('a', 'A', 'T', 'W', 'I', 'K', 'St', 'U', 'L', body)(a, A, T, W, I, K, St, U, L);
      if (c.fix[0] === 'none') a.act.none(); else if (c.fix[0] !== 'code') a.act.fix(c.fix[0], c.fix[1]);
      if (c.id === 'ground') { St(); a.s.after.start = 1; } else if (c.sleepCheck) { a.act.lock(); T('bat', 'clamp'); } else { K(); if (!a.s.chg) a.act.charger(); I(); if (c.id === 'bit') a.act.func(); else { W(2); a.act.clear(); a.act.drive(); } K(); if (!a.s.chg) a.act.charger(); I(); W(2); a.act.scan(); a.act.save(); }
      const fixed = a.fixed; a.act.give(); const q = document.querySelector('#dlg [data-q="0"]'); if (q) q.click(); out.push([c.id + (c.seed ? ':' + c.fix.join('.') : ''), fixed, a.score(), a.pen.map(p => p.text).join('; ')]);
    };
    for (const c of Cases) play(c, PATH[c.id]);
    const GEN = c => c.proof.flat().map(k => { const [x, y, z] = k.split('.'); if (x === 'bus') return y === 'unplug' ? `a.act.unplug('${z}')` : `a.ui.busId='${z}';a.act.busm('${y}')`; if (k === 'moved') return `K();T('${c.fix[0]}','swap');St();L('01');W(3);A.tick()`; if (x === 'live' || k === 'bat.eng') return ''; const t = Parts.find(p => p.id === x).tests.find(t => t.id === y); return (t.need === 'ign' ? 'I();' : t.need === 'eng' ? 'St();' : 'K();') + `T('${x}','${y}')`; }).join(';');
    for (let i = 1; i <= 60; i++) { const c = shiftCase(i); play(c, GEN(c)); } return out;
  }, PATH);
  for (const r of res) if (!r[1] || r[2] !== 100) { bad++; console.log('FAIL', ...r); } console.log(res.length - bad, 'з', res.length, 'на 100 балів', 'помилки сторінки:', err.length ? [...new Set(err)].slice(0, 5) : 'немає'); await b.close(); srv.close(); process.exit(bad || err.length ? 1 : 0);
})();
