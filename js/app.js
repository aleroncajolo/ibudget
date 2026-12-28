import * as C from './core.js';
import * as AI from './ai.js';
import * as Drive from './drive.js';
import {ACCEPT} from './files.js';
import * as Rates from './rates.js';
import {book} from './xlsx.js';
import {L, EN, lang, setLang, tr} from './lang.js';

const $ = s => document.querySelector(s), app = $('#app'), sheet = $('#sheet');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const LS = 'mio.datos';

// ---------- estado y guardado ----------
let R = {}, demo = false, view = 'inicio', cur = C.ym(C.ymd()), find = '', only = '', openDebt = '', curV = '';
let syncing = false, dirty = false, syncMsg = '', timer;
function load() { try { const d = JSON.parse(localStorage.getItem(LS)); if (d?.R) { R = d.R; demo = !!d.demo; return true; } } catch {} return false; }
function store() { try { localStorage.setItem(LS, JSON.stringify({R, demo})); return true; } catch { toast(L('No se pudo guardar: el navegador no tiene espacio o está en modo privado.','Couldn’t save: your browser is out of space or in private mode.')); return false; } }
function save(...items) {
  if (!demo) Object.assign(R, load0()); // por si otra pestaña guardó algo
  for (const x of items) R[x.id] = {...x, u:Date.now()};
  C.useCats(R);
  const ok = store(); queueSync(); return ok;
}
const load0 = () => { try { const d = JSON.parse(localStorage.getItem(LS)); return d && !d.demo ? C.merge(R, d.R) : {}; } catch { return {}; } };
const LOOKS = [['azul',L('Azul','Blue')],['morado',L('Morado','Purple')],['verde',L('Verde','Green')],['amarillo',L('Amarillo','Yellow')]];
const look = () => { const t = S().theme; return t === 'lila' ? 'morado' : LOOKS.some(l => l[0] === t) ? t : 'azul'; };
const S = () => C.settings(R), M = (n, short) => esc(C.money(n, S().cur, short));

function queueSync() { if (demo || !Drive.enabled()) return; dirty = true; clearTimeout(timer); timer = setTimeout(doSync, 2500); }
async function doSync(tell) {
  if (demo || syncing) return;
  if (!Drive.ready()) { paintSync(); return; }
  syncing = true; dirty = false; syncMsg = ''; paintSync(); let changed = false;
  try { await Drive.sync((remote, ia) => { const key = AI.mergeKey(ia), before = JSON.stringify(R); R = C.merge(remote, R); /* en empate gana lo que ya estaba en Drive */ changed = key || before !== JSON.stringify(R); store(); return R; }, book, AI.packKey); if (tell) toast(L('Todo guardado en tu Drive','Everything saved to your Drive')); }
  catch (e) { dirty = true; syncMsg = navigator.onLine ? L('No se pudo sincronizar','Couldn’t sync') : L('Sin internet','You’re offline'); }
  syncing = false; paintSync(); if (changed) calmRender();
  if (dirty && !syncMsg) queueSync();
}
function syncLabel() {
  if (demo) return ['demo',L('Datos de ejemplo','Sample data')];
  if (!Drive.enabled()) return ['local',L('Guardado en este aparato','Saved on this device')];
  if (syncing) return ['busy',L('Guardando en Drive…','Saving to Drive…')];
  if (!Drive.ready()) return ['wait',L('Toca para sincronizar','Tap to sync')];
  return syncMsg ? ['wait', syncMsg] : ['ok',L('Guardado en tu Drive','Saved to your Drive')];
}
function paintSync() { for (const el of document.querySelectorAll('.sync')) { const [k,t] = syncLabel(); el.dataset.k = k; el.querySelector('span').textContent = t; } }

// ---------- piezas ----------
const P = {
  home:'<path d="M4 11 12 4l8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z"/>', list:'<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>',
  debt:'<rect x="3" y="5.5" width="18" height="13" rx="2.5"/><path d="M3 10h18M7 15h3"/>', goal:'<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4"/><path d="M12 12h.01"/>',
  inv:'<path d="M4 17 9.5 11l4 4L20 7.5M15 7h5v5"/>', plus:'<path d="M12 5v14M5 12h14"/>', gear:'<path d="M10.2 5.6 10.4 2.9 13.6 2.9 13.8 5.6 15.3 6.3 17.3 4.5 19.5 6.7 17.7 8.7 18.4 10.2 21.1 10.4 21.1 13.6 18.4 13.8 17.7 15.3 19.5 17.3 17.3 19.5 15.3 17.7 13.8 18.4 13.6 21.1 10.4 21.1 10.2 18.4 8.7 17.7 6.7 19.5 4.5 17.3 6.3 15.3 5.6 13.8 2.9 13.6 2.9 10.4 5.6 10.2 6.3 8.7 4.5 6.7 6.7 4.5 8.7 6.3z"/><circle cx="12" cy="12" r="2.8"/>',
  paste:'<rect x="5" y="5" width="14" height="16" rx="2.5"/><path d="M9 5V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v1a1 1 0 0 1-1 1h-4a1 1 0 0 1-1-1zM12 10v7M9 14l3 3 3-3"/>', cam:'<path d="M4 8h3l1.5-2.5h7L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13" r="3.5"/>', text:'<path d="M5 6h14M5 11h14M5 16h8"/>',
  left:'<path d="m14 6-6 6 6 6"/>', right:'<path d="m10 6 6 6-6 6"/>', x:'<path d="m6 6 12 12M18 6 6 18"/>', check:'<path d="m5 12.5 4.5 4.5L19 7.5"/>', flag:'<path d="M6 21V4M6 5h11l-2.5 4L17 13H6"/>', pause:'<path d="M9 6v12M15 6v12"/>', alert:'<path d="M12 4 2.8 19.5h18.4zM12 10v4M12 17h.01"/>', clock:'<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  plan:'<path d="M12 3.500v8.500l6 6A8.500 8.500 0 1 1 12 3.500z"/><path d="M15.500 4.200a8.500 8.500 0 0 1 4.800 8.800"/>', folder:'<path d="M3.500 7a1.500 1.500 0 0 1 1.500-1.500h4l2 2.500h8a1.500 1.500 0 0 1 1.500 1.500v8a1.500 1.500 0 0 1-1.500 1.500H5A1.500 1.500 0 0 1 3.500 17.500z"/>', ask:'<circle cx="12" cy="12" r="8.500"/><path d="M9.600 9.700a2.400 2.400 0 1 1 3.400 2.200c-.7.4-1 .8-1 1.600M12 16.300h.01"/>', sheet:'<rect x="4" y="4" width="16" height="16" rx="2.500"/><path d="M4 9.500h16M10 9.500V20"/>',
  chat:'<path d="M5 5h14a1.500 1.500 0 0 1 1.500 1.500v8a1.500 1.500 0 0 1-1.500 1.500h-7l-4.500 3.500V16H5a1.500 1.500 0 0 1-1.500-1.500v-8A1.500 1.500 0 0 1 5 5z"/><path d="M8.500 10.500h.01M12 10.500h.01M15.500 10.500h.01"/>',
  up:'<path d="M12 19V5M6 11l6-6 6 6"/>', repeat:'<path d="M5 9h12l-3-3M19 15H7l3 3"/>', cloud:'<path d="M7 18.5h10a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.1 11 3.8 3.8 0 0 0 7 18.5z"/>', share:'<path d="M12 15V4M8 7.5 12 4l4 3.5M5 12v7h14v-7"/>',
  tag:'<path d="M4 5v6.500L12.500 20 20 12.500 11.500 4H5a1 1 0 0 0-1 1z"/><path d="M8 8h.01"/>',
  'Mercado':'<path d="M4 5h2l2 10h9l2-7H7"/><path d="M9 19h.01M16 19h.01"/>','Restaurantes':'<path d="M7 4v16M4.5 4v4a2.5 2.5 0 0 0 5 0V4M17 20V4c-2 1-3 3.500-3 7h3"/>','Transporte':'<path d="M5 16v-4l2-5h10l2 5v4zM5 12h14M7 16v2M17 16v2"/>','Casa':'<path d="M4 11 12 4l8 7v8a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1z"/>','Servicios':'<path d="M13 3 5 13.500h6L10 21l8-10.500h-6z"/>','Salud':'<path d="M12 20s-7.500-4.500-7.500-10A4 4 0 0 1 12 7.500 4 4 0 0 1 19.500 10c0 5.500-7.500 10-7.500 10z"/>','Compras':'<path d="M5 8h14l-1 12H6zM9 8a3 3 0 0 1 6 0"/>','Entretenimiento':'<path d="M4 7h16v3.500a1.500 1.500 0 0 0 0 3V17H4v-3.500a1.500 1.500 0 0 0 0-3zM14 7v10"/>','Suscripciones':'<rect x="3.500" y="5" width="17" height="12" rx="2"/><path d="m10.500 8.500 4 2.500-4 2.500zM8 20h8"/>','Educación':'<path d="M12 6c-2-1.500-5-2-8-2v14c3 0 6 .5 8 2 2-1.500 5-2 8-2V4c-3 0-6 .5-8 2zM12 6v14"/>','Otros':'<path d="M6 12h.01M12 12h.01M18 12h.01"/>'
};
const ico = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${P[n] || (Object.hasOwn(C.CATS,n) ? P.tag : P.up)}</svg>`;
const btn = (a, t, c = '', d = '') => `<button type="button" class="b ${c}" data-a="${a}" ${d}>${t}</button>`;
const bar = (x, of, c = '') => `<div class="bar ${c}"><i style="width:${of > 0 ? Math.max(0,Math.min(100, x/of*100)) : 0}%"></i></div>`;
const empty = (i, h, p, b) => `<div class="empty">${ico(i)}<h3>${h}</h3><p>${p}</p>${b}</div>`;

const rows = m => [...m.tx, ...m.paso];
const txRow = (x, noDate) => `<button type="button" class="row" data-a="tx" data-id="${esc(x.id)}"><span class="ic ${x.t}">${ico(x.t === 'ingreso' ? 'plus' : x.t === 'paso' ? 'repeat' : x.c)}</span><span class="g"><b>${esc(x.d)}</b><small>${esc(tr(x.c))}${noDate === true ? '' : ` · ${C.dName(x.f)}`}${x.main !== undefined ? ` · ≈ ${M(x.main)}` : x.o ? ` · ${esc(C.money(x.o.a, x.o.c))}` : ''}${C.payName(R,x) ? ` · ${esc(C.payName(R,x))}` : ''}</small></span><span class="amt ${x.t}">${x.t === 'paso' ? ['−','','+'][C.PASO[x.c]+1] ?? '' : x.t === 'ingreso' ? '+' : '−'}${x.main !== undefined ? esc(C.money(x.a, x.o.c)) : M(x.a)}</span></button>`;
const byDate = (a,b) => a.f === b.f ? b.u - a.u : a.f < b.f ? 1 : -1;
const monthNav = () => `<div class="mnav"><button type="button" data-a="mes" data-n="-1" ${L('aria-label="Mes anterior"','aria-label="Previous month"')}>${ico('left')}</button><b>${C.mName(cur,1)}</b><button type="button" data-a="mes" data-n="1" ${L('aria-label="Mes siguiente"','aria-label="Next month"')} ${cur >= C.ym(C.ymd()) ? 'disabled' : ''}>${ico('right')}</button></div>`;
const PAIRS = [[['movimientos',L('Gastos','Expenses')],['plan','Plan'],['metas',L('Metas','Goals')]],[['ahorros',L('Ahorros','Savings')],['inversiones',L('Inversiones','Investments')]]];
const pair = () => { const p = PAIRS.find(p => p.some(([v]) => v === view)); return p ? `<div class="seg pair">${p.map(([v,t]) => `<button type="button" data-a="ir" data-v="${v}" aria-pressed="${v === view}">${t}</button>`).join('')}</div>` : ''; };
const driveCard = () => Drive.available && !Drive.enabled() && !demo ? `<section class="card half dcard"><span class="ic">${ico('folder')}</span><div>${L('<h2>Guárdalo en tu Google Drive</h2><p class="mute">Un toque y ves lo mismo en la compu y el teléfono.</p>','<h2>Save it to your Google Drive</h2><p class="mute">One tap and you see the same thing on your phone and computer.</p>')}${btn('drive',L('Conectar','Connect'),'sm dark')}</div></section>` : '';
const head = (t, extra = '') => `<header class="top"><h1>${t}</h1>${extra}<button type="button" class="round ask" data-a="chat" ${L('aria-label="Chat: pregunta por tu dinero" title="Pregunta por tu dinero"','aria-label="Ask about your money" title="Ask about your money"')}>${ico('chat')}<span>${L('Chat','Ask')}</span></button><button type="button" class="round" data-a="ajustes" ${L('aria-label="Ajustes"','aria-label="Settings"')}>${ico('gear')}</button></header>${pair()}`;

// Pegar un screenshot copiado, sin buscarlo en la galería. Solo imágenes: el texto copiado nunca se lee.
let pasting = false, down = 0, calm = 0;
for (const [n,v] of [['pointerdown',1],['pointerup',0],['pointercancel',0]]) document.addEventListener(n, () => { down = v && Date.now(); }, true);
// Redibujar sin que la persona lo pida (llegó algo de Drive o la tasa): espera a que suelte el dedo, o su toque caería en un botón que ya no existe
function calmRender() {
  clearTimeout(calm); if (pasting || Date.now() - down < 2000) { calm = setTimeout(calmRender, 150); return; }
  if ($('main') && !sheet.open) render();
}
const canPaste = !!(navigator.clipboard?.read && window.ClipboardItem), pasteBtn = (c = '', d = '') => canPaste ? btn('pegar',ico('paste')+L('Pegar screenshot','Paste screenshot'),c,d) : '';
let part = '', daySel = 0, sumOpen = false, moreCats = false, allCats = false;
// Un trozo de dona con esquinas redondeadas. a0 y a1 en radianes desde arriba; o, i = radio de fuera y de dentro
function slice(a0, a1, o, i, gap = 2.2) {
  const p = (r, a) => `${(60 + r*Math.sin(a)).toFixed(2)} ${(60 - r*Math.cos(a)).toFixed(2)}`, go = gap/2/o, gi = gap/2/i, [b0,b1,c0,c1] = [a0+go,a1-go,a0+gi,a1-gi], c = Math.max(.2, Math.min(4.5, (o-i)/2, (c1-c0)*i/2)), big = r => a1 - a0 - gap/r - 2*c/r > Math.PI ? 1 : 0;
  return `M${p(o,b0+c/o)}A${o} ${o} 0 ${big(o)} 1 ${p(o,b1-c/o)}Q${p(o,b1)} ${p(o-c,b1)}L${p(i+c,c1)}Q${p(i,c1)} ${p(i,c1-c/i)}A${i} ${i} 0 ${big(i)} 0 ${p(i,c0+c/i)}Q${p(i,c0)} ${p(i+c,c0)}L${p(o-c,b0)}Q${p(o,b0)} ${p(o,b0+c/o)}Z`;
}
// Anillo. parts = [{k, n, v, col, thin?}]; sel = trozo elegido; act = acción al tocar. Entra girando la primera vez que se ve.
const ringSeen = {};
function ring(id, parts, sel, act, total, label, title) {
  const tot = C.sum(parts, x => x.v), least = parts.length > 1 ? .022 : 0, w = parts.map(x => Math.max(least, x.v/tot)), sum = w.reduce((a,b) => a+b, 0), on = parts.find(x => x.k === sel), sig = JSON.stringify([cur,parts.map(x => [x.k,x.v])]), fresh = ringSeen[id] !== sig; let at = 0;
  const pct = x => `${Math.round(x.v/tot*100) || '<1'}%`, segs = parts.map((x,i) => {
    const a0 = at, a1 = at += w[i]/sum*2*Math.PI, mid = (a0+a1)/2, [o,n] = x.thin ? [48,41] : [53,36], at2 = `class="seg-d ${on ? on === x ? 'on' : 'off' : ''}" style="fill:${x.col};--x:${(Math.sin(mid)*3).toFixed(2)}px;--y:${(-Math.cos(mid)*3).toFixed(2)}px" data-a="${act}" data-k="${esc(x.k)}" data-n="${esc(x.n)}\n${pct(x)}" data-v="${esc(M(x.v,1))}"`;
    return parts.length > 1 ? `<path ${at2} d="${slice(a0,a1,o,n)}"/>` : `<path ${at2} fill-rule="evenodd" d="M60 ${60-o}a${o} ${o} 0 1 1 0 ${2*o}a${o} ${o} 0 1 1 0 ${-2*o}ZM60 ${60-n}a${n} ${n} 0 1 1 0 ${2*n}a${n} ${n} 0 1 1 0 ${-2*n}Z"/>`; }).join('');
  return `<div class="ring ${fresh ? 'wait' : ''}" data-id="${id}" data-sig="${esc(sig)}" data-v="${esc(M(total,1))}" data-n="${esc(label)}" data-t="${total}"><svg viewBox="0 0 120 120" role="img" aria-label="${title}"><mask id="mk-${id}" maskUnits="userSpaceOnUse" x="0" y="0" width="120" height="120"><circle class="sweep" cx="60" cy="60" r="44" pathLength="100"/></mask><g mask="url(#mk-${id})">${segs}</g></svg><div><b>${on ? M(on.v,1) : M(total,1)}</b><small>${on ? `${esc(on.n)}\n${pct(on)}` : label}</small></div></div>`;
}
// Elegir un trozo sin redibujar, para que el cambio sea suave
function ringPick(box, k) {
  const r = box.querySelector('.ring'), on = k && [...r.querySelectorAll('.seg-d')].find(x => x.dataset.k === k), d = (on || r).dataset, mid = r.lastElementChild; r.dataset.done = 1;
  for (const x of r.querySelectorAll('.seg-d')) { x.classList.toggle('on', x === on); x.classList.toggle('off', !!on && x !== on); }
  for (const b of box.querySelectorAll('li button')) { b.classList.toggle('on', !!on && b.dataset.k === k); if (b.hasAttribute('aria-pressed')) b.setAttribute('aria-pressed', !!on && b.dataset.k === k); }
  mid.children[0].textContent = d.v; mid.children[1].textContent = d.n; mid.classList.remove('pop'); void mid.offsetWidth; mid.classList.add('pop');
}
const still = matchMedia('(prefers-reduced-motion:reduce)');
const ringEye = 'IntersectionObserver' in window ? new IntersectionObserver(l => { for (const e of l) if (e.isIntersecting) { ringEye.unobserve(e.target); ringGo(e.target); } }, {threshold:.45}) : null;
function ringGo(r) {
  r.classList.remove('wait'); ringSeen[r.dataset.id] = r.dataset.sig; if (still.matches) return; r.classList.add('go');
  const b = r.querySelector('b'), tot = +r.dataset.t, t0 = performance.now(), end = () => { if (!r.dataset.done) { r.dataset.done = 1; b.textContent = r.dataset.v; } };
  if (b.textContent !== r.dataset.v) return; setTimeout(end, 900);
  requestAnimationFrame(function f(t) { if (r.dataset.done) return; const p = Math.min(1, Math.max(0, (t - t0)/800)); if (p === 1) return end(); b.textContent = M(tot*(1 - (1-p)**3),1); requestAnimationFrame(f); });
}
const rings = () => { for (const r of document.querySelectorAll('.ring.wait')) ringEye && !still.matches ? ringEye.observe(r) : ringGo(r); };
function donut(m) {
  const parts = [[L('Inversiones','Investments'),m.inv,'--s1'],[L('Gastos','Expenses'),m.exp,'--s2'],[L('Ahorros','Savings'),m.goal,'--s3'],[L('Deudas','Debts'),m.debt,'--s4']].filter(p => p[1] > 0);
  const out = C.sum(parts, p => p[1]), tot = Math.max(C.r2(m.inc + (m.back||0)), out);
  if (!tot) return `<p class="mute">${L('Cuando agregues movimientos verás aquí a dónde va tu dinero.','Once you add transactions, you’ll see where your money goes.')}</p>`;
  if (tot > out) parts.push([L('Disponible','Available'), C.r2(tot-out), '--rest']);
  const l = parts.map(([n,v,c]) => ({k:n, n, v, col:`var(${c})`, thin:c === '--rest'}));
  return `<div class="donut">${ring('dona', l, part, 'parte', out, L('salió','went out'), L('Reparto del mes','This month’s breakdown'))}<ul>${l.map(x => `<li><button type="button" data-a="parte" data-k="${x.k}" aria-pressed="${x.k === part}"><i style="background:${x.col}"></i><span>${x.n}</span><b>${M(x.v)}</b><small>${Math.round(x.v/tot*100)}%</small></button></li>`).join('')}</ul></div>`;
}
// Donut de categorías. Cada una tiene su color; si le toca al lado de uno parecido, usa el siguiente libre.
const HUES = ['#257de0','#f47230','#00b894','#f2a600','#ee7fac','#008a17','#6a4ce2','#ec4647'], CLOSE = ['06','13','14','15','17','24','47'];
function hues(l) {
  const own = Object.keys(C.CATS).filter(c => c !== 'Otros'), used = [], near = (a,b) => CLOSE.includes([a,b].sort().join(''));
  return l.map((c,i) => {
    if (c === 'Otros') { used.push(-1); return '#8090a6'; }
    const k = Math.max(0,own.indexOf(c)) % 8, free = [k,...HUES.keys()].filter(h => !used.includes(h)), h = free.find(h => !near(h,used[i-1]) && !(i === l.length-1 && near(h,used[0]))) ?? free[0]; used.push(h); return HUES[h];
  });
}
let catSel = '', cut = 'cats';
const CUTS = [['cats',L('Categoría','Category')],['dias',L('Día','Day')],['dona',L('Todo','Overall')]];
const cutView = m => cut === 'dias' ? `<div id="dias">${daily(m)}</div>` : cut === 'dona' ? `<div id="dona">${donut(m)}</div>` : `<div id="cats">${catDonut(m)}</div>${btn('ano',ico('plan')+L('Ver el año completo','See the full year'),'full')}`;
function catDonut(m) {
  const all = Object.entries(m.cats).filter(x => x[1] > 0).sort((a,b) => b[1]-a[1]), l = all.length > 7 ? all.slice(0,6) : all, more = all.slice(l.length), col = hues(l.map(x => x[0]));
  const parts = l.map(([c,v],i) => ({k:c, c, n:tr(c), v, col:col[i]})); if (more.length) parts.push({k:'+', c:'+', n:L(`${more.length} más`,`${more.length} more`), v:C.sum(more, x => x[1]), col:'var(--rest)'});
  const tot = C.sum(parts, x => x.v), on = parts.find(x => x.c === catSel); if (!tot) return '';
  return `<div class="donut">${ring('cats', parts, catSel, 'trozo', tot, L('en total','in total'), L('Gasto por categoría','Spending by category'))}<ul>${parts.map(x => `<li><button type="button" ${x.c === '+' ? 'data-a="ano"' : `data-a="categoria" data-c="${esc(x.c)}"`} data-k="${esc(x.c)}" class="${on === x ? 'on' : ''}"><i style="background:${x.col}"></i><span>${esc(x.n)}</span><b>${M(x.v)}</b><small>${Math.round(x.v/tot*100) || '<1'}%</small></button></li>`).join('')}</ul></div>`;
}
function daily(m) {
  const max = Math.max(...m.days), today = C.ymd(), isCur = C.ym(today) === cur, d0 = +today.slice(8,10), n = isCur ? d0 : m.days.length;
  if (!max) return `<p class="mute">${L(`Sin gastos en ${C.mName(cur)}.`,`No expenses in ${C.mName(cur)}.`)}</p>`;
  const d = daySel && daySel <= n ? daySel : n, l = m.tx.filter(x => x.t === 'gasto' && +x.f.slice(8,10) === d).sort((a,b) => b.a-a.a);
  return `<div class="days" role="group" ${L('aria-label="Gasto por día"','aria-label="Spending by day"')}>${m.days.map((v,i) => `<button type="button" data-a="dia" data-n="${i+1}" ${i+1 > n ? 'disabled' : ''} ${L(`aria-label="Día ${i+1}: ${M(v)}"`,`aria-label="Day ${i+1}: ${M(v)}"`)} aria-pressed="${i+1 === d}"><i style="height:${v ? Math.max(3, v/max*100) : 0}%"></i></button>`).join('')}</div><div class="axis"><span>1</span><span>${Math.round(m.days.length/2)}</span><span>${m.days.length}</span></div>
  <div class="dsel"><button type="button" data-a="dia" data-n="${d-1}" ${L('aria-label="Día anterior"','aria-label="Previous day"')} ${d < 2 ? 'disabled' : ''}>${ico('left')}</button><div aria-live="polite"><b>${isCur && d === d0 ? L('Hoy','Today') : L(`${d} de ${C.mName(cur)}`,`${C.mName(cur)} ${d}`)} · ${M(m.days[d-1])}</b><small>${l.length ? esc(l.slice(0,3).map(x => x.d).join(', ')) + (l.length > 3 ? L(` y ${l.length-3} más`,` and ${l.length-3} more`) : '') : L('Sin gastos este día','Nothing spent this day')}</small></div><button type="button" data-a="dia" data-n="${d+1}" ${L('aria-label="Día siguiente"','aria-label="Next day"')} ${d >= n ? 'disabled' : ''}>${ico('right')}</button></div>
  <p class="mute">${L(`En promedio, ${M(C.r2(m.exp/n))} al día.`,`On average, ${M(C.r2(m.exp/n))} a day.`)}</p>`;
}
function catBars(m, max = 99) {
  const l = Object.entries(m.cats).sort((a,b) => b[1]-a[1]), two = m.main && curV === 'b', B = m.main ? {} : S().budgets || {}, $m = v => two ? esc(C.money(v,S().cur2)) : M(v), top = l[0]?.[1];
  return l.slice(0,max).map(([c,v]) => { const b = B[c], over = b && v > b; return `<button type="button" class="cat" data-a="categoria" data-c="${esc(c)}"><span class="ic">${ico(c)}</span><span class="g"><span class="ln"><b>${esc(tr(c))}</b><span>${$m(v)}${two ? ` <small>≈ ${M(m.main[c])}</small>` : b ? L(` <small>de ${M(b,1)}</small>`,` <small>of ${M(b,1)}</small>`) : ''}</span></span>${bar(v, b || top, over ? 'over' : '')}${over ? `<small class="bad">${L(`Te pasaste por ${M(v-b)}</small>`,`Over by ${M(v-b)}</small>`)}` : ''}</span></button>`; }).join('') || `<p class="mute">${L('Todavía no hay gastos este mes.','No expenses this month yet.')}</p>`;
}
const DS = {saldada:['ok',L('Saldada','Paid off')],pagada:['ok',L('Pagada este mes','Paid this month')],libre:['',L('Sin cuota fija','No fixed payment')],proxima:['',L('Empieza el próximo mes','Starts next month')],pendiente:['warn',L('Pendiente','Due')],vencida:['bad',L('Vencida','Overdue')]};
function dueRow(d) {
  const s = C.debtDue(R,d); return `<div class="row"><span class="ic">${ico('debt')}</span><span class="g"><b>${esc(d.n)}</b><small>${s.s === 'vencida' ? L(`Venció el ${s.due}`,`Was due on day ${s.due}`) : s.in === 0 ? L('Vence hoy','Due today') : L(`Vence el ${s.due}`,`Due on day ${s.due}`)}</small>${L(`<small>Faltan ${M(s.need)}</small>`,`<small>${M(s.need)} to go</small>`)}</span>${btn('pagar',L('Ya pagué','I paid'),'sm dark',`data-id="${esc(d.id)}"`)}</div>`;
}
const tipRow = t => `<button type="button" class="row tipr" data-a="ir" data-v="${t.go}"><span class="ic ${t.w >= 85 ? 'hot' : ''}">${ico(t.i)}</span><span class="g"><b>${esc(t.h)}</b><small>${esc(t.p)}</small></span>${ico('right')}</button>`;

// ---------- pantallas ----------
// Primeros pasos: uno a la vez, el que toca lleva el botón
const links = () => ({drive:!Drive.available || Drive.enabled(), ia:!!AI.getKey()});
const conRow = (on, i, h, t, a) => `<div class="con"><span class="ic">${ico(on ? 'check' : i)}</span><span class="g"><b>${h}</b><small>${on ? L('Listo','Done') : t}</small></span>${on ? '' : btn(a,L('Conectar','Connect'),'sm dark')}</div>`;
const PASOS = {
  conectar: [L('Conecta todo','Connect everything'),L('Una sola vez, y es gratis. Así tus datos quedan a salvo y las fotos y archivos se leen solos.','Just once, and it’s free. Your data stays safe and photos and files get read for you.'), () => { const k = links(); return conRow(k.drive,'folder','Google Drive',L('Guarda tus datos y los ves en todos tus aparatos','Saves your data and shows it on all your devices'),'drive') + conRow(k.ia,'cam',L('Leer fotos y archivos con IA','Read photos and files with AI'),L('Lee facturas y capturas del banco','Reads receipts and bank screenshots'),'ia'); }],
  ingreso: [L('Pon tu ingreso','Add your income'),L('Tu sueldo o lo que te entró este mes. Con eso sabemos cuánto tienes disponible.','Your salary or whatever came in this month. That tells us how much you have available.'), () => btn('nuevo',ico('plus')+L('Poner mi ingreso','Add my income'),'dark','data-t="ingreso"')],
  gasto: [L('Anota tu primer gasto','Add your first expense'),L('A mano, con una foto o con un archivo del banco. Lo restamos de tu ingreso.','By hand, with a photo or with a file from your bank. We take it off your income.'), () => btn('nuevo',ico('plus')+L('Agregar gasto','Add expense'),'dark') + btn('foto',ico('cam')+L('Foto o archivo','Photo or file'))],
  fijo: [L('Agrega lo que se repite','Add what repeats'),L('Alquiler, sueldo, suscripciones. Cuando toque, te lo proponemos y tú confirmas.','Rent, salary, subscriptions. When it’s time, we suggest it and you confirm.'), () => btn('fijo',ico('plus')+L('Agregar un fijo','Add recurring'),'dark')],
  cuentas: [L('Suma tus deudas, ahorros o metas','Add your debts, savings or goals'),L('Así te decimos cuánto apartar cada mes.','So we can tell you how much to set aside each month.'), () => btn('deuda',L('Una deuda','A debt')) + btn('meta',L('Un ahorro','Savings')) + btn('objetivo',L('Una meta','A goal'))]
};
function guideCard(g) {
  return `<section class="card full guide"><div class="hd">${L(`<h2>Primeros pasos</h2><small class="mute">${g.n} de ${g.l.length}</small>`,`<h2>Getting started</h2><small class="mute">${g.n} of ${g.l.length}</small>`)}</div><ol>${g.l.map((s,i) => { const [h,t,b] = PASOS[s.id], on = s.id === g.now; return `<li class="${s.ok ? 'ok' : on ? 'on' : ''}" ${on ? 'aria-current="step"' : ''}><i>${s.ok ? ico('check') : i+1}</i><div><b>${h}</b>${s.opt && !s.ok && s.id !== 'conectar' ? L('<small>Opcional</small>','<small>Optional</small>') : ''}${on ? `<p>${t}</p><div class="acts">${b()}${s.opt ? btn('guiapaso',s.id === 'conectar' ? L('Lo hago después','I’ll do it later') : L('Saltar','Skip'),'link',`data-n="${s.id}"`) : ''}</div>` : ''}</div></li>`; }).join('')}</ol>${btn('guiapaso',L('Ocultar la guía','Hide this guide'),'link full','data-n="todo"')}</section>`;
}
const V = {
  inicio() {
    const m = C.month(R,cur), now = C.ymd(), isCur = C.ym(now) === cur, dl = C.live(R,'debt'), due = dl.filter(d => C.debtDue(R,d).need > 0);
    const pl = C.plan(R,cur), fx = isCur ? C.fixDue(R) : [], fxOut = C.sum(fx.filter(e => e.x.t === 'gasto' && C.ym(e.f) === cur), e => C.fixAmt(R,e.x)), need = isCur ? C.r2(C.sum(due.filter(d => !d.card), d => C.debtDue(R,d).need) + pl.pend + fxOut) : 0, wl = [due.some(d => !d.card) && L('cuotas','debt payments'), pl.pend && L('ahorro','savings'), fxOut && L('gastos fijos','recurring bills')].filter(Boolean), what = wl.length > 1 ? wl.slice(0,-1).join(', ') + L(' y ',' and ') + wl.at(-1) : wl[0], day = +now.slice(8,10), dm = C.daysIn(cur), left = dm - day + 1, per = C.r2((m.free - need)/left);
    const owe = C.sum(dl, d => Math.max(0,C.debtLeft(R,d))), sv = C.sum(C.live(R,'goal'), g => C.goalHas(R,g)), iv = C.sum(C.live(R,'inv'), i => C.invVal(R,i));
    const ts = isCur ? C.tips(R).filter(t => !(t.go === 'deudas' && t.w >= 90)).slice(0,3) : [], last = rows(m).sort(byDate).slice(0,5), nm = S().name; // las cuotas ya salen en Lo que viene
    const pp = C.plan(R,cur), tg = C.targets(R).filter(t => t.s !== 'terminada').length, tiles = [['movimientos','list',L('Gastos','Expenses'),M(m.exp,1),L('este mes','this month')],['plan','plan','Plan',pp.inc && pp.set ? `${Math.round(pp.total/pp.inc*100)}%` : '–',pp.inc && pp.set ? L('repartido','planned') : L('sin hacer','not set yet')],['metas','flag',L('Metas','Goals'),tg || '–',tg ? L('en curso','in progress') : L('crea una','create one')],['deudas','debt',L('Deudas','Debts'),M(owe,1),L('por pagar','left to pay')],['ahorros','goal',L('Ahorros','Savings'),M(sv,1),L('guardado','put away')],['inversiones','inv',L('Inversiones','Investments'),M(iv,1),L('valen hoy','worth now')]];
    const lines = [['+',L('Ingresos','Income'),m.inc],['−',L('Gastos','Expenses'),m.exp],['−',L('Pagos de deudas','Debt payments'),m.debt],['−',L('Ahorro','Savings'),m.goal],['−',L('Inversión','Investments'),m.inv], ...(m.back ? [[m.back < 0 ? '−' : '+',L('Devuelto y pagado por otros','Paid back and paid for others'),Math.abs(m.back)]] : [])];
    const g = isCur && !demo ? C.guide(R, links()) : null, first = g && !m.inc && !m.exp, has = x => !g || x; // al empezar solo se muestra lo que ya tiene algo
    return `${head(nm ? L(`Hola, ${esc(nm)}`,`Hi, ${esc(nm)}`) : L('Tu resumen','Your overview'), monthNav())}
    <section class="hero"><p>${isCur ? L('Disponible este mes','Available this month') : L(`Lo que quedó en ${C.mName(cur)}`,`What was left in ${C.mName(cur)}`)}</p><div class="big">${M(m.free)}</div>
      <p class="sub">${first ? L('Sigue los pasos de aquí abajo para empezar.','Follow the steps below to get started.') : !m.inc ? L('Agrega tu ingreso del mes para completar esta cuenta.','Add this month’s income to complete the picture.') : !isCur ? L(`De ${M(m.inc)} que entraron.`,`Out of ${M(m.inc)} that came in.`) : m.free < 0 ? L('Este mes está saliendo más de lo que entra.','More is going out than coming in this month.') : need > m.free ? L(`Ojo: faltan ${M(need)} para ${what} y no alcanza.`,`Heads up: you still need ${M(need)} for ${what}, and it won’t cover it.`) : L(`Puedes gastar ${M(per)} al día${need ? `, ya apartando ${M(need)} para ${what}` : ''}.`,`You can spend ${M(per)} a day${need ? `, with ${M(need)} already set aside for ${what}` : ''}.`)}</p>
      ${isCur ? `<div class="hbar">${L(`<span>Día ${day} de ${dm}</span>`,`<span>Day ${day} of ${dm}</span>`)}<span>${left === 1 ? L('Último día del mes','Last day of the month') : L(`Quedan ${left - 1} días`,`${left - 1} ${left === 2 ? 'day' : 'days'} left`)}</span>${bar(day,dm)}</div>` : ''}
      ${first ? '' : `<div class="quick">${m.inc ? btn('nuevo',ico('plus')+L('Agregar','Add'),'lime') : btn('nuevo',ico('plus')+L('Poner mi ingreso','Add my income'),'lime','data-t="ingreso"')}${btn('foto',ico('cam')+L('Foto o archivo','Photo or file'),'glass')}${pasteBtn('glass')}</div>`}</section>
    ${g ? guideCard(g) : ''}
    ${has(m.inc || m.exp) ? `<section class="card sums"><details class="calc" ${sumOpen || innerWidth > 760 ? 'open' : ''}><summary>${L(`<h2>¿De dónde sale ${isCur ? 'lo disponible' : 'este número'}?</h2>`,`<h2>${isCur ? 'How is “available” worked out?' : 'How is this worked out?'}</h2>`)}${ico('right')}</summary>${lines.map(([s,n,v]) => `<div class="ln"><span><em>${s}</em>${n}</span><b>${M(v)}</b></div>`).join('')}<div class="ln tot"><span>${L('<em>=</em>Disponible</span>','<em>=</em>Available</span>')}<b>${M(m.free)}</b></div></details></section>` : ''}
    <section class="tiles">${tiles.map(([v,i,n,x,t]) => `<button type="button" class="card tile" data-a="ir" data-v="${v}"><span class="ic">${ico(i)}</span><small>${n}</small><b>${x}</b><i>${t}</i></button>`).join('')}</section>
    ${nextCard(fx, isCur ? due : [])}
    ${ts.length && !first ? `<section class="card half">${L('<h2>Consejos para ti</h2>','<h2>Tips for you</h2>')}${ts.map(tipRow).join('')}</section>` : ''}
    ${has(m.exp) ? `<section class="card half"><div class="hd">${L('<h2>En qué se va tu dinero</h2>','<h2>Where your money goes</h2>')}</div><div class="seg full cuts" role="group" ${L('aria-label="Ver por"','aria-label="View by"')}>${CUTS.map(([k,t]) => `<button type="button" data-a="corte" data-k="${k}" aria-pressed="${cut === k}">${t}</button>`).join('')}</div><div id="corte">${cutView(m)}</div></section>` : ''}
    ${has(last.length) ? `<section class="card half"><div class="hd">${L('<h2>Lo último que anotaste</h2>','<h2>Latest activity</h2>')}${btn('ir',L('Ver todo','See all'),'link','data-v="movimientos"')}</div>${last.map(x => txRow(x)).join('') || empty('list',L('Nada por aquí todavía','Nothing here yet'),L('Agrega un gasto a mano, o sube una foto o un archivo.','Add an expense by hand, or upload a photo or file.'),btn('nuevo',L('Agregar el primero','Add the first one'),'dark'))}</section>` : ''}
    ${isCur ? goalsCard() : ''}
    ${curCard()}
    ${g?.now === 'conectar' ? '' : driveCard()}`;
  },
  plan() {
    const p = C.plan(R,cur), m = p.used, inc = m.tx.filter(x => x.t === 'ingreso').sort(byDate), before = C.month(R,C.addM(cur,-1)).tx.filter(x => x.t === 'ingreso'), mn = C.mName(cur);
    const rows = [['debt',L('Deudas','Debts'),p.debt,m.debt],['goal',L('Ahorro','Savings'),p.ahorro,m.goal],['inv',L('Inversión','Investments'),p.inversion,m.inv],...Object.entries(p.cats).sort((a,b) => b[1]-a[1]).map(([c,v]) => [c,tr(c),v,m.cats[c]||0])].filter(x => x[2] > 0);
    const extra = Object.entries(m.cats).filter(([c]) => !p.cats[c]), ex = C.sum(extra, x => x[1]);
    return `${head(L('Plan del mes','Monthly plan'), monthNav())}
    <section class="hero">${L(`<p>Lo que entró en ${mn}</p>`,`<p>What came in during ${mn}</p>`)}<div class="big">${M(p.inc)}</div><p class="sub">${!p.inc ? L('Empieza por aquí: anota lo que te entró este mes.','Start here: add what came in this month.') : !p.set ? L('Ahora decide cuánto va a cada cosa.','Now decide how much goes where.') : p.rest < 0 ? L(`Repartiste ${M(-p.rest)} de más.`,`You planned ${M(-p.rest)} too much.`) : p.rest > 0 ? L(`Te quedan ${M(p.rest)} por repartir.`,`You have ${M(p.rest)} left to plan.`) : L('Cada peso ya tiene destino.','All of it has a purpose.')}</p>
      ${p.inc && p.set ? `<div class="hbar">${L('<span>Repartido</span>','<span>Planned</span>')}<span>${Math.round(p.total/p.inc*100)}%</span>${bar(p.total,p.inc)}</div>` : ''}<div class="quick">${btn('nuevo',ico('plus')+L('Agregar ingreso','Add income'),'lime','data-t="ingreso"')}${!inc.length && before.length && !C.fixes(R).some(x => x.t === 'ingreso') ? btn('repetir',ico('repeat')+L(`Repetir los de ${C.mName(C.addM(cur,-1))}`,`Repeat ${C.mName(C.addM(cur,-1))}’s`),'glass') : ''}</div></section>
    <section class="card sums">${L(`<h2>Tus ingresos de ${mn}</h2>`,`<h2>Your ${mn} income</h2>`)}${inc.map(x => txRow(x)).join('') || `<p class="mute">${L('Sueldo, trabajos extra, ventas: todo lo que te entre. Con eso calculamos lo que puedes gastar.','Salary, side work, sales: anything that comes in. We use it to work out what you can spend.')}</p>`}</section>
    ${fixPlan()}
    <section class="card full"><div class="hd">${L('<h2>Cuánto va a cada cosa</h2>','<h2>How much goes where</h2>')}${p.set ? btn('repartir',L('Cambiar','Change'),'link') : ''}</div>${p.set ? `<div class="plan">${rows.map(([i,n,v,u]) => { const save = i === 'goal' || i === 'inv' || i === 'debt', over = !save && u > v; return `<div class="cat"><span class="ic">${ico(i)}</span><span class="g"><span class="ln"><b>${esc(n)}</b><span class="${over ? 'bad' : ''}">${over ? `${L(`<small>Te pasaste</small> ${M(u-v)}`,`<small>Over by</small> ${M(u-v)}`)}` : u >= v ? (save ? L('Listo','Done') : L('Al límite','At the limit')) : L(`<small>${save ? 'Faltan' : 'Quedan'}</small> ${M(v-u)}`,`${M(v-u)} <small>${save ? 'to go' : 'left'}</small>`)}</span></span>${bar(u,v,over ? 'over' : '')}</span></div>`; }).join('')}</div>${ex > 0 ? `<p class="mute">${L(`Además gastaste ${M(ex)} en categorías sin límite: ${esc(extra.map(x => x[0]).join(', '))}.`,`You also spent ${M(ex)} in categories with no limit: ${esc(extra.map(x => tr(x[0])).join(', '))}.`)}</p>` : ''}` : empty('plan',L('Dale un destino a tu dinero','Give your money a purpose'),L('Pon cuánto quieres gastar y ahorrar en cada cosa. Si ya tienes gastos anotados, te proponemos un reparto.','Set how much you want to spend and save on each thing. If you already have expenses, we’ll suggest a split.'),btn('repartir',L('Hacer mi plan','Make my plan'),'dark'))}</section>`;
  },
  movimientos() {
    const two = C.hasTwo(R); if (!two) curV = ''; const m = curV ? C.onlyCur(R,cur,curV) : C.month(R,cur);
    return `${head(L('Gastos','Expenses'), monthNav())}${two ? `<div class="seg curs" role="group" ${L('aria-label="Moneda"','aria-label="Currency"')}>${[['',L('Todo','All')],['a',S().cur],['b',curN(S().cur2)]].map(([k,t]) => `<button type="button" data-a="moneda" data-k="${k}" aria-pressed="${curV === k}">${esc(t)}</button>`).join('')}</div>` : ''}${curV ? curTotals() : ''}
    <section class="card wide"><div class="filters"><input id="buscar" type="search" ${L('placeholder="Buscar" aria-label="Buscar movimientos"','placeholder="Search" aria-label="Search transactions"')} value="${esc(find)}"><div class="seg">${[['',L('Todo','All')],['gasto',L('Gastos','Expenses')],['ingreso',L('Ingresos','Income')]].map(([k,t]) => `<button type="button" data-a="solo" data-k="${k}" aria-pressed="${only === k}">${t}</button>`).join('')}</div></div><div id="lista">${txList(m)}</div>${btn('historial',ico('clock')+L('Ver historial de todos los meses','See history for every month'),'full','data-k="tx"')}</section>
    <section class="card side">${L('<h2>Por categoría</h2><p class="mute">Toca una categoría para ver cada mes y el año.</p>','<h2>By category</h2><p class="mute">Tap a category to see each month and the year.</p>')}${catBars(m, allCats || innerWidth > 760 ? 99 : 4)}${!allCats && innerWidth <= 760 && Object.keys(m.cats).length > 4 ? btn('todascats',L('Ver más categorías','See more categories'),'link') : ''}${btn('ano',ico('plan')+L('Ver el año completo','See the full year'),'full')}</section>`;
  },
  metas() {
    const p = C.targetPlan(R), l = p.list, h = new Set();
    if (!l.length) return `${head(L('Metas','Goals'))}<section class="card full">${empty('flag',L('¿A dónde quieres llegar?','Where do you want to get to?'),L('Elige un monto y un plazo. Lo dividimos por mes y te vamos sugiriendo qué hacer para llegar.','Pick an amount and a time frame. We split it by month and suggest ways to get there.'),btn('objetivo',L('Crear mi primera meta','Create my first goal'),'dark'))}</section>`;
    const parts = [['goal',L('Ahorro','Savings')],['inv',L('Inversión','Investments')],['debt',L('Deudas','Debts')]].filter(([k]) => p.T[k].need > 0);
    return `${head(L('Metas','Goals'))}<section class="hero slim"><p>${p.need ? L('Para tus metas, este mes','For your goals, this month') : L('Tus metas de este mes','Your goals this month')}</p><div class="big">${p.need ? M(p.need) : p.on.length ? L('Al día','On track') : `${l.length}`}</div><p class="sub">${p.need ? parts.map(([k,n]) => `${n} ${M(p.T[k].need)}`).join(' · ') : p.on.length ? L('Ya cumpliste lo que tocaba este mes.','You’ve done this month’s part.') : l.length === 1 ? L('Una meta guardada.','One saved goal.') : L('Metas guardadas.','Saved goals.')}</p><div class="quick">${btn('objetivo',ico('plus')+L('Nueva meta','New goal'),'lime')}</div></section>
    ${p.tips.length || p.fix ? `<section class="card full">${L('<h2>Sugerencias para llegar</h2>','<h2>Ideas to get there</h2>')}${p.tips.map(t => `<div class="row tipr"><span class="ic">${ico(t.i)}</span><span class="g"><b>${esc(t.h)}</b><small>${esc(t.p)}</small></span>${t.go ? btn('ir',L('Ir','Go'),'sm',`data-v="${t.go}"`) : `<button type="button" class="del" data-a="ocultar" data-n="${esc(t.id)}" ${L('aria-label="Ocultar por este mes"','aria-label="Hide for this month"')}>${ico('x')}</button>`}</div>`).join('')}${p.fix ? btn('metaplan',ico('plan')+L('Incluir en mi plan del mes','Add to my monthly plan'),'full') : ''}</section>` : ''}
    ${l.map(targetCard).join('')}`;
  },
  deudas() {
    const l = C.live(R,'debt').sort((a,b) => (C.debtLeft(R,b) > 0) - (C.debtLeft(R,a) > 0)), owe = C.sum(l, d => Math.max(0,C.debtLeft(R,d))), q = C.sum(l, d => C.debtDue(R,d).need);
    return `${head(L('Deudas','Debts'))}${l.length ? `<section class="hero slim">${L('<p>Debes en total</p>','<p>You owe in total</p>')}<div class="big">${M(owe)}</div><p class="sub">${q ? L(`Faltan ${M(q)} en cuotas de este mes.`,`${M(q)} still due this month.`) : L('Estás al día con las cuotas de este mes.','You’re up to date with this month’s payments.')}</p><div class="quick">${btn('deuda',ico('plus')+L('Nueva deuda','New debt'),'lime')}${btn('historial',ico('clock')+L('Historial','History'),'glass','data-k="debt"')}</div></section>` : ''}
    ${l.map(debtCard).join('') || `<section class="card full">${empty('debt',L('Anota lo que debes','Add what you owe'),L('Tarjetas, préstamos, lo que sea. Cada pago baja el saldo del mes siguiente; si un mes no pagas, el saldo se mantiene.','Cards, loans, anything. Each payment lowers next month’s balance; if you skip a month, the balance stays the same.'),btn('deuda',L('Agregar una deuda','Add a debt'),'dark'))}</section>`}`;
  },
  ahorros() {
    const l = C.live(R,'goal'), t = C.sum(l, g => C.goalHas(R,g)), m = C.month(R,C.ym(C.ymd()));
    return `${head(L('Ahorros','Savings'))}${l.length ? `<section class="hero slim">${L('<p>Tienes ahorrado</p>','<p>You’ve saved</p>')}<div class="big">${M(t)}</div><p class="sub">${m.goal > 0 ? L(`${M(m.goal)} apartados este mes.`,`${M(m.goal)} set aside this month.`) : L('Este mes todavía no has apartado nada.','You haven’t set anything aside this month yet.')}</p><div class="quick">${btn('meta',ico('plus')+L('Nuevo ahorro','New savings'),'lime')}${btn('historial',ico('clock')+L('Historial','History'),'glass','data-k="goal"')}</div></section>` : ''}
    ${l.map(g => { const h = C.goalHas(R,g), pc = g.meta ? Math.round(h/g.meta*100) : 0; return `<section class="card half"><div class="hd"><h2>${esc(g.n)}</h2>${btn('meta',L('Editar','Edit'),'link',`data-id="${esc(g.id)}"`)}</div><div class="num">${M(h)}</div>${g.meta ? `${bar(h,g.meta)}<p class="mute">${h >= g.meta ? L('Completo','Complete') : L(`${pc}% de ${M(g.meta)}`,`${pc}% of ${M(g.meta)}`)}${g.fin ? L(` · para ${C.mName(g.fin,1)}`,` · by ${C.mName(g.fin,1)}`) : ''}</p>` : L('<p class="mute">Sin monto objetivo</p>','<p class="mute">No target amount</p>')}<div class="acts">${btn('mover',L('Agregar dinero','Add money'),'dark',`data-id="${esc(g.id)}" data-s="1"`)}${btn('mover',L('Sacar','Take out'),'',`data-id="${esc(g.id)}" data-s="-1"`)}</div>${hist(g)}</section>`; }).join('') || `<section class="card full">${empty('goal',L('Ponle nombre a tu ahorro','Name what you’re saving for'),L('Un viaje, un fondo de emergencia, lo que quieras. Te decimos cuánto apartar al mes para llegar.','A trip, an emergency fund, anything. We’ll tell you how much to set aside each month to get there.'),btn('meta',L('Crear un ahorro','Start saving'),'dark'))}</section>`}`;
  },
  inversiones() {
    const l = C.live(R,'inv'), v = C.sum(l, i => C.invVal(R,i)), inn = C.sum(l, i => C.invIn(R,i)), g = C.r2(v-inn);
    return `${head(L('Inversiones','Investments'))}${l.length ? `<section class="hero slim">${L('<p>Valor de tus inversiones</p>','<p>Value of your investments</p>')}<div class="big">${M(v)}</div><p class="sub">${L(`Pusiste ${M(inn)}. ${g >= 0 ? 'Has ganado' : 'Has perdido'} ${M(Math.abs(g))}.`,`You put in ${M(inn)}. ${g >= 0 ? 'You’ve gained' : 'You’ve lost'} ${M(Math.abs(g))}.`)}</p><div class="quick">${btn('inv',ico('plus')+L('Nueva inversión','New investment'),'lime')}${btn('historial',ico('clock')+L('Historial','History'),'glass','data-k="inv"')}</div></section>` : ''}
    ${l.map(i => { const x = C.invVal(R,i), p = C.invIn(R,i), d = C.r2(x-p), at = C.invLast(R,i); return `<section class="card half"><div class="hd"><div><h2>${esc(i.n)}</h2><small class="mute">${esc(tr(i.tipo))}${at ? L(` · actualizado el ${C.dName(at.f)}`,` · updated ${C.dName(at.f)}`) : ''}</small></div>${btn('inv',L('Editar','Edit'),'link',`data-id="${esc(i.id)}"`)}</div><div class="num">${M(x)}</div><p class="mute"><b class="${d < 0 ? 'bad' : 'good'}">${d < 0 ? '−' : '+'}${M(Math.abs(d))}${p > 0 ? ` (${(d/p*100).toFixed(1)}%)` : ''}${L(`</b> sobre ${M(p)} que pusiste</p>`,`</b> on ${M(p)} you put in</p>`)}${invLine(i)}<div class="acts inv">${btn('valor',L('Actualizar valor','Update value'),'dark',`data-id="${esc(i.id)}"`)}${btn('mover',L('Agregar dinero','Add money'),'',`data-id="${esc(i.id)}" data-s="1"`)}${btn('mover',L('Retirar','Withdraw'),'',`data-id="${esc(i.id)}" data-s="-1"`)}</div>${hist(i)}</section>`; }).join('') || `<section class="card full">${empty('inv',L('Sigue tus inversiones','Track your investments'),L('Sube una foto o archivo de tu cuenta, o anótala a mano. Cada vez que la actualices, guardamos el valor y calculamos la ganancia.','Upload a photo or file of your account, or type it in. Each time you update it, we save the value and work out your gain.'),btn('inv',L('Agregar una inversión','Add an investment'),'dark'))}</section>`}`;
  }
};
// ---------- dos monedas ----------
const curN = c => c === 'VES' ? 'Bs' : c, B2 = n => esc(C.money(n, S().cur2)), autoRate = () => S().cur2 === 'VES' && Rates.covers(S().cur);
const SRC = {oficial:'BCV', paralelo:L('Paralelo','Parallel'), mano:L('Otra','Other')};
async function ensureRate() { const s = S(); if (!autoRate()) return; await Rates.load(s.cur); C.useRate(s.src === 'mano' ? 0 : Rates.at(s.src, C.ymd())?.r); }
const dayRate = f => { const s = S(), g = autoRate() && s.src !== 'mano' && Rates.at(s.src,f); return g ? {r:g.r, s:s.src} : s.rate > 0 ? {r:s.rate, s:'mano'} : null; };
// Resumen del mes por moneda: solo aparece si hubo algo en la segunda
function curCard() {
  const d = C.byCur(R,cur); if (!d.any) return ''; const s = S(), now = cur === C.ym(C.ymd()), rows = [['inc',L('Entró','In')],['exp',L('Gastos','Expenses')],['put',L('Deudas y ahorro','Debts and savings')],['back',L('Se compensa','Evens out')],['left',L('Quedó','Left')]];
  const col = (t, o, f, eq) => `<div class="curb"><h3>${t}</h3>${rows.filter(([k]) => !['put','back'].includes(k) || o[k]).map(([k,n]) => `<div class="ln ${k === 'left' ? 'tot' : ''}"><span>${n}</span><span><b>${f(o[k])}</b>${eq ? `<small>≈ ${M(eq[k])}</small>` : ''}</span></div>`).join('')}</div>`;
  return `<section class="card full"><div class="hd">${L('<h2>Por moneda</h2>','<h2>By currency</h2>')}${btn('ir',L('Ver gastos','See expenses'),'link','data-v="movimientos"')}</div><div class="curg">${col(L(`En ${esc(curN(s.cur))}`,`In ${esc(curN(s.cur))}`),d.a,M)}${col(L(`En ${esc(curN(s.cur2))}`,`In ${esc(curN(s.cur2))}`),d.b,B2,d.bA)}</div>${now && d.b.left > 0 && s.rate > 0 ? `<p class="mute">${L(`A la tasa de hoy (${B2(s.rate)}), lo que quedó en ${esc(curN(s.cur2))} vale ${M(C.r2(d.b.left/s.rate))}.`,`At today’s rate (${B2(s.rate)}), what’s left in ${esc(curN(s.cur2))} is worth ${M(C.r2(d.b.left/s.rate))}.`)}</p>` : ''}</section>`;
}
function curTotals() {
  const d = C.byCur(R,cur), b = curV === 'b', o = b ? d.b : d.a, f = b ? B2 : M;
  return `<div class="duo tot2">${[['inc',L('Entró','In')],['exp',L('Gastaste','Spent')]].map(([k,n]) => `<div><small>${n}</small><b>${f(o[k])}</b>${b ? `<small>≈ ${M(d.bA[k])}</small>` : ''}</div>`).join('')}</div>`;
}
// Monto + moneda + tasa del día. p = prefijo de los campos (t, m, y); o = lo guardado antes; only = moneda fija
let RX = null;
// Dólares, bolívares o mixto, siempre a la vista
const curSeg = (p, c2, k, mix) => `<input type="hidden" id="${p}-m" value="${k}"><div class="seg full cur3" role="group" ${L('aria-label="Moneda"','aria-label="Currency"')}>${[[S().cur,curN(S().cur)],[c2,curN(c2)],...(mix ? [['mix',L('Mixto','Mixed')]] : [])].map(([v,t]) => `<button type="button" data-a="mon" data-p="${p}" data-k="${v}" aria-pressed="${v === k}">${esc(t)}</button>`).join('')}</div>`;
function setCur(p, k) {
  const h = $(`#${p}-m`); if (!h) return; const was = h.value; h.value = k;
  for (const b of sheet.querySelectorAll(`[data-a=mon][data-p=${p}]`)) b.setAttribute('aria-pressed', b.dataset.k === k);
  const m = $('#fx-mix'); if (m) m.hidden = k !== 'mix';
  if (RX?.p !== p) return; const a = $(`#${p}-a`);
  const pay = p === 't' && $('#t-k'); if (pay && was !== k) { if (k === S().cur2 && !pay.value) { pay.value = 'bs'; if (pay.selectedIndex < 0) pay.value = ''; } else if (was === S().cur2 && pay.value === 'bs') pay.value = ''; }
  if (was !== k) { // lo escrito se queda con su moneda
    if (k === 'mix' && was === RX.c2) { RX.b = a.value; a.value = ''; }
    else if (was === 'mix' && k === RX.c2) { a.value = RX.b || ''; RX.b = ''; }
    else if (k !== 'mix' && was !== 'mix' && RX.preset && a.value === RX.preset) a.value = '';
  }
  const u = $(`#${p}-u`); if (u) u.textContent = curN(k === RX.c2 ? RX.c2 : S().cur); paintRate();
}
const isMix = () => !RX.only && val(RX.p+'-m') === 'mix';
function moneyIn(p, v, o, {two = !!o, only, mix, k, preset} = {}) {
  const s = S(), c2 = o?.c || s.cur2; RX = {p, c2, only, src:o ? o.s || 'mano' : autoRate() ? s.src : 'mano', man:o?.r || (s.rate > 0 ? s.rate : ''), keep:o ? {...o, s:o.s || 'mano', f:R[o.id]?.f} : null, b:'', preset:preset ? String(v) : ''};
  k = k || (two ? c2 : s.cur); const seg = c2 && !only;
  return `${seg ? curSeg(p,c2,k,mix) : ''}<div class="money">${N(p+'-a', v, L('aria-label="Monto"','aria-label="Amount"'))}<span id="${p}-u">${esc(curN(only || (k === 'mix' ? s.cur : k)))}</span></div><div class="rate" id="${p}-x" aria-live="polite" hidden></div>`;
}
const isTwo = () => RX.only ? RX.only === RX.c2 : val(RX.p+'-m') === RX.c2 && !!RX.c2;
const rxDate = () => RX.keep && !val(RX.p+'-f') ? RX.keep.f : val(RX.p+'-f') || C.ymd();
function rxRate() {
  const f = rxDate(); if (RX.src === 'mano') { const n = C.num(RX.man); return n > 0 ? {r:n, s:'mano', f} : null; }
  if (RX.keep && RX.keep.s === RX.src && RX.keep.f === f) return {r:RX.keep.r, s:RX.src, f};
  const g = Rates.at(RX.src,f); return g && {...g, s:RX.src};
}
const rxEq = () => { const el = $('#rx-eq'); if (!el) return; const g = rxRate(), mix = isMix(), a = mix ? C.num(RX.b) : amount(RX.p+'-a'), u = mix ? amount(RX.p+'-a') || 0 : 0; el.innerHTML = g && a > 0 ? `${mix ? 'Total ' : ''}≈ ${M(C.r2(u + a/g.r))}` : ''; };
function paintRate() {
  const x = RX, box = x && $(`#${x.p}-x`); if (!box) return; const mix = isMix(), two = mix || isTwo(); box.hidden = !two; if (!two) return;
  const s = S(), part = mix ? F('rx-b',L(`Más la parte en ${esc(curN(x.c2))}`,`Plus the part in ${esc(curN(x.c2))}`),N('rx-b',x.b)) : '', auto = x.c2 === 'VES' && Rates.covers(s.cur);
  if (auto && !x.tried) { x.tried = 1; Rates.load(s.cur).then(ok => { ensureRate(); if (RX !== x) return; if (!ok && x.src !== 'mano') { x.src = 'mano'; x.off = 1; } paintRate(); }); if (!Rates.ready(s.cur)) { box.innerHTML = part + L('<small>Buscando la tasa del día…</small>','<small>Getting today’s rate…</small>'); return; } }
  const g = rxRate(), one = C.money(1,s.cur).replace(/[.,]00$/,'');
  box.innerHTML = `${part}${auto ? `<div class="seg full" role="group" ${L('aria-label="Tasa"','aria-label="Rate"')}>${Object.entries(SRC).map(([k,t]) => `<button type="button" data-a="tasa" data-k="${k}" aria-pressed="${x.src === k}">${t}</button>`).join('')}</div>` : ''}
  ${x.src === 'mano' ? `${x.off ? L('<small>Sin conexión para buscar la tasa. Escríbela y listo.</small>','<small>No connection to get the rate. Just type it in.</small>') : ''}${F('rx-r',L(`${esc(curN(x.c2))} por ${esc(one)}`,`${esc(curN(x.c2))} per ${esc(one)}`),N('rx-r',x.man))}` : g ? L(`<small>${esc(C.money(g.r,x.c2))} por ${esc(one)} · tasa del ${C.dName(g.f)}</small>`,`<small>${esc(C.money(g.r,x.c2))} per ${esc(one)} · rate from ${C.dName(g.f)}</small>`) : L(`<small>No encontré esa tasa para el ${C.dName(rxDate())}. Prueba con ${x.src === 'paralelo' ? 'BCV u ' : ''}Otra.</small>`,`<small>I couldn’t find that rate for ${C.dName(rxDate())}. Try ${x.src === 'paralelo' ? 'BCV or ' : ''}Other.</small>`)}<b id="rx-eq"></b>`;
  rxEq();
}
// Pasa lo escrito al registro. Devuelve false (y avisa) si falta la tasa
// En un pago mixto, it lleva la parte en la moneda principal y RX.extra la otra: así cada moneda cuadra por su lado.
function putMoney(it, raw, isNew) {
  RX.extra = null;
  if (isMix()) {
    const b = C.num(RX.b); if (!(b > 0)) { fail(L(`Falta la parte en ${curN(RX.c2)}.`,`The part in ${curN(RX.c2)} is missing.`)); return false; }
    const g = rxRate(); if (!g) { fail(L('Falta la tasa de ese día. Elige otra o escríbela.','There’s no rate for that day. Pick another or type it in.')); return false; }
    delete it.o; it.a = C.r2(raw); setAmt(RX.extra = {...it, id:it.id.includes(':') ? it.id + ':b' : C.uid()}, b, true, {r:g.r, s:g.s, c:RX.c2}); keepSrc(g, isNew); return true;
  }
  if (!isTwo()) { delete it.o; it.a = C.r2(raw); return true; }
  const g = rxRate(); if (!g) { fail(L('Falta la tasa de ese día. Elige otra o escríbela.','There’s no rate for that day. Pick another or type it in.')); return false; }
  setAmt(it, raw, true, {r:g.r, s:g.s, c:RX.c2}); keepSrc(g, isNew); return true;
}
// Recuerda la tasa preferida
function keepSrc(g, isNew) {
  const s = S(); if (isNew && (g.s !== 'mano' ? s.src !== g.s : !autoRate() && s.rate !== g.r)) { save({...s, ...(g.s !== 'mano' ? {src:g.s} : {rate:g.r})}); ensureRate(); }
}
// Metas por periodo
const TS = {proxima:['',L('Por empezar','Not started')],lograda:['ok',L('¡Cumplida!','Done!')],terminada:['',L('Terminó','Ended')],cierre:['',L('Últimos días','Last days')],atras:['',L('Un poco por debajo','A little behind')],adelante:['ok',L('Vas adelante','Ahead')],bien:['ok',L('Vas bien','On track')]};
const VERB = {goal:L('Agregar dinero','Add money'),inv:L('Agregar dinero','Add money'),debt:L('Anotar pago','Record payment')}, span = (a, b) => a === b ? C.mName(a,1) : a.slice(0,4) === b.slice(0,4) ? L(`${C.mName(a)} a ${C.mName(b,1)}`,`${C.mName(a)} to ${C.mName(b,1)}`) : L(`${C.mName(a,1)} a ${C.mName(b,1)}`,`${C.mName(a,1)} to ${C.mName(b,1)}`);
const tIco = t => t === 'debt' ? 'debt' : t;
function targetCard(t) {
  const x = t.x, [k,l] = TS[t.s], now = C.ym(C.ymd()), live = t.quota > 0, k0 = `data-id="${esc(x.id)}"`;
  const line = t.s === 'proxima' ? L(`Empieza en ${C.mName(t.from)}, con ${M(t.next)} al mes.`,`Starts in ${C.mName(t.from)}, at ${M(t.next)} a month.`) : t.s === 'lograda' ? L('Llegaste. Buen trabajo.','You made it. Nice work.') : t.s === 'terminada' ? L('El plazo terminó. Puedes empezar otra vez cuando quieras.','Time’s up. You can start again whenever you like.') : t.need ? L(`<b>Este mes: ${M(t.need)}</b>${t.mine > 0 ? `, y ya llevas ${M(t.mine)}` : ''}.`,`<b>This month: ${M(t.need)}</b>${t.mine > 0 ? `, with ${M(t.mine)} already in` : ''}.`) : L(`<b>Este mes ya cumpliste.</b>${t.next ? ` El próximo tocan ${M(t.next)}.` : ''}`,`<b>You’re done for this month.</b>${t.next ? ` Next month: ${M(t.next)}.` : ''}`);
  const rows = t.rows.map(r => `<tr class="${r.m === now ? 'now' : ''}"><td>${C.mName(r.m).slice(0,3)} ${r.m.slice(2,4)}</td><td>${r.m > now ? L('<span class="mute">Por venir</span>','<span class="mute">Coming up</span>') : M(r.a)}</td><td>${r.m > now ? `<b>${M(t.next)}</b>` : r.m === now && t.need ? `<b>${M(t.need)}</b>` : r.a > 0 && r.a >= t.base ? ico('check') : ''}</td></tr>`).join('');
  return `<section class="card half"><div class="hd"><div><h2>${esc(C.targetName(R,x))}</h2><small class="mute"${L(`>De ${span(t.from,t.to)}</small>`,`>${span(t.from,t.to)}</small>`)}</div>${btn('objetivo',L('Editar','Edit'),'link',k0)}</div>
  <div class="num">${M(t.done)} ${L(`<small>de ${M(x.a,1)}</small></div>${bar(t.done,x.a)}`,`<small>of ${M(x.a,1)}</small></div>${bar(t.done,x.a)}`)}<p class="tline"><small class="tag ${k}">${l}</small></p><p class="mute">${line}${x.val && ['proxima','bien','atras','adelante','cierre'].includes(t.s) ? L(' Cuenta lo que aportes y lo que crezca la cuenta.',' Counts what you add plus any growth.') : ''}</p>
  ${live && t.need ? `<div class="acts">${btn('avanzar',VERB[x.tipo],'dark',k0)}</div>` : t.s === 'terminada' ? `<div class="acts">${btn('otravez',L('Empezar otra vez','Start again'),'dark',k0)}</div>` : ''}
  ${t.s === 'proxima' ? '' : `<details>${L('<summary>Ver mes a mes</summary>','<summary>See month by month</summary>')}<table><thead><tr>${L('<th>Mes</th><th>Llevas</th>','<th>Month</th><th>So far</th>')}<th>${live ? L('Sugerido','Suggested') : ''}</th></tr></thead><tbody>${live ? rows : rows.replace(/<svg.*?<\/svg>/g,'')}</tbody></table>${t.past.length ? `${L('<h3 class="day">Antes</h3>','<h3 class="day">Before</h3>')}${t.past.map(p => `<div class="ln"><span>${span(p.from,p.to)}</span><b>${M(p.a)}${p.ok ? ' ✓' : ''}</b></div>`).join('')}` : ''}</details>`}</section>`;
}
function goalsCard() {
  const l = C.targets(R).filter(t => t.s !== 'terminada').slice(0,3); if (!l.length) return '';
  return `<section class="card half"><div class="hd">${L('<h2>Tus metas</h2>','<h2>Your goals</h2>')}${btn('ir',L('Ver todas','See all'),'link','data-v="metas"')}</div>${l.map(t => `<button type="button" class="cat" data-a="ir" data-v="metas"><span class="ic">${ico(tIco(t.x.tipo))}</span><span class="g"><span class="ln"><b>${esc(C.targetName(R,t.x))}</b><span>${Math.min(100,Math.max(0,Math.floor(t.done/t.x.a*100)))}%</span></span>${bar(t.done,t.x.a)}</span></button>`).join('')}</section>`;
}
// Fijos: lo que toca confirmar y lo que viene este mes
const fixMoney = x => `${x.t === 'ingreso' ? '+' : '−'}${esc(C.money(x.a, x.two ? S().cur2 : S().cur))}`;
const fixIco = x => ico(x.t === 'ingreso' ? 'plus' : x.c), cadaT = c => (C.CADA.find(k => k[0] === String(c)) || C.CADA[0])[1];
function fixRow(e) {
  const now = C.ymd(), k = `data-id="${esc(e.x.id)}" data-f="${e.f}"`, when = e.f === now ? L('Hoy','Today') : e.due ? L(`Tocaba el ${C.dName(e.f)}`,`Was due ${C.dName(e.f)}`) : L(`El ${C.dName(e.f)}`,`${C.dName(e.f)}`);
  return `<div class="row fx"><button type="button" class="fxb" data-a="fijover" ${k}><span class="ic ${e.x.t}">${fixIco(e.x)}</span><span class="g"><b>${esc(e.x.n)}</b><small>${when}</small></span><span class="amt ${e.x.t}">${fixMoney(e.x)}</span></button>${e.due ? `<button type="button" class="okb" data-a="fijook" ${k} ${L(`aria-label="Confirmar ${esc(e.x.n)}"`,`aria-label="Confirm ${esc(e.x.n)}"`)}>${ico('check')}</button>` : ''}</div>`;
}
function nextCard(l, debts) {
  if (!l.length && !debts.length) return ''; const due = l.filter(e => e.due), next = l.filter(e => !e.due), more = next.length || debts.length;
  return `<section class="card half"><div class="hd"><h2>${due.length ? L('¿Ya pasó esto?','Did these happen?') : L('Lo que viene este mes','Coming up this month')}</h2>${l.length ? btn('fijos',L('Ver fijos','Manage'),'link',L('aria-label="Ver mis fijos"','aria-label="Manage recurring items"')) : ''}</div>${due.length ? `${L('<p class="mute">Toca ✓ y lo anotamos por ti.</p>','<p class="mute">Tap ✓ and we’ll add it for you.</p>')}${due.slice(0,6).map(fixRow).join('')}${due.length > 6 ? `${L(`<p class="mute">Y ${due.length-6} más.</p>`,`<p class="mute">And ${due.length-6} more.</p>`)}` : ''}${due.length > 1 ? btn('fijotodos',L(`Sí, los ${due.length} ya pasaron`,due.length === 2 ? 'Yes, both happened' : `Yes, all ${due.length} happened`),'full') : ''}` : ''}${more ? `${due.length ? L('<h3 class="day">Lo que viene este mes</h3>','<h3 class="day">Coming up this month</h3>') : ''}${debts.map(dueRow).join('')}${next.slice(0,4).map(fixRow).join('')}` : ''}</section>`;
}
function fixPlan() {
  const l = C.fixes(R), of = t => C.sum(l.filter(x => x.t === t), x => C.fixMonthly(R,x)), ideas = C.fixIdeas(R);
  return `<section class="card full"><div class="hd">${L('<h2>Lo que se repite cada mes</h2>','<h2>What repeats every month</h2>')}${l.length ? btn('fijos',L('Ver todos','See all'),'link') : ''}</div>${l.length ? `<div class="duo"><div>${L('<small>Entra</small>','<small>Comes in</small>')}<b>${M(of('ingreso'))}</b></div><div>${L('<small>Sale</small>','<small>Goes out</small>')}<b>${M(of('gasto'))}</b></div></div>` : `<p class="mute">${L('Alquiler, sueldo, suscripciones: anótalos una vez. Cuando toque, te los proponemos y tú solo confirmas.','Rent, salary, subscriptions: add them once. When it’s time, we suggest them and you just confirm.')}</p>`}${ideas.length ? ideaList(ideas) : ''}${l.length ? '' : `<div class="acts">${btn('fijo',ico('plus')+L('Agregar un fijo','Add recurring'),'dark')}</div>`}</section>`;
}
const ideaList = l => `${L('<h3 class="day">Estos parecen fijos</h3>','<h3 class="day">These look recurring</h3>')}${l.map(({key,x}) => `<div class="row"><span class="ic ${x.t}">${ico(x.t === 'ingreso' ? 'plus' : x.c)}</span><span class="g"><b>${esc(x.d)}</b>${L(`<small>${M(x.a)} al mes</small>`,`<small>${M(x.a)} a month</small>`)}</span>${btn('fijoidea',L('Agregar','Add'),'sm dark',`data-id="${esc(x.id)}"`)}<button type="button" class="del" data-a="fijoideano" data-n="${esc(key)}" ${L('aria-label="No es fijo"','aria-label="Not recurring"')}>${ico('x')}</button></div>`).join('')}`;
function txList(m) {
  const q = C.norm(find), l = rows(m).filter(x => (!only || x.t === only) && (!q || C.norm(x.d+' '+x.c+' '+tr(x.c)+' '+C.payName(R,x)).includes(q))).sort(byDate); let d = '';
  return l.map(x => { const h = x.f !== d ? `<h3 class="day">${x.f === C.ymd() ? L('Hoy','Today') : C.dName(x.f)}</h3>` : ''; d = x.f; return h + txRow(x, true); }).join('') || (q || only ? L('<p class="mute">Nada coincide con esa búsqueda.</p>','<p class="mute">Nothing matches that search.</p>') : empty('list',L(`Sin movimientos en ${C.mName(cur)}`,`Nothing in ${C.mName(cur)} yet`),L('Agrega uno a mano, escribe varios de una vez o sube una foto o archivo.','Add one by hand, type several at once or upload a photo or file.'),btn('nuevo',L('Agregar','Add'),'dark')));
}
// Historial de una sola deuda, meta o inversión
const signed = e => `${e.plain ? '' : e.a < 0 ? '−' : '+'}${M(Math.abs(e.a))}`;
const diff = d => d ? `<small class="${d < 0 ? 'bad' : 'good'}">${d < 0 ? '−' : '+'}${M(Math.abs(d))}</small>` : '';
const evGo = e => ({tx:'tx', paso:'tx', move:'movver'})[R[e.id]?.k] || '';
function hist(o) {
  const l = C.events(R,o.k).filter(e => e.id === o.id || R[e.id].ref === o.id || o.card && R[e.id].card === o.id);
  return `<details class="hist" data-id="${esc(o.id)}" ${openHist.has(o.id) ? 'open' : ''}>${L(`<summary>Historial (${l.length})</summary>`,`<summary>History (${l.length})</summary>`)}${l.map(e => `<div class="ln">${evGo(e) ? `<button type="button" class="lnb" data-a="${evGo(e)}" data-id="${esc(e.id)}">` : '<span>'}<span>${esc(R[e.id].s || (['tx','paso'].includes(R[e.id].k) ? R[e.id].d : '') || e.p)}<small>${R[e.id].s || ['tx','paso'].includes(R[e.id].k) ? esc(e.p) + ' · ' : ''}${C.dName(e.f)} ${e.f.slice(0,4)}</small></span>${evGo(e) ? ico('right') + '</button>' : '</span>'}<span><span class="hv"><b>${signed(e)}</b>${diff(e.d)}</span>${e.id === o.id || ['tx','paso'].includes(R[e.id].k) ? '<i class="del"></i>' : `<button type="button" class="del" data-a="borrarmov" data-id="${esc(e.id)}" ${L('aria-label="Borrar este registro"','aria-label="Delete this entry"')}>${ico('x')}</button>`}</span></div>`).join('')}</details>`;
}
const openHist = new Set();
// Cómo ha cambiado el valor: un punto por día con cambios
function invLine(i) {
  const by = new Map(); for (const x of C.invHist(R,i)) by.set(x.f, x.v);
  const p = [...by].sort((a,b) => a[0] < b[0] ? -1 : 1).slice(-40); if (p.length < 2) return '';
  const T = f => Date.parse(f), t0 = T(p[0][0]), t1 = T(p.at(-1)[0]), vs = p.map(x => x[1]), lo = Math.min(...vs), hi = Math.max(...vs), X = f => (T(f)-t0)/(t1-t0)*100, Y = v => hi === lo ? 50 : 90 - (v-lo)/(hi-lo)*80;
  return `<div class="line" role="img" ${L(`aria-label="Valor de ${M(vs[0])} a ${M(vs.at(-1))}"`,`aria-label="Value from ${M(vs[0])} to ${M(vs.at(-1))}"`)}><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><polyline points="${p.map(([f,v]) => `${X(f).toFixed(2)},${Y(v).toFixed(2)}`).join(' ')}"/></svg>${p.map(([f,v]) => `<i style="left:${X(f)}%;top:${Y(v)}%" data-tip="${C.dName(f)} ${f.slice(0,4)}: ${M(v)}"></i>`).join('')}</div><div class="axis"><span>${C.dName(p[0][0])} · ${M(vs[0],1)}</span><span>${C.dName(p.at(-1)[0])} · ${M(vs.at(-1),1)}</span></div>`;
}
// ---------- fijos (hojas) ----------
function fixesSheet() {
  const off = C.live(R,'fix').filter(x => x.end), l = C.fixes(R).map(x => ({x, f:C.fixNext(R,x)})).sort((a,b) => a.f < b.f ? -1 : 1), ideas = C.fixIdeas(R);
  open(L('Fijos','Recurring'), `${l.length ? '' : L(`<p class="mute">Anota una vez lo que se repite. Cuando toque, aparece en Inicio para que lo confirmes.</p>`,'<p class="mute">Add what repeats just once. When it’s time, it shows up on Home for you to confirm.</p>')}${[['gasto',L('Gastos','Expenses')],['ingreso',L('Ingresos','Income')]].map(([t,h]) => { const k = l.filter(e => e.x.t === t); return k.length ? `<div><div class="ln"><b>${h}</b>${L(`<small>${M(C.sum(k, e => C.fixMonthly(R,e.x)))} al mes</small>`,`<small>${M(C.sum(k, e => C.fixMonthly(R,e.x)))} a month</small>`)}</div>${k.map(({x,f}) => `<button type="button" class="row" data-a="fijo" data-id="${esc(x.id)}"><span class="ic ${t}">${fixIco(x)}</span><span class="g"><b>${esc(x.n)}</b><small>${cadaT(x.cada)}${L(` · próximo ${C.dName(f)}`,` · next ${C.dName(f)}`)}${f.slice(0,4) !== C.ymd().slice(0,4) ? ' ' + f.slice(0,4) : ''}</small>${pausedTag(x)}</span><span class="amt ${t}">${fixMoney(x)}</span></button>`).join('')}</div>` : ''; }).join('')}${off.length ? `<div><div class="ln">${L('<b>Cancelados</b>','<b>Cancelled</b>')}</div>${off.map(x => `<button type="button" class="row off" data-a="fijo" data-id="${esc(x.id)}"><span class="ic">${fixIco(x)}</span><span class="g"><b>${esc(x.n)}</b>${L(`<small>Desde ${mLong(C.ym(x.end))}</small>`,`<small>Since ${mLong(C.ym(x.end))}</small>`)}</span><span class="amt">${fixMoney(x)}</span></button>`).join('')}</div>` : ''}${ideas.length ? `<div>${ideaList(ideas)}</div>` : ''}${btn('fijo',ico('plus')+L('Agregar un fijo','Add recurring'),'dark full')}`);
}
const mLong = m => L(C.mName(m).toLowerCase(), C.mName(m)) + (m.slice(0,4) !== C.ymd().slice(0,4) ? ' ' + m.slice(0,4) : '');
const pausedTag = x => { const l = [...new Set(C.fixPaused(R,x).map(o => mLong(C.ym(o.id.slice(-10)))))]; return l.length ? `<small class="tag">${L(`En pausa en ${l.join(' y ')}`,`Paused in ${l.join(' and ')}`)}</small>` : ''; };
// Pausar = solo ese mes. Cancelar = de ese mes en adelante. Lo confirmado no se toca.
function fixStop(x, f) {
  const k = `data-id="${esc(x.id)}" data-f="${f}"`, m = mLong(C.ym(f));
  if (x.end) return `<div class="note2"><span>${L(`Cancelado desde ${mLong(C.ym(x.end))}`,`Cancelled since ${mLong(C.ym(x.end))}`)}</span>${btn('fijovuelve',L('Reactivar','Turn back on'),'sm dark',k)}</div>`;
  const paused = C.fixPaused(R,x).length;
  return `${paused ? `<div class="note2"><span>${pausedTag(x)}</span>${btn('fijoseguir',L('Quitar pausa','Unpause'),'sm',k)}</div>` : ''}<div class="ways stop">${btn('fijopausa',`${ico('pause')}${L(`<span>Pausar<small>Solo ${m}</small></span>`,`<span>Pause<small>${m} only</small></span>`)}`,'',k)}${btn('fijocancela',`${ico('x')}${L(`<span>Cancelar fijo<small>Desde ${m}</small></span>`,`<span>Cancel<small>From ${m} on</small></span>`)}`,'',k)}</div>`;
}
function fixSheet(x, p, from) {
  const st = S(), next = x ? C.fixNext(R,x) : p?.f ? C.nextDate(p.f,'1') : from ? C.nextDate(from.f,'1') : C.ymd(), two = x ? x.two : from ? from.o : p?.two; moreCats = false; RX = null;
  draft = {t:x?.t || from?.t || p?.t || 'gasto', c:x?.c || from?.c || '', picked:!!(x || from)};
  const past = x ? C.live(R,'tx').filter(t => t.id.startsWith(x.id + ':')).sort(byDate).slice(0,12) : [];
  open(x ? L('Tu fijo','Your recurring item') : L('Nuevo fijo','New recurring item'), `${x ? fixStop(x,next) : ''}${p ? p.note : x || from ? '' : way('fix',L('Subir foto o archivo de la factura','Add photo or file of the bill'),L('Lee el nombre, el monto y la fecha','Reads the name, amount and date'))}
  ${x ? '' : `<div class="seg full">${['gasto','ingreso'].map(t => `<button type="button" data-a="tipo" data-t="${t}" aria-pressed="${draft.t === t}">${t === 'gasto' ? L('Gasto','Expense') : L('Ingreso','Income')}</button>`).join('')}</div>`}
  ${st.cur2 ? curSeg('t',st.cur2,two ? st.cur2 : x?.mix ? 'mix' : st.cur,true) + `<p class="mute" id="fx-mix" ${x?.mix ? '' : 'hidden'}>${L(`Escribe el total en ${esc(curN(st.cur))}. Al confirmarlo anotas cuánto fue en cada moneda.`,`Type the total in ${esc(curN(st.cur))}. When you confirm it, you’ll enter how much was in each currency.`)}</p>` : ''}<div class="money">${N('t-a', x ? x.a : p ? p.a : from ? (from.o ? from.o.a : from.a) : '', L('aria-label="Monto"','aria-label="Amount"'))}<span id="t-u">${esc(curN(st.cur2 && two ? st.cur2 : st.cur))}</span></div>
  ${F('t-d',draft.t === 'ingreso' ? L('¿De dónde viene?','Where is it from?') : L('¿En qué?','What for?'),I('t-d',x?.n || p?.n || from?.d,L('maxlength="60" autocomplete="off" placeholder="Alquiler, Netflix, seguro"','maxlength="60" autocomplete="off" placeholder="Rent, Netflix, insurance"')))}
  <div class="two">${F('x-c',L('Se repite','Repeats'),cadaSel('x-c',x?.cada || '1'))}${F('x-n',L('Próxima fecha','Next date'),I('x-n',next,'type="date"'))}</div>
  ${cardSel('t-k', (x || from)?.card || (x || from)?.pay, draft.t)}<div class="f">${L('<span class="lb">Categoría</span>','<span class="lb">Category</span>')}<div class="chips">${chips(draft.t,draft.c)}</div></div>${catNew()}${past.length ? `<details>${L(`<summary>Historial (${past.length})</summary>`,`<summary>History (${past.length})</summary>`)}${past.map(t => txRow(t)).join('')}</details>` : ''}${foot(L('Guardar','Save'),x?.end ? x.id : '')}`, () => {
    const a = amount('t-a'), n = val('t-d'), f = val('x-n'), cada = val('x-c'); if (!a) return fail(L('Escribe un monto mayor que cero.','Enter an amount greater than zero.')); if (!n) return fail(L('Ponle un nombre.','Give it a name.')); if (!f) return fail(L('Elige la próxima fecha.','Pick the next date.'));
    const is2 = !!st.cur2 && val('t-m') === st.cur2;
    const nc = [], it = {id:C.uid(), k:'fix', ...x, t:draft.t, n, a:C.r2(a), c:catPick(n,nc), cada}; delete it.two; delete it.mix; setPay(it, val('t-k')); if (is2) it.two = 1; else if (val('t-m') === 'mix') it.mix = 1;
    if (!x || f !== next || cada !== x.cada) { it.f = f; it.dia = +f.slice(8,10); }
    if (is2) ensureRate().then(calmRender);
    save(...nc, it); done(f <= C.ymd() ? L('Guardado. Confírmalo en Inicio.','Saved. Confirm it on Home.') : L(`Guardado. Te lo proponemos el ${C.dName(f)}`,`Saved. We’ll suggest it on ${C.dName(f)}`));
  });
  if (!draft.picked) autoCat();
}
const cadaSel = (id, v, none) => `<select id="${id}">${none ? `<option value="">${none}</option>` : ''}${C.CADA.map(([k,t]) => `<option value="${k}" ${String(v) === k ? 'selected' : ''}>${t}</option>`).join('')}</select>`;
// Convierte una fecha pendiente en movimiento. null si falta la tasa.
function fixTx(x, f, raw = x.a, day = f) {
  const now = C.ymd(), it = {id:`${x.id}:${f}`, k:'tx', t:x.t, d:x.n, c:x.c, f:day > now ? now : day}; setPay(it, x.card || x.pay); return setAmt(it, raw, !!x.two) ? it : null;
}
const reopen = l => () => { save(...l.map(it => ({...it, del:1, open:1}))); render(); };
async function fixOk(list) {
  const mx = list.filter(e => e.x.mix); if (mx.length && list.length === 1) return fixAsk(mx[0].x, mx[0].f); // mixto: hay que decir cuánto fue en cada moneda
  list = list.filter(e => !e.x.mix); if (!list.length) return toast(L('Los mixtos se confirman uno por uno.','Mixed ones are confirmed one at a time.'));
  if (list.some(e => e.x.two)) await ensureRate();
  const l = list.map(e => fixTx(e.x,e.f)); if (l.includes(null)) return toast(L('Falta la tasa de cambio. Ponla en Ajustes.','The exchange rate is missing. Set it in Settings.'));
  save(...l); render(); toast(l.length > 1 ? L(`${l.length} fijos confirmados`,`${l.length} confirmed`) : L(`${l[0].d}: confirmado`,`${l[0].d}: confirmed`), reopen(l));
}
function fixAsk(x, f) {
  const now = C.ymd(), k = `data-id="${esc(x.id)}" data-f="${f}"`;
  open(esc(x.n), `<p class="mute">${cadaT(x.cada)} · ${L(`${f > now ? 'toca' : 'tocaba'} el ${C.dName(f)}${f > now ? '. Si ya pasó, puedes confirmarlo desde ahora.' : ''}`,`${f > now ? 'due' : 'was due'} ${C.dName(f)}${f > now ? '. If it already happened, you can confirm it now.' : ''}`)}</p>${moneyIn('y',x.mix ? '' : x.a,null,{two:!!x.two, mix:1, k:x.mix ? 'mix' : '', preset:1})}${x.mix ? `<p class="mute">${L(`Lo habitual: ${M(x.a)} en total.`,`Usually ${M(x.a)} in total.`)}</p>` : ''}${F('y-f',L('Fecha','Date'),I('y-f',f > now ? now : f,`type="date" max="${now}"`))}<label class="ck"><input type="checkbox" id="y-s">${L('<span>Usar siempre este monto y moneda</span>','<span>Always use this amount and currency</span>')}</label>${foot(L('Confirmar','Confirm'))}${fixStop(x,f)}<div class="acts">${['semana','quincena'].includes(x.cada) ? btn('fijono',L('Saltar solo esta vez','Skip just this once'),'',k) : ''}${btn('fijo',L('Editar fijo','Edit recurring item'),'link',`data-id="${esc(x.id)}"`)}</div>`, () => {
    const a = amount('y-a'); if (!a) return fail(L('Escribe un monto mayor que cero.','Enter an amount greater than zero.')); if (!val('y-f')) return fail(L('Elige una fecha.','Pick a date.'));
    const it = {id:`${x.id}:${f}`, k:'tx', t:x.t, d:x.n, c:x.c, f:val('y-f')}; setPay(it, x.card || x.pay); if (!putMoney(it,a,1)) return false;
    const l = RX.extra ? [it,RX.extra] : [it], y = {...x, a:RX.extra ? C.r2(it.a + RX.extra.a) : C.r2(a)}; delete y.two; delete y.mix; if (RX.extra) y.mix = 1; else if (isTwo()) y.two = 1;
    save(...l, ...(sheet.querySelector('#y-s').checked ? [y] : [])); done(); toast(L(`${x.n}: confirmado`,`${x.n}: confirmed`), reopen(l));
  });
  paintRate();
}
// Historial general: todo lo que ha pasado, por mes
let hk = '', hn = 100;
function histSheet(k = '', n = 100) {
  hk = k; hn = n; const l = C.events(R,k), show = l.slice(0,n); let m = '';
  open(L('Historial','History'), `<div class="chips">${[['',L('Todo','All')],['tx',L('Gastos e ingresos','Expenses and income')],['debt',L('Deudas','Debts')],['goal',L('Ahorros','Savings')],['inv',L('Inversiones','Investments')]].map(([v,t]) => `<button type="button" class="chip" data-a="historial" data-k="${v}" aria-pressed="${v === k}">${t}</button>`).join('')}</div>
  <div>${show.map(e => { const h = C.ym(e.f) !== m ? `<h3 class="day">${C.mName(m = C.ym(e.f),1)}</h3>` : '', tx = e.s === 'tx', plus = tx && e.a > 0, go = evGo(e); return `${h}<${go ? `button type="button" data-a="${go}" data-id="${esc(e.id)}"` : 'div'} class="row"><span class="ic ${plus ? 'ingreso' : ''}">${ico(tx ? e.c : e.s)}</span><span class="g"><b>${esc(e.h)}</b><small>${C.dName(e.f)} · ${esc(e.p)}</small></span><span class="hv"><b class="amt ${plus ? 'ingreso' : ''}">${signed(e)}</b>${diff(e.d)}</span></${go ? 'button' : 'div'}>`; }).join('') || empty('clock',L('Todavía no hay historial','No history yet'),L('Aquí verás todo lo que vayas anotando, mes por mes.','Everything you add will show up here, month by month.'),'')}</div>${l.length > n ? btn('historial',L(`Ver más (quedan ${l.length - n})`,`See more (${l.length - n} left)`),'full',`data-k="${k}" data-n="${n+200}"`) : ''}`);
}
function debtCard(d) {
  const s = C.debtDue(R,d), left = C.debtLeft(R,d), rows = C.debtMonths(R,d), all = openDebt === d.id, tot = C.r2(d.total + C.sum(rows, x => x.added + Math.max(0,x.adj))), [k,t] = DS[s.s], next = C.addM(C.ym(C.ymd()),1), now = rows.at(-1);
  return `<section class="card half"><div class="hd"><div><h2>${esc(d.n)}</h2><small class="tag ${k}">${t}</small></div>${btn('deuda',L('Editar','Edit'),'link',`data-id="${esc(d.id)}"`)}</div>
  <div class="num">${M(Math.max(0,left))}</div>${bar(tot-left,tot)}${d.cuota ? L(`<p class="mute">Cuota de ${M(d.cuota)}${d.dia ? `, el día ${d.dia}` : ''}</p>`,`<p class="mute">${M(d.cuota)} a month${d.dia ? `, on day ${d.dia}` : ''}</p>`) : ''}
  ${now && left > 0 ? `<div class="flow"><div><small>${L(`${C.mName(now.m)} empezó en`,`${C.mName(now.m)} started at`)}</small><b>${M(now.start,1)}</b></div><div><small>${now.added + now.adj > .004 ? L(`Pagaste (+${M(now.added + now.adj,1)} nuevo)`,`You paid (+${M(now.added + now.adj,1)} new)`) : L('Pagaste','You paid')}</small><b>${M(now.paid,1)}</b></div><div class="nx"><small>${L(`${C.mName(next)} empieza en`,`${C.mName(next)} starts at`)}</small><b>${M(left,1)}</b></div></div>` : ''}
  <div class="acts">${left > 0 ? btn('pagar',L('Anotar pago','Record payment'),'dark',`data-id="${esc(d.id)}"`) : ''}${btn('cargo',d.card ? L('Sumar compra','Add purchase') : L('Debo más','I owe more'),'',`data-id="${esc(d.id)}"`)}</div>
  ${rows.length ? btn('meses', all ? L('Ocultar historial','Hide history') : L('Ver historial','See history'),'link',`data-id="${esc(d.id)}" aria-expanded="${all}"`) : ''}${all ? `<table><thead><tr>${L('<th>Mes</th><th>Debías</th><th>Pagaste</th><th>Quedó</th>','<th>Month</th><th>Owed</th><th>Paid</th><th>Left</th>')}</tr></thead><tbody>${[...rows].reverse().map(x => `<tr><td>${C.mName(x.m).slice(0,3)} ${x.m.slice(2,4)}</td><td>${M(x.start)}${x.added ? L(`<small>+${M(x.added)} nuevo</small>`,`<small>+${M(x.added)} new</small>`) : ''}${x.adj ? L(`<small>${x.adj > 0 ? '+' : '−'}${M(Math.abs(x.adj))} ajuste</small>`,`<small>${x.adj > 0 ? '+' : '−'}${M(Math.abs(x.adj))} adjusted</small>`) : ''}</td><td>${x.paid ? M(x.paid) : L('<span class="mute">Sin pago</span>','<span class="mute">No payment</span>')}</td><td><b>${M(Math.max(0,x.left))}</b></td></tr>`).join('')}</tbody></table>` : ''}${all || !rows.length ? hist(d) : ''}</section>`;
}

const NAV = [['inicio','home',L('Inicio','Home')],['movimientos','list',L('Gastos','Expenses')],['plan','plan','Plan'],['metas','flag',L('Metas','Goals')],['deudas','debt',L('Deudas','Debts')],['ahorros','goal',L('Ahorros','Savings')],['inversiones','inv',L('Inversiones','Investments')]];
function render(top) {
  C.useCats(R);
  const want = R.set?.lang; if (!demo && !sheet.open && ['es','en'].includes(want) && want !== lang && setLang(want)) return location.reload(); // lo eligió en otro aparato
  document.documentElement.dataset.look = look(); document.querySelector('meta[name=theme-color]').content = getComputedStyle(document.documentElement).getPropertyValue('--h1').trim();
  const mate = PAIRS.find(p => p.slice(1).some(([v]) => v === view))?.[0][0], n = ([v,i,t]) => `<button type="button" data-a="ir" data-v="${v}" class="${['plan','inversiones','metas'].includes(v) ? 'wide-only' : ''} ${mate === v ? 'mate' : ''}" ${view === v ? 'aria-current="page"' : ''}>${ico(i)}<span>${t}</span></button>`;
  app.innerHTML = `<nav ${L('aria-label="Secciones"','aria-label="Sections"')}><strong class="logo">ibudget</strong>${NAV.slice(0,4).map(n).join('')}<button type="button" class="fab" data-a="nuevo" ${L(`aria-label="Agregar">${ico('plus')}<span>Agregar</span>`,`aria-label="Add">${ico('plus')}<span>Add</span>`)}</button>${NAV.slice(4).map(n).join('')}<button type="button" class="sync" data-a="sync">${ico('cloud')}<span></span></button></nav>
  <main>${demo ? `<div class="banner"><span>${L('<b>Datos de ejemplo</b>','<b>Sample data</b>')}</span>${btn('empezar',L('Empezar con los míos','Start with mine'),'sm dark')}</div>` : Drive.enabled() && !Drive.ready() ? `<div class="banner">${L('<span>Conecta con Drive para traer los últimos cambios.</span>','<span>Connect to Drive to get your latest changes.</span>')}${btn('sync',L('Sincronizar','Sync'),'sm dark')}</div>` : ''}<div class="grid ${top ? 'enter' : ''}" data-view="${view}">${V[view]()}</div></main>`;
  paintSync(); if (top) scrollTo(0,0); rings();
}
function go(v) { view = V[v] ? v : 'inicio'; history.replaceState(null,'','#'+view); render(true); }

const gbtn = `<button type="button" class="gbtn" data-a="conectar"><svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.500c3.540 0 6.710 1.220 9.210 3.600l6.850-6.850C35.900 2.380 30.470 0 24 0 14.620 0 6.510 5.380 2.560 13.220l7.980 6.190C12.430 13.720 17.740 9.500 24 9.500z"/><path fill="#4285F4" d="M46.980 24.550c0-1.570-.15-3.090-.38-4.550H24v9.020h12.940c-.58 2.960-2.260 5.480-4.780 7.180l7.730 6c4.510-4.180 7.090-10.360 7.090-17.650z"/><path fill="#FBBC05" d="M10.530 28.590c-.48-1.450-.76-2.990-.76-4.590s.27-3.140.76-4.590l-7.980-6.190C.92 16.460 0 20.120 0 24c0 3.880.92 7.540 2.560 10.780l7.970-6.190z"/><path fill="#34A853" d="M24 48c6.480 0 11.930-2.130 15.890-5.810l-7.730-6c-2.150 1.450-4.920 2.300-8.160 2.300-6.260 0-11.570-4.220-13.470-9.910l-7.980 6.190C6.510 42.620 14.620 48 24 48z"/></svg>${L('Continuar con Google','Continue with Google')}</button>`;
// Se cambia desde Ajustes o la bienvenida; la app se abre otra vez en ese idioma
const langSeg = () => `<div class="seg full" role="group" aria-label="Language / Idioma">${[['en','English'],['es','Español']].map(([k,t]) => `<button type="button" lang="${k}" data-a="idioma" data-k="${k}" aria-pressed="${k === lang}">${t}</button>`).join('')}</div>`;
const TWOH = L('Si usas dólares y bolívares, deja USD: los bolívares ya vienen incluidos.','If you use dollars and bolívares, keep USD: bolívares are already included.');
// Persona nueva que entró con Google: solo falta la moneda y, si quiere, su ingreso.
function firstSheet() {
  const name = (Drive.info().name || '').split(' ')[0];
  open(name ? L(`¡Hola, ${esc(name)}!`,`Hi, ${esc(name)}!`) : L('¡Hola!','Hi!'), `<p class="mute">${L('Tu Google Drive quedó conectado. Un dato más y empezamos.','Your Google Drive is connected. One more thing and we’re off.')}</p>${F('f-c',L('Moneda principal','Main currency'),curSel('f-c','USD'),TWOH)}${foot(L('Empezar','Start'))}`, () => {
    begin(name, val('f-c')); done(); });
}
function welcome() {
  app.innerHTML = `<div class="hello"><div class="art" aria-hidden="true"><div class="c1">${L('<small>Disponible</small><b>$602.36</b>','<small>Available</small><b>$602.36</b>')}</div><div class="c2"></div><div class="c3">${L(`${ico('check')} Cuota pagada`,`${ico('check')} Payment made`)}</div></div><div class="in"><div class="lng">${langSeg()}</div>${L('<h1>Tu dinero, claro y en un solo lugar</h1><p>Gastos, deudas, ahorros e inversiones. Gratis y sin crear una cuenta: tus datos se quedan contigo.</p>','<h1>Your money, clear and in one place</h1><p>Expenses, debts, savings and investments. Free, with no account to create: your data stays with you.</p>')}${Drive.available ? `${gbtn}<p class="fine">${L('Tus datos se guardan en tu propio Drive y los ves en todos tus aparatos.','Your data is saved in your own Drive and shows up on all your devices.')}</p>${L('<div class="or">o sin cuenta</div>','<div class="or">or without an account</div>')}` : ''}<form id="hola"><label for="h-n">${L('¿Cómo te llamas?','What’s your name?')}</label><input id="h-n" autocomplete="given-name" maxlength="30">${L('<label for="h-c">Moneda principal</label>','<label for="h-c">Main currency</label>')}${curSel('h-c','USD')}<p class="fine">${TWOH}</p>${L('<button class="b dark full">Empezar</button>','<button class="b dark full">Start</button>')}${btn('demo',L('Ver primero con datos de ejemplo','Look around with sample data'),'link full')}${btn('restaurar',L('Abrir una copia guardada','Open a saved copy'),'link full')}</form><p class="fine">${L('<a href="privacidad.html">Privacidad</a>','<a href="privacy.html">Privacy</a>')}</p></div></div>`;
}

// ---------- hojas (formularios) ----------
const curSel = (id, v, none) => `<select id="${id}">${none ? `<option value="">${none}</option>` : ''}${Object.keys(C.SYM).map(c => `<option ${c === v ? 'selected' : ''}>${c}</option>`).join('')}</select>`;
const F = (id, l, inp, help = '') => `<div class="f"><label for="${id}">${l}</label>${inp}${help ? `<small>${help}</small>` : ''}</div>`;
const I = (id, v = '', a = '') => `<input id="${id}" value="${esc(v)}" ${a}>`;
const N = (id, v, a = '') => I(id, v || v === 0 ? v : '', `inputmode="decimal" autocomplete="off" placeholder="0.00" ${a}`);
const val = id => sheet.querySelector('#'+id)?.value.trim() ?? '';
let onSubmit = null;
function open(title, body, submit) {
  onSubmit = submit || null;
  sheet.innerHTML = `<form method="dialog"><header><h2>${title}</h2><button type="button" class="round" data-a="cerrar" ${L('aria-label="Cerrar"','aria-label="Close"')}>${ico('x')}</button></header><div class="body">${body}</div></form>`;
  if (!sheet.open) sheet.showModal(); sheet.scrollTop = 0;
}
const close = () => { if (sheet.open) sheet.close(); };
const foot = (t, del) => `<p class="err" role="alert"></p><button class="b dark full">${t}</button>${del ? btn('borrar',L('Borrar','Delete'),'link bad full',`data-id="${esc(del)}"`) : ''}`;
const fail = t => { sheet.querySelector('.err').textContent = t; return false; };
const amount = (id, zero) => { const n = C.num(val(id)); return n > 0 || zero && (n === 0 || val(id) === '') ? n || 0 : NaN; };
const done = t => { close(); render(); if (t) toast(t); };

function topCats(sel) {
  const all = Object.keys(C.CATS), n = {}; for (const x of C.live(R,'tx')) if (x.t === 'gasto') n[x.c] = (n[x.c]||0) + 1;
  const l = [...all].sort((a,b) => (n[b]||0) - (n[a]||0)).slice(0,6); if (sel && !l.includes(sel)) l[5] = sel; if (!l.includes('Otros')) l.push('Otros'); return l;
}
const chips = (t, sel) => (t === 'paso' ? C.pasos(sel) : t === 'ingreso' ? C.INCATS : moreCats ? Object.keys(C.CATS) : topCats(sel)).map(c => `<button type="button" class="chip" data-a="cat" data-c="${esc(c)}" aria-pressed="${c === sel}">${t !== 'gasto' ? '' : ico(c)}${esc(tr(c))}</button>`).join('') + (t !== 'gasto' || moreCats ? '' : L('<button type="button" class="chip more" data-a="mascats">Ver todas</button>','<button type="button" class="chip more" data-a="mascats">See all</button>'));
let draft = {};
// Al tocar "Otros" aparece el campo para escribir una categoría nueva
const catOpen = () => draft.t === 'gasto' && draft.c === 'Otros' && draft.picked;
const catNew = () => `<div class="f ncat" id="t-n-f" ${catOpen() ? '' : 'style="display:none"'}><label for="t-n">${L('Nueva categoría','New category')}</label>${I('t-n','',L('maxlength="24" autocomplete="off" placeholder="Mascotas, belleza, viajes"','maxlength="24" autocomplete="off" placeholder="Pets, beauty, travel"'))}<small>${L('Déjalo vacío para usar Otros.','Leave it empty to use Other.')}</small></div>`;
const catPick = (d, items) => catOpen() && val('t-n') ? C.newCat(val('t-n'), items) : draft.c || C.guess(d,R,draft.t);
function catAsk(then) {
  open(L('Nueva categoría','New category'), `${F('n-n',L('Nombre','Name'),I('n-n','',L('maxlength="24" autocomplete="off" placeholder="Mascotas, belleza, viajes"','maxlength="24" autocomplete="off" placeholder="Pets, beauty, travel"')))}${foot(L('Crear','Create'))}`, () => {
    if (!C.norm(val('n-n'))) return fail(L('Escribe un nombre.','Type a name.')); const items = [], c = C.newCat(val('n-n'), items); save(...items); then(c);
  }); $('#n-n').focus();
}
// Cambiar el nombre (o borrarla: pasa a Otros). Sus gastos, fijos y límite van con ella.
function recat(old, name) {
  const rec = C.live(R,'cat').find(x => x.n === old); if (!rec) return; const add = [], same = name && C.norm(name) === C.norm(old); let to = 'Otros';
  if (same) { to = name[0].toUpperCase() + name.slice(1); if (to === old) return done(); add.push({...rec, n:to}); } else if (name) to = C.newCat(name, add);
  const was = Object.values(R).filter(x => (x.k === 'tx' || x.k === 'fix') && x.t === 'gasto' && x.c === old), st = R.set, B = {...S().budgets}, lim = B[old]; delete B[old]; if (lim && to !== 'Otros') B[to] = B[to] || lim;
  save(...was.map(x => ({...x, c:to})), ...(same ? [] : [{...rec, del:1}]), ...add, {...st, budgets:B}); catSel = ''; done();
  toast(name ? L('Nombre cambiado','Name changed') : L('Categoría borrada. Sus gastos están en Otros.','Category deleted. Its expenses are in Other.'), () => { save(...add.filter(x => x.id !== rec.id).map(x => ({...x, del:1})), ...was, rec, {...S(), budgets:st.budgets || {}}); render(); });
}
function catEdit(c) {
  open(L('Editar categoría','Edit category'), `${F('n-n',L('Nombre','Name'),I('n-n',c,'maxlength="24" autocomplete="off"'))}${foot(L('Guardar','Save'))}${btn('catborrar',L('Borrar categoría','Delete category'),'link bad full',`data-c="${esc(c)}"`)}`, () => {
    const n = val('n-n').replace(/[|<>"&]/g,'').trim(); if (!C.norm(n)) return fail(L('Escribe un nombre.','Type a name.')); recat(c,n);
  });
}
// Con tarjetas anotadas, cada gasto dice con qué se pagó; la última elección queda puesta
const cardSel = (id, v, t = 'gasto', l = L('Pagado con (opcional)','Paid with (optional)')) => {
  const c = C.cards(R), st = S(), o = [['',L('Sin indicar','Not set')],['zelle',C.PAY.zelle],...c.map(d => [d.id,d.n]),['tarjeta',c.length ? L('Otra tarjeta de crédito','Another credit card') : C.PAY.tarjeta],...(st.cur === 'VES' || st.cur2 === 'VES' || v === 'bs' ? [['bs',C.PAY.bs]] : []),['efectivo',C.PAY.efectivo],['otro',C.PAY.otro]];
  return `<div class="f" id="${id}-f" ${t === 'gasto' ? '' : 'style="display:none"'}><label for="${id}">${l}</label><select id="${id}">${o.map(([k,n]) => `<option value="${esc(k)}" ${k === (v || '') ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></div>`;
};
const setPay = (it, v) => { delete it.card; delete it.pay; if ((it.t === 'gasto' || it.t === 'paso' && !(C.PASO[it.c] > 0)) && v) it[C.PAY[v] ? 'pay' : 'card'] = v; return it; };
const payOn = () => draft.t === 'gasto' || draft.t === 'paso' && (draft.c === 'Pagué por alguien' || !!draft.card && !(C.PASO[draft.c] > 0));
const lastCard = () => C.live(R,'tx').filter(x => x.t === 'gasto').sort((a,b) => b.u - a.u)[0]?.card || '';
const QN = {gasto:L('¿En qué?','What for?'), ingreso:L('¿De dónde viene?','Where is it from?'), paso:L('¿Con quién o por qué?','Who with, or why?')};
function txSheet(x, t0) {
  moreCats = false; draft = x ? {...x, picked:true} : {t:t0 || 'gasto', c:'', f:cur === C.ym(C.ymd()) ? C.ymd() : `${cur}-${C.daysIn(cur)}`};
  open(x ? L('Editar movimiento','Edit transaction') : t0 ? L('Agregar ingreso','Add income') : L('Agregar','Add'), `${x ? '' : `<div class="ways">${btn('foto',ico('cam')+`<span>${L('Foto o archivo','Photo or file')}<small>${t0 === 'ingreso' ? L('Recibo o depósito','Pay slip or deposit') : L('Factura o captura','Receipt or screenshot')}</small></span>`)}${btn('varios',ico('text')+`${L('<span>Escribir varios<small>','<span>Type several<small>')}${t0 === 'ingreso' ? L('sueldo 900, venta 40','salary 900, sale 40') : L('café 5, uber 12','coffee 5, uber 12')}</small></span>`)}${pasteBtn('span')}</div>`}
  <div class="seg full">${[['gasto',L('Gasto','Expense')],['ingreso',L('Ingreso','Income')],['paso',L('Se compensa','Evens out')]].map(([t,n]) => `<button type="button" data-a="tipo" data-t="${t}" aria-pressed="${draft.t === t}">${n}</button>`).join('')}</div><p class="mute" id="t-h" ${draft.t === 'paso' ? '' : 'hidden'}>${L('Dinero que te devolvieron, que pagaste por alguien o que cambió de cuenta. No cuenta como ingreso ni gasto.','Money you were paid back, paid for someone else, or moved between accounts. It doesn’t count as income or an expense.')}</p>
  ${moneyIn('t', x ? (x.o ? x.o.a : x.a) : '', x?.o && {...x.o, id:x.id}, {two:x ? !!x.o : lastTwo(), mix:!x})}
  ${F('t-d',QN[draft.t],I('t-d',x?.d,'maxlength="60" autocomplete="off"'))}
  <div class="f"><span class="lb" id="t-l">${draft.t === 'paso' ? L('¿Qué pasó?','What happened?') : L('Categoría','Category')}</span><div class="chips">${chips(draft.t,draft.c)}</div></div>${catNew()}
  ${cardSel('t-k', x ? x.card || x.pay : lastCard() || (lastTwo() ? 'bs' : ''), payOn() ? 'gasto' : '')}${F('t-f',L('Fecha','Date'),I('t-f',draft.f,`type="date" max="${C.ymd()}"`))}${x && (x.k === 'paso' || x.id.includes(':') || C.live(R,'fix').some(y => y.t === x.t && C.norm(y.n) === C.norm(x.d))) ? '' : F('t-r',L('¿Se repite?','Does it repeat?'),cadaSel('t-r','',L('No, solo esta vez','No, just this once')))}${x && x.c !== 'Me prestaron' ? `<div class="ways one tod">${btn('adeudas',ico('debt')+`<span>${L('Poner en Deudas','Put in Debts')}<small>${x.t === 'ingreso' || C.PASO[x.c] > 0 ? L('Si es dinero que te prestaron','If someone lent you this money') : L('Si era un pago, o algo que aún debes','If it was a payment, or something you still owe')}</small></span>`,'',`data-id="${esc(x.id)}"`)}</div>` : ''}${foot(L('Guardar','Save'),x?.id)}`, () => {
    const raw = amount('t-a'); if (!raw) return fail(L('Escribe un monto mayor que cero.','Enter an amount greater than zero.'));
    if (!val('t-f')) return fail(L('Elige una fecha.','Pick a date.'));
    const ps = draft.t === 'paso'; if (ps && !draft.c) return fail(L('Elige qué pasó.','Pick what happened.'));
    const nc = [], c = catPick(val('t-d'),nc), it = {id:x?.id || C.uid(), k:ps ? 'paso' : 'tx', t:draft.t, d:val('t-d') || tr(c), c, f:val('t-f')};
    const two = isTwo(), mix = isMix(); if (x?.s) it.s = x.s; if (x?.sp) it.sp = x.sp; setPay(it, $('#t-k-f') && !payOn() ? '' : val('t-k')); if (x?.card && it.card === x.card) for (const k of ['pre','post']) if (x[k]) it[k] = x[k];
    if (!putMoney(it, raw, !x)) return false;
    const cada = ps ? '' : val('t-r'), fx = cada && {id:C.uid(), k:'fix', t:it.t, n:it.d, a:mix ? C.r2(it.a + RX.extra.a) : C.r2(raw), c, cada, dia:+it.f.slice(8,10), f:C.nextDate(it.f,cada), ...(two ? {two:1} : mix ? {mix:1} : {}), ...(it.card ? {card:it.card} : it.pay ? {pay:it.pay} : {})};
    save(...nc, it, ...(RX.extra ? [RX.extra] : []), ...(fx ? [fx] : [])); if (C.ym(it.f) !== cur && !x) cur = C.ym(it.f); done(fx ? L(`Guardado. El próximo te lo proponemos el ${C.dName(fx.f)}`,`Saved. We’ll suggest the next one on ${C.dName(fx.f)}`) : L('Guardado','Saved'));
  });
  paintRate();
}
// Si lo último que anotó fue en bolívares, empieza en bolívares
const lastTwo = () => { const l = C.live(R,'tx').sort((a,b) => b.u - a.u)[0]; return !!l?.o && l.o.c === S().cur2; };
// Guarda en la moneda principal y recuerda el monto original con la tasa usada
function setAmt(it, raw, two, g = dayRate(it.f)) {
  if (!two) { it.a = C.r2(raw); return true; }
  if (!(g?.r > 0)) return false;
  it.a = Math.max(.01, C.r2(raw / g.r)); it.o = {a:C.r2(raw), c:g.c || S().cur2, r:g.r, s:g.s}; return true;
}
function manySheet() {
  open(L('Escribir varios','Type several'), `${F('v-t',L('Uno por línea o separados por coma','One per line or separated by commas'),L('<textarea id="v-t" rows="6" placeholder="café 5, uber 12.30 ayer&#10;mercado 84&#10;sueldo 500 y 20000 bs"></textarea>','<textarea id="v-t" rows="6" placeholder="coffee 5, uber 12.30 yesterday&#10;groceries 84&#10;salary 500 and 20000 bs"></textarea>'),L('También puedes dictarlos con el micrófono de tu teclado.','You can also dictate them with your keyboard’s microphone.'))}${foot(L('Revisar','Review'))}`, () => {
    const l = C.parseText(val('v-t'),R); if (!l.length) return fail(L('No encontré montos. Prueba algo como “café 5, uber 12”.','I didn’t find any amounts. Try something like “coffee 5, uber 12”.')); review(l);
  });
}
// Cuando no hay pista de la categoría, se pregunta antes de revisar. La respuesta queda aprendida por el nombre.
let qs = null;
// Primero, lo que no se sabe si entró o salió: se pregunta una vez por nombre
let dq = null;
function review(l, note = '', many) {
  const g = new Map(); for (const x of l) if (x.dir === false) { const k = C.norm(x.d); g.set(k, [...(g.get(k) || []), x]); }
  dq = {l, note, many, i:0, g:[...g.values()].sort((a,b) => C.sum(b, x => x.a) - C.sum(a, x => x.a)).slice(0,8)}; dirAsk();
}
function dirAsk() {
  const g = dq.g[dq.i], n = dq.g.length; if (!g) { const {l, note, many} = dq; dq = null; return review2(l, note, many); }
  const x = g[0], cur = x.two ? S().cur2 : S().cur;
  open(n > 1 ? L(`Entró o salió: ${dq.i+1} de ${n}`,`In or out: ${dq.i+1} of ${n}`) : L('¿Entró o salió?','In or out?'), `<div class="q"><span class="ic">${ico('ask')}</span>${L('<p>¿Este dinero te entró o te salió?</p>','<p>Did this money come in or go out?</p>')}<h3>${esc(x.d)}</h3><b>${esc(C.money(C.sum(g, y => y.a), cur))}</b> <small>${g.length > 1 ? L(`${g.length} movimientos`,`${g.length} transactions`) : C.dName(x.f)}</small></div><div class="acts io">${btn('dir',L('Entró','Came in'),'in','data-t="ingreso"')}${btn('dir',L('Salió','Went out'),'out','data-t="gasto"')}</div>${g.length > 1 ? `<p class="mute">${L('Si no todos son iguales, los cambias al revisar.','If they’re not all the same, you can change them when you check.')}</p>` : ''}`);
}
// Cambia de lado y recuerda la categoría que tenía en cada uno, por si se vuelve atrás
const turn = (x, t) => { if (x.t === t) return; const {c, to, sure, opts} = x, was = x.was; Object.assign(x, {t, to:'', who:0, back:0, opts:[]}, was || C.classify(x.d,R,t), {was:{c, to, sure, opts}}); };
function dirSet(t) { if (!dq) return; for (const x of dq.g[dq.i]) { turn(x,t); x.dir = true; } dq.i++; dirAsk(); }
async function review2(l, note = '', many) {
  if (l.some(x => x.two)) await ensureRate();
  const seen = new Set(); C.findDups(R,l).forEach((d,i) => {
    const x = l[i], k = [x.t,x.a,x.f,C.norm(x.d)].join('|'); x.dup = d;
    if (x.photo && !x.to && x.clase === 'pago_tarjeta' && (C.cards(R).length === 1 || revCard)) { x.to = x.t === 'gasto' ? 'move|' + (revCard || C.cards(R)[0].id) : 'paso|Entre mis cuentas'; x.sure = true; } // desde el banco baja la deuda; desde la tarjeta es el mismo pago
    if (x.photo && !x.to) { // transferencias: usa lo que ya respondió para ese nombre, o pregunta
      const p = x.clase ? ['persona','cuenta_propia'].includes(x.clase) : C.looksPerson(x) || x.t === 'ingreso' && !/sueldo|salario|nomina|quincena|venta|salary|payroll|paycheck|wage/i.test(x.d), kn = (p || x.clase === 'pago_tarjeta' || x.clase === 'devolucion') && C.known(R,x);
      if (kn) { x.to = kn; x.sure = true; } else if (x.clase === 'devolucion') { if (x.t === 'ingreso') { x.back = 1; x.sure = true; } } else if (x.clase === 'pago_tarjeta' && !C.live(R,'debt').length) { x.to = 'paso|Entre mis cuentas'; x.sure = true; } else if (p || x.clase === 'pago_tarjeta') { x.who = 1; x.sure = false; }
    }
    if (!d && seen.has(k)) x.twice = many ? 2 : 1; seen.add(k); // dos veces en la misma foto; si son varias fotos, casi seguro se solapan
  });
  const ask = l.filter(x => x.dup && !x.dup.sure).slice(0,8); qs = {l, note, dups:ask, all:ask.length, todo:[], i:0}; dupAsk();
}
// Mismo monto, pero cambia el nombre o la fecha: se pregunta en vez de adivinar
function dupAsk() {
  const x = qs.dups[0]; if (!x) { qs.pairs = C.matches(qs.l).slice(0,8); return pairAsk(); }
  const mon = esc(C.money(x.a, x.two ? S().cur2 : S().cur)), card = (h, n, f) => `<div><small>${h}</small><b>${esc(n)}</b><span>${mon}</span><small>${f}</small></div>`;
  open(qs.all > 1 ? L(`¿Es el mismo? ${qs.all - qs.dups.length + 1} de ${qs.all}`,`Is it the same one? ${qs.all - qs.dups.length + 1} of ${qs.all}`) : L('¿Es el mismo?','Is it the same one?'), `<p class="mute">${L('Encontré algo muy parecido que ya registraste.','I found something very similar that you already added.')}</p><div class="same">${card(L('Nuevo','New'), x.d, x.nof ? L('Sin fecha','No date') : C.dName(x.f))}${card(L('Ya registrado','Already added'), x.dup.label, C.dName(x.dup.f))}</div>${btn('dupsi',L('Sí, no lo guardes otra vez','Yes, don’t save it again'),'dark full')}${btn('dupno',L('No, es otro','No, it’s a different one'),'full')}`);
}
// Entró y salió el mismo monto en pocos días
function pairAsk() {
  const p = qs.pairs[0]; if (!p) return askCats(); const [x,y] = p.map(i => qs.l[i]), mon = z => esc(C.money(z.a, z.two ? S().cur2 : S().cur));
  open(L('¿Se compensan?','Do these even out?'), `${L('<p class="mute">Entró y salió el mismo monto en pocos días.</p>','<p class="mute">The same amount came in and went out within a few days.</p>')}<div class="same">${[[L('Entró','In'),x],[L('Salió','Out'),y]].map(([h,z]) => `<div><small>${h}</small><b>${esc(z.d)}</b><span>${mon(z)}</span><small>${C.dName(z.f)}</small></div>`).join('')}</div>${btn('parsi',L('Sí, uno compensa al otro','Yes, one covers the other'),'dark full')}${btn('parno',L('No, son cosas distintas','No, they’re separate things'),'full')}<p class="mute">${L('Si se compensan, quedan anotados sin sumar como ingreso ni gasto.','If they even out, they’re saved without counting as income or an expense.')}</p>`);
}
function pairDone(yes) {
  if (!qs?.pairs) return; const [x,y] = qs.pairs.shift().map(i => qs.l[i]);
  if (yes) { const same = C.similar(x.d,y.d); x.to = same ? 'paso|Me devolvieron' : 'paso|Era para otra persona'; y.to = same ? 'paso|Compra devuelta' : 'paso|Pagué por alguien'; x.sure = y.sure = true; x.who = y.who = 0; } pairAsk();
}
const wkey = x => x.t + '|' + C.norm(x.d) + (x.solo ? '|' + x.solo : '');
function askCats() {
  const {l, note} = qs, names = new Map(); for (const x of l) { if (x.back && !x.to) x.to = 'paso|Me devolvieron'; if (x.sure === false && !x.dup && x.twice !== 2) { const k = wkey(x); if (!names.has(k)) names.set(k,x); } }
  const todo = [...names.values()].sort((a,b) => !!b.who - !!a.who || b.a-a.a).slice(0,15);
  if (todo.length) { qs = {l, note, todo, i:0}; question(); } else { qs = null; list(l, note); }
}
// Dinero de o para una persona: se pregunta qué fue. Las cuentas propias salen por su nombre.
const NEWC = `<button type="button" class="chip more" data-a="catnueva">${ico('plus')}${L('Nueva categoría','New category')}</button>`;
const ownAcc = () => [...C.live(R,'inv'), ...C.live(R,'goal'), ...C.live(R,'debt')];
function whoAsk(x, n) {
  const inn = x.t === 'ingreso', cur = x.two ? S().cur2 : S().cur, g = qs.l.filter(y => wkey(y) === wkey(x) && !y.dup && y.twice !== 2), c = (v, t, i) => `<button type="button" class="chip" data-a="que" data-c="${esc(v)}">${i ? ico(i) : ''}${esc(t)}</button>`, sec = (h, b) => b ? `<div class="f"><span class="lb">${h}</span><div class="chips">${b}</div></div>` : '';
  open(n > 1 ? L(`Pregunta ${qs.i+1} de ${n}`,`Question ${qs.i+1} of ${n}`) : L('Una pregunta','One question'), `<div class="q"><span class="ic">${ico('ask')}</span><p>${inn ? L('¿Qué fue este dinero que recibiste?','What was this money you received?') : L('¿Qué fue este dinero que enviaste?','What was this money you sent?')}</p><h3>${esc(x.d)}</h3><b>${esc(C.money(C.sum(g, y => y.a), cur))}</b> <small>${g.length > 1 ? L(`${g.length} movimientos: ${g.slice(0,6).map(y => esc(C.money(y.a,cur))).join(', ')}${g.length > 6 ? '…' : ''}`,`${g.length} transactions: ${g.slice(0,6).map(y => esc(C.money(y.a,cur))).join(', ')}${g.length > 6 ? '…' : ''}`) : C.dName(x.f)}</small></div>
  ${inn ? sec(L('Es ingreso mío','It’s my income'), C.INCATS.map(k => c('ingreso|'+k,tr(k))).join('')) + sec(L('No es ingreso','It’s not income'), ['Me devolvieron','Era para otra persona','Entre mis cuentas'].map(k => c('paso|'+k,tr(k))).join('')) : sec(L('Es gasto mío','It’s my expense'), Object.keys(C.CATS).map(k => c('gasto|'+k,tr(k),k)).join('') + NEWC) + sec(L('No es gasto','It’s not an expense'), ['Pagué por alguien','Entre mis cuentas'].map(k => c('paso|'+k,tr(k))).join('')) + sec(L('Lo pasé a','I moved it to'), ownAcc().map(a => c('move|'+a.id,a.n,a.k)).join(''))}
  ${g.length > 1 ? btn('sueltos',L('No todos fueron lo mismo','They weren’t all the same'),'full') : btn('partir',L('Una parte fue una cosa y otra parte otra','Part was one thing, part another'),'full')}${btn('que',L('No sé, déjalo en Otros','Not sure, leave it in Other'),'link full',`data-c="${inn ? 'ingreso|Otros ingresos' : 'gasto|Otros'}"`)}`);
}
function whoSet(v) {
  if (!qs?.todo.length) return; const x = qs.todo[qs.i], k = wkey(x);
  for (const y of qs.l) if (wkey(y) === k) { y.to = v; y.sure = true; } nextQ();
}
// "No todos fueron lo mismo": se pregunta uno por uno
function whoSplit() {
  const x = qs.todo[qs.i], g = qs.l.filter(y => wkey(y) === wkey(x) && !y.dup && y.twice !== 2); g.forEach((y,i) => { y.solo = i+1; }); qs.todo.splice(qs.i,1,...g); question();
}
// 200 = 130 que me devolvieron + 70 de regalo
function partSheet() {
  const x = qs.todo[qs.i], inn = x.t === 'ingreso', opts = [...(inn ? C.INCATS : Object.keys(C.CATS)).map(k => [`${x.t}|${k}`,tr(k)]), ...(inn ? ['Me devolvieron','Era para otra persona'] : ['Pagué por alguien']).map(k => ['paso|'+k,tr(k)])], sel = (id, d) => `<select id="${id}">${opts.map(([v,t]) => `<option value="${esc(v)}" ${v === d ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>`, cur = x.two ? S().cur2 : S().cur;
  open(L('Dividir en dos','Split in two'), `<p class="mute">${esc(x.d)}: ${esc(C.money(x.a,cur))}</p>${F('q-a',L(`Una parte (${esc(curN(cur))})`,`One part (${esc(curN(cur))})`),N('q-a'))}${F('q-1',L('Fue','It was'),sel('q-1',inn ? 'paso|Me devolvieron' : 'paso|Pagué por alguien'))}${F('q-2',L('El resto fue','The rest was'),sel('q-2',inn ? 'ingreso|Regalos' : 'gasto|Otros'))}${foot(L('Listo','Done'))}`, () => {
    const a = amount('q-a'); if (!a || a >= x.a) return fail(L(`Escribe un monto menor que ${C.money(x.a,cur)}.`,`Enter an amount below ${C.money(x.a,cur)}.`));
    const y = {...x, a:C.r2(x.a - a), to:val('q-2'), sure:true, sp:{a:x.a, i:1}}; Object.assign(x, {sp:{a:x.a, i:0}, a:C.r2(a), to:val('q-1'), sure:true}); qs.l.splice(qs.l.indexOf(x)+1,0,y); nextQ();
  });
}
const nextQ = () => { if (++qs.i < qs.todo.length) question(); else { const {l, note} = qs; qs = null; list(l, note); } };
function question() {
  const x = qs.todo[qs.i], n = qs.todo.length; if (x.who) return whoAsk(x,n); const all = x.t === 'ingreso' ? C.INCATS : Object.keys(C.CATS), top = x.opts || [], c = k => `<button type="button" class="chip" data-a="resp" data-c="${esc(k)}">${x.t === 'ingreso' ? '' : ico(k)}${esc(tr(k))}</button>`, nw = x.t === 'gasto' ? NEWC : '';
  open(n > 1 ? L(`Pregunta ${qs.i+1} de ${n}`,`Question ${qs.i+1} of ${n}`) : L('Una pregunta','One question'), `<div class="q"><span class="ic">${ico('ask')}</span>${L('<p>¿En qué categoría va?</p>','<p>Which category does it go in?</p>')}<h3>${esc(x.d)}</h3><b>${esc(C.money(x.a, x.two ? S().cur2 : S().cur))}</b> <small>${C.dName(x.f)}</small></div>
  ${top.length ? `<div class="f">${L('<span class="lb">Puede ser</span>','<span class="lb">Could be</span>')}<div class="chips big">${top.map(c).join('')}</div></div><div class="f">${L('<span class="lb">Otra</span>','<span class="lb">Another one</span>')}<div class="chips">${all.filter(k => !top.includes(k) && k !== 'Otros').map(c).join('')}${nw}</div></div>` : `<div class="chips">${all.filter(k => k !== 'Otros').map(c).join('')}${nw}</div>`}
  ${btn('resp',L('No sé, déjalo en Otros','Not sure, leave it in Other'),'link full',`data-c="${x.t === 'ingreso' ? 'Otros ingresos' : 'Otros'}"`)}`);
}
function answer(c) {
  if (!qs) return; const x = qs.todo[qs.i], k = C.norm(x.d);
  for (const y of qs.l) if (y.t === x.t && C.norm(y.d) === k) { y.c = c; y.sure = true; }
  nextQ();
}
let rev = [];
// Solo las opciones del lado que toca: si entró, ingresos; si salió, gastos
const revCats = x => { const inn = x.t === 'ingreso', now = x.to || `${x.t}|${x.c}`;
  return [inn ? [L('Ingreso','Income'),C.INCATS.map(c => ['ingreso|'+c,tr(c)])] : [L('Gasto','Expense'),[...Object.keys(C.CATS).map(c => ['gasto|'+c,tr(c)]),['gasto|+',L('Nueva categoría…','New category…')]]],
    [L('Se compensa','Evens out'),C.pasos().filter(c => !C.PASO[c] || C.PASO[c] > 0 === inn).map(c => ['paso|'+c,tr(c)])], [inn ? L('Lo saqué de','I took it from') : L('Lo pasé a','I moved it to'),ownAcc().map(a => ['move|'+a.id,a.n])]].filter(([,l]) => l.length).map(([h,l]) => `<optgroup label="${h}">${l.map(([v,n]) => `<option value="${esc(v)}" ${v === now ? 'selected' : ''}>${esc(n)}</option>`).join('')}</optgroup>`).join(''); };
function revSide(i, t) {
  const x = rev[i]; turn(x,t); x.dir = true; $(`#r${i}-c`).innerHTML = revCats(x); $(`#r${i}-n`)?.remove(); $(`#r${i}-q`)?.remove(); $(`#r${i}-w`)?.remove();
  for (const b of sheet.querySelectorAll(`[data-a=lado][data-i="${i}"]`)) b.setAttribute('aria-pressed', b.dataset.t === t);
}
// Al cambiar de lado puede coincidir con algo ya registrado: se desmarca y se avisa
function revDups() {
  C.findDups(R,rev).forEach((d,i) => { const x = rev[i], on = $(`#r${i}-on`); if (!d || x.dup || !on) return; x.dup = d; on.checked = false; on.closest('label').insertAdjacentHTML('afterend', `<small class="tag warn">${L(`Ya registrado: ${esc(d.label)}`,`Already added: ${esc(d.label)}`)}, ${C.dName(d.f)}</small>`); on.nextElementSibling.textContent = `${x.d} · ${C.money(x.a, x.two ? S().cur2 : S().cur)}`; });
}
// Cuánto entró y cuánto salió en total: si algo quedó al revés, aquí se nota
function revSum() {
  const el = $('#r-sum'); if (!el) return; const st = S(), on = rev.map((x,i) => ({x, i})).filter(({i}) => sheet.querySelector(`#r${i}-on`)?.checked), box = (t, h) => {
    const l = on.filter(({x}) => x.t === t), by = two => { const g = l.filter(({i}) => (!!st.cur2 && val(`r${i}-m`) === st.cur2) === two); return g.length ? C.money(C.sum(g, ({i}) => amount(`r${i}-a`) || 0), two ? st.cur2 : st.cur) : ''; };
    return `<div class="${t === 'ingreso' ? 'plus' : ''}"><small>${h} · ${l.length}</small><b>${esc([by(false),by(true)].filter(Boolean).join(' + ') || C.money(0,st.cur))}</b></div>`; };
  el.innerHTML = box('ingreso',L('Entró','Came in')) + box('gasto',L('Salió','Went out'));
}
function list(l, note = '', force) {
  rev = l.map(x => ({...x, on:!x.dup && x.twice !== 2})).sort((a,b) => b.on - a.on); // lo repetido queda al final, sin marcar
  const st = S(), out = rev.filter(x => !x.on).length;
  if (out === rev.length && !force) { qs = {l, note}; return open(L('Ya estaba registrado','Already added'), `<div class="empty">${ico('check')}<h3>${out > 1 ? L(`Los ${out} movimientos ya estaban`,`All ${out} transactions were already here`) : L('Este movimiento ya estaba','This one was already here')}</h3>${L('<p>No guardé nada para que no salga dos veces.</p>','<p>I didn’t save anything, so it won’t show up twice.</p>')}<div class="acts">${btn('cerrar',L('Entendido','Got it'),'dark')}${btn('dupver',L('Revisar','Review'))}</div></div>`); }
  if (out) note += `<p class="okn">${ico('check')}<span>${out > 1 ? L(`${out} ya estaban registrados y no se guardarán otra vez.`,`${out} were already added and won’t be saved again.`) : L('1 ya estaba registrado y no se guardará otra vez.','1 was already added and won’t be saved again.')}</span></p>`;
  if (rev.some(x => x.two)) note += `<p class="mute">${L(`Los montos en ${esc(curN(st.cur2))} se pasan a ${st.cur} con la tasa ${st.src === 'mano' || !autoRate() ? 'que escribiste' : SRC[st.src]} de cada fecha.`,`Amounts in ${esc(curN(st.cur2))} are converted to ${st.cur} using ${st.src === 'mano' || !autoRate() ? 'the rate you typed' : `each day’s ${SRC[st.src]} rate`}.`)}</p>`;
  const cs = C.cards(R), stm = revCard && rev.every(x => x.t !== 'gasto' || x.src === 'tarjeta') ? revCard : cs.length === 1 && rev.some(x => x.clase === 'pago_tarjeta' && x.t === 'ingreso') ? cs[0].id : ''; // la foto es del estado de esa tarjeta
  const head = `<p class="mute">${rev.length > 1 ? L(`Leí ${rev.length} movimientos. Aquí están todos.`,`I read ${rev.length} transactions. They’re all here.`) : ''}</p><div id="r-sum" class="rsum" aria-live="polite"></div>${rev.length > 2 ? btn('voltear',ico('repeat')+L('¿Está al revés? Cambiar todos','All reversed? Swap them'),'link') : ''}`;
  open(L('Revisa antes de guardar','Check before saving'), `${note}${head}${rev.some(x => x.on && x.t === 'gasto' && (!x.to || x.to === 'paso|Pagué por alguien')) ? cardSel('r-k', stm, 'gasto', L('Estas compras se pagaron con (opcional)','These were paid with (optional)')) : ''}<div id="rev">${rev.map((x,i) => `<fieldset><label class="ck"><input type="checkbox" id="r${i}-on" ${x.on ? 'checked' : ''}><span>${x.on ? L('Incluir','Include') : `${esc(x.d)} · ${esc(C.money(x.a, x.two ? st.cur2 : st.cur))}`}</span></label>${x.dup ? `<small class="tag warn">${L(`Ya registrado: ${esc(x.dup.label)}`,`Already added: ${esc(x.dup.label)}`)}, ${C.dName(x.dup.f)}</small>` : x.twice ? L('<small class="tag warn">Sale dos veces en lo que subiste</small>','<small class="tag warn">Shows up twice in what you uploaded</small>') : ''}${x.dir === false && x.on ? `<small class="tag warn" id="r${i}-w">${L('¿Entró o salió? Revísalo','In or out? Check it')}</small>` : ''}${x.sure === false && x.on ? `<small class="tag warn" id="r${i}-q">${L('Revisa la categoría','Check the category')}</small>` : ''}${x.odd ? L(`<small class="tag warn">Está en ${esc(x.odd)}: revisa el monto</small>`,`<small class="tag warn">It’s in ${esc(x.odd)}: check the amount</small>`) : ''}
    <div class="seg io" role="group" ${L('aria-label="Entró o salió"','aria-label="In or out"')}>${[['ingreso',L('+ Entró','+ Came in')],['gasto',L('− Salió','− Went out')]].map(([t,n]) => `<button type="button" data-a="lado" data-i="${i}" data-t="${t}" aria-pressed="${x.t === t}">${n}</button>`).join('')}</div>
    <div class="two">${I(`r${i}-d`,x.d,L('aria-label="Descripción" maxlength="60"','aria-label="Description" maxlength="60"'))}${N(`r${i}-a`,x.a,L('aria-label="Monto"','aria-label="Amount"'))}</div>
    <div class="three"><select id="r${i}-c" ${L('aria-label="Categoría"','aria-label="Category"')}>${revCats(x)}</select>${I(`r${i}-f`,x.f,`${L('type="date" aria-label="Fecha"','type="date" aria-label="Date"')} max="${C.ymd()}"`)}${st.cur2 ? `<select id="r${i}-m" ${L('aria-label="Moneda"','aria-label="Currency"')}><option value="${st.cur}">${curN(st.cur)}</option><option value="${st.cur2}" ${x.two ? 'selected' : ''}>${curN(st.cur2)}</option></select>` : ''}</div></fieldset>`).join('')}</div>${foot(L('Guardar','Save'))}`, () => {
    const items = [], nc = [];
    for (const i of rev.keys()) {
      if (!sheet.querySelector(`#r${i}-on`).checked) continue;
      const a = amount(`r${i}-a`); let [t,c] = val(`r${i}-c`).split('|'); if (c === '+') c = C.newCat(val(`r${i}-n`), nc); if (!a || !val(`r${i}-f`)) return fail(L(`Revisa el monto y la fecha de “${val(`r${i}-d`)}”.`,`Check the amount and date for “${val(`r${i}-d`)}”.`));
      const mv = t === 'move' && R[c], it = {id:C.uid(), k:mv ? 'move' : t === 'paso' ? 'paso' : 'tx', t, d:val(`r${i}-d`) || tr(c), c, f:val(`r${i}-f`)}; if (rev[i].sp && Math.abs(a - rev[i].a) < .01) it.sp = rev[i].two ? {...rev[i].sp, o:rev[i].sp.a} : rev[i].sp; if (rev[i].d && C.norm(rev[i].d) !== C.norm(it.d)) it.s = rev[i].d; // nombre de la foto, para reconocerlo si vuelve a salir
      if (!setAmt(it, a, !!st.cur2 && val(`r${i}-m`) === st.cur2)) return fail(L(`No encontré la tasa del ${C.dName(it.f)}. Escríbela en Ajustes, en “Tasa a mano”.`,`I couldn’t find the rate for ${C.dName(it.f)}. Type it in Settings, under “Manual rate”.`));
      if (it.k === 'tx' || it.k === 'paso' && c === 'Pagué por alguien') setPay(it, val('r-k'));
      if (it.sp?.o) it.sp = {...it.sp, a:C.r2(it.sp.o / it.o.r)};
      if (mv) { Object.assign(it, {rk:mv.k, ref:mv.id, t:Date.now(), s:it.s || it.d}); delete it.d; delete it.c; if (rev[i].t === 'ingreso') it.a = -it.a; }
      items.push(it);
    }
    if (!items.length) return fail(L('Marca al menos uno.','Tick at least one.'));
    save(...nc, ...items); done(items.length === 1 ? L('Guardado','Saved') : L(`${items.length} movimientos guardados`,`${items.length} transactions saved`));
  });
  revSum();
}
// Muestra "Leyendo", corre la lectura y, si falla, explica por qué. Si la persona cerró, no hace nada.
async function reading(fn, retry) {
  open(L('Leyendo','Reading'), `<div class="empty"><div class="spin"></div><p id="say" ${L('role="status">Abriendo…','role="status">Opening…')}</p></div>`);
  const mine = sheet.firstChild, still = () => sheet.open && sheet.firstChild === mine;
  try { const next = await fn(t => { if (still()) $('#say').textContent = t; }); if (still()) next(); }
  catch (e) { if (still()) open(L('No se pudo leer','Couldn’t read it'), `<div class="empty">${ico('cam')}<p>${esc(e.message === 'Failed to fetch' || e.message === 'Load failed' ? L('No hay conexión a internet.','You’re offline.') : e.message || L('Algo falló al leerlo.','Something went wrong reading it.'))}</p><div class="acts">${e.key ? btn('iacambiar',L('Cambiar la clave','Change key'),'dark') : ''}${retry}</div></div>`); }
}
const NOAI = L('<p class="mute">Leído sin IA, así que revisa bien los montos. En Ajustes puedes activar la IA gratis.</p>','<p class="mute">Read without AI, so double-check the amounts. You can turn on the free AI in Settings.</p>');
const photos = (files, t) => reading(async say => {
  const {l, accts} = await AI.readPhotos(files, R, say, TYPES);
  if (!l.length && !accts.length) throw new Error(L('No encontré movimientos ahí. Si es una foto, prueba con más luz o más de cerca.','I didn’t find any transactions there. If it’s a photo, try more light or get closer.'));
  // Si estaba anotando un ingreso, la foto es de un ingreso
  if (t === 'ingreso' && (l.length === 1 || !AI.getKey())) for (const x of l) { turn(x,t); x.dir = true; }
  for (const x of l) x.photo = !!x.clase || l.length > 1;
  if ([...l,...accts].some(x => x.two)) await ensureRate();
  revCard = ''; return () => acctAsk(accts, note => l.length ? review(l, (AI.getKey() ? '' : NOAI) + note, files.length > 1) : acctEnd(note));
}, btn('foto',L('Probar con otro','Try another one'),'dark') + btn('nuevo',L('Agregar a mano','Add by hand'),'',t === 'ingreso' ? 'data-t="ingreso"' : ''));
// Lo leído trae el saldo de una tarjeta o inversión: se pregunta si va a Deudas o Inversiones, antes de revisar los movimientos
let revCard = '', aq = null;
const plainNote = t => `<p class="okn">${ico('check')}<span>${t}</span></p>`;
function acctAsk(l, then) {
  aq = {then, note:'', saved:0, l:l.map(x => { const c = x.two || x.odd ? toCur(x,['a','cuota','base']) : x; return {...x, a:c.a, cuota:c.cuota, base:c.base, was:x.two ? C.money(x.a,S().cur2) : ''}; }).filter(x => x.a > 0 || x.a === 0 && x.tipo === 'tarjeta')}; acctNext();
}
function acctNext() {
  const x = aq.l[0]; if (!x) { const {then, note} = aq; return then(note); }
  const card = x.tipo === 'tarjeta', m = C.acctMatch(R,x); aq.m = m; if (card && m.same?.card) revCard = m.same.id;
  if (m.s !== 'preguntar') { aq.note += plainNote(m.s === 'igual' ? L(`${esc(m.same.n)} ya estaba al día.`,`${esc(m.same.n)} was already up to date.`) : L(`Este saldo de ${esc(m.same.n)} es más viejo que el que tienes, así que no lo cambié.`,`This ${esc(m.same.n)} balance is older than the one you have, so I left it alone.`)); aq.l.shift(); return acctNext(); }
  const now = o => card ? Math.max(0,C.debtLeft(R,o)) : C.invVal(R,o), bits = [x.was, x.cuota ? L(`mínimo ${M(x.cuota)}`,`minimum ${M(x.cuota)}`) : '', card && x.dia ? L(`se paga el día ${x.dia}`,`due on day ${x.dia}`) : '', C.dName(x.f)].filter(Boolean).join(' · ');
  open(card ? L('Tarjeta de crédito','Credit card') : L('Inversión','Investment'), `<div class="q"><span class="ic">${ico(card ? 'debt' : 'inv')}</span><p>${card ? L('Según lo que subiste, te queda por pagar','From what you uploaded, you still owe') : L('Según lo que subiste, tu cuenta vale','From what you uploaded, your account is worth')}</p><h3>${esc(x.n || (card ? L('Tarjeta de crédito','Credit card') : L('Mi inversión','My investment')))}</h3><b>${M(x.a)}</b> <small>${bits}</small></div>
  <p class="lb">${card ? L('¿Lo pongo en Deudas?','Should I put it in Debts?') : L('¿Lo pongo en Inversiones?','Should I put it in Investments?')}</p>${m.l.map((o,i) => btn('acct',`<span>${L(`Actualizar ${esc(o.n)}`,`Update ${esc(o.n)}`)}<small>${L(`Ahora tiene ${M(now(o))}`,`Now at ${M(now(o))}`)}</small></span>`,`full two2 ${i || !m.same ? '' : 'dark'}`,`data-id="${esc(o.id)}"`)).join('')}${btn('acct',m.l.length ? (card ? L('Es otra tarjeta, agregarla','It’s another card, add it') : L('Es otra cuenta, agregarla','It’s another account, add it')) : card ? L('Sí, agregarla a Deudas','Yes, add it to Debts') : L('Sí, agregarla a Inversiones','Yes, add it to Investments'),m.same ? 'full' : 'dark full')}${btn('acctno',card ? L('No, solo los gastos','No, just the expenses') : L('No, déjalo así','No, leave it'),'link full')}
  ${card ? L('<p class="mute">Las compras de antes de esa fecha ya están en este saldo, así que no se suman dos veces.</p>','<p class="mute">Purchases up to that date are already in this balance, so they won’t count twice.</p>') : ''}`);
}
function acctDo(id) {
  const x = aq?.l.shift(); if (!x) return; const o = id && R[id], its = C.acctSave(R,x,o); if (x.tipo === 'tarjeta') { revCard = o ? o.id : its[0].id; if (o && !o.card) revCard = ''; }
  save(...its); aq.saved++; aq.note += plainNote(x.tipo === 'tarjeta' ? L(`${esc(o ? o.n : its[0].n)}: debes ${M(x.a)}. Ya está en Deudas.`,`${esc(o ? o.n : its[0].n)}: you owe ${M(x.a)}. It’s in Debts now.`) : L(`${esc(o ? o.n : its[0].n)}: vale ${M(x.a)}. Ya está en Inversiones.`,`${esc(o ? o.n : its[0].n)}: worth ${M(x.a)}. It’s in Investments now.`)); acctNext();
}
const acctEnd = note => { render(); open(L('Listo','Done'), `${note || L('<p class="mute">No guardé nada.</p>','<p class="mute">I didn’t save anything.</p>')}${btn('cerrar',L('Entendido','Got it'),'dark full')}`); };
// Pasa lo leído a la moneda principal y arma la nota que se ve arriba del formulario
function toCur(x, keys, raw) {
  const st = S(), out = {...x}, g = x.two && dayRate(x.f || C.ymd()); let note = AI.getKey() ? L('<p class="mute">Leído de lo que subiste. Revísalo antes de guardar.</p>','<p class="mute">Read from what you uploaded. Check it before saving.</p>') : NOAI;
  if (raw && x.two) return {...out, note, via:'foto'};
  if (g) { for (const k of keys) out[k] = C.r2((x[k]||0)/g.r); note += `<p class="mute">${L(`Ahí dice ${esc(C.money(x.a,st.cur2))}. Lo pasé a ${st.cur} a ${B2(g.r)}`,`It says ${esc(C.money(x.a,st.cur2))}. I converted it to ${st.cur} at ${B2(g.r)}`)}${g.s !== 'mano' ? ` (${SRC[g.s]})` : ''}.</p>`; }
  else if (x.two || x.odd) { const c = x.odd || st.cur2; for (const k of keys) out[k] = ''; note += `<p class="tag warn">${L(`Ahí dice ${esc(C.money(x.a,c))} (${esc(c)}). Escribe cuánto es en ${st.cur}.`,`It says ${esc(C.money(x.a,c))} (${esc(c)}). Enter how much that is in ${st.cur}.`)}</p>`; }
  return {...out, note, via:'foto'};
}
// Foto para llenar un formulario: pick = {kind:'inv'|'debt'|'goal'|'move', ref, s, typed}. Lo que ya estaba escrito no se pierde.
let pick = null, again = null;
const manual = p => p.kind === 'inv' ? (p.ref ? btn('valor',L('Escribir valor','Type the value'),'',`data-id="${esc(p.ref)}"`) : btn('inv',L('Agregar a mano','Add by hand'))) : p.kind === 'move' ? btn(p.s === 'pago' ? 'pagar' : p.s === 'cargo' ? 'cargo' : 'mover',L('Escribir a mano','Type it in'),'',`data-id="${esc(p.ref)}" data-s="${esc(p.s)}"`) : btn({debt:'deuda',goal:'meta',fix:'fijo'}[p.kind],L('Agregar a mano','Add by hand'));
const formPhoto = (files, p) => reading(async say => {
  const x = p.kind === 'inv' ? await AI.readBalance(files, R, TYPES, say) : await AI.readForm(p.kind === 'fix' ? 'move' : p.kind, files, R, say);
  if (!x) throw new Error(L('No encontré el monto ahí. Prueba con algo donde se vea el total.','I didn’t find the amount there. Try something that shows the total.'));
  if (x.two) await ensureRate();
  const usd = toCur(x, ['a','base','cuota']), out = p.kind === 'move' || p.kind === 'fix' ? toCur(x, ['a'], 1) : usd, name = p.typed['i-n'] || x.n, same = p.kind === 'inv' && (R[p.ref] || name && C.live(R,'inv').find(i => C.norm(i.n) === C.norm(name)));
  const show = () => {
    if (p.kind === 'fix') fixSheet(null, {...out, t:p.t}); else if (p.kind === 'debt') debtSheet(null, out); else if (p.kind === 'goal') goalSheet(null, out); else if (p.kind === 'move') moveSheet(p.ref, p.s, out); else same ? valueSheet(same, out) : invSheet(null, out);
    if (p.typed['t-m'] && !x.two) setCur('t',p.typed['t-m']);
    for (const [id,v] of Object.entries(p.typed)) { if (/^[tmy]-m$/.test(id)) continue; const el = sheet.querySelector('#'+id); if (el && v && (!el.value || /^([digm]-n|i-b|t-d|x-c)$/.test(id))) el.value = v; }
  };
  const was = C.dupForm(R, p.kind, {...usd, n:p.typed['d-n'] || p.typed['g-n'] || p.typed['t-d'] || out.n}, {ref:same?.id || p.ref, s:p.s, t:p.t});
  if (p.kind === 'debt' && usd.a > 0) { const x = {tipo:'tarjeta', ...usd, n:p.typed['d-n'] || usd.n, two:false, odd:''}, m = C.acctMatch(R,x); if (m.same && m.s === 'preguntar') return () => { revCard = ''; acctAsk([x], acctEnd); }; }
  return was ? () => { again = show; open(L('Ya lo tienes registrado','You already have this'), `<div class="empty">${ico('check')}<h3>${esc(was)}</h3>${L('<p>No guardé nada para que no salga dos veces.</p>','<p>I didn’t save anything, so it won’t show up twice.</p>')}</div>${btn('cerrar',L('Entendido','Got it'),'dark full')}${btn('dupotro',L('Es otro, quiero guardarlo','It’s a different one, save it'),'full')}`); } : show;
}, btn('fotoform',L('Probar con otro','Try another one'),'dark',`data-k="${p.kind}" data-id="${esc(p.ref)}" data-s="${esc(p.s)}"`) + manual(p));
// Para qué es la foto: un movimiento, o el formulario que está abierto con lo ya escrito
function setPick(d) {
  if (!d.k) { pick = {kind:'tx', t:sheet.open && $('#t-a') ? draft.t : ''}; return; }
  const typed = {}; if (sheet.open) for (const el of sheet.querySelectorAll('input,select')) if (el.id) typed[el.id] = el.value; pick = {kind:d.k, ref:d.id || '', s:d.s || '', typed, t:draft.t};
}
const readPick = f => pick && pick.kind !== 'tx' ? formPhoto(f, pick) : photos(f, pick?.t);
const isIOS = /iPhone|iPad/.test(navigator.userAgent) || navigator.maxTouchPoints > 1 && /Mac/.test(navigator.userAgent); let pasteN = 0;
async function pasteShot(tag) {
  const mine = pick, was = sheet.open && sheet.firstChild, same = () => pick === mine && (sheet.open && sheet.firstChild) === was; let f = [], no = false;
  // Avisa al momento: en iPhone sale un globito de "Pegar" que es fácil no ver
  const old = tag?.dataset.old || tag?.innerHTML, turnNo = ++pasteN; if (tag) tag.dataset.old = old; pasting = true; tag?.classList.add('busy'); tag?.setAttribute('aria-busy','true');
  const rest = () => { pasting = false; if (tag) { tag.innerHTML = old; delete tag.dataset.old; tag.classList.remove('busy'); tag.removeAttribute('aria-busy'); } }, tired = setTimeout(() => turnNo === pasteN && rest(), 20000);
  const wait = setTimeout(() => { if (tag) tag.innerHTML = ico('paste') + (isIOS ? L('Ahora toca “Pegar”','Now tap “Paste”') : L('Pegando…','Pasting…')); }, 200);

  try { for (const it of await navigator.clipboard.read()) { const t = it.types.find(x => x.startsWith('image/')); if (t) f.push(new File([await it.getType(t)], 'screenshot.' + t.slice(6).split('+')[0], {type:t})); } }
  catch (e) { no = e.name === 'NotAllowedError'; }
  clearTimeout(wait); if (turnNo !== pasteN) return; // tocó otra vez: manda el último toque
  clearTimeout(tired); rest();
  if (!same()) return; if (f.length) return readPick(f);
  const li = (n, t) => `<li><b>${n}</b><span>${t}</span></li>`;
  open(L('Pegar screenshot','Paste screenshot'), `<div id="pegar"><p class="mute">${no ? L('No se pudo pegar. Si te sale un aviso de “Pegar”, tócalo.','It couldn’t paste. If you see a “Paste” prompt, tap it.') : L('No hay ningún screenshot copiado todavía.','There’s no copied screenshot yet.')}</p><ol class="steps">${isIOS ? li(1,L('Toma el screenshot y toca la miniatura de la esquina.','Take the screenshot and tap the small preview in the corner.')) + li(2,L('Toca ✓ u OK y elige <b>Copiar y eliminar</b>.','Tap ✓ or Done and choose <b>Copy and Delete</b>.')) : li(1,L('Toma el screenshot.','Take the screenshot.')) + li(2,L('Ábrelo y elige <b>Copiar</b>.','Open it and choose <b>Copy</b>.'))}${li(3,L('Vuelve aquí y toca el botón.','Come back here and tap the button.'))}</ol>${btn('pegarotra',ico('paste')+L('Pegar screenshot','Paste screenshot'),'dark full')}${pick.kind === 'tx' ? btn('foto',L('Mejor elegir una foto','Choose a photo instead'),'link full') : ''}</div>`);
}
// Android: imágenes o archivos que llegaron desde el menú "Compartir". Se leen una sola vez.
async function takeShared() {
  if (!('caches' in window)) return; const said = new URLSearchParams(location.search).get('compartido'); let f = [];
  if (said) history.replaceState(null, '', location.pathname + location.hash);
  try {
    if (await caches.has('compartido')) {
      const c = await caches.open('compartido');
      for (const k of await c.keys()) { const r = await c.match(k), h = r.headers; if (Date.now() - h.get('x-t') < 6e5) f.push(new File([await r.blob()], decodeURIComponent(h.get('x-name')) || 'screenshot.png', {type:h.get('content-type')})); }
      await caches.delete('compartido');
    }
  } catch { f = []; }
  if (!f.length) { if (said) toast(L('No llegó ningún archivo. Compártelo otra vez.','No file came through. Share it again.')); return; }
  if (!$('main')) return toast(L('Primero configura ibudget y luego compártelo otra vez.','Set up ibudget first, then share it again.'));
  pick = {kind:'tx', t:''}; readPick(f);
}
const way = (kind, t, small, ref = '', s = '') => `<div class="ways one">${btn('fotoform',ico('cam')+`<span>${t}<small>${small}</small></span>`,'',`data-k="${kind}" data-id="${esc(ref)}" data-s="${s}"`)}${pasteBtn('',`data-k="${kind}" data-id="${esc(ref)}" data-s="${s}"`)}</div>${L('<div class="or">o a mano</div>','<div class="or">or by hand</div>')}`;
function debtSheet(d, p) {
  open(d ? L('Editar deuda','Edit debt') : L('Nueva deuda','New debt'), `${p ? p.note : d ? '' : way('debt',L('Subir foto o archivo del estado de cuenta','Add photo or file of the statement'),L('Lee cuánto debes, la cuota y la fecha','Reads what you owe, the payment and the date'))}${F('d-n',L('¿A quién o qué le debes?','Who or what do you owe?'),I('d-n',d?.n || p?.n,L('maxlength="40" placeholder="Tarjeta, préstamo, mamá"','maxlength="40" placeholder="Card, loan, mom"')))}${F('d-t',d && !C.debtVal(R,d) ? L('Cuánto debías al empezar','What you owed at the start') : L('Cuánto debes hoy','What you owe today'),N('d-t',d && C.debtVal(R,d) ? Math.max(0,C.debtLeft(R,d)) : d?.total || p?.a))}<div class="two">${F('d-c',L('Cuota al mes','Monthly payment'),N('d-c',d?.cuota || p?.cuota || ''),L('Opcional','Optional'))}${F('d-d',L('Día de pago','Payment day'),I('d-d',d?.dia || p?.dia || '','inputmode="numeric" placeholder="15"'),L('Opcional','Optional'))}</div>${`<label class="ck"><input type="checkbox" id="d-k" ${d?.card ? 'checked' : ''}><span>${L('Es una tarjeta de crédito<small>Tus compras van en Gastos y suben esta deuda. Pagarla no se resta otra vez de lo disponible.</small>','It’s a credit card<small>Purchases go in Expenses and raise this debt. Paying it isn’t taken off what’s available twice.</small>')}</span></label>`}${F('d-i',L('Interés al año (%)','Yearly interest (%)'),N('d-i',d?.tasa || p?.tasa || ''),L('Opcional. Sirve para saber cuál te sale más cara; no se suma solo al saldo.','Optional. It shows which debt costs you most; it isn’t added to the balance by itself.'))}${foot(L('Guardar','Save'),d?.id)}`, () => {
    const seen = d && C.debtVal(R,d), was = seen ? Math.max(0,C.debtLeft(R,d)) : 0, total = amount('d-t',seen ? 1 : 0), dia = val('d-d') ? parseInt(val('d-d')) : 0, cuota = amount('d-c',1), tasa = amount('d-i',1);
    if (!val('d-n')) return fail(L('Ponle un nombre.','Give it a name.')); if (seen ? isNaN(total) : !total) return fail(L('Escribe cuánto debes.','Enter how much you owe.')); if (isNaN(cuota) || isNaN(tasa)) return fail(L('Revisa la cuota y el interés.','Check the payment and the interest.')); if (dia !== 0 && !(dia >= 1 && dia <= 31)) return fail(L('El día va del 1 al 31.','The day goes from 1 to 31.'));
    const it = {id:C.uid(), k:'debt', f:C.ymd(), ...d, n:val('d-n'), total:seen ? d.total : C.r2(total), cuota, dia, tasa}; if ($('#d-k').checked) it.card = 1; else delete it.card;
    if (p?.from) { // nació de un movimiento: su monto ya está en lo que se debe
      const x = p.from, its = [it, ...C.toDebt(R, x, it.card && x.t !== 'ingreso' && !(C.PASO[x.c] > 0) ? 'compra' : 'debo', it, true).map(m => m.cargo ? {...m, born:1} : m)]; toDebtSave(its, L(`${it.n} está en Deudas`,`${it.n} is in Debts`)); return;
    }
    save(it, ...(seen && Math.abs(total - was) > .004 ? [{id:C.uid(), k:'val', ref:d.id, a:C.r2(total), f:C.ymd(), t:Date.now()}] : [])); done(L('Guardado','Saved'));
  });
}
// Mandar a Deudas un movimiento que ya estaba anotado, o cambiar qué fue uno que ya está ahí (old = ese pago o cargo)
const txBrief = x => `<p class="mute"><b>${esc(x.d)}</b><br>${M(x.a)} · ${C.dName(x.f)}</p>`;
let td = null;
function toDebtSheet(x, old) {
  if (!x || x.del) return; const base = old ? {...R, [old.id]:{...old, del:1}} : R; td = {x, old, base};
  const inn = x.t === 'ingreso' || C.PASO[x.c] > 0, all = C.live(R,'debt'), cards = all.filter(d => d.card), was = (how, d) => old && old.ref === d.id && how === (old.cargo ? 'debo' : 'pago'), owe = d => { const n = M(Math.max(0,C.debtLeft(base,d))); return old ? L(`Sin esto debes ${n}`,`Without this you owe ${n}`) : L(`Debes ${n}`,`You owe ${n}`); };
  const row = (how, d, h, p) => `<button type="button" class="row" data-a="adeuda" data-h="${how}" data-d="${esc(d?.id || '')}"><span class="ic">${ico(d ? 'debt' : how === 'nada' ? 'list' : 'plus')}</span><span class="g"><b>${h || (d ? esc(d.n) : L('Una deuda nueva','A new debt'))}</b><small>${p || (d ? owe(d) : L('La agregas ahora','Add it now'))}</small></span>${ico('right')}</button>`;
  const sec = (h, small, l) => l.length ? `<div class="tds"><h3>${h}</h3><p class="mute">${small}</p>${l.join('')}</div>` : '', evens = x.k === 'paso';
  const buy = inn ? '' : sec(L('Lo compré con','I bought it with'), evens ? L('Sube lo que debes en la tarjeta. Si te lo devolvieron, se sigue compensando.','It raises what you owe on the card. If you were paid back, it still evens out.') : L('Sigue en Gastos y sube lo que debes en la tarjeta.','It stays in Expenses and raises what you owe on the card.'), cards.filter(d => d.id !== x.card).map(d => row('compra',d)));
  const tip = !inn && all.length && !cards.length ? `<p class="mute">${L('¿Fue con tarjeta de crédito? Edita esa deuda y marca “Es una tarjeta de crédito”.','Paid with a credit card? Edit that debt and tick “It’s a credit card”.')}</p>` : '';
  const paid = inn ? '' : sec(L('Era un pago de','It was a payment to'), L('Baja lo que debes.','It lowers what you owe.'), all.filter(d => (C.debtLeft(base,d) > 0 || d.card) && !was('pago',d)).map(d => row('pago',d)));
  open(old ? L('¿Qué fue?','What was it?') : L('Poner en Deudas','Put in Debts'), txBrief(x) + (inn ? sec(L('Me lo prestaron','Someone lent it to me'), L('Sigue en tu disponible, pero deja de ser ingreso.','It stays in what’s available, but no longer counts as income.'), [...all.map(d => row('debo',d)), row('debo')])
    : tip + buy + paid + (evens ? '' : sec(L('Todavía lo debo','I still owe it'), L('Sale de Gastos. Se resta cuando lo vayas pagando.','It leaves Expenses. It comes off as you pay it back.'), [...all.filter(d => !d.card && !was('debo',d)).map(d => row('debo',d)), row('debo')])))
    + (old ? sec(L('No va en Deudas','It doesn’t belong in Debts'), L('Vuelve a tus transacciones.','It goes back to your transactions.'), [row('nada',null,L('Quitar de Deudas','Take it out of Debts'),evens ? esc(tr(x.c)) : L('Queda como gasto','It stays as an expense'))]) : ''));
}
// Guarda el cambio y deja deshacerlo todo de una vez
function toDebtSave(its, t) {
  const {x, old} = td, had = R[x.id], all = [...its, ...(old ? [{...R[old.id], del:1}] : [])], back = [...its.filter(i => i.id !== x.id).map(i => ({...i, del:1})), had || {...x, del:1}, ...(old ? [R[old.id]] : [])];
  save(...all); done(); toast(typeof t === 'function' ? t() : t, () => { save(...back); render(); });
}
function toDebtDo(d0) {
  if (!td) return; const {x, base} = td, d = R[d0.d], how = d0.h, now = () => L(`${d.n}: debes ${C.money(Math.max(0,C.debtLeft(R,d)),S().cur)}`,`${d.n}: you owe ${C.money(Math.max(0,C.debtLeft(R,d)),S().cur)}`);
  if (how === 'nada') return toDebtSave([x], L('Volvió a tus transacciones','Back in your transactions'));
  if (!d) return debtSheet(null, {n:x.d, a:x.a, from:x, note:txBrief(x)});
  if (!d0.in && C.debtDoubt(base,x,d)) { const v = C.debtVal(base,d) || d, k = `data-h="${how}" data-d="${esc(d.id)}"`; return open(L('Una pregunta','One question'), `${txBrief(x)}<h3>${how === 'pago' ? L('¿Este pago ya estaba descontado?','Was this payment already taken off?') : L('¿Esto ya estaba incluido?','Was this already included?')}</h3><p class="mute">${L(`El ${C.dName(v.f)} anotaste que debías ${M(v.a ?? v.total)} en ${esc(d.n)}.`,`On ${C.dName(v.f)} you noted that you owed ${M(v.a ?? v.total)} on ${esc(d.n)}.`)}</p>${btn('adeuda',`<span>${L('Sí, ya estaba','Yes, it was')}<small>${L(`Debes ${M(Math.max(0,C.debtLeft(base,d)))}`,`You owe ${M(Math.max(0,C.debtLeft(base,d)))}`)}</small></span>`,'full two2',k+' data-in="1"')}${btn('adeuda',`<span>${L('No, cámbialo ahora','No, change it now')}<small>${how === 'pago' ? L('Baja lo que debes','It lowers what you owe') : L('Sube lo que debes','It raises what you owe')}</small></span>`,'full two2',k+' data-in="0"')}<p class="err" role="alert"></p>`); }
  const its = C.toDebt(base, x, how, d, d0.in === '1' ? true : d0.in === '0' ? false : undefined), next = {...base}; for (const i of its) next[i.id] = {...i, u:Date.now()};
  if (how === 'pago' && C.debtLeft(next,d) < -.05 && C.debtLeft(next,d) < C.debtLeft(base,d)) { const t = L(`Es más de lo que debes en ${d.n}. Revisa el monto o el saldo.`,`That’s more than you owe on ${d.n}. Check the amount or the balance.`); return sheet.querySelector('.err') ? fail(t) : toast(t); }
  toDebtSave(its, now);
}
function moveSheet(ref, kind, p, amt, x) { // x = uno ya anotado, para cambiarlo
  const o = R[ref]; if (!o) return; const Q = x ? {...R, [x.id]:{...x, del:1}} : R, rk = o.k, s = rk === 'debt' ? C.debtDue(Q,o) : null;
  const max = kind === 'pago' ? x?.pre ? Infinity : s.left : kind === '-1' ? (rk === 'goal' ? C.goalHas(Q,o) : C.invVal(Q,o)) : Infinity;
  const T = {pago:L('Registrar pago','Record payment'),cargo:L('Sumar a la deuda','Add to the debt'),'1':rk === 'goal' ? L('Apartar dinero','Set money aside') : L('Aportar','Add money'),'-1':rk === 'goal' ? L('Sacar dinero','Take money out') : L('Retirar','Withdraw')}[kind];
  const h = {pago:o.card ? L(`Debes ${M(max)}. Tus compras ya cuentan como gastos, así que este pago no se resta otra vez.`,`You owe ${M(max)}. Your purchases already count as expenses, so this payment isn’t taken off again.`) : L(`Debes ${M(max)}. Lo que pagues se resta del mes que viene.`,`You owe ${M(max)}. What you pay comes off next month’s balance.`),cargo:o.card ? L('Intereses u otros cargos. Si es una compra, anótala en Gastos y elige esta tarjeta.','Interest or other charges. If it’s a purchase, add it in Expenses and pick this card.') : L('Una compra nueva u otro cargo que aumenta lo que debes.','A new purchase or any charge that raises what you owe.'),'1':L('Se resta de lo que tienes disponible este mes.','It comes off what you have available this month.'),'-1':L(`Tienes ${M(max)}. Vuelve a tu disponible del mes.`,`You have ${M(max)}. It goes back to what’s available this month.`)}[kind];
  open(x ? L('Editar','Edit') : T, `<p class="mute"><b>${esc(o.n)}</b><br>${x ? `${x.s ? esc(x.s) + ' · ' : ''}${kind === 'pago' ? L('Pago','Payment') : kind === 'cargo' ? L('Compra o cargo','Purchase or charge') : kind === '1' ? L('Dinero apartado','Money set aside') : L('Dinero sacado','Money taken out')}` : h}</p>${p ? p.note : x ? '' : way('move',kind === 'cargo' ? L('Subir foto o archivo de la compra','Add photo or file of the purchase') : L('Subir foto o archivo del comprobante','Add photo or file of the receipt'),L('Lee el monto y la fecha','Reads the amount and date'),ref,kind)}${moneyIn('m', x ? Math.abs(x.o ? x.o.a : x.a) : p ? p.a : amt ? Math.min(amt,max) : kind === 'pago' && s.need ? s.need : '', x?.o ? {...x.o, a:Math.abs(x.o.a), id:x.id} : null, {two:x ? !!x.o : !!p?.two})}${F('m-f',L('Fecha','Date'),I('m-f',x?.f || p?.f || C.ymd(),`type="date" max="${C.ymd()}"`))}${x && rk === 'debt' ? `<div class="ways one tod">${btn('quefue',ico('repeat')+`<span>${L('Cambiar qué fue','Change what it was')}<small>${kind === 'pago' ? L('Si era una compra con la tarjeta, o no va aquí','If it was a card purchase, or doesn’t belong here') : L('Si era un pago, o no va aquí','If it was a payment, or doesn’t belong here')}</small></span>`,'',`data-id="${esc(x.id)}"`)}</div>` : ''}${foot(L('Guardar','Save'),x?.id)}`, () => {
    const raw = amount('m-a'); if (!raw) return fail(L('Escribe un monto mayor que cero.','Enter an amount greater than zero.')); if (!val('m-f')) return fail(L('Elige una fecha.','Pick a date.'));
    const it = {id:C.uid(), k:'move', rk, ref, t:Date.now(), ...x, f:val('m-f')}; if (!putMoney(it,raw,!x)) return false;
    if (it.a > max + .001) { if (it.a > max + .05 || !it.o) return fail(L(`El máximo es ${C.money(max,S().cur)}.`,`The most you can enter is ${C.money(max,S().cur)}.`)); it.a = max; } // el redondeo de la tasa puede pasarse por centavos
    if (kind === '-1') it.a = -it.a; if (kind === 'cargo') it.cargo = 1;
    save(it); const left = rk === 'debt' ? C.debtLeft(R,o) : 0; done(kind === 'pago' && !x ? (left <= 0 ? L(`Terminaste de pagar ${o.n}`,`You’ve paid off ${o.n}`) : L(`Pago guardado. Quedan ${C.money(left,S().cur)}`,`Payment saved. ${C.money(left,S().cur)} left`)) : L('Guardado','Saved'));
  });
  paintRate();
}
function goalSheet(g, p) {
  open(g ? L('Editar ahorro','Edit savings') : L('Nuevo ahorro','New savings'), `${p ? p.note : g ? '' : way('goal',L('Subir foto o archivo de mi cuenta','Add photo or file of my account'),L('Lee cuánto tienes ahorrado','Reads how much you’ve saved'))}${F('g-n',L('¿Para qué ahorras?','What are you saving for?'),I('g-n',g?.n || p?.n,L('maxlength="40" placeholder="Viaje, emergencias, laptop"','maxlength="40" placeholder="Trip, emergencies, laptop"')))}<div class="two">${F('g-b',L('Ya tengo','I already have'),N('g-b',g?.base || p?.a || ''))}${F('g-m',L('Quiero llegar a','I want to reach'),N('g-m',g?.meta || ''),L('Opcional','Optional'))}</div>${F('g-f',L('¿Para cuándo?','By when?'),I('g-f',g?.fin,'type="date"'),L('Opcional. Con esto calculamos cuánto apartar al mes.','Optional. We use it to work out how much to set aside each month.'))}${foot(L('Guardar','Save'),g?.id)}`, () => {
    const base = amount('g-b',1), meta = amount('g-m',1); if (!val('g-n')) return fail(L('Ponle un nombre.','Give it a name.')); if (isNaN(base) || isNaN(meta)) return fail(L('Revisa los montos.','Check the amounts.'));
    save({id:C.uid(), k:'goal', f:C.ymd(), ...g, n:val('g-n'), base, meta, fin:val('g-f')}); done(L('Guardado','Saved'));
  });
}
const TYPES = ['Fondo','Acciones','Cripto','Plazo fijo','Bonos','Inmueble','Negocio','Otra'];
// Meta por periodo: mientras se escribe, muestra cuánto sería al mes y si suele alcanzar
const refOpts = (t, sel) => { const l = C.live(R,t).filter(o => t !== 'debt' || C.debtLeft(R,o) > 0 || o.id === sel); return `<option value="">${{goal:L('Todos mis ahorros','All my savings'),inv:L('Todas mis inversiones','All my investments'),debt:L('Todas mis deudas','All my debts')}[t]}</option>${l.map(o => `<option value="${esc(o.id)}" ${o.id === sel ? 'selected' : ''}>${esc(o.n)}</option>`).join('')}`; };
function targetSheet(x) {
  const m = C.ym(C.ymd()), jan = m.slice(0,4) + '-01', starts = [...new Set([m, C.addM(m,1), jan, ...(x ? [x.m0] : [])])].sort(); draft = {tipo:x?.tipo || 'goal', meses:x?.meses || 12};
  open(x ? L('Editar meta','Edit goal') : L('Nueva meta','New goal'), `<div class="f">${L('<span class="lb">Quiero</span>','<span class="lb">I want to</span>')}<div class="seg full">${[['goal',L('Ahorrar','Save')],['inv',L('Invertir','Invest')],['debt',L('Pagar deuda','Pay off debt')]].map(([k,t]) => `<button type="button" data-a="otipo" data-k="${k}" aria-pressed="${draft.tipo === k}">${t}</button>`).join('')}</div></div>
  <div class="money">${N('o-a',x?.a,L('aria-label="Monto total de la meta"','aria-label="Total goal amount"'))}<span>${esc(S().cur)}</span></div>
  <div class="f">${L('<span class="lb">En cuánto tiempo</span>','<span class="lb">Over how long</span>')}<div class="chips dur">${[[1,L('1 mes','1 month')],[3,L('3 meses','3 months')],[6,L('6 meses','6 months')],[12,L('1 año','1 year')]].map(([n,t]) => `<button type="button" class="chip" data-a="oplazo" data-n="${n}" aria-pressed="${draft.meses === n}">${t}</button>`).join('')}</div></div>
  <div class="prev" id="o-prev" aria-live="polite"></div>
  <div id="o-v-f" ${draft.tipo === 'inv' ? '' : 'hidden'}>${F('o-v',L('Qué cuenta','What counts'),`<select id="o-v"><option value="">${L('Lo que aporte en ese plazo','What I add in that time')}</option><option value="1" ${x?.val ? 'selected' : ''}>${L('Llegar a ese valor total','Reaching that total value')}</option></select>`)}</div>
  ${F('o-m',L('Empieza en','Starts in'),`<select id="o-m">${starts.map(s => `<option value="${s}" ${s === (x?.m0 || m) ? 'selected' : ''}>${C.mName(s,1)}</option>`).join('')}</select>`)}${F('o-r',L('Cuenta lo de','Counts'),`<select id="o-r">${refOpts(draft.tipo,x?.ref)}</select>`)}
  <label class="ck"><input type="checkbox" id="o-p" ${!x || x.rep ? 'checked' : ''}>${L('<span>Empezar de nuevo al terminar</span>','<span>Start over when it ends</span>')}</label>${foot(L('Guardar','Save'),x?.id)}`, () => {
    const it = targetDraft(x); if (!it) return fail(L('Escribe un monto mayor que cero.','Enter an amount greater than zero.'));
    if (!it.rep && C.addM(it.m0,it.meses-1) < m) return fail(L('Ese plazo ya terminó. Elige un inicio más reciente.','That period is already over. Pick a later start.'));
    save(it); done(); if (view !== 'metas') go('metas'); toast(L('Meta guardada','Goal saved'));
  });
  targetPrev(x);
}
function targetDraft(x) {
  const a = amount('o-a'); if (!a) return null; const it = {id:x?.id || C.uid(), k:'target', ...x, tipo:draft.tipo, meses:draft.meses, a:C.r2(a), m0:val('o-m'), ref:val('o-r')};
  if (sheet.querySelector('#o-p').checked) it.rep = 1; else delete it.rep; if (!it.ref) delete it.ref; if (it.tipo === 'inv' && val('o-v')) { it.val = 1; delete it.rep; } else delete it.val; return it;
}
function targetPrev() {
  const el = $('#o-prev'); if (!el) return; const it = targetDraft({id:'~'}); if (!it) { el.innerHTML = L('<small>Escribe un monto y te digo cuánto sería al mes.</small>','<small>Enter an amount and I’ll tell you how much that is per month.</small>'); return; }
  const t = C.targetState(R,it), per = t.quota || t.next || t.base, room = C.usualRoom(R,undefined,it.tipo === 'debt');
  el.innerHTML = `<b>${t.s === 'lograda' ? L('Ya la tienes cumplida','You’ve already reached it') : L(`${M(per)} al mes`,`${M(per)} a month`)}</b><small>${t.s === 'lograda' ? L('Puedes subir el monto si quieres un reto nuevo.','You can raise the amount if you’d like a new challenge.') : `${t.done > 0 && it.val ? L(`Hoy tienes ${M(t.done)}. Cuenta lo que aportes y lo que crezca. `,`You have ${M(t.done)} today. Counts what you add plus any growth. `) : t.done > 0 ? L(`Ya llevas ${M(t.done)} en este plazo. `,`You already have ${M(t.done)} in this period. `) : ''}${room === null ? L('Cuando tengas un mes completo anotado, te diré si te alcanza.','Once you have a full month added, I’ll tell you if it fits.') : per <= room ? L(`Suele alcanzarte: te quedan unos ${M(room)} libres al mes.`,`It usually fits: you have about ${M(room)} free each month.`) : room > 0 ? L(`Suelen quedarte ${M(room)} libres al mes. Quizá te convenga más tiempo o un monto menor.`,`You usually have ${M(room)} free each month. More time or a smaller amount might suit you better.`) : L('En los últimos meses no te ha sobrado. Puedes empezar con algo pequeño.','There hasn’t been much left over lately. You can start small.')}`}</small>`;
}
// Avanzar en una meta: directo si hay una sola cuenta; si no, se elige
function targetPut(x) {
  const t = C.targetState(R,x), kind = x.tipo === 'debt' ? 'pago' : '1', l = C.live(R,x.tipo).filter(o => (!x.ref || o.id === x.ref) && (x.tipo !== 'debt' || C.debtLeft(R,o) > 0));
  if (l.length === 1) return moveSheet(l[0].id, kind, null, t.need);
  if (!l.length) return x.tipo === 'inv' ? invSheet() : x.tipo === 'debt' ? debtSheet() : goalSheet();
  open({goal:L('¿A cuál ahorro?','Which savings?'),inv:L('¿A cuál inversión?','Which investment?'),debt:L('¿Cuál deuda?','Which debt?')}[x.tipo], `<div>${l.map(o => `<button type="button" class="row" data-a="ponen" data-id="${esc(o.id)}" data-s="${kind}" data-n="${t.need}"><span class="ic">${ico(tIco(x.tipo))}</span><span class="g"><b>${esc(o.n)}</b><small>${x.tipo === 'debt' ? L('Debes ','You owe ') + M(C.debtLeft(R,o)) : x.tipo === 'inv' ? L('Vale ','Worth ') + M(C.invVal(R,o)) : L('Tienes ','You have ') + M(C.goalHas(R,o))}</small></span>${ico('right')}</button>`).join('')}</div>`);
}
function invSheet(i, p) {
  open(i ? L('Editar inversión','Edit investment') : L('Nueva inversión','New investment'), `${p?.note || ''}${i || p ? '' : way('inv',L('Subir foto o archivo de mi cuenta','Add photo or file of my account'),L('Lee cuánto tienes ahora','Reads how much you have now'))}${F('i-n',L('Nombre','Name'),I('i-n',i?.n || p?.n,L('maxlength="40" placeholder="Fondo, broker, cripto"','maxlength="40" placeholder="Fund, broker, crypto"')))}${F('i-t',L('Tipo','Type'),`<select id="i-t">${TYPES.map(t => `<option value="${t}" ${t === (i?.tipo || p?.tipo) ? 'selected' : ''}>${tr(t)}</option>`).join('')}</select>`)}${i ? '' : F('i-v',L('Cuánto vale hoy','What it’s worth today'),N('i-v',p?.a))}${F('i-b',i ? L('Cuánto habías puesto al empezar','What you had put in at the start') : L('Cuánto has puesto','What you’ve put in'),N('i-b',i?.base || p?.base || ''),i ? '' : L('Si no lo sabes, déjalo vacío: contamos la ganancia desde hoy.','If you’re not sure, leave it empty: we’ll count your gain from today.'))}${foot(L('Guardar','Save'),i?.id)}`, () => {
    const b0 = amount('i-b',1), v = i || !val('i-v') ? NaN : amount('i-v',1); if (!val('i-n')) return fail(L('Ponle un nombre.','Give it a name.')); if (isNaN(b0) || !i && val('i-v') && isNaN(v)) return fail(L('Revisa los montos.','Check the amounts.'));
    if (!i && !val('i-v') && !val('i-b')) return fail(L('Escribe cuánto vale o cuánto has puesto.','Enter what it’s worth or what you’ve put in.'));
    const base = !i && val('i-b') === '' ? v : b0, it = {id:C.uid(), k:'inv', f:C.ymd(), adj:0, ...i, n:val('i-n'), tipo:val('i-t'), base:C.r2(base)};
    save(it, ...(isNaN(v) ? [] : [{id:C.uid(), k:'val', ref:it.id, a:C.r2(v), f:C.ymd(), t:Date.now(), ...(p ? {via:p.via} : {})}])); done(L('Guardado','Saved'));
  });
}
function valueSheet(i, p) {
  const was = C.invVal(R,i), at = C.invLast(R,i);
  open(L('Actualizar valor','Update value'), `<p class="mute"><b>${esc(i.n)}</b><br>${at ? L(`El ${C.dName(at.f)} anotaste ${M(at.a)}.`,`On ${C.dName(at.f)} you entered ${M(at.a)}.`) : L(`Pusiste ${M(C.invIn(R,i))}.`,`You put in ${M(C.invIn(R,i))}.`)}${L(' Cada actualización queda en el historial.',' Every update is kept in the history.')}</p>${p ? p.note : way('inv',L('Subir foto o archivo de mi cuenta','Add photo or file of my account'),L('Lee cuánto vale ahora','Reads what it’s worth now'),i.id)}<div class="money">${N('x-v',p ? p.a : was,L('aria-label="Cuánto vale"','aria-label="What it’s worth"'))}<span>${esc(S().cur)}</span></div>${F('x-f',L('Fecha','Date'),I('x-f',p?.f || C.ymd(),`type="date" max="${C.ymd()}"`))}${foot(L('Guardar','Save'))}`, () => {
    const v = amount('x-v',1); if (isNaN(v) || val('x-v') === '') return fail(L('Escribe cuánto vale.','Enter what it’s worth.')); if (!val('x-f')) return fail(L('Elige una fecha.','Pick a date.'));
    save({id:C.uid(), k:'val', ref:i.id, a:C.r2(v), f:val('x-f'), t:Date.now(), ...(p ? {via:p.via} : {})});
    const d = C.r2(C.invVal(R,i) - was); done(d ? L(`Valor actualizado: ${d > 0 ? 'subió' : 'bajó'} ${C.money(Math.abs(d),S().cur)}`,`Value updated: ${d > 0 ? 'up' : 'down'} ${C.money(Math.abs(d),S().cur)}`) : L('Valor actualizado','Value updated'));
  });
}
const yearNav = (y, act, d = '') => `<div class="mnav soft"><button type="button" data-a="${act}" data-y="${y-1}" ${d} ${L('aria-label="Año anterior"','aria-label="Previous year"')} ${y <= C.firstYear(R) ? 'disabled' : ''}>${ico('left')}</button><b>${y}</b><button type="button" data-a="${act}" data-y="${y+1}" ${d} ${L('aria-label="Año siguiente"','aria-label="Next year"')} ${y >= +C.ymd().slice(0,4) ? 'disabled' : ''}>${ico('right')}</button></div>`;
// Una categoría por dentro: los 12 meses, el año y los gastos del mes elegido
function catSheet(c, m = cur) {
  const y = +m.slice(0,4), now = C.ym(C.ymd()), Y = C.yearCats(R,y)[c] || {months:Array(12).fill(0), total:0, n:0, avg:0}, max = Math.max(...Y.months), mi = +m.slice(5,7)-1, v = Y.months[mi], b = S().budgets?.[c];
  const l = C.month(R,m).tx.filter(x => x.t === 'gasto' && x.c === c).sort(byDate), was = (C.month(R,C.addM(m,-1)).cats[c]) || 0, d = C.r2(v-was), key = i => `${y}-${String(i+1).padStart(2,'0')}`, dc = `data-c="${esc(c)}"`;
  open(esc(tr(c)), `${yearNav(y,'catano',dc)}
  <div class="duo"><div>${L(`<small>Total de ${y}</small>`,`<small>${y} total</small>`)}<b>${M(Y.total)}</b></div><div>${L('<small>Promedio al mes</small>','<small>Monthly average</small>')}<b>${M(Y.avg)}</b></div></div>
  <div><div class="days yr" role="group" ${L(`aria-label="Gasto por mes en ${y}"`,`aria-label="Spending by month in ${y}"`)}>${Y.months.map((x,i) => `<button type="button" data-a="categoria" ${dc} data-m="${key(i)}" ${key(i) > now ? 'disabled' : ''} aria-pressed="${i === mi}" aria-label="${C.MONTHS[i]}: ${M(x)}"><i style="height:${x ? Math.max(3, x/max*100) : 0}%"></i></button>`).join('')}</div><div class="axis yr" aria-hidden="true">${C.MONTHS.map((n,i) => `<span class="${i === mi ? 'on' : ''}">${n[0].toUpperCase()}</span>`).join('')}</div></div>
  <div class="mbox"><p class="mute">${C.mName(m,1)}</p><div class="num">${M(v)}</div>${b ? `${bar(v,b,v > b ? 'over' : '')}<p class="mute ${v > b ? 'bad' : ''}">${v > b ? L(`Te pasaste por ${M(v-b)}`,`Over by ${M(v-b)}`) : L(`Quedan ${M(b-v)} de ${M(b)}`,`${M(b-v)} left of ${M(b)}`)}</p>` : ''}${was ? `<p class="mute">${d ? L(`${M(Math.abs(d))} ${d > 0 ? 'más' : 'menos'} que en ${C.mName(C.addM(m,-1))}`,`${M(Math.abs(d))} ${d > 0 ? 'more' : 'less'} than in ${C.mName(C.addM(m,-1))}`) : L(`Igual que en ${C.mName(C.addM(m,-1))}`,`Same as ${C.mName(C.addM(m,-1))}`)}</p>` : ''}</div>
  <div>${l.map(x => txRow(x)).join('') || `<p class="mute">${L(`Sin gastos de ${esc(c)} en ${C.mName(m)}.`,`No ${esc(tr(c))} expenses in ${C.mName(m)}.`)}</p>`}</div>
  <div class="acts">${btn('limite',b ? L('Cambiar límite','Change limit') : L('Poner un límite','Set a limit'),'',dc)}${btn('ano',L('Ver todas','See all'),'',`data-y="${y}"`)}</div>${C.BASE.includes(c) || !Object.hasOwn(C.CATS,c) ? '' : btn('cateditar',L('Cambiar nombre o borrar','Rename or delete'),'link full',dc)}`);
}
// El año completo, categoría por categoría
function yearSheet(y = +cur.slice(0,4)) {
  const l = Object.entries(C.yearCats(R,y)).sort((a,b) => b[1].total-a[1].total), t = C.sum(l, x => x[1].total), top = l[0]?.[1].total;
  open(L('Gastos del año','Spending this year'), `${yearNav(y,'ano')}<div class="mbox"><p class="mute">${L(`Gastaste en ${y}`,`You spent in ${y}`)}</p><div class="num">${M(t)}</div></div><div>${l.map(([c,o]) => `<button type="button" class="cat" data-a="catano" data-c="${esc(c)}" data-y="${y}"><span class="ic">${ico(c)}</span><span class="g"><span class="ln"><b>${esc(tr(c))}</b><span>${M(o.total)}</span></span>${bar(o.total,top)}<small>${Math.round(o.total/t*100)}${L(`% · ${M(o.avg)} al mes</small>`,`% · ${M(o.avg)} a month</small>`)}</span></button>`).join('') || `<p class="mute">${L(`Sin gastos anotados en ${y}.`,`No expenses added in ${y}.`)}</p>`}</div>`);
}
function limitSheet(c) {
  const b = S().budgets?.[c]; open(L(`Límite para ${esc(c)}`,`Limit for ${esc(tr(c))}`), `<p class="mute">${L('Te avisamos cuando te acerques. Déjalo vacío para quitarlo.','We’ll let you know when you’re close. Leave it empty to remove it.')}</p><div class="money">${N('l-a',b || '',L('aria-label="Límite al mes"','aria-label="Monthly limit"'))}${L('<span>al mes</span>','<span>a month</span>')}</div>${foot(L('Guardar','Save'))}`, () => {
    const a = amount('l-a',1); if (isNaN(a)) return fail(L('Revisa el monto.','Check the amount.')); const B = {...S().budgets}; if (a) B[c] = a; else delete B[c]; save({...S(), budgets:B}); done(a ? L('Límite guardado','Limit saved') : L('Límite quitado','Limit removed'));
  });
}
// La IA ya está activada: qué hace y cómo cambiarla
function iaInfo() {
  open(L('Leer fotos con IA','Read photos with AI'), `<p class="mute">${Drive.enabled() ? L('Activada en todos los aparatos donde conectes tu Drive.','On for every device where you connect your Drive.') : L('Activada en este aparato. Si conectas tu Drive, llega sola a los demás.','On for this device. If you connect your Drive, your other devices get it too.')}${L(' Lo que subes se envía a Google; en el plan gratis Google puede usarlo para mejorar sus productos, así que tapa números de cuenta.',' What you upload is sent to Google; on the free plan Google may use it to improve its products, so cover account numbers.')}</p><div class="acts">${btn('iacambiar',L('Cambiar la clave','Change key'))}${btn('quitaria',L('Desactivar la IA','Turn off AI'))}</div>`);
}
function settingsSheet() {
  const s = S(), k = AI.getKey();
  const line = (a, i, h, t, on) => `<button type="button" class="con" data-a="${a}"><span class="ic">${ico(i)}</span><span class="g"><b>${h}</b><small>${t}</small></span>${on ? `<span class="on2">${ico('check')}</span>` : ico('right')}</button>`;
  open(L('Ajustes','Settings'), `<div class="cons">${Drive.available ? line('drive','folder','Google Drive',Drive.enabled() ? L('Conectado. Toca para ver.','Connected. Tap to view.') : L('Tus datos en el teléfono y la compu','Your data on phone and computer'),Drive.enabled()) : ''}${line(k ? 'ialee' : 'ia','cam',L('Leer fotos con IA','Read photos with AI'),k ? L('Activada. Toca para ver.','On. Tap to view.') : L('Actívala gratis','Turn it on for free'),k)}</div>
  ${L('<h3>Preferencias</h3>','<h3>Preferences</h3>')}${F('s-n',L('Tu nombre','Your name'),I('s-n',s.name,'maxlength="30"'))}
  <div class="f"><span class="lb">${L('Idioma','Language')}</span>${langSeg()}</div>
  <div class="f"><span class="lb">Color</span><div class="looks">${LOOKS.map(([v,t]) => `<button type="button" data-a="look" data-v="${v}" data-look="${v}" aria-pressed="${look() === v}"><i></i>${t}</button>`).join('')}</div></div>
  <div class="two">${F('s-c',L('Moneda principal','Main currency'),curSel('s-c',s.cur))}${F('s-2',L('Segunda moneda','Second currency'),curSel('s-2',s.cur2,L('Ninguna','None')))}</div>${s.cur2 === 'VES' ? F('s-s',L('Tasa para los bolívares','Rate for bolívares'),`<select id="s-s">${[['oficial',L('BCV, la del día','BCV, that day’s')],['paralelo',L('Paralelo, la del día','Parallel, that day’s')],['mano',L('La escribo yo','I’ll type it')]].map(([k,t]) => `<option value="${k}" ${k === s.src ? 'selected' : ''}>${t}</option>`).join('')}</select>`,L('En cada gasto o ingreso puedes usar otra. Lo ya anotado no cambia.','You can use a different one on each expense or income. What’s already saved doesn’t change.')) : ''}${F('s-r',L('Tasa a mano','Manual rate'),N('s-r',(s.src === 'mano' || s.cur2 !== 'VES') && R.set?.rate || ''),L('Opcional. Cuántas unidades de la segunda equivalen a 1 de la principal.','Optional. How many units of the second currency equal 1 of the main one.'))}
  ${Object.keys(C.CATS).length > C.BASE.length ? `<div class="f"><span class="lb">${L('Tus categorías','Your categories')}</span><div class="chips">${Object.keys(C.CATS).filter(c => !C.BASE.includes(c)).map(c => `<button type="button" class="chip" data-a="cateditar" data-c="${esc(c)}">${ico(c)}${esc(c)}</button>`).join('')}</div></div>` : ''}${foot(L('Guardar ajustes','Save settings'))}
  ${L('<h3>Tus datos</h3>','<h3>Your data</h3>')}${Drive.available ? '' : L('<p class="mute">Se guardan en este aparato. La conexión con Google Drive se está preparando; mientras tanto puedes pasar tus datos con una copia.</p>','<p class="mute">It’s saved on this device. The Google Drive connection is on its way; until then you can move your data with a copy.</p>')}
  <div class="acts">${btn('copia',L('Guardar una copia','Save a copy'))}${btn('restaurar',L('Abrir una copia','Open a copy'))}${btn('excel',L('Descargar en Excel','Download for Excel'))}</div>
  ${L('<h3>Compartir</h3><p class="mute">Manda el enlace de la app. Cada persona ve solo sus propios datos.</p>','<h3>Share</h3><p class="mute">Send the app’s link. Each person only sees their own data.</p>')}${btn('compartir',ico('share')+L('Compartir la app','Share the app'))}
  <p class="mute">${L('<a href="privacidad.html">Privacidad</a>','<a href="privacy.html">Privacy</a>')}</p><hr>${btn('todo',L('Borrar todos mis datos de este aparato','Delete all my data from this device'),'link bad')}`, () => {
    const rate = amount('s-r',1), c2 = val('s-2'); if (isNaN(rate)) return fail(L('Revisa la tasa.','Check the rate.')); if (c2 && c2 === val('s-c')) return fail(L('La segunda moneda debe ser distinta.','The second currency must be different.')); if (val('s-s') === 'mano' && c2 === 'VES' && !rate) return fail(L('Escribe tu tasa a mano.','Type in your rate.'));
    save({...S(), name:val('s-n'), cur:val('s-c'), cur2:c2 || 'no', src:val('s-s') || S().src, rate}); C.useRate(0); done(L('Ajustes guardados','Settings saved')); ensureRate().then(calmRender);
  });
}
const file = (data, name, type) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data],{type})); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 9000); };
function planSheet() {
  const p = C.plan(R,cur), row = (id,i,n,v) => `<div class="prow"><span class="ic">${ico(i)}</span><label for="${id}">${n}</label>${N(id,v || '')}</div>`;
  open(L('Reparte tu ingreso','Split your income'), `<div class="left" id="p-left"></div>${p.inc ? btn('sugerir',ico('repeat')+L('Sugerirme un reparto','Suggest a split')) : `<p class="mute">${L(`Agrega primero tu ingreso de ${C.mName(cur)} para que la cuenta tenga sentido.`,`Add your ${C.mName(cur)} income first so the numbers make sense.`)}</p>`}<p class="mute" id="p-why" hidden></p>
  ${L('<h3>Para ti</h3>','<h3>For you</h3>')}${row('p-ahorro','goal',L('Ahorro','Savings'),p.ahorro)}${row('p-inv','inv',L('Inversión','Investments'),p.inversion)}${L('<h3>Para gastar</h3>','<h3>For spending</h3>')}${Object.keys(C.CATS).map((c,i) => row('p-c'+i,c,esc(tr(c)),p.cats[c])).join('')}<p class="mute">${p.debt ? L(`Tus cuotas de deudas (${M(p.debt)}) ya están descontadas. `,`Your debt payments (${M(p.debt)}) are already taken off. `) : ''}${L('Este plan se repite cada mes hasta que lo cambies.','This plan repeats every month until you change it.')}</p>${foot(L('Guardar plan','Save plan'))}`, () => {
    const v = planVals(); if (v.bad) return fail(L('Revisa los montos.','Check the amounts.')); save({...S(), budgets:v.cats, plan:{ahorro:v.ahorro, inversion:v.inversion}}); done(L('Plan guardado','Plan saved'));
  }); planLeft();
}
function planVals() { const g = id => amount(id,1), cats = {}; let bad = false; Object.keys(C.CATS).forEach((c,i) => { const v = g('p-c'+i); if (isNaN(v)) bad = true; else if (v) cats[c] = C.r2(v); }); const ahorro = g('p-ahorro'), inversion = g('p-inv'); return {cats, ahorro, inversion, bad: bad || isNaN(ahorro) || isNaN(inversion)}; }
function planLeft() { const el = $('#p-left'); if (!el) return; const p = C.plan(R,cur), v = planVals(), left = C.r2(p.inc - p.debt - (v.ahorro||0) - (v.inversion||0) - C.sum(Object.values(v.cats), x => x)); el.className = 'left' + (left < 0 ? ' over' : ''); el.innerHTML = `<span>${left < 0 ? L('Te pasas por','Over by') : L('Te queda por repartir','Left to plan')}</span><b>${M(Math.abs(left))}</b>`; }
function fillPlan() {
  const g = C.suggest(R,cur); if (!g) return; const set = (id,v) => sheet.querySelector('#'+id).value = v || '';
  set('p-ahorro', g.ahorro); Object.keys(C.CATS).forEach((c,i) => set('p-c'+i, g.cats[c])); planLeft();
  const w = $('#p-why'); w.hidden = false; w.textContent = Object.keys(g.cats).length ? L(`Sale de lo que gastaste ${g.months > 1 ? `en los últimos ${g.months} meses` : 'en el último mes con gastos'}${g.trimmed ? ', con un recorte en los gustos para poder ahorrar' : ''}. Cambia lo que quieras.`,`Based on what you spent ${g.months > 1 ? `over the last ${g.months} months` : 'in the last month with expenses'}${g.trimmed ? ', with extras trimmed so you can save' : ''}. Change anything you like.`) : L('Todavía no tienes gastos anotados, así que solo propongo el ahorro. Con el tiempo afinamos lo demás.','You don’t have any expenses yet, so I’m only suggesting savings. We’ll fine-tune the rest over time.');
}
// Activar la IA, paso a paso. La clave la crea y la pega cada persona.
// ---------- asesor ----------
// La conversación vive solo mientras la app está abierta. El permiso se pide una vez por aparato.
const CHAT = 'mio.chat'; let talk = [], thinking = false;
const chatOk = () => { try { return localStorage.getItem(CHAT) === '1'; } catch { return false; } };
const chatOff = () => { talk = []; try { localStorage.removeItem(CHAT); } catch {} };
const ASKS = L(['¿Dónde puedo recortar?','¿Cómo voy este mes?','¿Me alcanza para mis metas?','¿Cómo pago mis deudas?'],['Where can I cut back?','How am I doing this month?','Can I afford my goals?','How should I pay my debts?']);
function chatSheet() {
  const key = AI.getKey();
  if (!key || !chatOk()) return open(L('Pregunta por tu dinero','Ask about your money'), `<p>${L('Un chat que te da ideas con tus propios números. Usa Gemini, la IA de Google, con tu clave gratis.','A chat that gives you ideas based on your own numbers. It uses Gemini, Google’s AI, with your free key.')}</p><ul class="pts"><li>${ico('cloud')}<span>${L('<b>Qué se envía a Google:</b> lo que escribas y un resumen con tus totales por mes y categoría, límites, y los nombres y montos de tus fijos, deudas, metas, ahorros e inversiones.','<b>What’s sent to Google:</b> what you type and a summary with your totals by month and category, limits, and the names and amounts of your recurring items, debts, goals, savings and investments.')}</span></li><li>${ico('check')}<span>${L('<b>Qué no se envía:</b> tu nombre, tu correo ni tu lista de movimientos.','<b>What isn’t sent:</b> your name, your email or your list of transactions.')}</span></li><li>${ico('ask')}<span>${L('En el plan gratis, Google puede usar lo enviado para mejorar sus productos. Las respuestas pueden tener errores y no reemplazan a un profesional.','On the free plan, Google may use what’s sent to improve its products. Answers can be wrong and don’t replace a professional.')}</span></li></ul>${key ? '' : `<p class="mute">${L('Primero activa la IA. Son tres pasos.','Turn on AI first. It takes three steps.')}</p>`}${foot(key ? L('Aceptar y empezar','Agree and start') : L('Activar la IA','Turn on AI'))}`, () => {
    if (!key) return iaSheet(chatSheet); try { localStorage.setItem(CHAT,'1'); } catch {} chatSheet();
  });
  open(L('Pregunta por tu dinero','Ask about your money'), `<div id="talk" role="log" aria-live="polite"></div><div class="say"><input id="c-t" maxlength="500" autocomplete="off" enterkeyhint="send" ${L('aria-label="Tu pregunta" placeholder="Escribe tu pregunta"','aria-label="Your question" placeholder="Type your question"')}><button class="round" ${L('aria-label="Enviar"','aria-label="Send"')}>${ico('up')}</button></div>`, () => chatSend(val('c-t')));
  paintTalk();
}
function paintTalk() {
  const el = $('#talk'); if (!el) return;
  el.innerHTML = (talk.length ? talk.map(x => `<div class="msg ${x.me ? 'me' : ''} ${x.err ? 'bad' : ''}">${esc(x.t)}</div>`).join('') : `<p class="mute">${L('Pregunta lo que quieras o empieza con una de estas. El chat no se guarda al cerrar la app.','Ask anything, or start with one of these. The chat isn’t saved when you close the app.')}</p>`) + (thinking ? `<div class="msg wait">${L('Pensando…','Thinking…')}</div>` : '') + (talk.length && !talk.at(-1).err || thinking ? '' : `<div class="chips">${(talk.at(-1)?.err ? [talk.findLast(x => x.me).t] : ASKS).map(t => `<button type="button" class="chip" data-a="pregunta" data-t="${esc(t)}">${talk.length ? L('Intentar otra vez','Try again')   : esc(t)}</button>`).join('')}${talk.at(-1)?.key ? `<button type="button" class="chip" data-a="iacambiar">${L('Cambiar la clave','Change key')}</button>` : ''}</div>`);
  sheet.querySelector('.say button').disabled = thinking; if (talk.length) sheet.scrollTop = sheet.scrollHeight;
}
async function chatSend(t) {
  if (!t || thinking) return; if (talk.at(-1)?.err) talk.splice(-2);
  talk.push({me:true, t}); thinking = true; const mine = talk; $('#c-t').value = ''; paintTalk();
  let r; try { r = {t:await AI.advise(talk,R)}; } catch (e) { r = {err:1, key:e.key, t:netErr(e)}; }
  thinking = false; if (mine === talk) talk.push(r); paintTalk();
}
const netErr = e => /Failed to fetch|Load failed|NetworkError/.test(e.message) ? L('No hay conexión a internet.','You’re offline.') : e.message;
function iaSheet(then, change) {
  if (AI.getKey() && !change) return iaInfo();
  open(L('Leer fotos y archivos con IA','Read photos and files with AI'), `<p class="mute">${L('Lee facturas, recibos, capturas y estados de cuenta. Es gratis y no pide tarjeta.','Reads bills, receipts, screenshots and bank statements. It’s free and doesn’t ask for a card.')}</p><ol class="how"><li>${L('<span>Abre <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">Google AI Studio</a> y entra con tu cuenta de Google.</span>','<span>Open <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">Google AI Studio</a> and sign in with your Google account.</span>')}</li><li>${L('<span>Toca <b>Create API key</b> y copia la clave.</span>','<span>Tap <b>Create API key</b> and copy the key.</span>')}</li><li>${L('<span>Vuelve aquí y pégala.</span>','<span>Come back here and paste it.</span>')}</li></ol>${F('s-k',L('Tu clave','Your key'),I('s-k','','type="password" autocomplete="off"'),Drive.enabled() ? L('Solo la pones una vez: se guarda en este aparato y en tu Drive para los demás. No la compartas.','You only do this once: it’s saved on this device and in your Drive for the others. Don’t share it.') : L('Se guarda en este aparato. Si conectas tu Drive, no tendrás que ponerla en los demás. No la compartas.','It’s saved on this device. If you connect your Drive, you won’t need to add it on the others. Don’t share it.'))}${foot(L('Probar y activar','Test and turn on'))}${L('<p class="mute">Lo que subes se envía a Google; en el plan gratis Google puede usarlo para mejorar sus productos, así que tapa números de cuenta.</p>','<p class="mute">What you upload is sent to Google; on the free plan Google may use it to improve its products, so cover account numbers.</p>')}`, async () => {
    const k = AI.cleanKey(val('s-k')), b = sheet.querySelector('.b.dark.full'), mine = sheet.firstChild, still = () => sheet.open && sheet.firstChild === mine; if (b.disabled) return;
    if (!k) return fail(val('s-k') ? L('Ahí no veo una clave. Cópiala en Google AI Studio con el botón de copiar.','I don’t see a key there. Copy it in Google AI Studio using the copy button.') : L('Pega tu clave.','Paste your key.'));
    const t = b.textContent; b.disabled = true; b.textContent = L('Probando la clave…','Testing the key…'); fail('');
    let ok; try { ok = await AI.tryKey(k); } catch (e) { if (still()) { b.disabled = false; b.textContent = t; fail(netErr(e)); } return; }
    if (!still()) return; AI.setKey(k); queueSync(); done(ok ? L('Clave probada: la IA funciona','Key tested: AI is working') : L('Tu clave sirve. Gemini está ocupado ahora, prueba en un rato.','Your key works. Gemini is busy right now, try in a little while.')); if (typeof then === 'function') then();
  });
}
function driveSheet(ok) {
  const i = Drive.info(), on = Drive.enabled(); if (!Drive.available) return settingsSheet();
  open(ok === true ? L('¡Listo, quedó conectado!','All set, you’re connected!') : on ? L('Tu Google Drive','Your Google Drive') : L('Conecta tu Google Drive','Connect your Google Drive'), `<div class="dart" aria-hidden="true"><div class="tab"></div><div class="fold"><b>ibudget</b></div><div class="doc d1">${L(`${ico('sheet')}Mis finanzas</div>`,`${ico('sheet')}My finances</div>`)}<div class="doc d2">${L(`${ico('cloud')}Datos</div>`,`${ico('cloud')}Data</div>`)}</div>
  ${on ? `<p>${i.email ? L(`Conectado con <b>${esc(i.email)}</b>. `,`Connected as <b>${esc(i.email)}</b>. `) : ''}${L('Todo lo que anotes se guarda solo.','Everything you add saves by itself.')}</p>${i.sheetOk === false ? L('<p class="err">Tus datos están guardados, pero la hoja “Mis finanzas” no se pudo actualizar esta vez.</p>','<p class="err">Your data is saved, but your spreadsheet couldn’t be updated this time.</p>') : ''}<div class="acts">${link(i.sheet,L('Abrir mi hoja','Open my spreadsheet'),'dark')}${link(i.folder,L('Ver la carpeta','See the folder'))}</div><div class="acts">${btn('sync',L('Sincronizar ahora','Sync now'))}${btn('desconectar',L('Desconectar','Disconnect'),'link bad')}</div>`
  : `<ul class="pts"><li>${ico('folder')}<span>${L('<b>Una carpeta “ibudget”</b> aparece en tu Drive.','<b>An “ibudget” folder</b> appears in your Drive.')}</span></li><li>${ico('sheet')}<span>${L('<b>Una hoja “Mis finanzas”</b> con tu resumen, siempre al día.','<b>A “My finances” spreadsheet</b> with your overview, always up to date.')}</span></li><li>${ico('check')}<span>${L('<b>Lo mismo en todos tus aparatos.</b> La app solo ve lo que ella crea, nada más de tu Drive.','<b>The same on all your devices.</b> The app only sees what it creates, nothing else in your Drive.')}</span></li></ul>${gbtn}`}`);
}
const link = (u, t, c = '') => /^https:\/\/[a-z]+\.google\.com\//.test(u || '') ? `<a class="b ${c}" href="${esc(u)}" target="_blank" rel="noopener">${t}</a>` : '';
const ask = (t, p, yes, a, d = '') => open(t, `<p>${p}</p><div class="acts">${btn(a,yes,'danger',d)}${btn('cerrar',L('Cancelar','Cancel'))}</div>`);

let tt, undo = null;
function toast(t, fn) { undo = fn || null; const el = $('#toast'); el.innerHTML = `<span>${esc(t)}</span>${fn ? btn('deshacer',L('Deshacer','Undo'),'link') : ''}`; el.className = 'on'; if (el.showPopover) { el.popover = 'manual'; try { el.hidePopover(); } catch {} try { el.showPopover(); } catch {} } clearTimeout(tt); tt = setTimeout(() => { el.className = ''; try { el.hidePopover(); } catch {} }, fn ? 7000 : 3000); }
function remove(id) { const x = R[id]; if (!x) return; save({...x, del:1}); done(); toast(x.k === 'fix' ? L('Borrado. Lo ya confirmado se queda.','Deleted. What you already confirmed stays.') : L('Borrado','Deleted'), () => { save(x); render(); }); }
function begin(name, c, inc) { R.set = {...C.DEFAULTS, name, cur:c, lang, u:1}; if (inc > 0) { const id = C.uid(); R[id] = {id, k:'tx', t:'ingreso', a:C.r2(inc), d:tr('Sueldo'), c:'Sueldo', f:C.ymd(), u:Date.now()}; } store(); queueSync(); navigator.storage?.persist?.(); }
function start(name, c, inc) { chatOff(); R = {}; demo = false; localStorage.removeItem(LS); begin(name, c, inc); go('inicio'); }

// ---------- acciones ----------
const A = {
  ir: d => go(d.v), mes: d => { cur = C.addM(cur,+d.n); daySel = 0; part = catSel = ''; render(); }, nuevo: d => txSheet(null, d.t), varios: manySheet, cerrar: close,
  foto: () => { setPick({}); $('#file').click(); }, pegar: (d, b) => { setPick(d); pasteShot(b); }, pegarotra: (d, b) => pasteShot(b),
  fotoform: d => { setPick(d); $('#file').click(); }, historial: d => histSheet(d.k, +d.n || 100), tx: d => txSheet(R[d.id]), solo: d => { only = d.k; render(); },
  tipo: d => { draft.t = d.t; draft.c = ''; draft.picked = false; sheet.querySelector('[for=t-d]').textContent = QN[d.t]; if ($('#t-l')) { $('#t-l').textContent = d.t === 'paso' ? L('¿Qué pasó?','What happened?') : L('Categoría','Category'); $('#t-h').hidden = d.t !== 'paso'; const r = $('#t-r')?.closest('.f'); if (r) r.style.display = d.t === 'paso' ? 'none' : ''; } for (const b of sheet.querySelectorAll('[data-a=tipo]')) b.setAttribute('aria-pressed', b.dataset.t === d.t); autoCat(); },
  cateditar: d => catEdit(d.c), catborrar: d => recat(d.c), catnueva: () => { const w = qs?.todo[qs.i]?.who, k = qs; catAsk(c => { qs = k; w ? whoSet('gasto|'+c) : answer(c); }); },
  cat: d => { draft.c = d.c; draft.picked = true; paintCats(); },
  adeudas: d => toDebtSheet(R[d.id]), quefue: d => R[d.id] && toDebtSheet(C.origin(R,R[d.id]), R[d.id]), movver: d => { const x = R[d.id]; if (x && !x.del) moveSheet(x.ref, x.rk === 'debt' ? x.cargo ? 'cargo' : 'pago' : x.a < 0 ? '-1' : '1', null, 0, x); }, adeuda: d => toDebtDo(d), deuda: d => debtSheet(R[d.id]), pagar: d => moveSheet(d.id,'pago'), cargo: d => moveSheet(d.id,'cargo'), meses: d => { openDebt = openDebt === d.id ? '' : d.id; render(); },
  meta: d => goalSheet(R[d.id]), mover: d => moveSheet(d.id,d.s), inv: d => invSheet(R[d.id]), valor: d => valueSheet(R[d.id]), limite: d => limitSheet(d.c), categoria: d => { const t = sheet.scrollTop, on = sheet.open && d.m; catSheet(d.c, d.m); if (on) sheet.scrollTop = t; }, ano: d => yearSheet(+d.y || undefined),
  catano: d => { const y = +d.y, now = C.ym(C.ymd()), ms = C.yearCats(R,y)[d.c]?.months || [], i = ms.findLastIndex(v => v > 0); catSheet(d.c, y === +now.slice(0,4) ? now : `${y}-${String((i < 0 ? 11 : i)+1).padStart(2,'0')}`); }, todascats: () => { allCats = true; render(); }, mascats: () => { moreCats = true; paintCats(); },
  corte: (d, b) => { cut = d.k; for (const x of b.parentElement.children) x.setAttribute('aria-pressed', x === b); const e = $('#corte'); e.innerHTML = cutView(C.month(R,cur)); e.classList.remove('swap'); void e.offsetWidth; e.classList.add('swap'); rings(); },
  trozo: d => { catSel = catSel === d.k ? '' : d.k; ringPick($('#cats'), catSel); },
  parte: d => { part = part === d.k ? '' : d.k; ringPick($('#dona'), part); }, dia: d => { daySel = +d.n; $('#dias').innerHTML = daily(C.month(R,cur)); }, ajustes: settingsSheet,
  acct: d => acctDo(d.id), acctno: () => { aq?.l.shift(); acctNext(); },
  dir: d => dirSet(d.t), lado: d => { const t = rev[+d.i].t; revSide(+d.i,d.t); if (t !== d.t) revDups(); revSum(); }, voltear: () => { rev.forEach((x,i) => revSide(i, x.t === 'gasto' ? 'ingreso' : 'gasto')); revDups(); revSum(); },
  resp: d => answer(d.c), que: d => whoSet(d.c), sueltos: whoSplit, partir: partSheet, parsi: () => pairDone(true), parno: () => pairDone(false),
  dupsi: () => { qs.dups.shift(); dupAsk(); }, dupno: () => { qs.dups.shift().dup = null; dupAsk(); }, dupver: () => list(qs.l, qs.note, true), dupotro: () => again?.(),
  mon: d => { setCur(d.p, d.k); $(`#${d.p}-a`)?.focus(); }, tasa: d => { RX.src = d.k; RX.off = 0; if (d.k !== 'mano' && !Rates.ready(S().cur)) RX.tried = 0; paintRate(); if (d.k === 'mano') $('#rx-r')?.focus(); }, moneda: d => { curV = d.k; render(); },
  objetivo: d => targetSheet(R[d.id]), avanzar: d => targetPut(R[d.id]), ponen: d => moveSheet(d.id, d.s, null, +d.n),
  otipo: d => { draft.tipo = d.k; for (const b of sheet.querySelectorAll('[data-a=otipo]')) b.setAttribute('aria-pressed', b.dataset.k === d.k); $('#o-r').innerHTML = refOpts(d.k); $('#o-v-f').hidden = d.k !== 'inv'; targetPrev(); },
  oplazo: d => { draft.meses = +d.n; for (const b of sheet.querySelectorAll('[data-a=oplazo]')) b.setAttribute('aria-pressed', b.dataset.n === d.n); targetPrev(); },
  otravez: d => { const {u, ...x} = R[d.id]; save({...x, id:C.uid(), m0:C.ym(C.ymd())}); render(); toast(L('Meta empezada otra vez','Goal started again')); },
  guiapaso: d => { const old = S().guia || []; save({...S(), guia:[...old, d.n]}); render(); if (d.n === 'todo') toast(L('Guía oculta','Guide hidden'), () => { save({...S(), guia:old}); render(); }); },
  ocultar: d => { const old = S(), m = C.ym(C.ymd()); save({...old, hush:[...(old.hush || []).filter(h => h.startsWith(m)), `${m}:${d.n}`]}); render(); toast(L('Oculta por este mes','Hidden for this month'), () => { save({...S(), hush:old.hush || []}); render(); }); },
  metaplan: () => { const old = S(), f = C.targetPlan(R).fix; if (!f) return; save({...old, plan:{...old.plan, ...f}}); render(); toast(L('Tu plan del mes ya incluye tus metas','Your monthly plan now includes your goals'), () => { save({...S(), plan:old.plan}); render(); }); },
  fijos: fixesSheet, fijo: d => fixSheet(R[d.id]), fijover: d => fixAsk(R[d.id], d.f), fijook: d => fixOk([{x:R[d.id], f:d.f}]), fijotodos: () => fixOk(C.fixDue(R).filter(e => e.due)),
  fijono: d => { const x = R[d.id], it = {...fixTx(x, d.f) || {id:`${x.id}:${d.f}`, k:'tx', t:x.t, d:x.n, c:x.c, f:d.f, a:0}, del:1}; save(it); done(); toast(L('Listo, esta vez no cuenta','Done, this one won’t count'), reopen([it])); },
  fijopausa: d => {
    const x = R[d.id], m = C.ym(d.f), l = C.fixMonth(R,x,m).map(f => ({id:`${x.id}:${f}`, k:'tx', t:x.t, d:x.n, c:x.c, f, a:0, del:1, skip:1})); if (!l.length) return toast(L('Ese mes ya no tiene nada pendiente','There’s nothing left to do that month'));
    save(...l); done(); toast(L(`${x.n}: en pausa en ${mLong(m)}`,`${x.n}: paused in ${mLong(m)}`), reopen(l));
  },
  fijoseguir: d => { save(...C.fixPaused(R,R[d.id]).map(o => ({...o, open:1}))); done(); toast(L(`${R[d.id].n}: sin pausa`,`${R[d.id].n}: unpaused`)); },
  fijocancela: d => { const x = R[d.id]; save({...x, end:C.ym(d.f) + '-01'}); done(); toast(L(`${x.n}: cancelado desde ${mLong(C.ym(d.f))}`,`${x.n}: cancelled from ${mLong(C.ym(d.f))} on`), () => { save(x); render(); }); },
  fijovuelve: d => { const y = C.fixResume(R[d.id]); save(y); done(); toast(L(`${y.n}: activo otra vez. Próximo: ${C.dName(C.fixNext(R,y))}`,`${y.n}: active again. Next: ${C.dName(C.fixNext(R,y))}`)); },
  fijoidea: d => fixSheet(null, null, R[d.id]), fijoideano: d => { save({...S(), noFix:[...(S().noFix || []), d.n].slice(-60)}); render(); if (sheet.open) fixesSheet(); },
  repartir: planSheet, sugerir: fillPlan, drive: driveSheet, ia: iaSheet, ialee: iaInfo, excel: () => file(book(R), `ibudget-${C.ymd()}.xlsx`, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'),
  repetir: () => { const p = C.month(R,C.addM(cur,-1)).tx.filter(x => x.t === 'ingreso'), now = C.ymd(), max = cur === C.ym(now) ? now : `${cur}-${C.daysIn(cur)}`, l = p.map(x => { const f = `${cur}-${String(Math.min(+x.f.slice(8,10), C.daysIn(cur))).padStart(2,'0')}`; return {...x, id:C.uid(), f:f > max ? max : f}; }); save(...l); render(); toast(l.length === 1 ? L('Ingreso agregado. Tócalo si cambió el monto.','Income added. Tap it if the amount changed.') : L('Ingresos agregados. Tócalos si cambió algún monto.','Income added. Tap any that changed.')); },
  borrar: d => remove(d.id), borrarmov: d => remove(d.id), deshacer: () => { const f = undo; undo = null; $('#toast').className = ''; f?.(); },
  idioma: d => { if (d.k === lang || !setLang(d.k)) return; if (R.set) save({...S(), lang:d.k}); location.reload(); },
  look: d => { save({...S(), theme:d.v}); render(); for (const b of sheet.querySelectorAll('.looks button')) b.setAttribute('aria-pressed', b.dataset.v === d.v); },
  chat: chatSheet, pregunta: d => chatSend(d.t),
  iacambiar: () => iaSheet($('#talk') ? chatSheet : null, 1),
  quitaria: () => { AI.setKey(''); queueSync(); chatOff(); settingsSheet(); },
  sync: () => { if (demo) return toast(L('Con datos de ejemplo no se sincroniza nada.','Sample data doesn’t sync.')); if (!Drive.enabled()) return driveSheet(); Drive.ready() ? doSync(true) : Drive.connect(); },
  conectar: () => demo ? toast(L('Primero empieza con tus datos.','Start with your own data first.')) : Drive.connect(), desconectar: () => { Drive.disconnect(); close(); render(); toast(L('Drive desconectado. Tus datos siguen en este aparato.','Drive disconnected. Your data is still on this device.')); },
  copia: () => file(JSON.stringify({app:'ibudget',v:1,R}), `${L('ibudget-copia','ibudget-copy')}-${C.ymd()}.json`, 'application/json'),
  restaurar: () => $('#restore').click(),
  compartir: async () => { const url = location.origin + location.pathname; try { if (navigator.share) await navigator.share({title:'ibudget', text:L('Una app gratis para llevar tus finanzas','A free app to keep track of your money'), url}); else { await navigator.clipboard.writeText(url); toast(L('Enlace copiado','Link copied')); } } catch (e) { if (e.name !== 'AbortError') toast(url); } },
  demo: () => { R = C.sample(); demo = true; store(); go('inicio'); }, empezar: () => { R = {}; demo = false; localStorage.removeItem(LS); welcome(); },
  todo: () => ask(L('¿Borrar todo?','Delete everything?'), L(`Se borran tus datos de este aparato y no se puede deshacer.${Drive.enabled() ? ' La copia de tu Drive se queda.' : ' Guarda una copia antes si no estás segura o seguro.'}`,`This deletes your data from this device and can’t be undone.${Drive.enabled() ? ' The copy in your Drive stays.' : ' Save a copy first if you’re not sure.'}`),L('Sí, borrar','Yes, delete'),'todosi'),
  todosi: () => { chatOff(); localStorage.removeItem(LS); AI.forgetKey(); Drive.disconnect(); location.reload(); }
};
function paintCats() { const c = sheet.querySelector('.chips'); if (c) c.innerHTML = chips(draft.t, draft.c); const n = $('#t-n-f'); if (n) n.style.display = catOpen() ? '' : 'none'; const k = $('#t-k-f'); if (k) k.style.display = payOn() ? '' : 'none'; }
function autoCat() { if (!draft.picked) { draft.c = draft.t === 'paso' ? draft.c : val('t-d') ? C.guess(val('t-d'),R,draft.t) : ''; } paintCats(); }

document.addEventListener('click', e => {
  const b = e.target.closest('[data-a]'); if (b && !b.disabled) { e.preventDefault(); A[b.dataset.a]?.(b.dataset, b); return; }
  if (e.target === sheet) { const r = sheet.getBoundingClientRect(); if (e.clientY < r.top || e.clientY > r.bottom || e.clientX < r.left || e.clientX > r.right) close(); }
});
let drag = null;
sheet.addEventListener('pointerdown', e => { if (innerWidth <= 760 && e.target.closest('header') && !e.target.closest('button')) { drag = {y:e.clientY, d:0}; sheet.setPointerCapture(e.pointerId); sheet.style.transition = 'none'; } });
sheet.addEventListener('pointermove', e => { if (drag) { drag.d = Math.max(0, e.clientY - drag.y); sheet.style.transform = `translateY(${drag.d}px)`; } });
for (const n of ['pointerup','pointercancel']) sheet.addEventListener(n, () => { if (!drag) return; const d = drag.d; drag = null; sheet.style.transition = ''; sheet.style.transform = ''; if (n === 'pointerup' && d > 110) close(); });
sheet.addEventListener('submit', e => { e.preventDefault(); onSubmit?.(); });
document.addEventListener('submit', e => { if (e.target.id === 'hola') { e.preventDefault(); start($('#h-n').value.trim(), $('#h-c').value); } });
document.addEventListener('toggle', e => { const d = e.target; if (d.classList?.contains('calc') && d.isConnected && innerWidth <= 760) sumOpen = d.open; if (d.classList?.contains('hist') && d.isConnected) openHist[d.open ? 'add' : 'delete'](d.dataset.id); }, true);
document.addEventListener('input', e => { if (e.target.id === 'buscar') { find = e.target.value; $('#lista').innerHTML = txList(curV ? C.onlyCur(R,cur,curV) : C.month(R,cur)); } else if (/^r\d+-a$/.test(e.target.id)) revSum(); else if (e.target.id === 't-d') autoCat(); else if (/^p-/.test(e.target.id)) planLeft(); else if (/^o-[amrv]$/.test(e.target.id)) targetPrev();
  else if (e.target.id === 'rx-b') { RX.b = e.target.value; rxEq(); } else if (e.target.id === 'rx-r') { RX.man = e.target.value; rxEq(); } else if (RX && e.target.id === RX.p+'-a') rxEq(); else if (RX && [RX.p+'-m',RX.p+'-f'].includes(e.target.id)) paintRate(); });
// "Nueva categoría…" en la revisión de fotos: abre un campo debajo
document.addEventListener('change', e => { if (/^r\d+-(on|m)$/.test(e.target.id)) return revSum(); const m = /^r(\d+)-c$/.exec(e.target.id); if (!m) return; rev[m[1]].to = e.target.value; const id = `r${m[1]}-n`, el = $('#'+id); if (e.target.value === 'gasto|+') { if (!el) e.target.closest('.three').insertAdjacentHTML('afterend', I(id,'',L('maxlength="24" autocomplete="off" aria-label="Nueva categoría" placeholder="Nombre de la categoría"','maxlength="24" autocomplete="off" aria-label="New category" placeholder="Category name"'))); $('#'+id).focus(); } else el?.remove(); });
$('#file').accept = ACCEPT;
$('#file').addEventListener('change', e => { const f = [...e.target.files]; e.target.value = ''; if (f.length) readPick(f); });
// En la compu también sirve Cmd/Ctrl + V
document.addEventListener('paste', e => { const f = [...(e.clipboardData?.files || [])].filter(x => x.type.startsWith('image/')); if (!f.length || sheet.open && !$('#t-a') && !$('#pegar')) return; e.preventDefault(); if (!$('#pegar')) setPick({}); readPick(f); });
$('#restore').addEventListener('change', async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try { const d = JSON.parse(await f.text()); if (!['ibudget','mio'].includes(d.app) || !d.R) throw 0; if (demo) R = {}; demo = false; R = C.merge(R, d.R); store(); queueSync(); close(); go('inicio'); toast(L('Copia abierta. Se combinó con lo que tenías.','Copy opened. It was combined with what you had.')); } catch { toast(L('Ese archivo no es una copia de ibudget.','That file isn’t an ibudget copy.')); }
});
matchMedia('(max-width:760px)').addEventListener('change', () => { if ($('main')) render(); });
const tip = $('#tip'), showTip = e => { const t = e.target.closest?.('[data-tip]'); tip.hidden = !t; if (t) { tip.textContent = t.dataset.tip; tip.style.left = Math.max(80, Math.min(innerWidth-80, e.clientX)) + 'px'; tip.style.top = e.clientY - 14 + 'px'; } };
document.addEventListener('pointermove', showTip); document.addEventListener('pointerdown', showTip); addEventListener('scroll', () => tip.hidden = true, {passive:true});
addEventListener('storage', e => { if (e.key === LS && e.newValue && !sheet.open) { load(); calmRender(); } });
addEventListener('hashchange', () => { const v = location.hash.slice(1); if (V[v] && v !== view && app.querySelector('main')) go(v); });
addEventListener('online', () => doSync()); document.addEventListener('visibilitychange', () => { if (!document.hidden) doSync(); });

// ---------- arranque ----------
document.documentElement.lang = lang;
const back = Drive.comeBack(), had = load();
if (location.hash) view = V[location.hash.slice(1)] ? location.hash.slice(1) : 'inicio';
const isBack = back === 'ok' || back === 'nuevo';
if (back === 'nuevo' && demo) { R = {}; demo = false; }
if (!had && isBack) store();
if (!Drive.renew()) {
  if (had || isBack) { render(); doSync().then(() => { if (back !== 'nuevo') return; if (!R.set) firstSheet(); else if (!syncMsg) driveSheet(true); }); } else welcome();
  if (back && !isBack) toast(back);
  if (!isBack || R.set) takeShared();
}
if (autoRate() && Object.values(R).some(x => !x.del && (x.o?.c === 'VES' || x.k === 'fix' && x.two))) ensureRate().then(calmRender);
if (AI.fixKey()) queueSync();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
