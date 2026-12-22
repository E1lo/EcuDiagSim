// Перевіряє, що помилки рахуються в заліку, не рахуються в пробі й під час паузи, а стан переживає перезавантаження.
const pw = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), root = path.join(__dirname, '..'), assert = require('assert');
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(root, q.url === '/' ? 'index.html' : q.url); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : 'text/html; charset=utf-8' }); r.end(d || ''); }); }).listen(0), url = 'http://localhost:' + srv.address().port;
  const b = await pw.chromium.launch(), p = await b.newPage(), err = []; p.on('pageerror', e => err.push(e.message)); await p.route(/googleapis|gstatic/, r => r.abort()); await p.goto(url);
  const r = await p.evaluate(() => {
    const a = app, codes = () => a.pen.filter(x => !x.free).map(x => x.code).sort().join(), C = id => Cases.find(c => c.id === id), o = {}; const I = () => { if (!a.s.ign) a.act.ign(); };
    const T = (x, y) => { a.ui.part = x; a.act.test(x, y); };
    a.closeDlg(); a.load(C('bump'), 'залік'); I(); a.act.scan(); a.act.clear(); a.act.fix('u03', 'part'); a.act.fix('wRR', 'wire'); a.act.give(); document.querySelector('#dlg [data-q="1"]').click(); o.bump = [codes(), a.score()];
    a.load(C('bump'), 'проба'); I(); a.act.scan(); a.act.clear(); a.act.fix('u03', 'part'); o.free = [codes(), a.score(), a.hist.cur.mistakes.length, a.hist.cur.experiments.length];
    a.load(C('hot'), 'залік'); a.act.charger(); I(); a.act.scan(); a.extra.pause(); a.act.clear(); a.act.fix('thermo', 'part'); a.act.fix('pump', 'part'); o.inPause = a.fixed; a.extra.pause(); o.pause = [codes(), a.fixed, !!a.s.f.pump, Sim.allCodes(a.s).length, a.hist.cur.mistakes.length, a.hist.cur.goals.map(g => g.doneSec).join()]; a.act.drive(); o.hot = codes();
    a.load(C('oil'), 'залік'); a.act.start(); o.oil = codes();
    a.load(C('abs0'), 'залік'); I(); a.act.fix('sb', 'big'); o.big = codes();
    a.load(C('bit'), 'залік'); I(); a.act.unit('09'); a.act.draft('0F0D0C48'); a.act.write(); o.sfd = a.s.cod['09']; a.act.sfd(); a.act.write(); o.bit = [codes(), a.fixed]; a.act.draft('02090440'); a.act.write(); o.bit2 = a.fixed;
    a.load(C('sas'), 'залік'); I(); a.act.charger(); a.act.sas(); o.sas = [codes(), a.fixed]; Sim.trip(a.s, 60); o.sasCode = Sim.codes(a.s, '03').map(d => d.c).join();
    a.load(C('vac'), 'залік'); a.act.charger(); I(); a.act.scan(); a.act.save(); a.act.hint(); return o;
  }); console.log(r); await p.evaluate(() => dispatchEvent(new Event('pagehide'))); await p.reload();
  const z = await p.evaluate(() => ({ id: app.c.id, scan: !!app.s.done.scan, pen: app.pen.map(x => x.code), hist: app.hist.list.length, cur: app.hist.cur.status, weak: app.hist.summary().weakTopics.map(w => w.topic + w.count), rep: app.hist.report().length, start: app.start })); console.log(z);
  assert(/clear/.test(r.bump[0]) && /good/.test(r.bump[0]) && /guess/.test(r.bump[0]) && /vdrive/.test(r.bump[0]) && /quiz/.test(r.bump[0])); assert.deepEqual(r.free.slice(0, 3), ['', 100, 0]); assert(r.free[3] >= 2); assert(r.inPause && r.pause[0] === '' && !r.pause[1] && r.pause[2] && r.pause[3] && r.pause[4] === 0); assert(r.hot === 'hot' && /oilrun/.test(r.oil) && /fusebig/.test(r.big)); assert.equal(r.sfd, '02090040'); assert(/backup/.test(r.bit[0]) && /wrongbit/.test(r.bit[0]) && !r.bit[1] && r.bit2); assert(/crooked/.test(r.sas[0]) && !r.sas[1] && /C0461/.test(r.sasCode)); assert(z.id === 'vac' && z.scan && z.pen.includes('hint') && z.cur === 'триває'); assert(!err.length, err.join()); console.log('ok'); await b.close(); srv.close();
})().catch(e => { console.error(e); process.exit(1); });
