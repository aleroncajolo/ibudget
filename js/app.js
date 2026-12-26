import * as C from './core.js';
import * as AI from './ai.js';
import * as Drive from './drive.js';
import * as Rates from './rates.js';
import {book} from './xlsx.js';

const $ = s => document.querySelector(s), app = $('#app'), sheet = $('#sheet');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const LS = 'mio.datos';

// ---------- estado y guardado ----------
let R = {}, demo = false, view = 'inicio', cur = C.ym(C.ymd()), find = '', only = '', openDebt = '', curV = '';
let syncing = false, dirty = false, syncMsg = '', timer;
function load() { try { const d = JSON.parse(localStorage.getItem(LS)); if (d?.R) { R = d.R; demo = !!d.demo; return true; } } catch {} return false; }
function store() { try { localStorage.setItem(LS, JSON.stringify({R, demo})); return true; } catch { toast('No se pudo guardar: el navegador no tiene espacio o está en modo privado.'); return false; } }
function save(...items) {
  if (!demo) Object.assign(R, load0()); // por si otra pestaña guardó algo
  for (const x of items) R[x.id] = {...x, u:Date.now()};
  const ok = store(); queueSync(); return ok;
}
const load0 = () => { try { const d = JSON.parse(localStorage.getItem(LS)); return d && !d.demo ? C.merge(R, d.R) : {}; } catch { return {}; } };
const LOOKS = [['azul','Azul'],['morado','Morado'],['verde','Verde'],['amarillo','Amarillo']];
const look = () => { const t = S().theme; return t === 'lila' ? 'morado' : LOOKS.some(l => l[0] === t) ? t : 'azul'; };
const S = () => C.settings(R), M = (n, short) => esc(C.money(n, S().cur, short));

function queueSync() { if (demo || !Drive.enabled()) return; dirty = true; clearTimeout(timer); timer = setTimeout(doSync, 2500); }
async function doSync(tell) {
  if (demo || syncing) return;
  if (!Drive.ready()) { paintSync(); return; }
  syncing = true; dirty = false; syncMsg = ''; paintSync(); let changed = false;
  try { await Drive.sync(remote => { const before = JSON.stringify(R); R = C.merge(remote, R); /* en empate gana lo que ya estaba en Drive */ changed = before !== JSON.stringify(R); store(); return R; }, book); if (tell) toast('Todo guardado en tu Drive'); }
  catch (e) { dirty = true; syncMsg = navigator.onLine ? 'No se pudo sincronizar' : 'Sin internet'; }
  syncing = false; if (changed && !sheet.open) render(); else paintSync();
  if (dirty && !syncMsg) queueSync();
}
function syncLabel() {
  if (demo) return ['demo','Datos de ejemplo'];
  if (!Drive.enabled()) return ['local','Guardado en este aparato'];
  if (syncing) return ['busy','Guardando en Drive…'];
  if (!Drive.ready()) return ['wait','Toca para sincronizar'];
  return syncMsg ? ['wait', syncMsg] : ['ok','Guardado en tu Drive'];
}
function paintSync() { for (const el of document.querySelectorAll('.sync')) { const [k,t] = syncLabel(); el.dataset.k = k; el.querySelector('span').textContent = t; } }

// ---------- piezas ----------
const P = {
  home:'<path d="M4 11 12 4l8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z"/>', list:'<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>',
  debt:'<rect x="3" y="5.5" width="18" height="13" rx="2.5"/><path d="M3 10h18M7 15h3"/>', goal:'<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4"/><path d="M12 12h.01"/>',
  inv:'<path d="M4 17 9.5 11l4 4L20 7.5M15 7h5v5"/>', plus:'<path d="M12 5v14M5 12h14"/>', gear:'<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  cam:'<path d="M4 8h3l1.5-2.5h7L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13" r="3.5"/>', text:'<path d="M5 6h14M5 11h14M5 16h8"/>',
  left:'<path d="m14 6-6 6 6 6"/>', right:'<path d="m10 6 6 6-6 6"/>', x:'<path d="m6 6 12 12M18 6 6 18"/>', check:'<path d="m5 12.5 4.5 4.5L19 7.5"/>', flag:'<path d="M6 21V4M6 5h11l-2.5 4L17 13H6"/>', pause:'<path d="M9 6v12M15 6v12"/>', alert:'<path d="M12 4 2.8 19.5h18.4zM12 10v4M12 17h.01"/>', clock:'<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  plan:'<path d="M12 3.500v8.500l6 6A8.500 8.500 0 1 1 12 3.500z"/><path d="M15.500 4.200a8.500 8.500 0 0 1 4.800 8.800"/>', folder:'<path d="M3.500 7a1.500 1.500 0 0 1 1.500-1.500h4l2 2.500h8a1.500 1.500 0 0 1 1.500 1.500v8a1.500 1.500 0 0 1-1.500 1.500H5A1.500 1.500 0 0 1 3.500 17.500z"/>', ask:'<circle cx="12" cy="12" r="8.500"/><path d="M9.600 9.700a2.400 2.400 0 1 1 3.400 2.200c-.7.4-1 .8-1 1.600M12 16.300h.01"/>', sheet:'<rect x="4" y="4" width="16" height="16" rx="2.500"/><path d="M4 9.500h16M10 9.500V20"/>',
  up:'<path d="M12 19V5M6 11l6-6 6 6"/>', repeat:'<path d="M5 9h12l-3-3M19 15H7l3 3"/>', cloud:'<path d="M7 18.5h10a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.1 11 3.8 3.8 0 0 0 7 18.5z"/>', share:'<path d="M12 15V4M8 7.5 12 4l4 3.5M5 12v7h14v-7"/>',
  'Mercado':'<path d="M4 5h2l2 10h9l2-7H7"/><path d="M9 19h.01M16 19h.01"/>','Restaurantes':'<path d="M7 4v16M4.5 4v4a2.5 2.5 0 0 0 5 0V4M17 20V4c-2 1-3 3.500-3 7h3"/>','Transporte':'<path d="M5 16v-4l2-5h10l2 5v4zM5 12h14M7 16v2M17 16v2"/>','Casa':'<path d="M4 11 12 4l8 7v8a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1z"/>','Servicios':'<path d="M13 3 5 13.500h6L10 21l8-10.500h-6z"/>','Salud':'<path d="M12 20s-7.500-4.500-7.500-10A4 4 0 0 1 12 7.500 4 4 0 0 1 19.500 10c0 5.500-7.500 10-7.500 10z"/>','Compras':'<path d="M5 8h14l-1 12H6zM9 8a3 3 0 0 1 6 0"/>','Entretenimiento':'<path d="M4 7h16v3.500a1.500 1.500 0 0 0 0 3V17H4v-3.500a1.500 1.500 0 0 0 0-3zM14 7v10"/>','Suscripciones':'<rect x="3.500" y="5" width="17" height="12" rx="2"/><path d="m10.500 8.500 4 2.500-4 2.500zM8 20h8"/>','Educación':'<path d="M12 6c-2-1.500-5-2-8-2v14c3 0 6 .5 8 2 2-1.500 5-2 8-2V4c-3 0-6 .5-8 2zM12 6v14"/>','Otros':'<path d="M6 12h.01M12 12h.01M18 12h.01"/>'
};
const ico = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${P[n] || P.up}</svg>`;
const btn = (a, t, c = '', d = '') => `<button type="button" class="b ${c}" data-a="${a}" ${d}>${t}</button>`;
const bar = (x, of, c = '') => `<div class="bar ${c}"><i style="width:${of > 0 ? Math.max(0,Math.min(100, x/of*100)) : 0}%"></i></div>`;
const empty = (i, h, p, b) => `<div class="empty">${ico(i)}<h3>${h}</h3><p>${p}</p>${b}</div>`;

const rows = m => [...m.tx, ...m.paso];
const txRow = (x, noDate) => `<button type="button" class="row" data-a="tx" data-id="${esc(x.id)}"><span class="ic ${x.t}">${ico(x.t === 'ingreso' ? 'plus' : x.t === 'paso' ? 'repeat' : x.c)}</span><span class="g"><b>${esc(x.d)}</b><small>${esc(x.c)}${noDate === true ? '' : ` · ${C.dName(x.f)}`}${x.main !== undefined ? ` · ≈ ${M(x.main)}` : x.o ? ` · ${esc(C.money(x.o.a, x.o.c))}` : ''}</small></span><span class="amt ${x.t}">${x.t === 'paso' ? ['−','','+'][C.PASO[x.c]+1] ?? '' : x.t === 'ingreso' ? '+' : '−'}${x.main !== undefined ? esc(C.money(x.a, x.o.c)) : M(x.a)}</span></button>`;
const byDate = (a,b) => a.f === b.f ? b.u - a.u : a.f < b.f ? 1 : -1;
const monthNav = () => `<div class="mnav"><button type="button" data-a="mes" data-n="-1" aria-label="Mes anterior">${ico('left')}</button><b>${C.mName(cur,1)}</b><button type="button" data-a="mes" data-n="1" aria-label="Mes siguiente" ${cur >= C.ym(C.ymd()) ? 'disabled' : ''}>${ico('right')}</button></div>`;
const PAIRS = [[['plan','Plan'],['movimientos','Gastos'],['metas','Metas']],[['ahorros','Ahorros'],['inversiones','Inversiones']]];
const pair = () => { const p = PAIRS.find(p => p.some(([v]) => v === view)); return p ? `<div class="seg pair">${p.map(([v,t]) => `<button type="button" data-a="ir" data-v="${v}" aria-pressed="${v === view}">${t}</button>`).join('')}</div>` : ''; };
const driveCard = () => Drive.available && !Drive.enabled() && !demo ? `<section class="card half dcard"><span class="ic">${ico('folder')}</span><div><h2>Guárdalo en tu Google Drive</h2><p class="mute">Un toque y ves lo mismo en la compu y el teléfono.</p>${btn('drive','Conectar','sm dark')}</div></section>` : '';
const head = (t, extra = '') => `<header class="top"><h1>${t}</h1>${extra}<button type="button" class="round" data-a="ajustes" aria-label="Ajustes">${ico('gear')}</button></header>${pair()}`;

let part = '', daySel = 0, sumOpen = false, moreCats = false, allCats = false;
function donut(m) {
  const parts = [['Inversiones',m.inv,'--s1'],['Gastos',m.exp,'--s2'],['Ahorros',m.goal,'--s3'],['Deudas',m.debt,'--s4']].filter(p => p[1] > 0);
  const out = C.sum(parts, p => p[1]), tot = Math.max(C.r2(m.inc + (m.back||0)), out);
  if (!tot) return `<p class="mute">Cuando agregues movimientos verás aquí a dónde va tu dinero.</p>`;
  if (tot > out) parts.push(['Disponible', C.r2(tot-out), '--rest']);
  const r = 42, L = 2*Math.PI*r, on = parts.find(p => p[0] === part); let at = 0;
  const arcs = parts.map(([n,v,c]) => { const l = v/tot*L, s = `<circle class="${on && on[0] !== n ? 'off' : ''}" r="${r}" cx="50" cy="50" stroke="var(${c})" stroke-dasharray="${Math.max(.6, l - (parts.length > 1 ? 1.6 : 0))} ${L}" stroke-dashoffset="${-at}" data-a="parte" data-n="${n}"/>`; at += l; return s; }).join('');
  return `<div class="donut"><div class="ring"><svg viewBox="0 0 100 100" role="img" aria-label="Reparto del mes">${arcs}</svg><div><b>${M(on ? on[1] : out,1)}</b><small>${on ? on[0] : 'salió'}</small></div></div><ul>${parts.map(([n,v,c]) => `<li><button type="button" data-a="parte" data-n="${n}" aria-pressed="${n === part}"><i style="background:var(${c})"></i>${n}<b>${M(v)}</b><small>${Math.round(v/tot*100)}%</small></button></li>`).join('')}</ul></div>`;
}
function daily(m) {
  const max = Math.max(...m.days), today = C.ymd(), isCur = C.ym(today) === cur, d0 = +today.slice(8,10), n = isCur ? d0 : m.days.length;
  if (!max) return `<p class="mute">Sin gastos en ${C.mName(cur)}.</p>`;
  const d = daySel && daySel <= n ? daySel : n, l = m.tx.filter(x => x.t === 'gasto' && +x.f.slice(8,10) === d).sort((a,b) => b.a-a.a);
  return `<div class="days" role="group" aria-label="Gasto por día">${m.days.map((v,i) => `<button type="button" data-a="dia" data-n="${i+1}" ${i+1 > n ? 'disabled' : ''} aria-label="Día ${i+1}: ${M(v)}" aria-pressed="${i+1 === d}"><i style="height:${v ? Math.max(3, v/max*100) : 0}%"></i></button>`).join('')}</div><div class="axis"><span>1</span><span>${Math.round(m.days.length/2)}</span><span>${m.days.length}</span></div>
  <div class="dsel"><button type="button" data-a="dia" data-n="${d-1}" aria-label="Día anterior" ${d < 2 ? 'disabled' : ''}>${ico('left')}</button><div aria-live="polite"><b>${isCur && d === d0 ? 'Hoy' : `${d} de ${C.mName(cur)}`} · ${M(m.days[d-1])}</b><small>${l.length ? esc(l.slice(0,3).map(x => x.d).join(', ')) + (l.length > 3 ? ` y ${l.length-3} más` : '') : 'Sin gastos este día'}</small></div><button type="button" data-a="dia" data-n="${d+1}" aria-label="Día siguiente" ${d >= n ? 'disabled' : ''}>${ico('right')}</button></div>
  <p class="mute">En promedio, ${M(C.r2(m.exp/n))} al día.</p>`;
}
function catBars(m, max = 99) {
  const l = Object.entries(m.cats).sort((a,b) => b[1]-a[1]), two = m.main && curV === 'b', B = m.main ? {} : S().budgets || {}, $m = v => two ? esc(C.money(v,S().cur2)) : M(v), top = l[0]?.[1];
  return l.slice(0,max).map(([c,v]) => { const b = B[c], over = b && v > b; return `<button type="button" class="cat" data-a="categoria" data-c="${esc(c)}"><span class="ic">${ico(c)}</span><span class="g"><span class="ln"><b>${esc(c)}</b><span>${$m(v)}${two ? ` <small>≈ ${M(m.main[c])}</small>` : b ? ` <small>de ${M(b,1)}</small>` : ''}</span></span>${bar(v, b || top, over ? 'over' : '')}${over ? `<small class="bad">Te pasaste por ${M(v-b)}</small>` : ''}</span></button>`; }).join('') || `<p class="mute">Todavía no hay gastos este mes.</p>`;
}
const DS = {saldada:['ok','Saldada'],pagada:['ok','Pagada este mes'],libre:['','Sin cuota fija'],proxima:['','Empieza el próximo mes'],pendiente:['warn','Pendiente'],vencida:['bad','Vencida']};
function dueRow(d) {
  const s = C.debtDue(R,d); return `<div class="row"><span class="ic">${ico('debt')}</span><span class="g"><b>${esc(d.n)}</b><small>${s.s === 'vencida' ? `Venció el ${s.due}` : s.in === 0 ? 'Vence hoy' : `Vence el ${s.due}`}</small><small>Faltan ${M(s.need)}</small></span>${btn('pagar','Pagar','sm dark',`data-id="${esc(d.id)}"`)}</div>`;
}
const tipRow = t => `<button type="button" class="row tipr" data-a="ir" data-v="${t.go}"><span class="ic ${t.w >= 85 ? 'hot' : ''}">${ico(t.i)}</span><span class="g"><b>${esc(t.h)}</b><small>${esc(t.p)}</small></span></button>`;

// ---------- pantallas ----------
// Primeros pasos: uno a la vez, el que toca lleva el botón
const links = () => ({drive:!Drive.available || Drive.enabled(), ia:!!AI.getKey()});
const conRow = (on, i, h, t, a) => `<div class="con"><span class="ic">${ico(on ? 'check' : i)}</span><span class="g"><b>${h}</b><small>${on ? 'Listo' : t}</small></span>${on ? '' : btn(a,'Conectar','sm dark')}</div>`;
const PASOS = {
  conectar: ['Conecta todo','Una sola vez, y es gratis. Así tus datos quedan a salvo y las fotos se leen solas.', () => { const k = links(); return conRow(k.drive,'folder','Google Drive','Guarda tus datos y los ves en todos tus aparatos','drive') + conRow(k.ia,'cam','Lectura de fotos con IA','Lee facturas y capturas del banco','ia'); }],
  ingreso: ['Pon tu ingreso','Tu sueldo o lo que te entró este mes. Con eso sabemos cuánto tienes disponible.', () => btn('nuevo',ico('plus')+'Poner mi ingreso','dark','data-t="ingreso"')],
  gasto: ['Anota tu primer gasto','A mano o con la foto de una factura. Lo restamos de tu ingreso.', () => btn('nuevo',ico('plus')+'Agregar gasto','dark') + btn('foto',ico('cam')+'Subir foto')],
  fijo: ['Agrega lo que se repite','Alquiler, sueldo, suscripciones. Cuando toque, te lo proponemos y tú confirmas.', () => btn('fijo',ico('plus')+'Agregar un fijo','dark')],
  cuentas: ['Suma tus deudas, ahorros o metas','Así te decimos cuánto apartar cada mes.', () => btn('deuda','Una deuda') + btn('meta','Un ahorro') + btn('objetivo','Una meta')]
};
function guideCard(g) {
  return `<section class="card full guide"><div class="hd"><h2>Primeros pasos</h2><small class="mute">${g.n} de ${g.l.length}</small></div><ol>${g.l.map((s,i) => { const [h,t,b] = PASOS[s.id], on = s.id === g.now; return `<li class="${s.ok ? 'ok' : on ? 'on' : ''}" ${on ? 'aria-current="step"' : ''}><i>${s.ok ? ico('check') : i+1}</i><div><b>${h}</b>${s.opt && !s.ok && s.id !== 'conectar' ? '<small>Opcional</small>' : ''}${on ? `<p>${t}</p><div class="acts">${b()}${s.opt ? btn('guiapaso',s.id === 'conectar' ? 'Lo hago después' : 'Saltar','link',`data-n="${s.id}"`) : ''}</div>` : ''}</div></li>`; }).join('')}</ol>${btn('guiapaso','Ocultar la guía','link full','data-n="todo"')}</section>`;
}
const V = {
  inicio() {
    const m = C.month(R,cur), now = C.ymd(), isCur = C.ym(now) === cur, dl = C.live(R,'debt'), due = dl.filter(d => C.debtDue(R,d).need > 0);
    const pl = C.plan(R,cur), fx = isCur ? C.fixDue(R) : [], fxOut = C.sum(fx.filter(e => e.x.t === 'gasto' && C.ym(e.f) === cur), e => C.fixAmt(R,e.x)), need = isCur ? C.r2(C.sum(due.filter(d => !d.card), d => C.debtDue(R,d).need) + pl.pend + fxOut) : 0, wl = [due.some(d => !d.card) && 'cuotas', pl.pend && 'ahorro', fxOut && 'gastos fijos'].filter(Boolean), what = wl.length > 1 ? wl.slice(0,-1).join(', ') + ' y ' + wl.at(-1) : wl[0], day = +now.slice(8,10), dm = C.daysIn(cur), left = dm - day + 1, per = C.r2((m.free - need)/left);
    const owe = C.sum(dl, d => Math.max(0,C.debtLeft(R,d))), sv = C.sum(C.live(R,'goal'), g => C.goalHas(R,g)), iv = C.sum(C.live(R,'inv'), i => C.invVal(R,i));
    const ts = isCur ? C.tips(R).slice(0,3) : [], last = rows(m).sort(byDate).slice(0,5), nm = S().name;
    const lines = [['+','Ingresos',m.inc],['−','Gastos',m.exp],['−','Pagos de deudas',m.debt],['−','Ahorro',m.goal],['−','Inversión',m.inv], ...(m.back ? [[m.back < 0 ? '−' : '+','Devuelto y pagado por otros',Math.abs(m.back)]] : [])];
    const g = isCur && !demo ? C.guide(R, links()) : null, first = g && !m.inc && !m.exp, has = x => !g || x; // al empezar solo se muestra lo que ya tiene algo
    return `${head(nm ? `Hola, ${esc(nm)}` : 'Tu resumen', monthNav())}
    <section class="hero"><p>${isCur ? 'Disponible este mes' : `Lo que quedó en ${C.mName(cur)}`}</p><div class="big">${M(m.free)}</div>
      <p class="sub">${first ? 'Sigue los pasos de aquí abajo para empezar.' : !m.inc ? 'Agrega tu ingreso del mes para completar esta cuenta.' : !isCur ? `De ${M(m.inc)} que entraron.` : m.free < 0 ? 'Este mes está saliendo más de lo que entra.' : need > m.free ? `Ojo: faltan ${M(need)} para ${what} y no alcanza.` : `Puedes gastar ${M(per)} al día${need ? `, ya apartando ${M(need)} para ${what}` : ''}.`}</p>
      ${isCur ? `<div class="hbar"><span>Día ${day} de ${dm}</span><span>${left === 1 ? 'Último día del mes' : `Quedan ${left - 1} días`}</span>${bar(day,dm)}</div>` : ''}
      ${g ? '' : `<div class="quick">${m.inc ? btn('nuevo',ico('plus')+'Agregar','lime') : btn('nuevo',ico('plus')+'Poner mi ingreso','lime','data-t="ingreso"')}${btn('foto',ico('cam')+'Subir foto','glass')}</div>`}</section>
    ${g ? guideCard(g) : ''}
    <section class="tiles">${[['deudas','debt','Debes hoy',owe],['ahorros','goal','Ahorrado',sv],['inversiones','inv','Invertido',iv]].map(([v,i,n,x]) => `<button type="button" class="card tile" data-a="ir" data-v="${v}"><span class="ic">${ico(i)}</span><small>${n}</small><b>${M(x,1)}</b></button>`).join('')}</section>
    ${fixCard(fx)}
    ${isCur ? goalsCard() : ''}
    ${curCard()}
    ${ts.length && !g ? `<section class="card half"><h2>Para tener en cuenta</h2>${ts.map(tipRow).join('')}</section>` : ''}
    ${has(m.inc || m.exp) ? `<section class="card sums"><details class="calc" ${sumOpen || innerWidth > 760 ? 'open' : ''}><summary><h2>Cómo sale este número</h2>${ico('right')}</summary>${lines.map(([s,n,v]) => `<div class="ln"><span><em>${s}</em>${n}</span><b>${M(v)}</b></div>`).join('')}<div class="ln tot"><span><em>=</em>Disponible</span><b>${M(m.free)}</b></div></details></section>` : ''}
    ${has(m.exp) ? `<section class="card half"><h2>A dónde va tu dinero</h2><div id="dona">${donut(m)}</div></section>` : ''}
    ${isCur && due.length ? `<section class="card half"><h2>Cuotas por pagar</h2>${due.map(dueRow).join('')}</section>` : ''}
    ${has(m.exp) ? `<section class="card half"><h2>Gasto por día</h2><div id="dias">${daily(m)}</div></section>` : ''}
    ${g?.now === 'conectar' ? '' : driveCard()}${has(m.exp) ? `<section class="card half"><div class="hd"><h2>En qué gastaste</h2>${btn('ano','Ver el año','link')}</div>${catBars(m,5)}</section>` : ''}
    ${has(last.length) ? `<section class="card half"><div class="hd"><h2>Últimos movimientos</h2>${btn('historial','Historial','link')}</div>${last.map(x => txRow(x)).join('') || empty('list','Nada por aquí todavía','Agrega un gasto a mano o sube la foto de una factura.',btn('nuevo','Agregar el primero','dark'))}</section>` : ''}`;
  },
  plan() {
    const p = C.plan(R,cur), m = p.used, inc = m.tx.filter(x => x.t === 'ingreso').sort(byDate), before = C.month(R,C.addM(cur,-1)).tx.filter(x => x.t === 'ingreso'), mn = C.mName(cur);
    const rows = [['debt','Deudas',p.debt,m.debt],['goal','Ahorro',p.ahorro,m.goal],['inv','Inversión',p.inversion,m.inv],...Object.entries(p.cats).sort((a,b) => b[1]-a[1]).map(([c,v]) => [c,c,v,m.cats[c]||0])].filter(x => x[2] > 0);
    const extra = Object.entries(m.cats).filter(([c]) => !p.cats[c]), ex = C.sum(extra, x => x[1]);
    return `${head('Plan del mes', monthNav())}
    <section class="hero"><p>Entró en ${mn}</p><div class="big">${M(p.inc)}</div><p class="sub">${!p.inc ? 'Empieza por aquí: anota lo que te entró este mes.' : !p.set ? 'Ahora decide cuánto va a cada cosa.' : p.rest < 0 ? `Repartiste ${M(-p.rest)} de más.` : p.rest > 0 ? `Te quedan ${M(p.rest)} por repartir.` : 'Cada peso ya tiene destino.'}</p>
      ${p.inc && p.set ? `<div class="hbar"><span>Repartido</span><span>${Math.round(p.total/p.inc*100)}%</span>${bar(p.total,p.inc)}</div>` : ''}<div class="quick">${btn('nuevo',ico('plus')+'Agregar ingreso','lime','data-t="ingreso"')}${!inc.length && before.length && !C.fixes(R).some(x => x.t === 'ingreso') ? btn('repetir',ico('repeat')+`Repetir los de ${C.mName(C.addM(cur,-1))}`,'glass') : ''}</div></section>
    <section class="card sums"><h2>Tus ingresos de ${mn}</h2>${inc.map(x => txRow(x)).join('') || `<p class="mute">Sueldo, trabajos extra, ventas: todo lo que te entre. Con eso calculamos lo que puedes gastar.</p>`}</section>
    ${fixPlan()}
    <section class="card full"><div class="hd"><h2>Cómo lo repartes</h2>${p.set ? btn('repartir','Cambiar','link') : ''}</div>${p.set ? `<div class="plan">${rows.map(([i,n,v,u]) => { const save = i === 'goal' || i === 'inv' || i === 'debt', over = !save && u > v; return `<div class="cat"><span class="ic">${ico(i)}</span><span class="g"><span class="ln"><b>${esc(n)}</b><span class="${over ? 'bad' : ''}">${over ? `<small>Te pasaste</small> ${M(u-v)}` : u >= v ? (save ? 'Listo' : 'Al límite') : `<small>${save ? 'Faltan' : 'Quedan'}</small> ${M(v-u)}`}</span></span>${bar(u,v,over ? 'over' : '')}</span></div>`; }).join('')}</div>${ex > 0 ? `<p class="mute">Además gastaste ${M(ex)} en categorías sin límite: ${esc(extra.map(x => x[0]).join(', '))}.</p>` : ''}` : empty('plan','Dale un destino a tu dinero','Pon cuánto quieres gastar y ahorrar en cada cosa. Si ya tienes gastos anotados, te proponemos un reparto.',btn('repartir','Hacer mi plan','dark'))}</section>`;
  },
  movimientos() {
    const two = C.hasTwo(R); if (!two) curV = ''; const m = curV ? C.onlyCur(R,cur,curV) : C.month(R,cur);
    return `${head('Movimientos', monthNav())}${two ? `<div class="seg curs" role="group" aria-label="Moneda">${[['','Todo'],['a',S().cur],['b',curN(S().cur2)]].map(([k,t]) => `<button type="button" data-a="moneda" data-k="${k}" aria-pressed="${curV === k}">${esc(t)}</button>`).join('')}</div>` : ''}${curV ? curTotals() : ''}
    <section class="card wide"><div class="filters"><input id="buscar" type="search" placeholder="Buscar" aria-label="Buscar movimientos" value="${esc(find)}"><div class="seg">${[['','Todo'],['gasto','Gastos'],['ingreso','Ingresos']].map(([k,t]) => `<button type="button" data-a="solo" data-k="${k}" aria-pressed="${only === k}">${t}</button>`).join('')}</div></div><div id="lista">${txList(m)}</div>${btn('historial',ico('clock')+'Ver historial de todos los meses','full','data-k="tx"')}</section>
    <section class="card side"><h2>Por categoría</h2><p class="mute">Toca una categoría para ver cada mes y el año.</p>${catBars(m, allCats || innerWidth > 760 ? 99 : 4)}${!allCats && innerWidth <= 760 && Object.keys(m.cats).length > 4 ? btn('todascats','Ver más categorías','link') : ''}${btn('ano',ico('plan')+'Ver el año completo','full')}</section>`;
  },
  metas() {
    const p = C.targetPlan(R), l = p.list, h = new Set();
    if (!l.length) return `${head('Metas')}<section class="card full">${empty('flag','¿A dónde quieres llegar?','Elige un monto y un plazo. Lo dividimos por mes y te vamos sugiriendo qué hacer para llegar.',btn('objetivo','Crear mi primera meta','dark'))}</section>`;
    const parts = [['goal','Ahorro'],['inv','Inversión'],['debt','Deudas']].filter(([k]) => p.T[k].need > 0);
    return `${head('Metas')}<section class="hero slim"><p>${p.need ? 'Para tus metas, este mes' : 'Tus metas de este mes'}</p><div class="big">${p.need ? M(p.need) : p.on.length ? 'Al día' : `${l.length}`}</div><p class="sub">${p.need ? parts.map(([k,n]) => `${n} ${M(p.T[k].need)}`).join(' · ') : p.on.length ? 'Ya cumpliste lo que tocaba este mes.' : l.length === 1 ? 'Una meta guardada.' : 'Metas guardadas.'}</p><div class="quick">${btn('objetivo',ico('plus')+'Nueva meta','lime')}</div></section>
    ${p.tips.length || p.fix ? `<section class="card full"><h2>Sugerencias para llegar</h2>${p.tips.map(t => `<div class="row tipr"><span class="ic">${ico(t.i)}</span><span class="g"><b>${esc(t.h)}</b><small>${esc(t.p)}</small></span>${t.go ? btn('ir','Ir','sm',`data-v="${t.go}"`) : `<button type="button" class="del" data-a="ocultar" data-n="${esc(t.id)}" aria-label="Ocultar por este mes">${ico('x')}</button>`}</div>`).join('')}${p.fix ? btn('metaplan',ico('plan')+'Incluir en mi plan del mes','full') : ''}</section>` : ''}
    ${l.map(targetCard).join('')}`;
  },
  deudas() {
    const l = C.live(R,'debt').sort((a,b) => (C.debtLeft(R,b) > 0) - (C.debtLeft(R,a) > 0)), owe = C.sum(l, d => Math.max(0,C.debtLeft(R,d))), q = C.sum(l, d => C.debtDue(R,d).need);
    return `${head('Deudas')}${l.length ? `<section class="hero slim"><p>Debes en total</p><div class="big">${M(owe)}</div><p class="sub">${q ? `Faltan ${M(q)} en cuotas de este mes.` : 'Estás al día con las cuotas de este mes.'}</p><div class="quick">${btn('deuda',ico('plus')+'Nueva deuda','lime')}${btn('historial',ico('clock')+'Historial','glass','data-k="debt"')}</div></section>` : ''}
    ${l.map(debtCard).join('') || `<section class="card full">${empty('debt','Anota lo que debes','Tarjetas, préstamos, lo que sea. Cada pago baja el saldo del mes siguiente; si un mes no pagas, el saldo se mantiene.',btn('deuda','Agregar una deuda','dark'))}</section>`}`;
  },
  ahorros() {
    const l = C.live(R,'goal'), t = C.sum(l, g => C.goalHas(R,g)), m = C.month(R,C.ym(C.ymd()));
    return `${head('Ahorros')}${l.length ? `<section class="hero slim"><p>Tienes ahorrado</p><div class="big">${M(t)}</div><p class="sub">${m.goal > 0 ? `${M(m.goal)} apartados este mes.` : 'Este mes todavía no has apartado nada.'}</p><div class="quick">${btn('meta',ico('plus')+'Nuevo ahorro','lime')}${btn('historial',ico('clock')+'Historial','glass','data-k="goal"')}</div></section>` : ''}
    ${l.map(g => { const h = C.goalHas(R,g), pc = g.meta ? Math.round(h/g.meta*100) : 0; return `<section class="card half"><div class="hd"><h2>${esc(g.n)}</h2>${btn('meta','Editar','link',`data-id="${esc(g.id)}"`)}</div><div class="num">${M(h)}</div>${g.meta ? `${bar(h,g.meta)}<p class="mute">${h >= g.meta ? 'Completo' : `${pc}% de ${M(g.meta)}`}${g.fin ? ` · para ${C.mName(g.fin,1)}` : ''}</p>` : '<p class="mute">Sin monto objetivo</p>'}<div class="acts">${btn('mover','Apartar','dark',`data-id="${esc(g.id)}" data-s="1"`)}${btn('mover','Sacar','',`data-id="${esc(g.id)}" data-s="-1"`)}</div>${hist(g)}</section>`; }).join('') || `<section class="card full">${empty('goal','Ponle nombre a tu ahorro','Un viaje, un fondo de emergencia, lo que quieras. Te decimos cuánto apartar al mes para llegar.',btn('meta','Crear un ahorro','dark'))}</section>`}`;
  },
  inversiones() {
    const l = C.live(R,'inv'), v = C.sum(l, i => C.invVal(R,i)), inn = C.sum(l, i => C.invIn(R,i)), g = C.r2(v-inn);
    return `${head('Inversiones')}${l.length ? `<section class="hero slim"><p>Valor de tus inversiones</p><div class="big">${M(v)}</div><p class="sub">Pusiste ${M(inn)}. ${g >= 0 ? 'Has ganado' : 'Has perdido'} ${M(Math.abs(g))}.</p><div class="quick">${btn('inv',ico('plus')+'Nueva inversión','lime')}${btn('historial',ico('clock')+'Historial','glass','data-k="inv"')}</div></section>` : ''}
    ${l.map(i => { const x = C.invVal(R,i), p = C.invIn(R,i), d = C.r2(x-p), at = C.invLast(R,i); return `<section class="card half"><div class="hd"><div><h2>${esc(i.n)}</h2><small class="mute">${esc(i.tipo)}${at ? ` · actualizado el ${C.dName(at.f)}` : ''}</small></div>${btn('inv','Editar','link',`data-id="${esc(i.id)}"`)}</div><div class="num">${M(x)}</div><p class="mute"><b class="${d < 0 ? 'bad' : 'good'}">${d < 0 ? '−' : '+'}${M(Math.abs(d))}${p > 0 ? ` (${(d/p*100).toFixed(1)}%)` : ''}</b> sobre ${M(p)} que pusiste</p>${invLine(i)}<div class="acts inv">${btn('valor','Actualizar valor','dark',`data-id="${esc(i.id)}"`)}${btn('mover','Aportar','',`data-id="${esc(i.id)}" data-s="1"`)}${btn('mover','Retirar','',`data-id="${esc(i.id)}" data-s="-1"`)}</div>${hist(i)}</section>`; }).join('') || `<section class="card full">${empty('inv','Sigue tus inversiones','Sube una foto de tu cuenta o anótala a mano. Cada vez que la actualices, guardamos el valor y calculamos la ganancia.',btn('inv','Agregar una inversión','dark'))}</section>`}`;
  }
};
// ---------- dos monedas ----------
const curN = c => c === 'VES' ? 'Bs' : c, B2 = n => esc(C.money(n, S().cur2)), autoRate = () => S().cur2 === 'VES' && Rates.covers(S().cur);
const SRC = {oficial:'BCV', paralelo:'Paralelo', mano:'Otra'};
async function ensureRate() { const s = S(); if (!autoRate()) return; await Rates.load(s.cur); C.useRate(s.src === 'mano' ? 0 : Rates.at(s.src, C.ymd())?.r); }
const dayRate = f => { const s = S(), g = autoRate() && s.src !== 'mano' && Rates.at(s.src,f); return g ? {r:g.r, s:s.src} : s.rate > 0 ? {r:s.rate, s:'mano'} : null; };
// Resumen del mes por moneda: solo aparece si hubo algo en la segunda
function curCard() {
  const d = C.byCur(R,cur); if (!d.any) return ''; const s = S(), now = cur === C.ym(C.ymd()), rows = [['inc','Entró'],['exp','Gastos'],['put','Deudas y ahorro'],['back','Se compensa'],['left','Quedó']];
  const col = (t, o, f, eq) => `<div class="curb"><h3>${t}</h3>${rows.filter(([k]) => !['put','back'].includes(k) || o[k]).map(([k,n]) => `<div class="ln ${k === 'left' ? 'tot' : ''}"><span>${n}</span><span><b>${f(o[k])}</b>${eq ? `<small>≈ ${M(eq[k])}</small>` : ''}</span></div>`).join('')}</div>`;
  return `<section class="card full"><div class="hd"><h2>Por moneda</h2>${btn('ir','Ver gastos','link','data-v="movimientos"')}</div><div class="curg">${col(`En ${esc(curN(s.cur))}`,d.a,M)}${col(`En ${esc(curN(s.cur2))}`,d.b,B2,d.bA)}</div>${now && d.b.left > 0 && s.rate > 0 ? `<p class="mute">A la tasa de hoy (${B2(s.rate)}), lo que quedó en ${esc(curN(s.cur2))} vale ${M(C.r2(d.b.left/s.rate))}.</p>` : ''}</section>`;
}
function curTotals() {
  const d = C.byCur(R,cur), b = curV === 'b', o = b ? d.b : d.a, f = b ? B2 : M;
  return `<div class="duo tot2">${[['inc','Entró'],['exp','Gastaste']].map(([k,n]) => `<div><small>${n}</small><b>${f(o[k])}</b>${b ? `<small>≈ ${M(d.bA[k])}</small>` : ''}</div>`).join('')}</div>`;
}
// Monto + moneda + tasa del día. p = prefijo de los campos (t, m, y); o = lo guardado antes; only = moneda fija
let RX = null;
// Dólares, bolívares o mixto, siempre a la vista
const curSeg = (p, c2, k, mix) => `<input type="hidden" id="${p}-m" value="${k}"><div class="seg full cur3" role="group" aria-label="Moneda">${[[S().cur,curN(S().cur)],[c2,curN(c2)],...(mix ? [['mix','Mixto']] : [])].map(([v,t]) => `<button type="button" data-a="mon" data-p="${p}" data-k="${v}" aria-pressed="${v === k}">${esc(t)}</button>`).join('')}</div>`;
function setCur(p, k) {
  const h = $(`#${p}-m`); if (!h) return; const was = h.value; h.value = k;
  for (const b of sheet.querySelectorAll(`[data-a=mon][data-p=${p}]`)) b.setAttribute('aria-pressed', b.dataset.k === k);
  const m = $('#fx-mix'); if (m) m.hidden = k !== 'mix';
  if (RX?.p !== p) return; const a = $(`#${p}-a`);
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
  return `${seg ? curSeg(p,c2,k,mix) : ''}<div class="money">${N(p+'-a', v, 'aria-label="Monto"')}<span id="${p}-u">${esc(curN(only || (k === 'mix' ? s.cur : k)))}</span></div><div class="rate" id="${p}-x" aria-live="polite" hidden></div>`;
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
  const s = S(), part = mix ? F('rx-b',`Más la parte en ${esc(curN(x.c2))}`,N('rx-b',x.b)) : '', auto = x.c2 === 'VES' && Rates.covers(s.cur);
  if (auto && !x.tried) { x.tried = 1; Rates.load(s.cur).then(ok => { ensureRate(); if (RX !== x) return; if (!ok && x.src !== 'mano') { x.src = 'mano'; x.off = 1; } paintRate(); }); if (!Rates.ready(s.cur)) { box.innerHTML = part + '<small>Buscando la tasa del día…</small>'; return; } }
  const g = rxRate(), one = C.money(1,s.cur).replace(/[.,]00$/,'');
  box.innerHTML = `${part}${auto ? `<div class="seg full" role="group" aria-label="Tasa">${Object.entries(SRC).map(([k,t]) => `<button type="button" data-a="tasa" data-k="${k}" aria-pressed="${x.src === k}">${t}</button>`).join('')}</div>` : ''}
  ${x.src === 'mano' ? `${x.off ? '<small>Sin conexión para buscar la tasa. Escríbela y listo.</small>' : ''}${F('rx-r',`${esc(curN(x.c2))} por ${esc(one)}`,N('rx-r',x.man))}` : g ? `<small>${esc(C.money(g.r,x.c2))} por ${esc(one)} · tasa del ${C.dName(g.f)}</small>` : `<small>No encontré esa tasa para el ${C.dName(rxDate())}. Prueba con ${x.src === 'paralelo' ? 'BCV u ' : ''}Otra.</small>`}<b id="rx-eq"></b>`;
  rxEq();
}
// Pasa lo escrito al registro. Devuelve false (y avisa) si falta la tasa
// En un pago mixto, it lleva la parte en la moneda principal y RX.extra la otra: así cada moneda cuadra por su lado.
function putMoney(it, raw, isNew) {
  RX.extra = null;
  if (isMix()) {
    const b = C.num(RX.b); if (!(b > 0)) { fail(`Falta la parte en ${curN(RX.c2)}.`); return false; }
    const g = rxRate(); if (!g) { fail('Falta la tasa de ese día. Elige otra o escríbela.'); return false; }
    delete it.o; it.a = C.r2(raw); setAmt(RX.extra = {...it, id:it.id.includes(':') ? it.id + ':b' : C.uid()}, b, true, {r:g.r, s:g.s, c:RX.c2}); keepSrc(g, isNew); return true;
  }
  if (!isTwo()) { delete it.o; it.a = C.r2(raw); return true; }
  const g = rxRate(); if (!g) { fail('Falta la tasa de ese día. Elige otra o escríbela.'); return false; }
  setAmt(it, raw, true, {r:g.r, s:g.s, c:RX.c2}); keepSrc(g, isNew); return true;
}
// Recuerda la tasa preferida
function keepSrc(g, isNew) {
  const s = S(); if (isNew && (g.s !== 'mano' ? s.src !== g.s : !autoRate() && s.rate !== g.r)) { save({...s, ...(g.s !== 'mano' ? {src:g.s} : {rate:g.r})}); ensureRate(); }
}
// Metas por periodo
const TS = {proxima:['','Por empezar'],lograda:['ok','¡Cumplida!'],terminada:['','Terminó'],cierre:['','Últimos días'],atras:['','Un poco por debajo'],adelante:['ok','Vas adelante'],bien:['ok','Vas bien']};
const VERB = {goal:'Apartar',inv:'Aportar',debt:'Pagar'}, span = (a, b) => a === b ? C.mName(a,1) : a.slice(0,4) === b.slice(0,4) ? `${C.mName(a)} a ${C.mName(b,1)}` : `${C.mName(a,1)} a ${C.mName(b,1)}`;
const tIco = t => t === 'debt' ? 'debt' : t;
function targetCard(t) {
  const x = t.x, [k,l] = TS[t.s], now = C.ym(C.ymd()), live = t.quota > 0, k0 = `data-id="${esc(x.id)}"`;
  const line = t.s === 'proxima' ? `Empieza en ${C.mName(t.from)}, con ${M(t.next)} al mes.` : t.s === 'lograda' ? 'Llegaste. Buen trabajo.' : t.s === 'terminada' ? 'El plazo terminó. Puedes empezar otra vez cuando quieras.' : t.need ? `<b>Este mes: ${M(t.need)}</b>${t.mine > 0 ? `, y ya llevas ${M(t.mine)}` : ''}.` : `<b>Este mes ya cumpliste.</b>${t.next ? ` El próximo tocan ${M(t.next)}.` : ''}`;
  const rows = t.rows.map(r => `<tr class="${r.m === now ? 'now' : ''}"><td>${C.mName(r.m).slice(0,3)} ${r.m.slice(2,4)}</td><td>${r.m > now ? '<span class="mute">Por venir</span>' : M(r.a)}</td><td>${r.m > now ? `<b>${M(t.next)}</b>` : r.m === now && t.need ? `<b>${M(t.need)}</b>` : r.a > 0 && r.a >= t.base ? ico('check') : ''}</td></tr>`).join('');
  return `<section class="card half"><div class="hd"><div><h2>${esc(C.targetName(R,x))}</h2><small class="mute">De ${span(t.from,t.to)}</small></div>${btn('objetivo','Editar','link',k0)}</div>
  <div class="num">${M(t.done)} <small>de ${M(x.a,1)}</small></div>${bar(t.done,x.a)}<p class="tline"><small class="tag ${k}">${l}</small></p><p class="mute">${line}</p>
  ${live && t.need ? `<div class="acts">${btn('avanzar',VERB[x.tipo],'dark',k0)}</div>` : t.s === 'terminada' ? `<div class="acts">${btn('otravez','Empezar otra vez','dark',k0)}</div>` : ''}
  ${t.s === 'proxima' ? '' : `<details><summary>Ver mes a mes</summary><table><thead><tr><th>Mes</th><th>Llevas</th><th>${live ? 'Sugerido' : ''}</th></tr></thead><tbody>${live ? rows : rows.replace(/<svg.*?<\/svg>/g,'')}</tbody></table>${t.past.length ? `<h3 class="day">Antes</h3>${t.past.map(p => `<div class="ln"><span>${span(p.from,p.to)}</span><b>${M(p.a)}${p.ok ? ' ✓' : ''}</b></div>`).join('')}` : ''}</details>`}</section>`;
}
function goalsCard() {
  const l = C.targets(R).filter(t => t.s !== 'terminada').slice(0,3); if (!l.length) return '';
  return `<section class="card half"><div class="hd"><h2>Tus metas</h2>${btn('ir','Ver todas','link','data-v="metas"')}</div>${l.map(t => `<button type="button" class="cat" data-a="ir" data-v="metas"><span class="ic">${ico(tIco(t.x.tipo))}</span><span class="g"><span class="ln"><b>${esc(C.targetName(R,t.x))}</b><span>${Math.min(100,Math.max(0,Math.floor(t.done/t.x.a*100)))}%</span></span>${bar(t.done,t.x.a)}</span></button>`).join('')}</section>`;
}
// Fijos: lo que toca confirmar y lo que viene este mes
const fixMoney = x => `${x.t === 'ingreso' ? '+' : '−'}${esc(C.money(x.a, x.two ? S().cur2 : S().cur))}`;
const fixIco = x => ico(x.t === 'ingreso' ? 'plus' : x.c), cadaT = c => (C.CADA.find(k => k[0] === String(c)) || C.CADA[0])[1];
function fixRow(e) {
  const now = C.ymd(), k = `data-id="${esc(e.x.id)}" data-f="${e.f}"`, when = e.f === now ? 'Hoy' : e.due ? `Tocaba el ${C.dName(e.f)}` : `El ${C.dName(e.f)}`;
  return `<div class="row fx"><button type="button" class="fxb" data-a="fijover" ${k}><span class="ic ${e.x.t}">${fixIco(e.x)}</span><span class="g"><b>${esc(e.x.n)}</b><small>${when}</small></span><span class="amt ${e.x.t}">${fixMoney(e.x)}</span></button>${e.due ? `<button type="button" class="okb" data-a="fijook" ${k} aria-label="Confirmar ${esc(e.x.n)}">${ico('check')}</button>` : ''}</div>`;
}
function fixCard(l) {
  if (!l.length) return ''; const due = l.filter(e => e.due), next = l.filter(e => !e.due);
  return `<section class="card half"><div class="hd"><h2>${due.length ? 'Por confirmar' : 'Fijos que vienen'}</h2>${btn('fijos','Mis fijos','link')}</div>${due.length ? `<p class="mute">Toca ✓ si ya pasó.</p>${due.slice(0,6).map(fixRow).join('')}${due.length > 6 ? `<p class="mute">Y ${due.length-6} más.</p>` : ''}${due.length > 1 ? btn('fijotodos',`Confirmar los ${due.length}`,'full') : ''}` : ''}${next.length ? `${due.length ? '<h3 class="day">Este mes todavía viene</h3>' : ''}${next.slice(0,4).map(fixRow).join('')}` : ''}</section>`;
}
function fixPlan() {
  const l = C.fixes(R), of = t => C.sum(l.filter(x => x.t === t), x => C.fixMonthly(R,x)), ideas = C.fixIdeas(R);
  return `<section class="card full"><div class="hd"><h2>Gastos e ingresos fijos</h2>${l.length ? btn('fijos','Ver todos','link') : ''}</div>${l.length ? `<div class="duo"><div><small>Entra fijo al mes</small><b>${M(of('ingreso'))}</b></div><div><small>Sale fijo al mes</small><b>${M(of('gasto'))}</b></div></div>` : `<p class="mute">Alquiler, sueldo, suscripciones: anótalos una vez. Cuando toque, te los proponemos y tú solo confirmas.</p>`}${ideas.length ? ideaList(ideas) : ''}${l.length ? '' : `<div class="acts">${btn('fijo',ico('plus')+'Agregar un fijo','dark')}</div>`}</section>`;
}
const ideaList = l => `<h3 class="day">Estos parecen fijos</h3>${l.map(({key,x}) => `<div class="row"><span class="ic ${x.t}">${ico(x.t === 'ingreso' ? 'plus' : x.c)}</span><span class="g"><b>${esc(x.d)}</b><small>${M(x.a)} al mes</small></span>${btn('fijoidea','Agregar','sm dark',`data-id="${esc(x.id)}"`)}<button type="button" class="del" data-a="fijoideano" data-n="${esc(key)}" aria-label="No es fijo">${ico('x')}</button></div>`).join('')}`;
function txList(m) {
  const q = C.norm(find), l = rows(m).filter(x => (!only || x.t === only) && (!q || C.norm(x.d+' '+x.c).includes(q))).sort(byDate); let d = '';
  return l.map(x => { const h = x.f !== d ? `<h3 class="day">${x.f === C.ymd() ? 'Hoy' : C.dName(x.f)}</h3>` : ''; d = x.f; return h + txRow(x, true); }).join('') || (q || only ? '<p class="mute">Nada coincide con esa búsqueda.</p>' : empty('list',`Sin movimientos en ${C.mName(cur)}`,'Agrega uno a mano, escribe varios de una vez o sube una foto.',btn('nuevo','Agregar','dark')));
}
// Historial de una sola deuda, meta o inversión
const signed = e => `${e.plain ? '' : e.a < 0 ? '−' : '+'}${M(Math.abs(e.a))}`;
const diff = d => d ? `<small class="${d < 0 ? 'bad' : 'good'}">${d < 0 ? '−' : '+'}${M(Math.abs(d))}</small>` : '';
function hist(o) {
  const l = C.events(R,o.k).filter(e => e.id === o.id || R[e.id].ref === o.id || o.card && R[e.id].card === o.id);
  return `<details class="hist" data-id="${esc(o.id)}" ${openHist.has(o.id) ? 'open' : ''}><summary>Historial (${l.length})</summary>${l.map(e => `<div class="ln"><span>${esc(e.p)}<small>${C.dName(e.f)} ${e.f.slice(0,4)}</small></span><span><span class="hv"><b>${signed(e)}</b>${diff(e.d)}</span>${e.id === o.id || R[e.id].k === 'tx' ? '<i class="del"></i>' : `<button type="button" class="del" data-a="borrarmov" data-id="${esc(e.id)}" aria-label="Borrar este registro">${ico('x')}</button>`}</span></div>`).join('')}</details>`;
}
const openHist = new Set();
// Cómo ha cambiado el valor: un punto por día con cambios
function invLine(i) {
  const by = new Map(); for (const x of C.invHist(R,i)) by.set(x.f, x.v);
  const p = [...by].sort((a,b) => a[0] < b[0] ? -1 : 1).slice(-40); if (p.length < 2) return '';
  const T = f => Date.parse(f), t0 = T(p[0][0]), t1 = T(p.at(-1)[0]), vs = p.map(x => x[1]), lo = Math.min(...vs), hi = Math.max(...vs), X = f => (T(f)-t0)/(t1-t0)*100, Y = v => hi === lo ? 50 : 90 - (v-lo)/(hi-lo)*80;
  return `<div class="line" role="img" aria-label="Valor de ${M(vs[0])} a ${M(vs.at(-1))}"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><polyline points="${p.map(([f,v]) => `${X(f).toFixed(2)},${Y(v).toFixed(2)}`).join(' ')}"/></svg>${p.map(([f,v]) => `<i style="left:${X(f)}%;top:${Y(v)}%" data-tip="${C.dName(f)} ${f.slice(0,4)}: ${M(v)}"></i>`).join('')}</div><div class="axis"><span>${C.dName(p[0][0])} · ${M(vs[0],1)}</span><span>${C.dName(p.at(-1)[0])} · ${M(vs.at(-1),1)}</span></div>`;
}
// ---------- fijos (hojas) ----------
function fixesSheet() {
  const off = C.live(R,'fix').filter(x => x.end), l = C.fixes(R).map(x => ({x, f:C.fixNext(R,x)})).sort((a,b) => a.f < b.f ? -1 : 1), ideas = C.fixIdeas(R);
  open('Fijos', `${l.length ? '' : `<p class="mute">Anota una vez lo que se repite. Cuando toque, aparece en Inicio para que lo confirmes.</p>`}${[['gasto','Gastos'],['ingreso','Ingresos']].map(([t,h]) => { const k = l.filter(e => e.x.t === t); return k.length ? `<div><div class="ln"><b>${h}</b><small>${M(C.sum(k, e => C.fixMonthly(R,e.x)))} al mes</small></div>${k.map(({x,f}) => `<button type="button" class="row" data-a="fijo" data-id="${esc(x.id)}"><span class="ic ${t}">${fixIco(x)}</span><span class="g"><b>${esc(x.n)}</b><small>${cadaT(x.cada)} · próximo ${C.dName(f)}${f.slice(0,4) !== C.ymd().slice(0,4) ? ' ' + f.slice(0,4) : ''}</small>${pausedTag(x)}</span><span class="amt ${t}">${fixMoney(x)}</span></button>`).join('')}</div>` : ''; }).join('')}${off.length ? `<div><div class="ln"><b>Cancelados</b></div>${off.map(x => `<button type="button" class="row off" data-a="fijo" data-id="${esc(x.id)}"><span class="ic">${fixIco(x)}</span><span class="g"><b>${esc(x.n)}</b><small>Desde ${mLong(C.ym(x.end))}</small></span><span class="amt">${fixMoney(x)}</span></button>`).join('')}</div>` : ''}${ideas.length ? `<div>${ideaList(ideas)}</div>` : ''}${btn('fijo',ico('plus')+'Agregar un fijo','dark full')}`);
}
const mLong = m => C.mName(m).split(' ')[0].toLowerCase() + (m.slice(0,4) !== C.ymd().slice(0,4) ? ' ' + m.slice(0,4) : '');
const pausedTag = x => { const l = [...new Set(C.fixPaused(R,x).map(o => mLong(C.ym(o.id.slice(-10)))))]; return l.length ? `<small class="tag">En pausa en ${l.join(' y ')}</small>` : ''; };
// Pausar = solo ese mes. Cancelar = de ese mes en adelante. Lo confirmado no se toca.
function fixStop(x, f) {
  const k = `data-id="${esc(x.id)}" data-f="${f}"`, m = mLong(C.ym(f));
  if (x.end) return `<div class="note2"><span>Cancelado desde ${mLong(C.ym(x.end))}</span>${btn('fijovuelve','Reactivar','sm dark',k)}</div>`;
  const paused = C.fixPaused(R,x).length;
  return `${paused ? `<div class="note2"><span>${pausedTag(x)}</span>${btn('fijoseguir','Quitar pausa','sm',k)}</div>` : ''}<div class="ways stop">${btn('fijopausa',`${ico('pause')}<span>Pausar<small>Solo ${m}</small></span>`,'',k)}${btn('fijocancela',`${ico('x')}<span>Cancelar fijo<small>Desde ${m}</small></span>`,'',k)}</div>`;
}
function fixSheet(x, p, from) {
  const st = S(), next = x ? C.fixNext(R,x) : p?.f ? C.nextDate(p.f,'1') : from ? C.nextDate(from.f,'1') : C.ymd(), two = x ? x.two : from ? from.o : p?.two; moreCats = false; RX = null;
  draft = {t:x?.t || from?.t || p?.t || 'gasto', c:x?.c || from?.c || '', picked:!!(x || from)};
  const past = x ? C.live(R,'tx').filter(t => t.id.startsWith(x.id + ':')).sort(byDate).slice(0,12) : [];
  open(x ? 'Tu fijo' : 'Nuevo fijo', `${x ? fixStop(x,next) : ''}${p ? p.note : x || from ? '' : way('fix','Subir foto de la factura','Lee el nombre, el monto y la fecha')}
  ${x ? '' : `<div class="seg full">${['gasto','ingreso'].map(t => `<button type="button" data-a="tipo" data-t="${t}" aria-pressed="${draft.t === t}">${t === 'gasto' ? 'Gasto' : 'Ingreso'}</button>`).join('')}</div>`}
  ${st.cur2 ? curSeg('t',st.cur2,two ? st.cur2 : x?.mix ? 'mix' : st.cur,true) + `<p class="mute" id="fx-mix" ${x?.mix ? '' : 'hidden'}>Escribe el total en ${esc(curN(st.cur))}. Al confirmarlo anotas cuánto fue en cada moneda.</p>` : ''}<div class="money">${N('t-a', x ? x.a : p ? p.a : from ? (from.o ? from.o.a : from.a) : '', 'aria-label="Monto"')}<span id="t-u">${esc(curN(st.cur2 && two ? st.cur2 : st.cur))}</span></div>
  ${F('t-d',draft.t === 'ingreso' ? '¿De dónde viene?' : '¿En qué?',I('t-d',x?.n || p?.n || from?.d,'maxlength="60" autocomplete="off" placeholder="Alquiler, Netflix, seguro"'))}
  <div class="two">${F('x-c','Se repite',cadaSel('x-c',x?.cada || '1'))}${F('x-n','Próxima fecha',I('x-n',next,'type="date"'))}</div>
  ${cardSel('t-k', x ? x.card : from?.card, draft.t)}<div class="f"><span class="lb">Categoría</span><div class="chips">${chips(draft.t,draft.c)}</div></div>${past.length ? `<details><summary>Historial (${past.length})</summary>${past.map(t => txRow(t)).join('')}</details>` : ''}${foot('Guardar',x?.end ? x.id : '')}`, () => {
    const a = amount('t-a'), n = val('t-d'), f = val('x-n'), cada = val('x-c'); if (!a) return fail('Escribe un monto mayor que cero.'); if (!n) return fail('Ponle un nombre.'); if (!f) return fail('Elige la próxima fecha.');
    const is2 = !!st.cur2 && val('t-m') === st.cur2;
    const it = {id:C.uid(), k:'fix', ...x, t:draft.t, n, a:C.r2(a), c:draft.c || C.guess(n,R,draft.t), cada}; delete it.two; delete it.mix; delete it.card; if (it.t === 'gasto' && val('t-k')) it.card = val('t-k'); if (is2) it.two = 1; else if (val('t-m') === 'mix') it.mix = 1;
    if (!x || f !== next || cada !== x.cada) { it.f = f; it.dia = +f.slice(8,10); }
    if (is2) ensureRate().then(() => { if (!sheet.open) render(); });
    save(it); done(f <= C.ymd() ? 'Guardado. Confírmalo en Inicio.' : `Guardado. Te lo proponemos el ${C.dName(f)}`);
  });
  if (!draft.picked) autoCat();
}
const cadaSel = (id, v, none) => `<select id="${id}">${none ? `<option value="">${none}</option>` : ''}${C.CADA.map(([k,t]) => `<option value="${k}" ${String(v) === k ? 'selected' : ''}>${t}</option>`).join('')}</select>`;
// Convierte una fecha pendiente en movimiento. null si falta la tasa.
function fixTx(x, f, raw = x.a, day = f) {
  const now = C.ymd(), it = {id:`${x.id}:${f}`, k:'tx', t:x.t, d:x.n, c:x.c, f:day > now ? now : day}; if (x.card) it.card = x.card; return setAmt(it, raw, !!x.two) ? it : null;
}
const reopen = l => () => { save(...l.map(it => ({...it, del:1, open:1}))); render(); };
async function fixOk(list) {
  const mx = list.filter(e => e.x.mix); if (mx.length && list.length === 1) return fixAsk(mx[0].x, mx[0].f); // mixto: hay que decir cuánto fue en cada moneda
  list = list.filter(e => !e.x.mix); if (!list.length) return toast('Los mixtos se confirman uno por uno.');
  if (list.some(e => e.x.two)) await ensureRate();
  const l = list.map(e => fixTx(e.x,e.f)); if (l.includes(null)) return toast('Falta la tasa de cambio. Ponla en Ajustes.');
  save(...l); render(); toast(l.length > 1 ? `${l.length} fijos confirmados` : `${l[0].d}: confirmado`, reopen(l));
}
function fixAsk(x, f) {
  const now = C.ymd(), k = `data-id="${esc(x.id)}" data-f="${f}"`;
  open(esc(x.n), `<p class="mute">${cadaT(x.cada)} · ${f > now ? 'toca' : 'tocaba'} el ${C.dName(f)}${f > now ? '. Si ya pasó, puedes confirmarlo desde ahora.' : ''}</p>${moneyIn('y',x.mix ? '' : x.a,null,{two:!!x.two, mix:1, k:x.mix ? 'mix' : '', preset:1})}${x.mix ? `<p class="mute">Lo habitual: ${M(x.a)} en total.</p>` : ''}${F('y-f','Fecha',I('y-f',f > now ? now : f,`type="date" max="${now}"`))}<label class="ck"><input type="checkbox" id="y-s"><span>Usar siempre este monto y moneda</span></label>${foot('Confirmar')}${fixStop(x,f)}<div class="acts">${['semana','quincena'].includes(x.cada) ? btn('fijono','Saltar solo esta vez','',k) : ''}${btn('fijo','Editar fijo','link',`data-id="${esc(x.id)}"`)}</div>`, () => {
    const a = amount('y-a'); if (!a) return fail('Escribe un monto mayor que cero.'); if (!val('y-f')) return fail('Elige una fecha.');
    const it = {id:`${x.id}:${f}`, k:'tx', t:x.t, d:x.n, c:x.c, f:val('y-f')}; if (x.card) it.card = x.card; if (!putMoney(it,a,1)) return false;
    const l = RX.extra ? [it,RX.extra] : [it], y = {...x, a:RX.extra ? C.r2(it.a + RX.extra.a) : C.r2(a)}; delete y.two; delete y.mix; if (RX.extra) y.mix = 1; else if (isTwo()) y.two = 1;
    save(...l, ...(sheet.querySelector('#y-s').checked ? [y] : [])); done(); toast(`${x.n}: confirmado`, reopen(l));
  });
  paintRate();
}
// Historial general: todo lo que ha pasado, por mes
let hk = '', hn = 100;
function histSheet(k = '', n = 100) {
  hk = k; hn = n; const l = C.events(R,k), show = l.slice(0,n); let m = '';
  open('Historial', `<div class="chips">${[['','Todo'],['tx','Gastos e ingresos'],['debt','Deudas'],['goal','Ahorros'],['inv','Inversiones']].map(([v,t]) => `<button type="button" class="chip" data-a="historial" data-k="${v}" aria-pressed="${v === k}">${t}</button>`).join('')}</div>
  <div>${show.map(e => { const h = C.ym(e.f) !== m ? `<h3 class="day">${C.mName(m = C.ym(e.f),1)}</h3>` : '', tx = e.s === 'tx', plus = tx && e.a > 0; return `${h}<${tx ? `button type="button" data-a="tx" data-id="${esc(e.id)}"` : 'div'} class="row"><span class="ic ${plus ? 'ingreso' : ''}">${ico(tx ? e.c : e.s)}</span><span class="g"><b>${esc(e.h)}</b><small>${C.dName(e.f)} · ${esc(e.p)}</small></span><span class="hv"><b class="amt ${plus ? 'ingreso' : ''}">${signed(e)}</b>${diff(e.d)}</span></${tx ? 'button' : 'div'}>`; }).join('') || empty('clock','Todavía no hay historial','Aquí verás todo lo que vayas anotando, mes por mes.','')}</div>${l.length > n ? btn('historial',`Ver más (quedan ${l.length - n})`,'full',`data-k="${k}" data-n="${n+200}"`) : ''}`);
}
function debtCard(d) {
  const s = C.debtDue(R,d), left = C.debtLeft(R,d), rows = C.debtMonths(R,d), all = openDebt === d.id, tot = C.r2(d.total + C.sum(rows, x => x.added)), [k,t] = DS[s.s], next = C.addM(C.ym(C.ymd()),1), now = rows.at(-1);
  return `<section class="card half"><div class="hd"><div><h2>${esc(d.n)}</h2><small class="tag ${k}">${t}</small></div>${btn('deuda','Editar','link',`data-id="${esc(d.id)}"`)}</div>
  <div class="num">${M(Math.max(0,left))}</div>${bar(tot-left,tot)}${d.cuota ? `<p class="mute">Cuota de ${M(d.cuota)}${d.dia ? `, el día ${d.dia}` : ''}</p>` : ''}
  ${now && left > 0 ? `<div class="flow"><div><small>${C.mName(now.m)} empezó en</small><b>${M(now.start,1)}</b></div><div><small>${now.added ? `Pagaste (+${M(now.added,1)} nuevo)` : 'Pagaste'}</small><b>${M(now.paid,1)}</b></div><div class="nx"><small>${C.mName(next)} empieza en</small><b>${M(left,1)}</b></div></div>` : ''}
  <div class="acts">${left > 0 ? btn('pagar','Pagar','dark',`data-id="${esc(d.id)}"`) : ''}${btn('cargo','Sumar compra','',`data-id="${esc(d.id)}"`)}</div>
  ${rows.length ? btn('meses', all ? 'Ocultar historial' : 'Ver historial','link',`data-id="${esc(d.id)}" aria-expanded="${all}"`) : ''}${all ? `<table><thead><tr><th>Mes</th><th>Debías</th><th>Pagaste</th><th>Quedó</th></tr></thead><tbody>${[...rows].reverse().map(x => `<tr><td>${C.mName(x.m).slice(0,3)} ${x.m.slice(2,4)}</td><td>${M(x.start)}${x.added ? `<small>+${M(x.added)} nuevo</small>` : ''}</td><td>${x.paid ? M(x.paid) : '<span class="mute">Sin pago</span>'}</td><td><b>${M(Math.max(0,x.left))}</b></td></tr>`).join('')}</tbody></table>` : ''}${all || !rows.length ? hist(d) : ''}</section>`;
}

const NAV = [['inicio','home','Inicio'],['plan','plan','Plan','Mi mes'],['movimientos','list','Gastos'],['metas','flag','Metas'],['deudas','debt','Deudas'],['ahorros','goal','Ahorros'],['inversiones','inv','Inversiones']];
function render(top) {
  document.documentElement.dataset.look = look(); document.querySelector('meta[name=theme-color]').content = getComputedStyle(document.documentElement).getPropertyValue('--h1').trim();
  const mate = PAIRS.find(p => p.slice(1).some(([v]) => v === view))?.[0][0], n = ([v,i,t,ph]) => `<button type="button" data-a="ir" data-v="${v}" class="${['movimientos','inversiones','metas'].includes(v) ? 'wide-only' : ''} ${mate === v ? 'mate' : ''}" ${view === v ? 'aria-current="page"' : ''}>${ico(i)}<span>${ph ? `<i class="ph">${ph}</i><i class="pc">${t}</i>` : t}</span></button>`;
  app.innerHTML = `<nav aria-label="Secciones"><strong class="logo">ibudget</strong>${NAV.slice(0,4).map(n).join('')}<button type="button" class="fab" data-a="nuevo" aria-label="Agregar">${ico('plus')}<span>Agregar</span></button>${NAV.slice(4).map(n).join('')}<button type="button" class="sync" data-a="sync">${ico('cloud')}<span></span></button></nav>
  <main>${demo ? `<div class="banner"><span><b>Datos de ejemplo</b></span>${btn('empezar','Empezar con los míos','sm dark')}</div>` : Drive.enabled() && !Drive.ready() ? `<div class="banner"><span>Conecta con Drive para traer los últimos cambios.</span>${btn('sync','Sincronizar','sm dark')}</div>` : ''}<div class="grid ${top ? 'enter' : ''}" data-view="${view}">${V[view]()}</div></main>`;
  paintSync(); if (top) scrollTo(0,0);
}
function go(v) { view = V[v] ? v : 'inicio'; history.replaceState(null,'','#'+view); render(true); }

const gbtn = `<button type="button" class="gbtn" data-a="conectar"><svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.500c3.540 0 6.710 1.220 9.210 3.600l6.850-6.850C35.900 2.380 30.470 0 24 0 14.620 0 6.510 5.380 2.560 13.220l7.980 6.190C12.430 13.720 17.740 9.500 24 9.500z"/><path fill="#4285F4" d="M46.980 24.550c0-1.570-.15-3.090-.38-4.550H24v9.020h12.940c-.58 2.960-2.260 5.480-4.780 7.180l7.730 6c4.510-4.180 7.090-10.360 7.090-17.650z"/><path fill="#FBBC05" d="M10.530 28.590c-.48-1.450-.76-2.990-.76-4.590s.27-3.140.76-4.590l-7.980-6.190C.92 16.460 0 20.120 0 24c0 3.880.92 7.540 2.560 10.780l7.970-6.190z"/><path fill="#34A853" d="M24 48c6.480 0 11.930-2.130 15.890-5.810l-7.730-6c-2.150 1.450-4.920 2.300-8.160 2.300-6.260 0-11.570-4.220-13.470-9.910l-7.980 6.190C6.510 42.620 14.620 48 24 48z"/></svg>Continuar con Google</button>`;
const TWOH = 'Si usas dólares y bolívares, deja USD: los bolívares ya vienen incluidos.';
// Persona nueva que entró con Google: solo falta la moneda y, si quiere, su ingreso.
function firstSheet() {
  const name = (Drive.info().name || '').split(' ')[0];
  open(name ? `¡Hola, ${esc(name)}!` : '¡Hola!', `<p class="mute">Tu Google Drive quedó conectado. Un dato más y empezamos.</p>${F('f-c','Moneda principal',curSel('f-c','USD'),TWOH)}${foot('Empezar')}`, () => {
    begin(name, val('f-c')); done(); });
}
function welcome() {
  app.innerHTML = `<div class="hello"><div class="art" aria-hidden="true"><div class="c1"><small>Disponible</small><b>$602.36</b></div><div class="c2"></div><div class="c3">${ico('check')} Cuota pagada</div></div><div class="in"><h1>Tu dinero, claro y en un solo lugar</h1><p>Gastos, deudas, ahorros e inversiones. Gratis y sin crear una cuenta: tus datos se quedan contigo.</p>${Drive.available ? `${gbtn}<p class="fine">Tus datos se guardan en tu propio Drive y los ves en todos tus aparatos.</p><div class="or">o sin cuenta</div>` : ''}<form id="hola"><label for="h-n">¿Cómo te llamas?</label><input id="h-n" autocomplete="given-name" maxlength="30"><label for="h-c">Moneda principal</label>${curSel('h-c','USD')}<p class="fine">${TWOH}</p><button class="b dark full">Empezar</button>${btn('demo','Ver primero con datos de ejemplo','link full')}${btn('restaurar','Abrir una copia guardada','link full')}</form><p class="fine"><a href="privacidad.html">Privacidad</a></p></div></div>`;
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
  sheet.innerHTML = `<form method="dialog"><header><h2>${title}</h2><button type="button" class="round" data-a="cerrar" aria-label="Cerrar">${ico('x')}</button></header><div class="body">${body}</div></form>`;
  if (!sheet.open) sheet.showModal(); sheet.scrollTop = 0;
}
const close = () => { if (sheet.open) sheet.close(); };
const foot = (t, del) => `<p class="err" role="alert"></p><button class="b dark full">${t}</button>${del ? btn('borrar','Borrar','link bad full',`data-id="${esc(del)}"`) : ''}`;
const fail = t => { sheet.querySelector('.err').textContent = t; return false; };
const amount = (id, zero) => { const n = C.num(val(id)); return n > 0 || zero && (n === 0 || val(id) === '') ? n || 0 : NaN; };
const done = t => { close(); render(); if (t) toast(t); };

function topCats(sel) {
  const all = Object.keys(C.CATS), n = {}; for (const x of C.live(R,'tx')) if (x.t === 'gasto') n[x.c] = (n[x.c]||0) + 1;
  const l = [...all].sort((a,b) => (n[b]||0) - (n[a]||0)).slice(0,6); if (sel && !l.includes(sel)) l[5] = sel; return l;
}
const chips = (t, sel) => (t === 'paso' ? Object.keys(C.PASO) : t === 'ingreso' ? C.INCATS : moreCats ? Object.keys(C.CATS) : topCats(sel)).map(c => `<button type="button" class="chip" data-a="cat" data-c="${c}" aria-pressed="${c === sel}">${t !== 'gasto' ? '' : ico(c)}${c}</button>`).join('') + (t !== 'gasto' || moreCats ? '' : '<button type="button" class="chip more" data-a="mascats">Ver todas</button>');
let draft = {};
// Con tarjetas anotadas, cada gasto dice con qué se pagó; la última elección queda puesta
const cardSel = (id, v, t = 'gasto', l = 'Pagado con') => { const c = C.cards(R); return c.length ? `<div class="f" id="${id}-f" ${t === 'gasto' ? '' : 'style="display:none"'}><label for="${id}">${l}</label><select id="${id}"><option value="">Cuenta o efectivo</option>${c.map(d => `<option value="${esc(d.id)}" ${d.id === v ? 'selected' : ''}>${esc(d.n)}</option>`).join('')}</select></div>` : ''; };
const lastCard = () => C.live(R,'tx').filter(x => x.t === 'gasto').sort((a,b) => b.u - a.u)[0]?.card || '';
const QN = {gasto:'¿En qué?', ingreso:'¿De dónde viene?', paso:'¿Con quién o por qué?'};
function txSheet(x, t0) {
  moreCats = false; draft = x ? {...x, picked:true} : {t:t0 || 'gasto', c:'', f:cur === C.ym(C.ymd()) ? C.ymd() : `${cur}-${C.daysIn(cur)}`};
  open(x ? 'Editar movimiento' : t0 ? 'Agregar ingreso' : 'Agregar', `${x ? '' : `<div class="ways">${btn('foto',ico('cam')+`<span>Subir foto<small>${t0 === 'ingreso' ? 'Recibo o depósito' : 'Factura o captura'}</small></span>`)}${btn('varios',ico('text')+`<span>Escribir varios<small>${t0 === 'ingreso' ? 'sueldo 900, venta 40' : 'café 5, uber 12'}</small></span>`)}</div>`}
  <div class="seg full">${[['gasto','Gasto'],['ingreso','Ingreso'],['paso','Se compensa']].map(([t,n]) => `<button type="button" data-a="tipo" data-t="${t}" aria-pressed="${draft.t === t}">${n}</button>`).join('')}</div><p class="mute" id="t-h" ${draft.t === 'paso' ? '' : 'hidden'}>Dinero que te devolvieron, que pagaste por alguien o que cambió de cuenta. No cuenta como ingreso ni gasto.</p>
  ${moneyIn('t', x ? (x.o ? x.o.a : x.a) : '', x?.o && {...x.o, id:x.id}, {two:x ? !!x.o : lastTwo(), mix:!x})}
  ${F('t-d',QN[draft.t],I('t-d',x?.d,'maxlength="60" autocomplete="off"'))}
  <div class="f"><span class="lb" id="t-l">${draft.t === 'paso' ? '¿Qué pasó?' : 'Categoría'}</span><div class="chips">${chips(draft.t,draft.c)}</div></div>
  ${cardSel('t-k', x ? x.card : lastCard(), draft.t)}${F('t-f','Fecha',I('t-f',draft.f,`type="date" max="${C.ymd()}"`))}${x && (x.k === 'paso' || x.id.includes(':') || C.live(R,'fix').some(y => y.t === x.t && C.norm(y.n) === C.norm(x.d))) ? '' : F('t-r','¿Se repite?',cadaSel('t-r','','No, solo esta vez'))}${foot('Guardar',x?.id)}`, () => {
    const raw = amount('t-a'); if (!raw) return fail('Escribe un monto mayor que cero.');
    if (!val('t-f')) return fail('Elige una fecha.');
    const ps = draft.t === 'paso'; if (ps && !draft.c) return fail('Elige qué pasó.');
    const c = draft.c || C.guess(val('t-d'),R,draft.t), it = {id:x?.id || C.uid(), k:ps ? 'paso' : 'tx', t:draft.t, d:val('t-d') || c, c, f:val('t-f')};
    const two = isTwo(), mix = isMix(); if (x?.s) it.s = x.s; if (x?.sp) it.sp = x.sp; if (it.t === 'gasto' && val('t-k')) it.card = val('t-k');
    if (!putMoney(it, raw, !x)) return false;
    const cada = ps ? '' : val('t-r'), fx = cada && {id:C.uid(), k:'fix', t:it.t, n:it.d, a:mix ? C.r2(it.a + RX.extra.a) : C.r2(raw), c, cada, dia:+it.f.slice(8,10), f:C.nextDate(it.f,cada), ...(two ? {two:1} : mix ? {mix:1} : {}), ...(it.card ? {card:it.card} : {})};
    save(it, ...(RX.extra ? [RX.extra] : []), ...(fx ? [fx] : [])); if (C.ym(it.f) !== cur && !x) cur = C.ym(it.f); done(fx ? `Guardado. El próximo te lo proponemos el ${C.dName(fx.f)}` : 'Guardado');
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
  open('Escribir varios', `${F('v-t','Uno por línea o separados por coma','<textarea id="v-t" rows="6" placeholder="café 5, uber 12.30 ayer&#10;mercado 84&#10;sueldo 500 y 20000 bs"></textarea>','También puedes dictarlos con el micrófono de tu teclado.')}${foot('Revisar')}`, () => {
    const l = C.parseText(val('v-t'),R); if (!l.length) return fail('No encontré montos. Prueba algo como “café 5, uber 12”.'); review(l);
  });
}
// Cuando no hay pista de la categoría, se pregunta antes de revisar. La respuesta queda aprendida por el nombre.
let qs = null;
async function review(l, note = '', many) {
  if (l.some(x => x.two)) await ensureRate();
  const seen = new Set(); C.findDups(R,l).forEach((d,i) => {
    const x = l[i], k = [x.t,x.a,x.f,C.norm(x.d)].join('|'); x.dup = d;
    if (x.photo && !x.to && x.clase === 'pago_tarjeta' && C.cards(R).length === 1) { x.to = x.t === 'gasto' ? 'move|' + C.cards(R)[0].id : 'paso|Entre mis cuentas'; x.sure = true; } // desde el banco baja la deuda; desde la tarjeta es el mismo pago
    if (x.photo && !x.to) { // transferencias: usa lo que ya respondió para ese nombre, o pregunta
      const p = x.clase ? ['persona','cuenta_propia'].includes(x.clase) : C.looksPerson(x) || x.t === 'ingreso' && !/sueldo|salario|nomina|quincena|venta/i.test(x.d), kn = (p || x.clase === 'pago_tarjeta' || x.clase === 'devolucion') && C.known(R,x);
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
  open(qs.all > 1 ? `¿Es el mismo? ${qs.all - qs.dups.length + 1} de ${qs.all}` : '¿Es el mismo?', `<p class="mute">Encontré algo muy parecido que ya registraste.</p><div class="same">${card('En la foto', x.d, x.nof ? 'Sin fecha' : C.dName(x.f))}${card('Ya registrado', x.dup.label, C.dName(x.dup.f))}</div>${btn('dupsi','Sí, no lo guardes otra vez','dark full')}${btn('dupno','No, es otro','full')}`);
}
// Entró y salió el mismo monto en pocos días
function pairAsk() {
  const p = qs.pairs[0]; if (!p) return askCats(); const [x,y] = p.map(i => qs.l[i]), mon = z => esc(C.money(z.a, z.two ? S().cur2 : S().cur));
  open('¿Se compensan?', `<p class="mute">Entró y salió el mismo monto en pocos días.</p><div class="same">${[['Entró',x],['Salió',y]].map(([h,z]) => `<div><small>${h}</small><b>${esc(z.d)}</b><span>${mon(z)}</span><small>${C.dName(z.f)}</small></div>`).join('')}</div>${btn('parsi','Sí, uno compensa al otro','dark full')}${btn('parno','No, son cosas distintas','full')}<p class="mute">Si se compensan, quedan anotados sin sumar como ingreso ni gasto.</p>`);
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
const ownAcc = () => [...C.live(R,'inv'), ...C.live(R,'goal'), ...C.live(R,'debt')];
function whoAsk(x, n) {
  const inn = x.t === 'ingreso', cur = x.two ? S().cur2 : S().cur, g = qs.l.filter(y => wkey(y) === wkey(x) && !y.dup && y.twice !== 2), c = (v, t, i) => `<button type="button" class="chip" data-a="que" data-c="${esc(v)}">${i ? ico(i) : ''}${esc(t)}</button>`, sec = (h, b) => b ? `<div class="f"><span class="lb">${h}</span><div class="chips">${b}</div></div>` : '';
  open(n > 1 ? `Pregunta ${qs.i+1} de ${n}` : 'Una pregunta', `<div class="q"><span class="ic">${ico('ask')}</span><p>${inn ? '¿Qué fue este dinero que recibiste?' : '¿Qué fue este dinero que enviaste?'}</p><h3>${esc(x.d)}</h3><b>${esc(C.money(C.sum(g, y => y.a), cur))}</b> <small>${g.length > 1 ? `${g.length} movimientos: ${g.slice(0,6).map(y => esc(C.money(y.a,cur))).join(', ')}${g.length > 6 ? '…' : ''}` : C.dName(x.f)}</small></div>
  ${inn ? sec('Es ingreso mío', C.INCATS.map(k => c('ingreso|'+k,k)).join('')) + sec('No es ingreso', ['Me devolvieron','Era para otra persona','Entre mis cuentas'].map(k => c('paso|'+k,k)).join('')) : sec('Es gasto mío', Object.keys(C.CATS).map(k => c('gasto|'+k,k,k)).join('')) + sec('No es gasto', ['Pagué por alguien','Entre mis cuentas'].map(k => c('paso|'+k,k)).join('')) + sec('Lo pasé a', ownAcc().map(a => c('move|'+a.id,a.n,a.k)).join(''))}
  ${g.length > 1 ? btn('sueltos','No todos fueron lo mismo','full') : btn('partir','Una parte fue una cosa y otra parte otra','full')}${btn('que','No sé, déjalo en Otros','link full',`data-c="${inn ? 'ingreso|Otros ingresos' : 'gasto|Otros'}"`)}`);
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
  const x = qs.todo[qs.i], inn = x.t === 'ingreso', opts = [...(inn ? C.INCATS : Object.keys(C.CATS)).map(k => [`${x.t}|${k}`,k]), ...(inn ? ['Me devolvieron','Era para otra persona'] : ['Pagué por alguien']).map(k => ['paso|'+k,k])], sel = (id, d) => `<select id="${id}">${opts.map(([v,t]) => `<option value="${esc(v)}" ${v === d ? 'selected' : ''}>${t}</option>`).join('')}</select>`, cur = x.two ? S().cur2 : S().cur;
  open('Dividir en dos', `<p class="mute">${esc(x.d)}: ${esc(C.money(x.a,cur))}</p>${F('q-a',`Una parte (${esc(curN(cur))})`,N('q-a'))}${F('q-1','Fue',sel('q-1',inn ? 'paso|Me devolvieron' : 'paso|Pagué por alguien'))}${F('q-2','El resto fue',sel('q-2',inn ? 'ingreso|Regalos' : 'gasto|Otros'))}${foot('Listo')}`, () => {
    const a = amount('q-a'); if (!a || a >= x.a) return fail(`Escribe un monto menor que ${C.money(x.a,cur)}.`);
    const y = {...x, a:C.r2(x.a - a), to:val('q-2'), sure:true, sp:{a:x.a, i:1}}; Object.assign(x, {sp:{a:x.a, i:0}, a:C.r2(a), to:val('q-1'), sure:true}); qs.l.splice(qs.l.indexOf(x)+1,0,y); nextQ();
  });
}
const nextQ = () => { if (++qs.i < qs.todo.length) question(); else { const {l, note} = qs; qs = null; list(l, note); } };
function question() {
  const x = qs.todo[qs.i], n = qs.todo.length; if (x.who) return whoAsk(x,n); const all = x.t === 'ingreso' ? C.INCATS : Object.keys(C.CATS), top = x.opts || [], c = k => `<button type="button" class="chip" data-a="resp" data-c="${k}">${x.t === 'ingreso' ? '' : ico(k)}${k}</button>`;
  open(n > 1 ? `Pregunta ${qs.i+1} de ${n}` : 'Una pregunta', `<div class="q"><span class="ic">${ico('ask')}</span><p>¿En qué categoría va?</p><h3>${esc(x.d)}</h3><b>${esc(C.money(x.a, x.two ? S().cur2 : S().cur))}</b> <small>${C.dName(x.f)}</small></div>
  ${top.length ? `<div class="f"><span class="lb">Puede ser</span><div class="chips big">${top.map(c).join('')}</div></div><div class="f"><span class="lb">Otra</span><div class="chips">${all.filter(k => !top.includes(k) && k !== 'Otros').map(c).join('')}</div></div>` : `<div class="chips">${all.filter(k => k !== 'Otros').map(c).join('')}</div>`}
  ${btn('resp','No sé, déjalo en Otros','link full',`data-c="${x.t === 'ingreso' ? 'Otros ingresos' : 'Otros'}"`)}`);
}
function answer(c) {
  if (!qs) return; const x = qs.todo[qs.i], k = C.norm(x.d);
  for (const y of qs.l) if (y.t === x.t && C.norm(y.d) === k) { y.c = c; y.sure = true; }
  nextQ();
}
let rev = [];
function list(l, note = '', force) {
  rev = l.map(x => ({...x, on:!x.dup && x.twice !== 2})).sort((a,b) => b.on - a.on); // lo repetido queda al final, sin marcar
  const st = S(), out = rev.filter(x => !x.on).length;
  if (out === rev.length && !force) { qs = {l, note}; return open('Ya estaba registrado', `<div class="empty">${ico('check')}<h3>${out > 1 ? `Los ${out} movimientos de la foto ya estaban` : 'Este movimiento ya estaba'}</h3><p>No guardé nada para que no salga dos veces.</p><div class="acts">${btn('cerrar','Entendido','dark')}${btn('dupver','Revisar')}</div></div>`); }
  if (out) note += `<p class="okn">${ico('check')}<span>${out > 1 ? `${out} ya estaban registrados y no se guardarán otra vez.` : '1 ya estaba registrado y no se guardará otra vez.'}</span></p>`;
  if (rev.some(x => x.two)) note += `<p class="mute">Los montos en ${esc(curN(st.cur2))} se pasan a ${st.cur} con la tasa ${st.src === 'mano' || !autoRate() ? 'que escribiste' : SRC[st.src]} de cada fecha.</p>`;
  const cs = C.cards(R), stm = cs.length === 1 && rev.some(x => x.clase === 'pago_tarjeta' && x.t === 'ingreso') ? cs[0].id : ''; // la foto es del estado de esa tarjeta
  open('Revisa antes de guardar', `${note}${rev.some(x => x.on && x.t === 'gasto' && !x.to) ? cardSel('r-k', stm, 'gasto', 'Estas compras se pagaron con') : ''}<div id="rev">${rev.map((x,i) => `<fieldset><label class="ck"><input type="checkbox" id="r${i}-on" ${x.on ? 'checked' : ''}><span>${x.on ? 'Incluir' : `${esc(x.d)} · ${esc(C.money(x.a, x.two ? st.cur2 : st.cur))}`}</span></label>${x.dup ? `<small class="tag warn">Ya registrado: ${esc(x.dup.label)}, ${C.dName(x.dup.f)}</small>` : x.twice ? '<small class="tag warn">Sale dos veces en lo que subiste</small>' : ''}${x.sure === false && x.on ? '<small class="tag warn">Revisa la categoría</small>' : ''}${x.odd ? `<small class="tag warn">Está en ${esc(x.odd)}: revisa el monto</small>` : ''}
    <div class="two">${I(`r${i}-d`,x.d,'aria-label="Descripción" maxlength="60"')}${N(`r${i}-a`,x.a,'aria-label="Monto"')}</div>
    <div class="three"><select id="r${i}-c" aria-label="Categoría">${[['Gasto',Object.keys(C.CATS).map(c => ['gasto|'+c,c])],['Ingreso',C.INCATS.map(c => ['ingreso|'+c,c])],['Se compensa',Object.keys(C.PASO).map(c => ['paso|'+c,c])],['Lo pasé a',ownAcc().map(a => ['move|'+a.id,a.n])]].filter(([,l]) => l.length).map(([h,l]) => `<optgroup label="${h}">${l.map(([v,n]) => `<option value="${esc(v)}" ${v === (x.to || `${x.t}|${x.c}`) ? 'selected' : ''}>${esc(n)}</option>`).join('')}</optgroup>`).join('')}</select>${I(`r${i}-f`,x.f,`type="date" aria-label="Fecha" max="${C.ymd()}"`)}${st.cur2 ? `<select id="r${i}-m" aria-label="Moneda"><option value="${st.cur}">${curN(st.cur)}</option><option value="${st.cur2}" ${x.two ? 'selected' : ''}>${curN(st.cur2)}</option></select>` : ''}</div></fieldset>`).join('')}</div>${foot('Guardar')}`, () => {
    const items = [];
    for (const i of rev.keys()) {
      if (!sheet.querySelector(`#r${i}-on`).checked) continue;
      const a = amount(`r${i}-a`), [t,c] = val(`r${i}-c`).split('|'); if (!a || !val(`r${i}-f`)) return fail(`Revisa el monto y la fecha de “${val(`r${i}-d`)}”.`);
      const mv = t === 'move' && R[c], it = {id:C.uid(), k:mv ? 'move' : t === 'paso' ? 'paso' : 'tx', t, d:val(`r${i}-d`) || c, c, f:val(`r${i}-f`)}; if (rev[i].sp && Math.abs(a - rev[i].a) < .01) it.sp = rev[i].two ? {...rev[i].sp, o:rev[i].sp.a} : rev[i].sp; if (rev[i].d && C.norm(rev[i].d) !== C.norm(it.d)) it.s = rev[i].d; // nombre de la foto, para reconocerlo si vuelve a salir
      if (!setAmt(it, a, !!st.cur2 && val(`r${i}-m`) === st.cur2)) return fail(`No encontré la tasa del ${C.dName(it.f)}. Escríbela en Ajustes, en “Tasa a mano”.`);
      if (it.k === 'tx' && t === 'gasto' && val('r-k')) it.card = val('r-k');
      if (it.sp?.o) it.sp = {...it.sp, a:C.r2(it.sp.o / it.o.r)};
      if (mv) { Object.assign(it, {rk:mv.k, ref:mv.id, t:Date.now(), s:it.s || it.d}); delete it.d; delete it.c; if (rev[i].t === 'ingreso') it.a = -it.a; }
      items.push(it);
    }
    if (!items.length) return fail('Marca al menos uno.');
    save(...items); done(items.length === 1 ? 'Guardado' : `${items.length} movimientos guardados`);
  });
}
// Muestra "Leyendo", corre la lectura y, si falla, explica por qué. Si la persona cerró, no hace nada.
async function reading(fn, retry) {
  open('Leyendo', `<div class="empty"><div class="spin"></div><p id="say" role="status">Abriendo…</p></div>`);
  const mine = sheet.firstChild, still = () => sheet.open && sheet.firstChild === mine;
  try { const next = await fn(t => { if (still()) $('#say').textContent = t; }); if (still()) next(); }
  catch (e) { if (still()) open('No se pudo leer', `<div class="empty">${ico('cam')}<p>${esc(e.message === 'Failed to fetch' || e.message === 'Load failed' ? 'No hay conexión a internet.' : e.message || 'Algo falló al leer la foto.')}</p><div class="acts">${retry}</div></div>`); }
}
const NOAI = '<p class="mute">Leído sin IA, así que revisa bien los montos. En Ajustes puedes activar la IA gratis.</p>';
const photos = (files, t) => reading(async say => {
  const l = await AI.readPhotos(files, R, say);
  if (!l.length) throw new Error('No encontré montos en la foto. Prueba con más luz o más de cerca.');
  // Si estaba anotando un ingreso, la foto es de un ingreso
  if (t === 'ingreso' && (l.length === 1 || !AI.getKey())) for (const x of l) if (x.t !== t) Object.assign(x, {t, opts:[]}, C.classify(x.d,R,t));
  for (const x of l) x.photo = !!x.clase || l.length > 1;
  if (l.some(x => x.two)) await ensureRate();
  return () => review(l, AI.getKey() ? '' : NOAI, files.length > 1);
}, btn('foto','Probar otra foto','dark') + btn('nuevo','Agregar a mano','',t === 'ingreso' ? 'data-t="ingreso"' : ''));
// Pasa lo leído a la moneda principal y arma la nota que se ve arriba del formulario
function toCur(x, keys, raw) {
  const st = S(), out = {...x}, g = x.two && dayRate(x.f || C.ymd()); let note = AI.getKey() ? '<p class="mute">Leído de tu foto. Revísalo antes de guardar.</p>' : NOAI;
  if (raw && x.two) return {...out, note, via:'foto'};
  if (g) { for (const k of keys) out[k] = C.r2((x[k]||0)/g.r); note += `<p class="mute">En la foto dice ${esc(C.money(x.a,st.cur2))}. Lo pasé a ${st.cur} a ${B2(g.r)}${SRC[g.s] !== 'Otra' ? ` (${SRC[g.s]})` : ''}.</p>`; }
  else if (x.two || x.odd) { const c = x.odd || st.cur2; for (const k of keys) out[k] = ''; note += `<p class="tag warn">En la foto dice ${esc(C.money(x.a,c))} (${esc(c)}). Escribe cuánto es en ${st.cur}.</p>`; }
  return {...out, note, via:'foto'};
}
// Foto para llenar un formulario: pick = {kind:'inv'|'debt'|'goal'|'move', ref, s, typed}. Lo que ya estaba escrito no se pierde.
let pick = null, again = null;
const manual = p => p.kind === 'inv' ? (p.ref ? btn('valor','Escribir valor','',`data-id="${esc(p.ref)}"`) : btn('inv','Agregar a mano')) : p.kind === 'move' ? btn(p.s === 'pago' ? 'pagar' : p.s === 'cargo' ? 'cargo' : 'mover','Escribir a mano','',`data-id="${esc(p.ref)}" data-s="${esc(p.s)}"`) : btn({debt:'deuda',goal:'meta',fix:'fijo'}[p.kind],'Agregar a mano');
const formPhoto = (files, p) => reading(async say => {
  const x = p.kind === 'inv' ? await AI.readBalance(files, R, TYPES, say) : await AI.readForm(p.kind === 'fix' ? 'move' : p.kind, files, R, say);
  if (!x) throw new Error('No encontré el monto en la foto. Prueba con una captura donde se vea el total.');
  if (x.two) await ensureRate();
  const usd = toCur(x, ['a','base','cuota']), out = p.kind === 'move' || p.kind === 'fix' ? toCur(x, ['a'], 1) : usd, name = p.typed['i-n'] || x.n, same = p.kind === 'inv' && (R[p.ref] || name && C.live(R,'inv').find(i => C.norm(i.n) === C.norm(name)));
  const show = () => {
    if (p.kind === 'fix') fixSheet(null, {...out, t:p.t}); else if (p.kind === 'debt') debtSheet(null, out); else if (p.kind === 'goal') goalSheet(null, out); else if (p.kind === 'move') moveSheet(p.ref, p.s, out); else same ? valueSheet(same, out) : invSheet(null, out);
    if (p.typed['t-m'] && !x.two) setCur('t',p.typed['t-m']);
    for (const [id,v] of Object.entries(p.typed)) { if (/^[tmy]-m$/.test(id)) continue; const el = sheet.querySelector('#'+id); if (el && v && (!el.value || /^([digm]-n|i-b|t-d|x-c)$/.test(id))) el.value = v; }
  };
  const was = C.dupForm(R, p.kind, {...usd, n:p.typed['d-n'] || p.typed['g-n'] || p.typed['t-d'] || out.n}, {ref:same?.id || p.ref, s:p.s, t:p.t});
  return was ? () => { again = show; open('Ya lo tienes registrado', `<div class="empty">${ico('check')}<h3>${esc(was)}</h3><p>No guardé nada para que no salga dos veces.</p></div>${btn('cerrar','Entendido','dark full')}${btn('dupotro','Es otro, quiero guardarlo','full')}`); } : show;
}, btn('fotoform','Probar otra foto','dark',`data-k="${p.kind}" data-id="${esc(p.ref)}" data-s="${esc(p.s)}"`) + manual(p));
const way = (kind, t, small, ref = '', s = '') => `<div class="ways one">${btn('fotoform',ico('cam')+`<span>${t}<small>${small}</small></span>`,'',`data-k="${kind}" data-id="${esc(ref)}" data-s="${s}"`)}</div><div class="or">o a mano</div>`;
function debtSheet(d, p) {
  open(d ? 'Editar deuda' : 'Nueva deuda', `${p ? p.note : d ? '' : way('debt','Subir foto del estado de cuenta','Lee cuánto debes, la cuota y la fecha')}${F('d-n','¿A quién o qué le debes?',I('d-n',d?.n || p?.n,'maxlength="40" placeholder="Tarjeta, préstamo, mamá"'))}${F('d-t',d ? 'Cuánto debías al empezar' : 'Cuánto debes hoy',N('d-t',d?.total || p?.a))}<div class="two">${F('d-c','Cuota al mes',N('d-c',d?.cuota || p?.cuota || ''),'Opcional')}${F('d-d','Día de pago',I('d-d',d?.dia || p?.dia || '','inputmode="numeric" placeholder="15"'),'Opcional')}</div>${`<label class="ck"><input type="checkbox" id="d-k" ${d?.card ? 'checked' : ''}><span>Es una tarjeta de crédito<small>Tus compras van en Gastos y suben esta deuda. Pagarla no se resta otra vez de lo disponible.</small></span></label>`}${F('d-i','Interés al año (%)',N('d-i',d?.tasa || p?.tasa || ''),'Opcional. Sirve para saber cuál te sale más cara; no se suma solo al saldo.')}${foot('Guardar',d?.id)}`, () => {
    const total = amount('d-t'), dia = val('d-d') ? parseInt(val('d-d')) : 0, cuota = amount('d-c',1), tasa = amount('d-i',1);
    if (!val('d-n')) return fail('Ponle un nombre.'); if (!total) return fail('Escribe cuánto debes.'); if (isNaN(cuota) || isNaN(tasa)) return fail('Revisa la cuota y el interés.'); if (dia !== 0 && !(dia >= 1 && dia <= 31)) return fail('El día va del 1 al 31.');
    const it = {id:C.uid(), k:'debt', f:C.ymd(), ...d, n:val('d-n'), total:C.r2(total), cuota, dia, tasa}; if ($('#d-k').checked) it.card = 1; else delete it.card;
    save(it); done('Guardado');
  });
}
function moveSheet(ref, kind, p, amt) {
  const o = R[ref]; if (!o) return; const rk = o.k, s = rk === 'debt' ? C.debtDue(R,o) : null;
  const max = kind === 'pago' ? s.left : kind === '-1' ? (rk === 'goal' ? C.goalHas(R,o) : C.invVal(R,o)) : Infinity;
  const T = {pago:'Registrar pago',cargo:'Sumar a la deuda','1':rk === 'goal' ? 'Apartar dinero' : 'Aportar','-1':rk === 'goal' ? 'Sacar dinero' : 'Retirar'}[kind];
  const h = {pago:o.card ? `Debes ${M(max)}. Tus compras ya cuentan como gastos, así que este pago no se resta otra vez.` : `Debes ${M(max)}. Lo que pagues se resta del mes que viene.`,cargo:o.card ? 'Intereses u otros cargos. Si es una compra, anótala en Gastos y elige esta tarjeta.' : 'Una compra nueva u otro cargo que aumenta lo que debes.','1':'Se resta de lo que tienes disponible este mes.','-1':`Tienes ${M(max)}. Vuelve a tu disponible del mes.`}[kind];
  open(T, `<p class="mute"><b>${esc(o.n)}</b><br>${h}</p>${p ? p.note : way('move',kind === 'cargo' ? 'Subir foto de la compra' : 'Subir foto del comprobante','Lee el monto y la fecha',ref,kind)}${moneyIn('m', p ? p.a : amt ? Math.min(amt,max) : kind === 'pago' && s.need ? s.need : '', null, {two:!!p?.two})}${F('m-f','Fecha',I('m-f',p?.f || C.ymd(),`type="date" max="${C.ymd()}"`))}${foot('Guardar')}`, () => {
    const raw = amount('m-a'); if (!raw) return fail('Escribe un monto mayor que cero.'); if (!val('m-f')) return fail('Elige una fecha.');
    const it = {id:C.uid(), k:'move', rk, ref, f:val('m-f'), t:Date.now()}; if (!putMoney(it,raw,1)) return false;
    if (it.a > max + .001) { if (it.a > max + .05 || !it.o) return fail(`El máximo es ${C.money(max,S().cur)}.`); it.a = max; } // el redondeo de la tasa puede pasarse por centavos
    if (kind === '-1') it.a = -it.a; if (kind === 'cargo') it.cargo = 1;
    save(it); const left = rk === 'debt' ? C.debtLeft(R,o) : 0; done(kind === 'pago' ? (left <= 0 ? `Terminaste de pagar ${o.n}` : `Pago guardado. Quedan ${C.money(left,S().cur)}`) : 'Guardado');
  });
  paintRate();
}
function goalSheet(g, p) {
  open(g ? 'Editar ahorro' : 'Nuevo ahorro', `${p ? p.note : g ? '' : way('goal','Subir foto de mi cuenta','Lee cuánto tienes ahorrado')}${F('g-n','¿Para qué ahorras?',I('g-n',g?.n || p?.n,'maxlength="40" placeholder="Viaje, emergencias, laptop"'))}<div class="two">${F('g-b','Ya tengo',N('g-b',g?.base || p?.a || ''))}${F('g-m','Quiero llegar a',N('g-m',g?.meta || ''),'Opcional')}</div>${F('g-f','¿Para cuándo?',I('g-f',g?.fin,'type="date"'),'Opcional. Con esto calculamos cuánto apartar al mes.')}${foot('Guardar',g?.id)}`, () => {
    const base = amount('g-b',1), meta = amount('g-m',1); if (!val('g-n')) return fail('Ponle un nombre.'); if (isNaN(base) || isNaN(meta)) return fail('Revisa los montos.');
    save({id:C.uid(), k:'goal', f:C.ymd(), ...g, n:val('g-n'), base, meta, fin:val('g-f')}); done('Guardado');
  });
}
const TYPES = ['Fondo','Acciones','Cripto','Plazo fijo','Bonos','Inmueble','Negocio','Otra'];
// Meta por periodo: mientras se escribe, muestra cuánto sería al mes y si suele alcanzar
const refOpts = (t, sel) => { const l = C.live(R,t).filter(o => t !== 'debt' || C.debtLeft(R,o) > 0 || o.id === sel); return `<option value="">${{goal:'Todos mis ahorros',inv:'Todas mis inversiones',debt:'Todas mis deudas'}[t]}</option>${l.map(o => `<option value="${esc(o.id)}" ${o.id === sel ? 'selected' : ''}>${esc(o.n)}</option>`).join('')}`; };
function targetSheet(x) {
  const m = C.ym(C.ymd()), jan = m.slice(0,4) + '-01', starts = [...new Set([m, C.addM(m,1), jan, ...(x ? [x.m0] : [])])].sort(); draft = {tipo:x?.tipo || 'goal', meses:x?.meses || 12};
  open(x ? 'Editar meta' : 'Nueva meta', `<div class="f"><span class="lb">Quiero</span><div class="seg full">${[['goal','Ahorrar'],['inv','Invertir'],['debt','Pagar deuda']].map(([k,t]) => `<button type="button" data-a="otipo" data-k="${k}" aria-pressed="${draft.tipo === k}">${t}</button>`).join('')}</div></div>
  <div class="money">${N('o-a',x?.a,'aria-label="Monto total de la meta"')}<span>${esc(S().cur)}</span></div>
  <div class="f"><span class="lb">En cuánto tiempo</span><div class="chips dur">${[[1,'1 mes'],[3,'3 meses'],[6,'6 meses'],[12,'1 año']].map(([n,t]) => `<button type="button" class="chip" data-a="oplazo" data-n="${n}" aria-pressed="${draft.meses === n}">${t}</button>`).join('')}</div></div>
  <div class="prev" id="o-prev" aria-live="polite"></div>
  ${F('o-m','Empieza en',`<select id="o-m">${starts.map(s => `<option value="${s}" ${s === (x?.m0 || m) ? 'selected' : ''}>${C.mName(s,1)}</option>`).join('')}</select>`)}${F('o-r','Cuenta lo de',`<select id="o-r">${refOpts(draft.tipo,x?.ref)}</select>`)}
  <label class="ck"><input type="checkbox" id="o-p" ${!x || x.rep ? 'checked' : ''}><span>Empezar de nuevo al terminar</span></label>${foot('Guardar',x?.id)}`, () => {
    const it = targetDraft(x); if (!it) return fail('Escribe un monto mayor que cero.');
    if (!it.rep && C.addM(it.m0,it.meses-1) < m) return fail('Ese plazo ya terminó. Elige un inicio más reciente.');
    save(it); done(); if (view !== 'metas') go('metas'); toast('Meta guardada');
  });
  targetPrev(x);
}
function targetDraft(x) {
  const a = amount('o-a'); if (!a) return null; const it = {id:x?.id || C.uid(), k:'target', ...x, tipo:draft.tipo, meses:draft.meses, a:C.r2(a), m0:val('o-m'), ref:val('o-r')};
  if (sheet.querySelector('#o-p').checked) it.rep = 1; else delete it.rep; if (!it.ref) delete it.ref; return it;
}
function targetPrev() {
  const el = $('#o-prev'); if (!el) return; const it = targetDraft({id:'~'}); if (!it) { el.innerHTML = '<small>Escribe un monto y te digo cuánto sería al mes.</small>'; return; }
  const t = C.targetState(R,it), per = t.quota || t.next || t.base, room = C.usualRoom(R,undefined,it.tipo === 'debt');
  el.innerHTML = `<b>${t.s === 'lograda' ? 'Ya la tienes cumplida' : `${M(per)} al mes`}</b><small>${t.s === 'lograda' ? 'Puedes subir el monto si quieres un reto nuevo.' : `${t.done > 0 ? `Ya llevas ${M(t.done)} en este plazo. ` : ''}${room === null ? 'Cuando tengas un mes completo anotado, te diré si te alcanza.' : per <= room ? `Suele alcanzarte: te quedan unos ${M(room)} libres al mes.` : room > 0 ? `Suelen quedarte ${M(room)} libres al mes. Quizá te convenga más tiempo o un monto menor.` : 'En los últimos meses no te ha sobrado. Puedes empezar con algo pequeño.'}`}</small>`;
}
// Avanzar en una meta: directo si hay una sola cuenta; si no, se elige
function targetPut(x) {
  const t = C.targetState(R,x), kind = x.tipo === 'debt' ? 'pago' : '1', l = C.live(R,x.tipo).filter(o => (!x.ref || o.id === x.ref) && (x.tipo !== 'debt' || C.debtLeft(R,o) > 0));
  if (l.length === 1) return moveSheet(l[0].id, kind, null, t.need);
  if (!l.length) return x.tipo === 'inv' ? invSheet() : x.tipo === 'debt' ? debtSheet() : goalSheet();
  open({goal:'¿A cuál ahorro?',inv:'¿A cuál inversión?',debt:'¿Cuál deuda?'}[x.tipo], `<div>${l.map(o => `<button type="button" class="row" data-a="ponen" data-id="${esc(o.id)}" data-s="${kind}" data-n="${t.need}"><span class="ic">${ico(tIco(x.tipo))}</span><span class="g"><b>${esc(o.n)}</b><small>${x.tipo === 'debt' ? 'Debes ' + M(C.debtLeft(R,o)) : x.tipo === 'inv' ? 'Vale ' + M(C.invVal(R,o)) : 'Tienes ' + M(C.goalHas(R,o))}</small></span>${ico('right')}</button>`).join('')}</div>`);
}
function invSheet(i, p) {
  open(i ? 'Editar inversión' : 'Nueva inversión', `${p?.note || ''}${i || p ? '' : way('inv','Subir foto de mi cuenta','Lee cuánto tienes ahora')}${F('i-n','Nombre',I('i-n',i?.n || p?.n,'maxlength="40" placeholder="Fondo, broker, cripto"'))}${F('i-t','Tipo',`<select id="i-t">${TYPES.map(t => `<option ${t === (i?.tipo || p?.tipo) ? 'selected' : ''}>${t}</option>`).join('')}</select>`)}${i ? '' : F('i-v','Cuánto vale hoy',N('i-v',p?.a))}${F('i-b',i ? 'Cuánto habías puesto al empezar' : 'Cuánto has puesto',N('i-b',i?.base || p?.base || ''),i ? '' : 'Si no lo sabes, déjalo vacío: contamos la ganancia desde hoy.')}${foot('Guardar',i?.id)}`, () => {
    const b0 = amount('i-b',1), v = i || !val('i-v') ? NaN : amount('i-v',1); if (!val('i-n')) return fail('Ponle un nombre.'); if (isNaN(b0) || !i && val('i-v') && isNaN(v)) return fail('Revisa los montos.');
    if (!i && !val('i-v') && !val('i-b')) return fail('Escribe cuánto vale o cuánto has puesto.');
    const base = !i && val('i-b') === '' ? v : b0, it = {id:C.uid(), k:'inv', f:C.ymd(), adj:0, ...i, n:val('i-n'), tipo:val('i-t'), base:C.r2(base)};
    save(it, ...(isNaN(v) ? [] : [{id:C.uid(), k:'val', ref:it.id, a:C.r2(v), f:C.ymd(), t:Date.now(), ...(p ? {via:p.via} : {})}])); done('Guardado');
  });
}
function valueSheet(i, p) {
  const was = C.invVal(R,i), at = C.invLast(R,i);
  open('Actualizar valor', `<p class="mute"><b>${esc(i.n)}</b><br>${at ? `El ${C.dName(at.f)} anotaste ${M(at.a)}.` : `Pusiste ${M(C.invIn(R,i))}.`} Cada actualización queda en el historial.</p>${p ? p.note : way('inv','Subir foto de mi cuenta','Lee cuánto vale ahora',i.id)}<div class="money">${N('x-v',p ? p.a : was,'aria-label="Cuánto vale"')}<span>${esc(S().cur)}</span></div>${F('x-f','Fecha',I('x-f',p?.f || C.ymd(),`type="date" max="${C.ymd()}"`))}${foot('Guardar')}`, () => {
    const v = amount('x-v',1); if (isNaN(v) || val('x-v') === '') return fail('Escribe cuánto vale.'); if (!val('x-f')) return fail('Elige una fecha.');
    save({id:C.uid(), k:'val', ref:i.id, a:C.r2(v), f:val('x-f'), t:Date.now(), ...(p ? {via:p.via} : {})});
    const d = C.r2(C.invVal(R,i) - was); done(d ? `Valor actualizado: ${d > 0 ? 'subió' : 'bajó'} ${C.money(Math.abs(d),S().cur)}` : 'Valor actualizado');
  });
}
const yearNav = (y, act, d = '') => `<div class="mnav soft"><button type="button" data-a="${act}" data-y="${y-1}" ${d} aria-label="Año anterior" ${y <= C.firstYear(R) ? 'disabled' : ''}>${ico('left')}</button><b>${y}</b><button type="button" data-a="${act}" data-y="${y+1}" ${d} aria-label="Año siguiente" ${y >= +C.ymd().slice(0,4) ? 'disabled' : ''}>${ico('right')}</button></div>`;
// Una categoría por dentro: los 12 meses, el año y los gastos del mes elegido
function catSheet(c, m = cur) {
  const y = +m.slice(0,4), now = C.ym(C.ymd()), Y = C.yearCats(R,y)[c] || {months:Array(12).fill(0), total:0, n:0, avg:0}, max = Math.max(...Y.months), mi = +m.slice(5,7)-1, v = Y.months[mi], b = S().budgets?.[c];
  const l = C.month(R,m).tx.filter(x => x.t === 'gasto' && x.c === c).sort(byDate), was = (C.month(R,C.addM(m,-1)).cats[c]) || 0, d = C.r2(v-was), key = i => `${y}-${String(i+1).padStart(2,'0')}`, dc = `data-c="${esc(c)}"`;
  open(esc(c), `${yearNav(y,'catano',dc)}
  <div class="duo"><div><small>Total de ${y}</small><b>${M(Y.total)}</b></div><div><small>Promedio al mes</small><b>${M(Y.avg)}</b></div></div>
  <div><div class="days yr" role="group" aria-label="Gasto por mes en ${y}">${Y.months.map((x,i) => `<button type="button" data-a="categoria" ${dc} data-m="${key(i)}" ${key(i) > now ? 'disabled' : ''} aria-pressed="${i === mi}" aria-label="${C.MONTHS[i]}: ${M(x)}"><i style="height:${x ? Math.max(3, x/max*100) : 0}%"></i></button>`).join('')}</div><div class="axis yr" aria-hidden="true">${C.MONTHS.map((n,i) => `<span class="${i === mi ? 'on' : ''}">${n[0].toUpperCase()}</span>`).join('')}</div></div>
  <div class="mbox"><p class="mute">${C.mName(m,1)}</p><div class="num">${M(v)}</div>${b ? `${bar(v,b,v > b ? 'over' : '')}<p class="mute ${v > b ? 'bad' : ''}">${v > b ? `Te pasaste por ${M(v-b)}` : `Quedan ${M(b-v)} de ${M(b)}`}</p>` : ''}${was ? `<p class="mute">${d ? `${M(Math.abs(d))} ${d > 0 ? 'más' : 'menos'} que en ${C.mName(C.addM(m,-1))}` : `Igual que en ${C.mName(C.addM(m,-1))}`}</p>` : ''}</div>
  <div>${l.map(x => txRow(x)).join('') || `<p class="mute">Sin gastos de ${esc(c)} en ${C.mName(m)}.</p>`}</div>
  <div class="acts">${btn('limite',b ? 'Cambiar límite' : 'Poner un límite','',dc)}${btn('ano','Ver todas','',`data-y="${y}"`)}</div>`);
}
// El año completo, categoría por categoría
function yearSheet(y = +cur.slice(0,4)) {
  const l = Object.entries(C.yearCats(R,y)).sort((a,b) => b[1].total-a[1].total), t = C.sum(l, x => x[1].total), top = l[0]?.[1].total;
  open('Gastos del año', `${yearNav(y,'ano')}<div class="mbox"><p class="mute">Gastaste en ${y}</p><div class="num">${M(t)}</div></div><div>${l.map(([c,o]) => `<button type="button" class="cat" data-a="catano" data-c="${esc(c)}" data-y="${y}"><span class="ic">${ico(c)}</span><span class="g"><span class="ln"><b>${esc(c)}</b><span>${M(o.total)}</span></span>${bar(o.total,top)}<small>${Math.round(o.total/t*100)}% · ${M(o.avg)} al mes</small></span></button>`).join('') || `<p class="mute">Sin gastos anotados en ${y}.</p>`}</div>`);
}
function limitSheet(c) {
  const b = S().budgets?.[c]; open(`Límite para ${esc(c)}`, `<p class="mute">Te avisamos cuando te acerques. Déjalo vacío para quitarlo.</p><div class="money">${N('l-a',b || '','aria-label="Límite al mes"')}<span>al mes</span></div>${foot('Guardar')}`, () => {
    const a = amount('l-a',1); if (isNaN(a)) return fail('Revisa el monto.'); const B = {...S().budgets}; if (a) B[c] = a; else delete B[c]; save({...S(), budgets:B}); done(a ? 'Límite guardado' : 'Límite quitado');
  });
}
function settingsSheet() {
  const s = S(), k = AI.getKey();
  open('Ajustes', `${F('s-n','Tu nombre',I('s-n',s.name,'maxlength="30"'))}
  <div class="f"><span class="lb">Color</span><div class="looks">${LOOKS.map(([v,t]) => `<button type="button" data-a="look" data-v="${v}" data-look="${v}" aria-pressed="${look() === v}"><i></i>${t}</button>`).join('')}</div></div>
  <div class="two">${F('s-c','Moneda principal',curSel('s-c',s.cur))}${F('s-2','Segunda moneda',curSel('s-2',s.cur2,'Ninguna'))}</div>${s.cur2 === 'VES' ? F('s-s','Tasa para los bolívares',`<select id="s-s">${[['oficial','BCV, la del día'],['paralelo','Paralelo, la del día'],['mano','La escribo yo']].map(([k,t]) => `<option value="${k}" ${k === s.src ? 'selected' : ''}>${t}</option>`).join('')}</select>`,'En cada gasto o ingreso puedes usar otra. Lo ya anotado no cambia.') : ''}${F('s-r','Tasa a mano',N('s-r',(s.src === 'mano' || s.cur2 !== 'VES') && R.set?.rate || ''),'Opcional. Cuántas unidades de la segunda equivalen a 1 de la principal.')}
  ${foot('Guardar ajustes')}
  <h3>Lectura de fotos con IA</h3><p class="mute">${k ? 'Activada en este aparato.' : 'Sin activarla, la app lee facturas claras en tu propio aparato. Con la IA de Google (Gemini) lee mejor, incluso capturas del banco con muchos gastos.'} Las fotos se envían a Google; en el plan gratis Google puede usarlas para mejorar sus productos, así que tapa números de cuenta.</p>
  ${k ? btn('quitaria','Desactivar la IA') : btn('ia','Activar la IA')}
  <h3>Tus datos</h3>${Drive.available ? btn('drive',ico('folder')+(Drive.enabled() ? 'Ver mi conexión con Drive' : 'Conectar Google Drive'),'dark') : '<p class="mute">Se guardan en este aparato. La conexión con Google Drive se está preparando; mientras tanto puedes pasar tus datos con una copia.</p>'}
  <div class="acts">${btn('copia','Guardar una copia')}${btn('restaurar','Abrir una copia')}${btn('excel','Descargar en Excel')}</div>
  <h3>Compartir</h3><p class="mute">Manda el enlace de la app. Cada persona ve solo sus propios datos.</p>${btn('compartir',ico('share')+'Compartir la app')}
  <p class="mute"><a href="privacidad.html">Privacidad</a></p><hr>${btn('todo','Borrar todos mis datos de este aparato','link bad')}`, () => {
    const rate = amount('s-r',1), c2 = val('s-2'); if (isNaN(rate)) return fail('Revisa la tasa.'); if (c2 && c2 === val('s-c')) return fail('La segunda moneda debe ser distinta.'); if (val('s-s') === 'mano' && c2 === 'VES' && !rate) return fail('Escribe tu tasa a mano.');
    save({...S(), name:val('s-n'), cur:val('s-c'), cur2:c2 || 'no', src:val('s-s') || S().src, rate}); C.useRate(0); done('Ajustes guardados'); ensureRate().then(() => { if (!sheet.open) render(); });
  });
}
const file = (data, name, type) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data],{type})); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 9000); };
function planSheet() {
  const p = C.plan(R,cur), row = (id,i,n,v) => `<div class="prow"><span class="ic">${ico(i)}</span><label for="${id}">${n}</label>${N(id,v || '')}</div>`;
  open('Reparte tu ingreso', `<div class="left" id="p-left"></div>${p.inc ? btn('sugerir',ico('repeat')+'Sugerirme un reparto') : `<p class="mute">Agrega primero tu ingreso de ${C.mName(cur)} para que la cuenta tenga sentido.</p>`}<p class="mute" id="p-why" hidden></p>
  <h3>Para ti</h3>${row('p-ahorro','goal','Ahorro',p.ahorro)}${row('p-inv','inv','Inversión',p.inversion)}<h3>Para gastar</h3>${Object.keys(C.CATS).map((c,i) => row('p-c'+i,c,c,p.cats[c])).join('')}<p class="mute">${p.debt ? `Tus cuotas de deudas (${M(p.debt)}) ya están descontadas. ` : ''}Este plan se repite cada mes hasta que lo cambies.</p>${foot('Guardar plan')}`, () => {
    const v = planVals(); if (v.bad) return fail('Revisa los montos.'); save({...S(), budgets:v.cats, plan:{ahorro:v.ahorro, inversion:v.inversion}}); done('Plan guardado');
  }); planLeft();
}
function planVals() { const g = id => amount(id,1), cats = {}; let bad = false; Object.keys(C.CATS).forEach((c,i) => { const v = g('p-c'+i); if (isNaN(v)) bad = true; else if (v) cats[c] = C.r2(v); }); const ahorro = g('p-ahorro'), inversion = g('p-inv'); return {cats, ahorro, inversion, bad: bad || isNaN(ahorro) || isNaN(inversion)}; }
function planLeft() { const el = $('#p-left'); if (!el) return; const p = C.plan(R,cur), v = planVals(), left = C.r2(p.inc - p.debt - (v.ahorro||0) - (v.inversion||0) - C.sum(Object.values(v.cats), x => x)); el.className = 'left' + (left < 0 ? ' over' : ''); el.innerHTML = `<span>${left < 0 ? 'Te pasas por' : 'Te queda por repartir'}</span><b>${M(Math.abs(left))}</b>`; }
function fillPlan() {
  const g = C.suggest(R,cur); if (!g) return; const set = (id,v) => sheet.querySelector('#'+id).value = v || '';
  set('p-ahorro', g.ahorro); Object.keys(C.CATS).forEach((c,i) => set('p-c'+i, g.cats[c])); planLeft();
  const w = $('#p-why'); w.hidden = false; w.textContent = Object.keys(g.cats).length ? `Sale de lo que gastaste ${g.months > 1 ? `en los últimos ${g.months} meses` : 'en el último mes con gastos'}${g.trimmed ? ', con un recorte en los gustos para poder ahorrar' : ''}. Cambia lo que quieras.` : 'Todavía no tienes gastos anotados, así que solo propongo el ahorro. Con el tiempo afinamos lo demás.';
}
// Activar la IA, paso a paso. La clave la crea y la pega cada persona.
function iaSheet() {
  if (AI.getKey()) return settingsSheet();
  open('Lectura de fotos con IA', `<p class="mute">Lee facturas, recibos y capturas del banco. Es gratis y no pide tarjeta.</p><ol class="how"><li><span>Abre <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">Google AI Studio</a> y entra con tu cuenta de Google.</span></li><li><span>Toca <b>Create API key</b> y copia la clave.</span></li><li><span>Vuelve aquí y pégala.</span></li></ol>${F('s-k','Tu clave',I('s-k','','type="password" autocomplete="off"'),'Se guarda solo en este aparato. No la compartas.')}${foot('Activar')}<p class="mute">Las fotos se envían a Google; en el plan gratis Google puede usarlas para mejorar sus productos, así que tapa números de cuenta.</p>`, () => {
    const k = val('s-k'); if (k.length < 20) return fail('Pega la clave completa.'); AI.setKey(k); done('IA activada en este aparato');
  });
}
function driveSheet(ok) {
  const i = Drive.info(), on = Drive.enabled(); if (!Drive.available) return settingsSheet();
  open(ok === true ? '¡Listo, quedó conectado!' : on ? 'Tu Google Drive' : 'Conecta tu Google Drive', `<div class="dart" aria-hidden="true"><div class="tab"></div><div class="fold"><b>ibudget</b></div><div class="doc d1">${ico('sheet')}Mis finanzas</div><div class="doc d2">${ico('cloud')}Datos</div></div>
  ${on ? `<p>${i.email ? `Conectado con <b>${esc(i.email)}</b>. ` : ''}Todo lo que anotes se guarda solo.</p>${i.sheetOk === false ? '<p class="err">Tus datos están guardados, pero la hoja “Mis finanzas” no se pudo actualizar esta vez.</p>' : ''}<div class="acts">${link(i.sheet,'Abrir mi hoja','dark')}${link(i.folder,'Ver la carpeta')}</div><div class="acts">${btn('sync','Sincronizar ahora')}${btn('desconectar','Desconectar','link bad')}</div>`
  : `<ul class="pts"><li>${ico('folder')}<span><b>Una carpeta “ibudget”</b> aparece en tu Drive.</span></li><li>${ico('sheet')}<span><b>Una hoja “Mis finanzas”</b> con tu resumen, siempre al día.</span></li><li>${ico('check')}<span><b>Lo mismo en todos tus aparatos.</b> La app solo ve lo que ella crea, nada más de tu Drive.</span></li></ul>${gbtn}`}`);
}
const link = (u, t, c = '') => /^https:\/\/[a-z]+\.google\.com\//.test(u || '') ? `<a class="b ${c}" href="${esc(u)}" target="_blank" rel="noopener">${t}</a>` : '';
const ask = (t, p, yes, a, d = '') => open(t, `<p>${p}</p><div class="acts">${btn(a,yes,'danger',d)}${btn('cerrar','Cancelar')}</div>`);

let tt, undo = null;
function toast(t, fn) { undo = fn || null; const el = $('#toast'); el.innerHTML = `<span>${esc(t)}</span>${fn ? btn('deshacer','Deshacer','link') : ''}`; el.className = 'on'; if (el.showPopover) { el.popover = 'manual'; try { el.hidePopover(); } catch {} try { el.showPopover(); } catch {} } clearTimeout(tt); tt = setTimeout(() => { el.className = ''; try { el.hidePopover(); } catch {} }, fn ? 7000 : 3000); }
function remove(id) { const x = R[id]; if (!x) return; save({...x, del:1}); done(); toast(x.k === 'fix' ? 'Borrado. Lo ya confirmado se queda.' : 'Borrado', () => { save(x); render(); }); }
function begin(name, c, inc) { R.set = {...C.DEFAULTS, name, cur:c, u:1}; if (inc > 0) { const id = C.uid(); R[id] = {id, k:'tx', t:'ingreso', a:C.r2(inc), d:'Sueldo', c:'Sueldo', f:C.ymd(), u:Date.now()}; } store(); queueSync(); navigator.storage?.persist?.(); }
function start(name, c, inc) { R = {}; demo = false; localStorage.removeItem(LS); begin(name, c, inc); go('inicio'); }

// ---------- acciones ----------
const A = {
  ir: d => go(d.v), mes: d => { cur = C.addM(cur,+d.n); daySel = 0; part = ''; render(); }, nuevo: d => txSheet(null, d.t), varios: manySheet, cerrar: close,
  foto: () => { pick = {kind:'tx', t:sheet.open && $('#t-a') ? draft.t : ''}; $('#file').click(); },
  fotoform: d => { const typed = {}; if (sheet.open) for (const el of sheet.querySelectorAll('input,select')) if (el.id) typed[el.id] = el.value; pick = {kind:d.k, ref:d.id || '', s:d.s || '', typed, t:draft.t}; $('#file').click(); }, historial: d => histSheet(d.k, +d.n || 100), tx: d => txSheet(R[d.id]), solo: d => { only = d.k; render(); },
  tipo: d => { draft.t = d.t; draft.c = ''; draft.picked = false; sheet.querySelector('[for=t-d]').textContent = QN[d.t]; if ($('#t-l')) { $('#t-l').textContent = d.t === 'paso' ? '¿Qué pasó?' : 'Categoría'; $('#t-h').hidden = d.t !== 'paso'; const r = $('#t-r')?.closest('.f'); if (r) r.style.display = d.t === 'paso' ? 'none' : ''; } for (const b of sheet.querySelectorAll('[data-a=tipo]')) b.setAttribute('aria-pressed', b.dataset.t === d.t); const k = $('#t-k-f'); if (k) k.style.display = d.t === 'gasto' ? '' : 'none'; autoCat(); },
  cat: d => { draft.c = d.c; draft.picked = true; paintCats(); },
  deuda: d => debtSheet(R[d.id]), pagar: d => moveSheet(d.id,'pago'), cargo: d => moveSheet(d.id,'cargo'), meses: d => { openDebt = openDebt === d.id ? '' : d.id; render(); },
  meta: d => goalSheet(R[d.id]), mover: d => moveSheet(d.id,d.s), inv: d => invSheet(R[d.id]), valor: d => valueSheet(R[d.id]), limite: d => limitSheet(d.c), categoria: d => { const t = sheet.scrollTop, on = sheet.open && d.m; catSheet(d.c, d.m); if (on) sheet.scrollTop = t; }, ano: d => yearSheet(+d.y || undefined),
  catano: d => { const y = +d.y, now = C.ym(C.ymd()), ms = C.yearCats(R,y)[d.c]?.months || [], i = ms.findLastIndex(v => v > 0); catSheet(d.c, y === +now.slice(0,4) ? now : `${y}-${String((i < 0 ? 11 : i)+1).padStart(2,'0')}`); }, todascats: () => { allCats = true; render(); }, mascats: () => { moreCats = true; paintCats(); },
  parte: d => { part = part === d.n ? '' : d.n; $('#dona').innerHTML = donut(C.month(R,cur)); }, dia: d => { daySel = +d.n; $('#dias').innerHTML = daily(C.month(R,cur)); }, ajustes: settingsSheet,
  resp: d => answer(d.c), que: d => whoSet(d.c), sueltos: whoSplit, partir: partSheet, parsi: () => pairDone(true), parno: () => pairDone(false),
  dupsi: () => { qs.dups.shift(); dupAsk(); }, dupno: () => { qs.dups.shift().dup = null; dupAsk(); }, dupver: () => list(qs.l, qs.note, true), dupotro: () => again?.(),
  mon: d => { setCur(d.p, d.k); $(`#${d.p}-a`)?.focus(); }, tasa: d => { RX.src = d.k; RX.off = 0; if (d.k !== 'mano' && !Rates.ready(S().cur)) RX.tried = 0; paintRate(); if (d.k === 'mano') $('#rx-r')?.focus(); }, moneda: d => { curV = d.k; render(); },
  objetivo: d => targetSheet(R[d.id]), avanzar: d => targetPut(R[d.id]), ponen: d => moveSheet(d.id, d.s, null, +d.n),
  otipo: d => { draft.tipo = d.k; for (const b of sheet.querySelectorAll('[data-a=otipo]')) b.setAttribute('aria-pressed', b.dataset.k === d.k); $('#o-r').innerHTML = refOpts(d.k); targetPrev(); },
  oplazo: d => { draft.meses = +d.n; for (const b of sheet.querySelectorAll('[data-a=oplazo]')) b.setAttribute('aria-pressed', b.dataset.n === d.n); targetPrev(); },
  otravez: d => { const {u, ...x} = R[d.id]; save({...x, id:C.uid(), m0:C.ym(C.ymd())}); render(); toast('Meta empezada otra vez'); },
  guiapaso: d => { const old = S().guia || []; save({...S(), guia:[...old, d.n]}); render(); if (d.n === 'todo') toast('Guía oculta', () => { save({...S(), guia:old}); render(); }); },
  ocultar: d => { const old = S(), m = C.ym(C.ymd()); save({...old, hush:[...(old.hush || []).filter(h => h.startsWith(m)), `${m}:${d.n}`]}); render(); toast('Oculta por este mes', () => { save({...S(), hush:old.hush || []}); render(); }); },
  metaplan: () => { const old = S(), f = C.targetPlan(R).fix; if (!f) return; save({...old, plan:{...old.plan, ...f}}); render(); toast('Tu plan del mes ya incluye tus metas', () => { save({...S(), plan:old.plan}); render(); }); },
  fijos: fixesSheet, fijo: d => fixSheet(R[d.id]), fijover: d => fixAsk(R[d.id], d.f), fijook: d => fixOk([{x:R[d.id], f:d.f}]), fijotodos: () => fixOk(C.fixDue(R).filter(e => e.due)),
  fijono: d => { const x = R[d.id], it = {...fixTx(x, d.f) || {id:`${x.id}:${d.f}`, k:'tx', t:x.t, d:x.n, c:x.c, f:d.f, a:0}, del:1}; save(it); done(); toast('Listo, esta vez no cuenta', reopen([it])); },
  fijopausa: d => {
    const x = R[d.id], m = C.ym(d.f), l = C.fixMonth(R,x,m).map(f => ({id:`${x.id}:${f}`, k:'tx', t:x.t, d:x.n, c:x.c, f, a:0, del:1, skip:1})); if (!l.length) return toast('Ese mes ya no tiene nada pendiente');
    save(...l); done(); toast(`${x.n}: en pausa en ${mLong(m)}`, reopen(l));
  },
  fijoseguir: d => { save(...C.fixPaused(R,R[d.id]).map(o => ({...o, open:1}))); done(); toast(`${R[d.id].n}: sin pausa`); },
  fijocancela: d => { const x = R[d.id]; save({...x, end:C.ym(d.f) + '-01'}); done(); toast(`${x.n}: cancelado desde ${mLong(C.ym(d.f))}`, () => { save(x); render(); }); },
  fijovuelve: d => { const y = C.fixResume(R[d.id]); save(y); done(); toast(`${y.n}: activo otra vez. Próximo: ${C.dName(C.fixNext(R,y))}`); },
  fijoidea: d => fixSheet(null, null, R[d.id]), fijoideano: d => { save({...S(), noFix:[...(S().noFix || []), d.n].slice(-60)}); render(); if (sheet.open) fixesSheet(); },
  repartir: planSheet, sugerir: fillPlan, drive: driveSheet, ia: iaSheet, excel: () => file(book(R), `ibudget-${C.ymd()}.xlsx`, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'),
  repetir: () => { const p = C.month(R,C.addM(cur,-1)).tx.filter(x => x.t === 'ingreso'), now = C.ymd(), max = cur === C.ym(now) ? now : `${cur}-${C.daysIn(cur)}`, l = p.map(x => { const f = `${cur}-${String(Math.min(+x.f.slice(8,10), C.daysIn(cur))).padStart(2,'0')}`; return {...x, id:C.uid(), f:f > max ? max : f}; }); save(...l); render(); toast(l.length === 1 ? 'Ingreso agregado. Tócalo si cambió el monto.' : 'Ingresos agregados. Tócalos si cambió algún monto.'); },
  borrar: d => remove(d.id), borrarmov: d => remove(d.id), deshacer: () => { const f = undo; undo = null; $('#toast').className = ''; f?.(); },
  look: d => { save({...S(), theme:d.v}); render(); for (const b of sheet.querySelectorAll('.looks button')) b.setAttribute('aria-pressed', b.dataset.v === d.v); },
  quitaria: () => { AI.setKey(''); settingsSheet(); },
  sync: () => { if (demo) return toast('Con datos de ejemplo no se sincroniza nada.'); if (!Drive.enabled()) return driveSheet(); Drive.ready() ? doSync(true) : Drive.connect(); },
  conectar: () => demo ? toast('Primero empieza con tus datos.') : Drive.connect(), desconectar: () => { Drive.disconnect(); close(); render(); toast('Drive desconectado. Tus datos siguen en este aparato.'); },
  copia: () => file(JSON.stringify({app:'ibudget',v:1,R}), `ibudget-copia-${C.ymd()}.json`, 'application/json'),
  restaurar: () => $('#restore').click(),
  compartir: async () => { const url = location.origin + location.pathname; try { if (navigator.share) await navigator.share({title:'ibudget', text:'Una app gratis para llevar tus finanzas', url}); else { await navigator.clipboard.writeText(url); toast('Enlace copiado'); } } catch (e) { if (e.name !== 'AbortError') toast(url); } },
  demo: () => { R = C.sample(); demo = true; store(); go('inicio'); }, empezar: () => { R = {}; demo = false; localStorage.removeItem(LS); welcome(); },
  todo: () => ask('¿Borrar todo?', `Se borran tus datos de este aparato y no se puede deshacer.${Drive.enabled() ? ' La copia de tu Drive se queda.' : ' Guarda una copia antes si no estás segura o seguro.'}`,'Sí, borrar','todosi'),
  todosi: () => { localStorage.removeItem(LS); AI.setKey(''); Drive.disconnect(); location.reload(); }
};
function paintCats() { const c = sheet.querySelector('.chips'); if (c) c.innerHTML = chips(draft.t, draft.c); }
function autoCat() { if (!draft.picked) { draft.c = draft.t === 'paso' ? draft.c : val('t-d') ? C.guess(val('t-d'),R,draft.t) : ''; } paintCats(); }

document.addEventListener('click', e => {
  const b = e.target.closest('[data-a]'); if (b && !b.disabled) { e.preventDefault(); A[b.dataset.a]?.(b.dataset); return; }
  if (e.target === sheet) { const r = sheet.getBoundingClientRect(); if (e.clientY < r.top || e.clientY > r.bottom || e.clientX < r.left || e.clientX > r.right) close(); }
});
let drag = null;
sheet.addEventListener('pointerdown', e => { if (innerWidth <= 760 && e.target.closest('header') && !e.target.closest('button')) { drag = {y:e.clientY, d:0}; sheet.setPointerCapture(e.pointerId); sheet.style.transition = 'none'; } });
sheet.addEventListener('pointermove', e => { if (drag) { drag.d = Math.max(0, e.clientY - drag.y); sheet.style.transform = `translateY(${drag.d}px)`; } });
for (const n of ['pointerup','pointercancel']) sheet.addEventListener(n, () => { if (!drag) return; const d = drag.d; drag = null; sheet.style.transition = ''; sheet.style.transform = ''; if (n === 'pointerup' && d > 110) close(); });
sheet.addEventListener('submit', e => { e.preventDefault(); onSubmit?.(); });
document.addEventListener('submit', e => { if (e.target.id === 'hola') { e.preventDefault(); start($('#h-n').value.trim(), $('#h-c').value); } });
document.addEventListener('toggle', e => { const d = e.target; if (d.classList?.contains('calc') && d.isConnected && innerWidth <= 760) sumOpen = d.open; if (d.classList?.contains('hist') && d.isConnected) openHist[d.open ? 'add' : 'delete'](d.dataset.id); }, true);
document.addEventListener('input', e => { if (e.target.id === 'buscar') { find = e.target.value; $('#lista').innerHTML = txList(curV ? C.onlyCur(R,cur,curV) : C.month(R,cur)); } else if (e.target.id === 't-d') autoCat(); else if (/^p-/.test(e.target.id)) planLeft(); else if (/^o-[amr]$/.test(e.target.id)) targetPrev();
  else if (e.target.id === 'rx-b') { RX.b = e.target.value; rxEq(); } else if (e.target.id === 'rx-r') { RX.man = e.target.value; rxEq(); } else if (RX && e.target.id === RX.p+'-a') rxEq(); else if (RX && [RX.p+'-m',RX.p+'-f'].includes(e.target.id)) paintRate(); });
$('#file').addEventListener('change', e => { const f = [...e.target.files]; e.target.value = ''; if (f.length) pick && pick.kind !== 'tx' ? formPhoto(f, pick) : photos(f, pick?.t); });
$('#restore').addEventListener('change', async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try { const d = JSON.parse(await f.text()); if (!['ibudget','mio'].includes(d.app) || !d.R) throw 0; if (demo) R = {}; demo = false; R = C.merge(R, d.R); store(); queueSync(); close(); go('inicio'); toast('Copia abierta. Se combinó con lo que tenías.'); } catch { toast('Ese archivo no es una copia de ibudget.'); }
});
matchMedia('(max-width:760px)').addEventListener('change', () => { if ($('main')) render(); });
const tip = $('#tip'), showTip = e => { const t = e.target.closest?.('[data-tip]'); tip.hidden = !t; if (t) { tip.textContent = t.dataset.tip; tip.style.left = Math.max(80, Math.min(innerWidth-80, e.clientX)) + 'px'; tip.style.top = e.clientY - 14 + 'px'; } };
document.addEventListener('pointermove', showTip); document.addEventListener('pointerdown', showTip); addEventListener('scroll', () => tip.hidden = true, {passive:true});
addEventListener('storage', e => { if (e.key === LS && e.newValue && !sheet.open) { load(); render(); } });
addEventListener('hashchange', () => { const v = location.hash.slice(1); if (V[v] && v !== view && app.querySelector('main')) go(v); });
addEventListener('online', () => doSync()); document.addEventListener('visibilitychange', () => { if (!document.hidden) doSync(); });

// ---------- arranque ----------
const back = Drive.comeBack(), had = load();
if (location.hash) view = V[location.hash.slice(1)] ? location.hash.slice(1) : 'inicio';
const isBack = back === 'ok' || back === 'nuevo';
if (back === 'nuevo' && demo) { R = {}; demo = false; }
if (!had && isBack) store();
if (!Drive.renew()) {
  if (had || isBack) { render(); doSync().then(() => { if (back !== 'nuevo') return; if (!R.set) firstSheet(); else if (!syncMsg) driveSheet(true); }); } else welcome();
  if (back && !isBack) toast(back);
}
if (autoRate() && Object.values(R).some(x => !x.del && (x.o?.c === 'VES' || x.k === 'fix' && x.two))) ensureRate().then(() => { if ($('main') && !sheet.open) render(); });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
