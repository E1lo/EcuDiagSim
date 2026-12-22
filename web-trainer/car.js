// Схема авто зверху: звичайний SVG без 3D. Малюється один раз, далі міняються лише класи.
{
const { UNITS } = Sim, COL = { pwr: '#ff9a4d', run: '#3fe0cf', con: '#7ee787', mig: '#e0b48a', inf: '#ff8fc4' };
const VIEW = { all: [10, 10, 940, 440, 1], eng: [28, 30, 320, 330, .5], cab: [305, 30, 260, 400, .52] };
const SHORT = { hose: 'Патрубок', pump: 'Помпа', gnd: 'Маса', coil: 'Котушки' };
const GW = [345, 375];
function bus(u, x, y) { const c = { pwr: 312, run: 322, con: 356, mig: 302, inf: 366 }[UNITS[u].bus]; return `M${GW[0]} ${GW[1]}H${c}V${y}H${x}`; }
function drawCar(el) {
  el.innerHTML = `<g class="body"><path d="M58 118C36 160 30 300 58 342C70 372 110 388 170 392L800 392C880 390 926 372 934 330C944 270 944 190 934 130C926 88 880 70 800 68L170 68C110 72 70 88 58 118Z"/>
<path class="gl" d="M338 100C316 160 316 300 338 360L420 342C404 290 404 170 420 118ZM812 116C836 170 836 290 812 344L760 330C774 280 774 180 760 130Z"/><path class="gl" d="M356 92L752 84L744 100L430 108ZM356 368L752 376L744 360L430 352Z"/>
<path class="ln" d="M420 118H760M420 342H760M590 84V108M590 352V376M300 78C286 160 286 300 300 382"/>
<path class="w" d="M130 52h92v24h-92zM130 384h92v24h-92zM696 52h92v24h-92zM696 384h92v24h-92z"/>
<path class="hl" d="M52 118C60 96 78 84 104 80L112 100C90 104 76 112 68 130ZM52 342C60 364 78 376 104 380L112 360C90 356 76 348 68 330ZM930 122l-20-2v-32c12 6 18 18 20 34zM930 338l-20 2v32c12-6 18-18 20-34z"/>
<path class="blk" d="M136 160h48a8 8 0 0 1 8 8v116a8 8 0 0 1-8 8h-48a8 8 0 0 1-8-8V168a8 8 0 0 1 8-8zM240 300h44v44h-44z"/></g>
<g class="buses">${Object.keys(UNITS).filter(u => u !== '19').map(u => { const p = Parts.find(p => p.id === 'u' + u); return `<path data-bus="${UNITS[u].bus}" stroke="${COL[UNITS[u].bus]}" d="${bus(u, p.x, p.y)}"/>`; }).join('')}</g>
<g class="parts">${Parts.map(p => { const u = p.id[0] === 'u' && p.id.slice(1); return `<g class="p${u ? ' u' : ''}" data-p="${p.id}" data-z="${p.zone}" transform="translate(${p.x} ${p.y})"><g class="k"><circle class="hit" r="22"/>${u ? `<rect x="-19" y="-13" width="38" height="26" rx="5"/><text y="6">${u}</text>` : `<circle class="dot" r="10"/><text class="lb" y="26">${p.code && p.code.length < 7 ? p.code : SHORT[p.id] || p.n.split(' ')[0]}</text>`}<title>${(p.code ? p.code + ' · ' : '') + p.n}</title></g></g>`; }).join('')}</g>`;
  drawCar.zone(el, 'all');
}
drawCar.zone = (el, z) => { const v = VIEW[z]; el.setAttribute('viewBox', v.slice(0, 4).join(' ')); el.dataset.zone = z; el.querySelectorAll('.k').forEach(k => k.setAttribute('transform', `scale(${v[4]})`)); };
window.drawCar = drawCar; window.BUSCOL = COL;
}
