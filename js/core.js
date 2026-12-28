// Datos y cálculos. Nada de pantalla aquí, para poder probarlo aparte.
// Todo vive en registros planos {id, k, u, del?}; u = última edición. Así dos
// aparatos se combinan registro por registro y gana el más reciente.
//   k:'tx'   gasto o ingreso    {t:'gasto'|'ingreso', a, d, c, f, o?:{a,c,r,s}}
//            o = monto original en la segunda moneda, tasa usada y de dónde salió (oficial|paralelo|mano); a ya va convertido y no cambia
//   k:'paso' dinero que se compensa: no es ingreso ni gasto, pero sí mueve lo disponible {t:'paso', c: una de PASO, a, d, f, o?}
//            s = nombre en la foto; sp:{a,i} = parte i de un monto partido en dos (a = monto entero)
//   k:'debt' deuda              {n, total, cuota, dia, tasa, f, card?:1 = tarjeta de crédito: sus compras son gastos (tx.card = id de la deuda; también un 'paso' que se pagó por alguien) y
//            la suben solas; pagarla la baja pero no se resta otra vez de lo disponible}
//   k:'goal' meta de ahorro     {n, base, meta, fin, f}
//   k:'inv'  inversión          {n, tipo, base, adj, f}
//   k:'move' pago/aporte/cargo  {ref, rk:'debt'|'goal'|'inv', a, f, cargo?}
//            pre:1 = ya estaba dentro de lo que se debía, no cambia el saldo; post:momento = sí lo cambia aunque sea de antes del último saldo; s = nombre en el banco; born:1 = la compra con la que nació la deuda
//   k:'val'  foto del valor     {ref, a, f, t, via?:'foto'}   cuánto valía una inversión, o cuánto se debía, ese día
//   (t = momento en que se anotó; ordena lo que pasó el mismo día)
//   k:'fix'  fijo que se repite {t, n, a, c, cada, dia, f:próxima fecha, two?:1 si a está en la segunda moneda, mix?:1 si se paga en las dos (a = total en la principal)}
//            al confirmarlo nace un 'tx' con id `${fix.id}:${fecha}`; borrado = ese mes no (skip:1 = pausado, open:1 = volver a proponer)
//            end:'AAAA-MM-01' = cancelado desde ese mes
//   k:'target' meta por periodo  {tipo:'goal'|'inv'|'debt', a, meses:1|3|6|12, m0:'AAAA-MM', ref?:una sola cuenta, rep?:1 = empieza de nuevo al terminar, val?:1 = llegar a ese valor total (solo inv)}
//            el avance no se guarda: sale de los 'move' del periodo
//   k:'set'  ajustes            {name, cur, cur2, rate, theme, budgets, plan:{ahorro, inversion}}

import {L, EN, tr} from './lang.js';
export const CATS = {
  'Mercado': ['mercado','super','automercado','bodegon','bodega','carniceria','panaderia','fruteria','verduras','walmart','costco','aldi','lidl','publix','central madeirense','excelsior','gama','plaza','farmatodo mercado','groceries','grocery','supermarket','whole foods','trader joe','bakery items'],
  'Restaurantes': ['restaurante','restaurant','cafe','coffee','starbucks','mcdonald','burger','pizza','sushi','almuerzo','cena','desayuno','arepa','arepera','helado','bar','comida','pedidosya','rappi','ubereats','uber eats','doordash','yummy','bakery','empanada','lunch','dinner','breakfast','ice cream','food','snack','takeout'],
  'Transporte': ['uber','taxi','gasolina','gas','metro','bus','estacionamiento','parking','peaje','ridery','cabify','lyft','didi','shell','avion','vuelo','pasaje','mecanico','caucho','flight','train','toll','car wash','mechanic'],
  'Casa': ['alquiler','renta','condominio','hipoteca','mueble','ferreteria','ikea','limpieza','home depot','plomero','rent','mortgage','furniture','cleaning','plumber'],
  'Servicios': ['luz','agua','internet','telefono','electricidad','cantv','movistar','digitel','movilnet','inter','netuno','gas natural','recarga','seguro','corpoelec','electricity','electric bill','water bill','phone','phone bill','insurance','wifi'],
  'Salud': ['farmacia','farmatodo','locatel','medico','doctor','clinica','medicina','odontologo','dentista','psicologo','terapia','laboratorio','gym','gimnasio','farmahorro','pharmacy','doctor visit','dentist','therapy','medicine','clinic','cvs','walgreens'],
  'Compras': ['amazon','shein','zara','ropa','zapatos','temu','tienda','mercado libre','mercadolibre','apple store','maquillaje','sephora','regalo','peluqueria','unas','clothes','shoes','makeup','gift','haircut','nails','target'],
  'Entretenimiento': ['cine','concierto','fiesta','teatro','juego','steam','evento','entrada','playa','hotel','viaje','airbnb','movies','concert','party','game','beach','trip','theater'],
  'Suscripciones': ['netflix','spotify','hbo','disney','icloud','prime','youtube','chatgpt','claude','canva','capcut','google one','suscripcion','adobe','notion','subscription'],
  'Educación': ['curso','universidad','colegio','libro','matricula','udemy','clase','escuela','course','university','school','book','tuition','class'],
  'Otros': []
};
// Categorías propias: {k:'cat', id:'cat:nombre', n, t:creada}. Se suman a CATS y se guardan con lo demás.
export const BASE = Object.keys(CATS);
export function useCats(R) {
  for (const c of Object.keys(CATS)) if (!BASE.includes(c)) delete CATS[c];
  for (const x of live(R,'cat').sort((a,b) => (a.t||0) - (b.t||0) || (a.id < b.id ? -1 : 1))) if (x.n && !Object.hasOwn(CATS, x.n)) CATS[x.n] = [norm(x.n)];
}
// Devuelve el nombre de la categoría; si no existe, deja en items el registro por guardar
export function newCat(name, items) {
  const n = String(name || '').replace(/[|<>"&]/g,'').replace(/\s+/g,' ').trim().slice(0,24), k = norm(n); if (!k) return 'Otros';
  const old = Object.keys(CATS).find(c => norm(c) === k || norm(tr(c)) === k) || items.find(x => x.id === 'cat:' + k)?.n; if (old) return old;
  const N = n[0].toUpperCase() + n.slice(1); items.push({id:'cat:' + k, k:'cat', n:N, t:Date.now()}); return N;
}
// Cómo se pagó (opcional): tx.pay. Con una tarjeta anotada en Deudas se guarda tx.card.
export const PAY = {zelle:'Zelle', tarjeta:L('Tarjeta de crédito','Credit card'), bs:'Bolívares', efectivo:L('Efectivo','Cash'), otro:L('Otro','Other')};
export const payName = (R, x) => x.t === 'ingreso' ? '' : x.card ? R[x.card]?.n || '' : PAY[x.pay] || '';
export const INCATS = ['Sueldo','Trabajos extra','Ventas','Regalos','Otros ingresos'];
// 1 = entró, -1 = salió, 0 = solo cambió de cuenta
export const PASO = {'Me devolvieron':1,'Era para otra persona':1,'Pagué por alguien':-1,'Compra devuelta':-1,'Entre mis cuentas':0,'Me prestaron':1};
export const pasos = now => Object.keys(PASO).filter(c => c !== 'Me prestaron' || c === now); // un préstamo se anota desde “Poner en Deudas”
export const pasoA = x => r2((PASO[x.c] ?? 0) * x.a);
export const SYM = {USD:'$',EUR:'€',VES:'Bs ',COP:'$',MXN:'$',ARS:'$',CLP:'$',PEN:'S/ ',BRL:'R$ ',GBP:'£',DOP:'RD$ '};
export const MONTHS = L(['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'],['January','February','March','April','May','June','July','August','September','October','November','December']);

const p2 = n => String(n).padStart(2,'0');
export const ymd = (d = new Date()) => `${d.getFullYear()}-${p2(d.getMonth()+1)}-${p2(d.getDate())}`;
export const ym = f => f.slice(0,7);
export const daysIn = m => new Date(+m.slice(0,4), +m.slice(5,7), 0).getDate();
export const addM = (m, n) => ymd(new Date(+m.slice(0,4), +m.slice(5,7)-1+n, 1)).slice(0,7);
export const mName = (m, yr) => MONTHS[+m.slice(5,7)-1] + (yr ? ' ' + m.slice(0,4) : '');
export const dName = f => L(`${+f.slice(8,10)} ${mName(f).slice(0,3)}`, `${mName(f).slice(0,3)} ${+f.slice(8,10)}`);
export const r2 = n => Math.round((n + Number.EPSILON) * 100) / 100;
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2,8);
export const norm = s => String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim();
export const sum = (a, f) => r2(a.reduce((s,x) => s + f(x), 0));

export function money(n, cur = 'USD', short) {
  n = r2(n || 0);
  const dec = short && Math.abs(n) >= 1000 ? 0 : 2;
  const s = Math.abs(n).toLocaleString('en-US', {minimumFractionDigits:dec, maximumFractionDigits:dec});
  return (n < 0 ? '−' : '') + (SYM[cur] ?? cur + ' ') + s;
}

// Entiende 1,234.56 · 1.234,56 · 12,5 · 80 · $12.500
export function num(s) {
  if (typeof s === 'number') return isFinite(s) ? s : NaN;
  let t = String(s ?? '').replace(/[^\d.,-]/g,'').replace(/[.,]+$/,'');
  if (!/\d/.test(t)) return NaN;
  const neg = t.startsWith('-'); t = t.replace(/-/g,'');
  const i = Math.max(t.lastIndexOf('.'), t.lastIndexOf(','));
  if (i >= 0) {
    const tail = t.slice(i+1), head = t.slice(0,i), sep = t[i];
    const other = sep === '.' ? ',' : '.';
    const decimal = tail.length !== 3 ? !head.includes(sep) : head.includes(other) ? false : /^0?$/.test(head);
    t = decimal ? head.replace(/[.,]/g,'') + '.' + tail : t.replace(/[.,]/g,'');
  }
  return (neg ? -1 : 1) * parseFloat(t);
}

// ---------- registros ----------
export const live = (R, k) => Object.values(R).filter(x => x.k === k && !x.del);
export function merge(a, b) {
  const out = {...a};
  for (const [id, x] of Object.entries(b || {})) if (x && x.k && (!out[id] || (x.u||0) > (out[id].u||0))) out[id] = x;
  return out;
}
export const DEFAULTS = {id:'set', k:'set', u:0, name:'', cur:'USD', cur2:'', rate:0, theme:'azul', budgets:{}, plan:{}};
// Con dólares o euros, la segunda moneda es bolívares salvo que se elija otra ('no' = ninguna)
let liveRate = 0; export const useRate = r => { liveRate = r || 0; };
export function settings(R) {
  const o = {...DEFAULTS, ...(R.set || {})}; o.cur2 = o.cur2 === 'no' ? '' : o.cur2 || (o.cur === 'USD' || o.cur === 'EUR' ? 'VES' : '');
  o.src = o.src || 'oficial'; if (liveRate && o.cur2 === 'VES' && o.src !== 'mano') o.rate = liveRate; return o;
}
// Tasa vigente ese día: la de la fecha o la última publicada antes (fines de semana y feriados)
export function rateAt(l, f) {
  if (!l?.length || l[0][0] > f) return null; let a = 0, b = l.length - 1;
  while (a < b) { const m = (a + b + 1) >> 1; if (l[m][0] <= f) a = m; else b = m - 1; }
  return Date.parse(f) - Date.parse(l[a][0]) > 10*864e5 ? null : {f:l[a][0], r:l[a][1]};
}
export const moves = (R, ref) => live(R,'move').filter(x => x.ref === ref).sort((a,b) => a.f < b.f ? -1 : 1);

const byWhen = (a,b) => a.f === b.f ? (a.t||0) - (b.t||0) : a.f < b.f ? -1 : 1;
// Pagos y cargos de una deuda; en una tarjeta, también los gastos hechos con ella desde que se anotó
export const debtMoves = (R, d) => !d.card ? moves(R,d.id) : [...moves(R,d.id), ...[...live(R,'tx'), ...live(R,'paso')].filter(x => x.card === d.id && x.t !== 'ingreso' && !(PASO[x.c] > 0) && (x.f >= d.f || x.pre || x.post)).map(x => ({...x, cargo:1, tx:1, t:x.u || 0}))].sort((a,b) => a.f < b.f ? -1 : a.f > b.f ? 1 : 0);
export const cards = R => live(R,'debt').filter(d => d.card);
// Saldo leído de un estado de cuenta: manda desde ese día. Lo anterior ya está incluido; solo se suma lo que vino después.
export const debtVal = (R, d) => live(R,'val').filter(x => x.ref === d.id).sort(byWhen).pop();
const afterVal = (x, v) => x.pre ? false : x.post ? x.post > (v.t || 0) : x.f > v.f || x.f === v.f && (x.t || 0) > v.t && ymd(new Date(v.t)) === v.f;
const net = l => sum(l.filter(x => !x.pre), x => x.cargo ? x.a : -x.a);
export const debtLeft = (R, d) => { const v = debtVal(R,d), l = debtMoves(R,d); return r2(v ? v.a + net(l.filter(x => afterVal(x,v))) : d.total + net(l)); };
export const goalHas = (R, g) => r2((g.base||0) + sum(moves(R,g.id), x => x.a));
export const invIn = (R, i) => r2((i.base||0) + sum(moves(R,i.id), x => x.a));
// Historia de una inversión: cada valor anotado manda desde ese día; los aportes posteriores se le suman.
export function invHist(R, i) {
  let v = r2((i.base||0) + (i.adj||0));
  const rows = [{id:i.id, k:'start', f:i.f, a:i.base||0, v}];
  for (const x of [...live(R,'move'), ...live(R,'val')].filter(x => x.ref === i.id).sort(byWhen)) {
    const was = v; v = r2(x.k === 'val' ? x.a : v + x.a);
    rows.push({id:x.id, k:x.k, f:x.f, a:x.a, v, d:r2(v - was), via:x.via});
  }
  return rows;
}
export const invVal = (R, i) => invHist(R,i).pop().v;
export const invLast = (R, i) => live(R,'val').filter(x => x.ref === i.id).sort(byWhen).pop();

// Todo lo que ha pasado, de lo más nuevo a lo más viejo. only: '' | 'tx' | 'debt' | 'goal' | 'inv'
export function events(R, only = '') {
  const out = [], add = (s, x, h, p, a, o) => out.push({s, id:x.id, f:x.f, t:x.t > 0 ? x.t : x.u || 0, h, p, a, ...o});
  if (!only || only === 'tx') for (const x of live(R,'tx')) out.push({s:'tx', id:x.id, f:x.f, t:x.u || 0, h:x.d, p:tr(x.c), a:x.t === 'ingreso' ? x.a : -x.a, c:x.t === 'ingreso' ? 'plus' : x.c});
  if (!only || only === 'tx') for (const x of live(R,'paso')) out.push({s:'tx', id:x.id, f:x.f, t:x.u || 0, h:x.d, p:tr(x.c), a:pasoA(x) || x.a, c:'repeat', plain:!PASO[x.c]});
  for (const s of ['debt','goal','inv']) if (!only || only === s) for (const o of live(R,s)) {
    add(s, {...o, t:1}, o.n, s === 'debt' ? L('Deuda anotada','Debt added') : s === 'goal' ? L('Ahorro creado','Savings started') : L('Inversión anotada','Investment added'), s === 'debt' ? o.total : o.base || 0, {plain:1});
    if (s === 'inv') { for (const x of invHist(R,o).slice(1)) add(s, {...R[x.id]}, o.n, x.k === 'val' ? x.via ? L('Valor con foto o archivo','Value from photo or file') : L('Valor a mano','Value typed in') : x.a < 0 ? L('Retiro','Withdrawal') : L('Aporte','Money added'), x.a, x.k === 'val' ? {plain:1, d:x.d} : {}); continue; }
    if (s === 'debt') for (const x of live(R,'val').filter(x => x.ref === o.id && !(x.f === o.f && x.a === o.total))) add(s, x, o.n, L('Saldo actualizado','Balance updated'), x.a, {plain:1});
    for (const x of s === 'debt' && only ? debtMoves(R,o) : moves(R,o.id)) if (!x.born) add(s, x, x.tx ? `${x.d} · ${o.n}` : o.n, s === 'debt' ? (x.cargo ? L('Compra nueva','New charge') : L('Pago','Payment')) : x.a < 0 ? L('Dinero sacado','Money taken out') : L('Dinero apartado','Money set aside'), s === 'debt' && !x.cargo ? -x.a : x.a);
  }
  return out.sort((a,b) => a.f === b.f ? b.t - a.t : a.f < b.f ? 1 : -1);
}

// Mes a mes: con cuánto empezó, cuánto se pagó y cuánto pasa al siguiente.
export function debtMonths(R, d, now = ymd()) {
  const vals = live(R,'val').filter(x => x.ref === d.id).sort(byWhen), seen = x => vals.filter(v => (v.t || 0) < x.post && v.f > x.f).pop();
  const mv = debtMoves(R, d).filter(x => !x.pre).map(x => { const v = x.post && seen(x); return v ? {...x, f:v.f} : x; }).sort((a,b) => a.f < b.f ? -1 : a.f > b.f ? 1 : 0);
  let m = ym(mv.length && mv[0].f < d.f ? mv[0].f : d.f), start = d.total;
  const rows = [], end = ym(now);
  for (let i = 0; m <= end && i < 600; i++, m = addM(m,1)) {
    const inM = mv.filter(x => ym(x.f) === m);
    const paid = sum(inM.filter(x => !x.cargo), x => x.a), added = sum(inM.filter(x => x.cargo), x => x.a);
    // Si ese mes hay un saldo leído, el mes termina en ese saldo más lo que vino después; adj = lo que no estaba anotado
    const v = vals.filter(x => ym(x.f) === m).pop(), plain = r2(start + added - paid), left = v ? r2(v.a + net(inM.filter(x => afterVal(x,v)))) : plain;
    rows.push({m, start, paid, added, left, adj:r2(left - plain)}); start = left;
  }
  return rows;
}
// Estado de la cuota del mes actual
export function debtDue(R, d, now = ymd()) {
  const left = debtLeft(R, d), m = ym(now), day = +now.slice(8,10);
  if (left <= 0) return {s:'saldada', left:0, need:0};
  const paid = sum(moves(R,d.id).filter(x => !x.cargo && ym(x.f) === m), x => x.a);
  if (!d.cuota) return {s: paid ? 'pagada' : 'libre', left, need:0, paid};
  const due = Math.min(d.dia || daysIn(m), daysIn(m));
  const need = r2(Math.min(left, Math.max(0, d.cuota - paid)));
  if (!need) return {s:'pagada', left, need:0, paid, due};
  if (ym(d.f) === m && +d.f.slice(8,10) > due) return {s:'proxima', left, need:0, paid, due};
  return {s: day > due ? 'vencida' : 'pendiente', left, need, paid, due, in: due - day};
}

// El mes separado por moneda. a = lo que fue en la principal; b = lo que fue en la segunda, con su equivalente (…A)
export function byCur(R, m) {
  const c2 = settings(R).cur2, z = () => ({inc:0,exp:0,put:0,back:0}), o = {a:z(), b:z(), bA:z(), any:false};
  const add = (k, x) => { const w = x.o && x.o.c === c2; if (w) { o.any = true; o.b[k] = r2(o.b[k] + (x.a < 0 ? -x.o.a : x.o.a)); o.bA[k] = r2(o.bA[k] + x.a); } else o.a[k] = r2(o.a[k] + x.a); };
  for (const x of live(R,'tx')) if (ym(x.f) === m) add(x.t === 'ingreso' ? 'inc' : 'exp', x);
  for (const x of live(R,'move')) if (ym(x.f) === m && !x.cargo && R[x.ref] && !R[x.ref].del && !R[x.ref].card) add('put', x);
  for (const x of live(R,'paso')) if (ym(x.f) === m && PASO[x.c]) add('back', PASO[x.c] < 0 ? {...x, a:-x.a} : x);
  for (const k of ['a','b','bA']) o[k].left = r2(o[k].inc - o[k].exp - o[k].put + o[k].back); return o;
}
// Movimientos de una sola moneda. k:'a'|'b'; en 'b' los montos van en la segunda moneda y main guarda el equivalente
export function onlyCur(R, m, k) {
  const c2 = settings(R).cur2, is = x => !!x.o && x.o.c === c2, x = month(R,m), pick = l => l.filter(t => is(t) === (k === 'b')).map(t => k === 'b' ? {...t, a:t.o.a, main:t.a} : t), tx = pick(x.tx), o = {...x, tx, paso:pick(x.paso), cats:{}, main:{}};
  for (const t of tx) if (t.t === 'gasto') { o.cats[t.c] = r2((o.cats[t.c]||0) + t.a); o.main[t.c] = r2((o.main[t.c]||0) + (t.main ?? t.a)); } return o;
}
export const hasTwo = R => { const c = settings(R).cur2; return !!c && live(R,'tx').some(x => x.o?.c === c); };
export function month(R, m) {
  const tx = live(R,'tx').filter(x => ym(x.f) === m), mv = live(R,'move').filter(x => ym(x.f) === m && !x.cargo && R[x.ref] && !R[x.ref].del);
  const of = k => sum(mv.filter(x => x.rk === k && !R[x.ref].card), x => x.a);
  const o = {tx, inc: sum(tx.filter(x => x.t === 'ingreso'), x => x.a), exp: sum(tx.filter(x => x.t === 'gasto'), x => x.a), debt: of('debt'), goal: of('goal'), inv: of('inv')};
  o.paso = live(R,'paso').filter(x => ym(x.f) === m); o.back = sum(o.paso, pasoA);
  o.free = r2(o.inc - o.exp - o.debt - o.goal - o.inv + o.back);
  o.cats = {};
  for (const x of tx) if (x.t === 'gasto') o.cats[x.c] = r2((o.cats[x.c]||0) + x.a);
  o.days = Array(daysIn(m)).fill(0);
  for (const x of tx) if (x.t === 'gasto') { const i = +x.f.slice(8,10)-1; o.days[i] = r2(o.days[i] + x.a); }
  return o;
}

// Gasto de un año por categoría: {Mercado:{months:[12], total, n (meses con gasto), avg}}
export function yearCats(R, y) {
  const o = {};
  for (const x of live(R,'tx')) if (x.t === 'gasto' && x.f.slice(0,4) === String(y)) { const c = o[x.c] ??= {months:Array(12).fill(0)}, i = +x.f.slice(5,7)-1; c.months[i] = r2(c.months[i] + x.a); }
  for (const c of Object.values(o)) { c.total = sum(c.months, v => v); c.n = c.months.filter(v => v > 0).length; c.avg = r2(c.total / c.n); }
  return o;
}
export const firstYear = R => Math.min(+ymd().slice(0,4), ...live(R,'tx').map(x => +x.f.slice(0,4)));

// ---------- fijos: lo que se repite ----------
export const CADA = [['1',L('Cada mes','Every month')],['quincena',L('Cada quincena','Twice a month')],['semana',L('Cada semana','Every week')],['2',L('Cada 2 meses','Every 2 months')],['3',L('Cada 3 meses','Every 3 months')],['6',L('Cada 6 meses','Every 6 months')],['12',L('Cada año','Every year')]];
const plusD = (f, n) => ymd(new Date(+f.slice(0,4), +f.slice(5,7)-1, +f.slice(8,10)+n));
export function nextDate(f, cada, dia) {
  const m = ym(f), d = +f.slice(8,10), last = daysIn(m);
  if (cada === 'semana') return plusD(f,7);
  if (cada === 'quincena') return d < 15 ? `${m}-15` : d < last ? `${m}-${last}` : `${addM(m,1)}-15`;
  const n = addM(m, +cada || 1); return `${n}-${p2(Math.min(dia || d, daysIn(n)))}`;
}
const alike = (a, b) => { a = norm(a); b = norm(b); return a === b || Math.min(a.length,b.length) >= 4 && (a.startsWith(b) || b.startsWith(a)); };
// Ya confirmado, saltado, o anotado aparte (a mano o por foto) cerca de esa fecha
function settled(R, x, f) {
  const o = R[x.id + ':' + f]; if (o && !o.open) return true;
  const w = x.cada === 'semana' ? 2 : 5, a = plusD(f,-w), b = plusD(f,w);
  return live(R,'tx').some(t => t.t === x.t && t.f >= a && t.f <= b && !t.id.startsWith(x.id + ':') && alike(t.d, x.n));
}
function pendDates(R, x, from, to, max = 99) {
  const out = []; for (let f = x.f, i = 0; f <= to && !(x.end && f >= x.end) && i < 3000 && out.length < max; i++, f = nextDate(f, x.cada, x.dia)) if (f >= from && !settled(R,x,f)) out.push(f);
  return out;
}
// Lo que falta por confirmar: hasta dos meses atrás y lo que queda de este mes
export function fixDue(R, now = ymd()) {
  const end = `${ym(now)}-${daysIn(ym(now))}`, from = plusD(now,-62);
  return live(R,'fix').flatMap(x => pendDates(R,x,from,end).map(f => ({x, f, due:f <= now}))).sort((a,b) => a.f < b.f ? -1 : a.f > b.f ? 1 : 0);
}
export const fixNext = (R, x, now = ymd()) => pendDates(R, x, plusD(now,-62), plusD(now,800), 1)[0] || x.f;
// Fechas de ese mes que faltan: pausar las salta todas
export const fixMonth = (R, x, m) => pendDates(R, x, `${m}-01`, `${m}-${daysIn(m)}`);
export const fixPaused = (R, x, now = ymd()) => Object.values(R).filter(o => o.skip && o.del && !o.open && o.id.startsWith(x.id + ':') && ym(o.id.slice(-10)) >= ym(now)).sort((a,b) => a.id < b.id ? -1 : 1);
// Al reactivar sigue desde hoy, sin cobrar lo que estuvo cancelado
export function fixResume(x, now = ymd()) { const {end, ...y} = x; for (let i = 0; y.f < now && i < 3000; i++) y.f = nextDate(y.f, y.cada, y.dia); return y; }
export const fixes = R => live(R,'fix').filter(x => !x.end);
export const fixAmt = (R, x) => { const r = settings(R).rate; return x.two ? (r > 0 ? r2(x.a/r) : 0) : x.a; };
export const fixMonthly = (R, x) => r2(fixAmt(R,x) * (x.cada === 'semana' ? 52/12 : x.cada === 'quincena' ? 2 : 1/(+x.cada || 1)));
// Mismo nombre, una vez por mes, dos meses seguidos y monto parecido: probablemente es fijo
export function fixIdeas(R, now = ymd()) {
  const m = ym(now), by = {}, no = settings(R).noFix || [], fx = live(R,'fix');
  for (const x of live(R,'tx')) if (x.f >= addM(m,-2)) (by[x.t + '|' + norm(x.d)] ??= []).push(x);
  return Object.entries(by).filter(([k,l]) => {
    if (no.includes(k) || fx.some(x => x.t === l[0].t && alike(x.n,l[0].d))) return false;
    const n = i => l.filter(x => ym(x.f) === addM(m,-i)), pair = n(0).length ? [n(0),n(1)] : [n(1),n(2)];
    return pair.every(p => p.length === 1) && n(2).length < 2 && Math.abs(pair[0][0].a - pair[1][0].a) <= pair[1][0].a*.1;
  }).map(([key,l]) => ({key, x:l.sort((a,b) => a.f < b.f ? 1 : -1)[0]})).sort((a,b) => b.x.a - a.x.a).slice(0,3);
}

// ---------- metas por periodo ----------
export const PERIODOS = [[1,L('Mensual','Monthly')],[3,L('Trimestral','Quarterly')],[6,L('6 meses','6 months')],[12,L('Anual','Yearly')]];
const TIPO = {goal:[L('Ahorro','Savings'),L('Aparta','Set aside')], inv:[L('Inversión','Investments'),L('Invierte','Invest')], debt:[L('Pago de deudas','Debt payments'),L('Paga','Pay')]};
const mDiff = (a, b) => (+b.slice(0,4) - +a.slice(0,4))*12 + +b.slice(5,7) - +a.slice(5,7);
const cents = v => r2(Math.ceil(Math.max(0,v)*100 - 1e-6)/100);
export const targetName = (R, x) => x.val ? `${x.ref && R[x.ref] ? R[x.ref].n : TIPO.inv[0]} · ${L('valor a','value by')} ${mName(addM(x.m0,x.meses-1),1)}` : `${x.ref && R[x.ref] ? R[x.ref].n : TIPO[x.tipo][0]} · ${(PERIODOS.find(p => p[0] === x.meses) || PERIODOS[3])[1].toLowerCase()}`;
// Lo que se apartó, invirtió o pagó en un mes para esa meta
const moved = (R, x, m) => sum(live(R,'move').filter(v => v.rk === x.tipo && !v.cargo && ym(v.f) === m && (!x.ref || v.ref === x.ref) && R[v.ref] && !R[v.ref].del), v => v.a);
// Valor total de las inversiones al cerrar un mes
const valAt = (R, x, m) => sum(live(R,'inv').filter(i => !x.ref || i.id === x.ref), i => invHist(R,i).filter(h => ym(h.f) <= m).pop()?.v || 0);
export function targetState(R, x, now = ymd()) {
  // Meta por valor total: por dentro se mide lo que falta crecer desde el inicio del plazo; por fuera se muestra el valor
  if (x.val) { const {val, rep, ...y} = x, m = ym(now), b = addM(x.m0,-1), v0 = valAt(R,x,b < m ? b : m), A = r2(x.a - v0), t = targetState(R, {...y, a:Math.max(0,A), v:1}, now); return {...t, x, done:r2(v0 + t.done), ...(t.proj ? {proj:r2(v0 + t.proj)} : {}), ...(A <= 0 && t.s !== 'proxima' ? {s:'lograda'} : {})}; }
  const putIn = x.v ? (R, x, m) => r2(valAt(R,x,m) - valAt(R,x,addM(m,-1))) : moved;
  const m = ym(now), n = x.meses, gone = mDiff(x.m0,m), k = x.rep && gone > 0 ? Math.floor(gone/n) : 0, from = addM(x.m0,k*n), to = addM(from,n-1), i = mDiff(from,m);
  const all = Array.from({length:n}, (_,j) => ({m:addM(from,j), a:addM(from,j) <= m ? putIn(R,x,addM(from,j)) : 0})), done = sum(all, r => r.a);
  const past = Array.from({length:Math.min(k,6)}, (_,j) => { const f = addM(from,-(j+1)*n), a = sum(Array.from({length:n}, (_,h) => putIn(R,x,addM(f,h))), v => v); return {from:f, to:addM(f,n-1), a, ok:a >= x.a}; });
  const o = {x, from, to, n, done, rows:all, past, base:cents(x.a/n), quota:0, need:0, next:0, gap:0, mine:0};
  // Una meta de deudas nunca pide más de lo que se debe
  const owe = x.tipo === 'debt' ? sum(live(R,'debt').filter(d => !x.ref || d.id === x.ref), d => Math.max(0,debtLeft(R,d))) : Infinity;
  o.left = r2(Math.max(0, Math.min(x.a - done, owe)));
  if (i < 0) return {...o, s:'proxima', next:o.base};
  if (i >= n) return {...o, s:done >= x.a ? 'lograda' : 'terminada'};
  if (!o.left) return {...o, s:'lograda'};
  const rest = n - i, before = r2(done - all[i].a); o.mine = all[i].a;
  o.quota = cents(Math.min(x.a - before, o.left + o.mine)/rest); o.need = r2(Math.max(0, Math.min(o.left, o.quota - o.mine)));
  o.next = rest > 1 ? cents((o.left - o.need)/(rest-1)) : 0;
  o.gap = r2(done - x.a*i/n); // atraso (−) o adelanto (+) frente a los meses ya cerrados
  const days = daysIn(m) - +now.slice(8,10);
  o.days = days; o.s = rest === 1 && days <= 7 && o.need > 0 ? 'cierre' : o.gap < -x.a*.01 ? 'atras' : i && done > x.a*(i+1)/n ? 'adelante' : 'bien';
  if (i) o.proj = r2(before + before/i*rest); // si sigue igual que hasta ahora
  return o;
}
export const targets = (R, now) => live(R,'target').map(x => targetState(R,x,now)).sort((a,b) => { const w = {cierre:0,atras:1,bien:2,adelante:3,proxima:4,lograda:5,terminada:6}; return w[a.s] - w[b.s] || a.n - b.n; });
// Dos metas del mismo tipo se llenan con el mismo dinero: manda la que más pide. Las de cuentas distintas se suman.
function askOf(l, k) { const by = {}; let all = 0; for (const t of l) if (t.x.ref) by[t.x.ref] = Math.max(by[t.x.ref]||0, t[k]); else all = Math.max(all, t[k]); return r2(Math.max(all, sum(Object.values(by), v => v))); }
// Lo que suele sobrar al mes antes de ahorrar e invertir (meses completos con ingreso)
export function usualRoom(R, now = ymd(), withDebt) {
  const l = [1,2,3].map(i => month(R,addM(ym(now),-i))).filter(x => x.inc > 0 && x.exp > 0); return l.length ? r2(sum(l, x => x.inc - x.exp - (withDebt ? 0 : x.debt))/l.length) : null;
}
export function cutIdeas(R, now = ymd()) {
  let l = [1,2,3].map(i => month(R,addM(ym(now),-i))).filter(x => x.exp > 0); if (!l.length) l = [month(R,ym(now))];
  const by = {}; for (const x of l) for (const [c,v] of Object.entries(x.cats)) if (!NEED.includes(c)) by[c] = (by[c]||0) + v/l.length;
  return Object.entries(by).map(([c,v]) => ({c, avg:r2(v), save:Math.round(v*.2)})).filter(x => x.save >= 1).sort((a,b) => b.save - a.save).slice(0,3);
}
// Todo junto: cuánto toca este mes, si alcanza y qué hacer
export function targetPlan(R, now = ymd()) {
  const S = settings(R), $ = n => money(n,S.cur), l = targets(R,now), on = l.filter(t => t.quota > 0), cur = month(R,ym(now)), out = [];
  const T = Object.fromEntries(['goal','inv','debt'].map(k => { const w = on.filter(t => t.x.tipo === k); return [k,{quota:askOf(w,'quota'), need:askOf(w,'need'), n:w.length}]; }));
  const need = r2(T.goal.need + T.inv.need + T.debt.need), quota = r2(T.goal.quota + T.inv.quota + T.debt.quota);
  const cuotas = sum(live(R,'debt').filter(d => !d.card), d => debtDue(R,d,now).need), fijos = sum(fixDue(R,now).filter(e => e.x.t === 'gasto' && ym(e.f) === ym(now)), e => fixAmt(R,e.x));
  const free = r2(cur.free - Math.max(0, cuotas - T.debt.need) - fijos), usual = usualRoom(R,now,T.debt.quota > 0);
  const short = r2(Math.max(0, need && cur.inc ? need - free : 0, usual === null ? 0 : quota - Math.max(0,usual)));
  // Tono: señalar y sugerir, nunca regañar. id sirve para ocultar esa sugerencia por este mes.
  const hush = S.hush || [], add = (id, i, h, p, o) => hush.includes(`${ym(now)}:${id}`) || out.push({id, i, h, p, ...o});
  for (const t of on) {
    const nm = targetName(R,t.x), id = t.x.id, v = TIPO[t.x.tipo][1].toLowerCase();
    if (t.s === 'cierre') add(id,'clock',`${nm}: ${t.days ? t.days === 1 ? L('queda 1 día','1 day left') : L(`quedan ${t.days} días`,`${t.days} days left`) : L('termina hoy','ends today')}`,L(`Faltan ${$(t.left)}. Si puedes, es buen momento para completarla.`,`${$(t.left)} to go. If you can, it’s a good time to finish it.`));
    else if (t.s === 'atras') add(id,'flag',L(`${nm}: un poco por debajo de lo previsto`,`${nm}: a little behind plan`),t.need ? L(`Si puedes, ${v} ${$(t.need)} más este mes. Con ${$(t.quota)} al mes llegas a tiempo.`,`If you can, ${v} ${$(t.need)} more this month. At ${$(t.quota)} a month you’ll get there on time.`) : L(`Este mes ya cumpliste. Con ${$(t.next)} al mes llegas a tiempo.`,`You’re done for this month. At ${$(t.next)} a month you’ll get there on time.`));
    else if (t.s === 'adelante') add(id,'check',L(`${nm}: vas ${$(t.gap)} adelante`,`${nm}: you’re ${$(t.gap)} ahead`),t.next ? L(`Desde el próximo mes te basta con ${$(t.next)}.`,`From next month, ${$(t.next)} is enough.`) : L('Ya casi llegas.','You’re almost there.'));
  }
  if (need && !cur.inc) add('ingreso','plus',L(`Agrega tu ingreso de ${mName(ym(now))}`,`Add your ${mName(ym(now))} income`),L('Así te digo si te alcanza para tus metas.','Then I can tell you if it covers your goals.'),{go:'plan'});
  else if (short > 0) {
    let got = 0; const cuts = []; for (const c of cutIdeas(R,now)) if (got < short) { got += c.save; cuts.push(c); }
    if (need > free) add('justo','flag',L('Este mes viene justo','This month looks tight'),L(`Después de cuotas y fijos te quedan ${$(Math.max(0,free))}, y tus metas piden ${$(need)}.`,`After payments and bills you have ${$(Math.max(0,free))} left, and your goals ask for ${$(need)}.`));
    else add('justo','flag',L('Tus metas van un poco altas','Your goals are a little high'),L(`Piden ${$(quota)} al mes y sueles tener ${$(Math.max(0,usual))} libres.`,`They ask for ${$(quota)} a month and you usually have ${$(Math.max(0,usual))} free.`));
    for (const c of cuts) add('cut'+c.c,c.c,L(`Una idea: ${$(c.save)} menos en ${c.c}`,`One idea: ${$(c.save)} less on ${tr(c.c)}`),L(`Sueles gastar unos ${$(c.avg)} al mes. Sería un 20% menos.`,`You usually spend about ${$(c.avg)} a month. That’s 20% less.`),{cut:1});
    if (got < short) add('ajuste','repeat',L('O ajusta la meta','Or adjust the goal'),L('Darle más tiempo o bajar el monto también funciona.','More time or a smaller amount works too.'));
  } else if (need) add('alcanza','check',L('Te alcanza este mes','This month covers it'),L(`Después de cuotas, fijos y metas te quedan ${$(r2(free-need))}.`,`After payments, bills and goals you have ${$(r2(free-need))} left.`));
  const extra = cur.tx.filter(x => x.t === 'ingreso' && x.c !== 'Sueldo').sort((a,b) => b.a - a.a)[0], late = on.find(t => t.s === 'atras');
  if (late && extra && need <= free) { const v = Math.min(extra.a, free, late.left, r2(Math.max(-late.gap, late.need))); if (v > 0) add('extra','plus',L(`¿Y si usas parte de ${extra.d}?`,`What about using part of ${extra.d}?`),L(`Te entraron ${$(extra.a)} extra. Hasta ${$(v)} te acercarían a tu meta.`,`You got ${$(extra.a)} extra. Up to ${$(v)} would bring you closer to your goal.`)); }
  const pl = S.plan || {}, set = !!(pl.ahorro || pl.inversion || Object.keys(S.budgets||{}).length);
  const fix = set && (T.goal.quota > (pl.ahorro||0) || T.inv.quota > (pl.inversion||0)) ? {ahorro:Math.max(pl.ahorro||0,T.goal.quota), inversion:Math.max(pl.inversion||0,T.inv.quota)} : null;
  return {list:l, on, T, need, quota, free, usual, short, tips:out, fix};
}

// ---------- categorías y texto ----------
const word = (hay, w) => new RegExp('(^|[^a-z0-9])' + w.replace(/[.*+?^${}()|[\]\\]/g,'\\$&') + '($|[^a-z0-9])').test(hay);
export const guess = (desc, R, t) => classify(desc, R, t).c;
// sure = false cuando no hay ninguna pista: ahí la app pregunta.
export function classify(desc, R = {}, t = 'gasto') {
  const n = norm(desc), ok = c => ({c, sure:true});
  if (!n) return {c: t === 'ingreso' ? 'Sueldo' : 'Otros', sure:false};
  // Primero lo que la persona ya corrigió antes
  const past = live(R,'tx').filter(x => x.t === t && norm(x.d) === n).sort((a,b) => b.u - a.u)[0];
  if (past) return ok(past.c);
  if (t === 'ingreso') return ok(/sueldo|salario|quincena|nomina|payroll|salary|paycheck|wage/.test(n) ? 'Sueldo' : /venta|vendi|\bsale\b|\bsold\b/.test(n) ? 'Ventas' : /freelance|proyecto|cliente|extra|project|client|side/.test(n) ? 'Trabajos extra' : 'Otros ingresos');
  let best = '', cat = 'Otros';
  for (const [c, ws] of Object.entries(CATS)) for (const w of ws) if (w.length > best.length && word(n, w)) { best = w; cat = c; }
  return {c:cat, sure:!!best};
}
const INC = /\b(sueldo|salario|quincena|nomina|cobre|me pagaron|ingreso|deposito|vendi|venta|salary|paycheck|payroll|wages|got paid|income|deposit|sold)\b/;
// "café 5, uber 12.30 ayer, mercado 80" → tres movimientos
export function parseText(text, R = {}, today = ymd()) {
  const S = settings(R), out = [];
  // "sueldo 500 y 20000 bs" = un pago mixto: dos partes con el mismo nombre
  const bs = '(?:bs\\.?|bolivares|bolívares|bolos|ves|bolivars)', us = '(?:\\$|usd|dolares|dólares|dollars)', n = '\\d[\\d.,]*', join = '\\s*(?:y|and|\\+|más|mas|plus)\\s*';
  if (S.cur2 === 'VES') text = String(text).replace(new RegExp(`([^\\n;,\\d$]*?)(\\$?\\s*${n})\\s*${us}?${join}(${n})\\s*${bs}(?![a-z])`,'gi'), (_, d, a, b) => `${d} ${a}\n${d} ${b} bs\n`).replace(new RegExp(`([^\\n;,\\d$]*?)(${n})\\s*${bs}${join}(\\$?\\s*${n})\\s*${us}?(?![a-z\\d])`,'gi'), (_, d, a, b) => `${d} ${a} bs\n${d} ${b}\n`);
  for (let part of String(text).split(/\n|;|,(?=\s)|\s+(?:y|and)\s+(?=\D+\d)/)) {
    part = part.trim(); if (!part) continue;
    const y = /\b(ayer|yesterday)\b/i.test(part), nums = part.match(/\d[\d.,]*/g);
    if (!nums) continue;
    const raw = nums[nums.length-1], a = num(raw);
    if (!(a > 0)) continue;
    const isBs = !!S.cur2 && (S.cur2 === 'VES' ? /\d\s*(bs|bol[ií]vares|bolivars|bolos|ves)\b|\bbs\.?\s*\d/i.test(part) : new RegExp('\\b'+S.cur2+'\\b','i').test(part));
    let d = part.slice(0, part.lastIndexOf(raw)) + ' ' + part.slice(part.lastIndexOf(raw)+raw.length);
    d = d.replace(/\b(ayer|hoy|yesterday|today|bs\.?|bol[ií]vares|bolivars|bolos|ves|usd|eur|cop|mxn|dolares|dollars|euros|pesos)(?=\s|$)/gi,' ').replace(/[$€£:]/g,' ').replace(/^\s*(gasté|gaste|pagué|pague|compré|compre|spent|bought|paid)(?=\s)/i,' ').replace(/\s+/g,' ').replace(/^\s*(en|de|on|for)\s+/i,'').replace(/\s+(por|en|de|a|for|on|at)\s*$/i,'').trim();
    const t = INC.test(norm(part)) ? 'ingreso' : 'gasto';
    const dt = new Date(+today.slice(0,4), +today.slice(5,7)-1, +today.slice(8,10) - (y ? 1 : 0));
    out.push({t, a, two:isBs, d: d ? d[0].toUpperCase()+d.slice(1) : L('Sin nombre','No name'), ...classify(d,R,t), f: ymd(dt)});
  }
  return out;
}
export function findDate(s, today = ymd()) {
  let m = s.match(/\b(20\d\d)[-/.](\d{1,2})[-/.](\d{1,2})\b/), y, mo, d;
  if (m) [, y, mo, d] = m.map(Number);
  else if ((m = s.match(/\b(\d{1,2})[-/.](\d{1,2})[-/.](\d{4}|\d{2})\b/))) {
    [, d, mo, y] = m.map(Number); if (y < 100) y += 2000;
    if (mo > 12 && d <= 12) [d, mo] = [mo, d];
  } else return '';
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return '';
  const f = `${y}-${p2(mo)}-${p2(d)}`;
  return f <= today && y > 2000 ? f : '';
}
// ¿Entró o salió? Se decide con lo que dice el documento, no a ojo. Cada e trae las pistas de una línea:
// {a, s:'+'|'-'|'' signo impreso, col:'in'|'out'|'' columna, bal:saldo|null, src:'cuenta'|'tarjeta'|'recibo'|'', x:texto, clase, ai, hint: como lo anotó antes}
// Devuelve {t, ok}; ok = false si falta una prueba o las pistas se contradicen: entonces se pregunta.
const INW = /\b(payroll|direct dep\w*|nomina|sueldo|salary|deposit|deposito|received|recibid[oa]|recibiste|abono|refund|reembolso|devolucion|cashback|interest (paid|payment|earned)|intereses ganados)\b|\b(zelle|transfer\w*|payment|pago|pago movil|money)( \w+){0,2} (from|de parte de)\b/;
const OUTW = /\b(purchase|compra|sent|enviad[oa]|enviaste|withdrawal|retiro|atm|fee|comision|bill pay|debit card)\b|\b(zelle|transfer\w*|payment|pago|pago movil|money)( \w+){0,2} (to|a|para)\b/;
export function orient(l) {
  const G = 'gasto', I = 'ingreso', no = t => t === G ? I : G, out = l.map(() => null);
  const word = e => { const x = norm(e.x); if (e.src === 'tarjeta' && (/\b(payment|pago|thank you|gracias|refund|devolucion|credit)\b/.test(x) || /^(pago_tarjeta|devolucion)$/.test(e.clase))) return I; const a = INW.test(x), b = OUTW.test(x); return a !== b ? (a ? I : G) : e.clase === 'devolucion' ? I : ''; };
  const guess1 = e => word(e) || e.hint || (e.clase === 'compra' ? G : '');
  for (const src of new Set(l.map(e => e.src || 'cuenta'))) {
    const ix = l.map((e,i) => i).filter(i => (l[i].src || 'cuenta') === src), card = src === 'tarjeta';
    // 1. Saldo: si después de la línea hay más dinero, entró. Vale en orden de fecha o al revés.
    const by = step => ix.map((i,k) => { const p = l[ix[k+step]]; if (!p || p.bal == null || l[i].bal == null) return ''; const d = l[i].bal - p.bal; return Math.abs(Math.abs(d) - l[i].a) < .015 ? ((d > 0) !== card ? I : G) : ''; });
    const A = by(-1), B = by(1), n = z => z.filter(Boolean).length, bal = n(A) === n(B) ? null : n(A) > n(B) ? A : B, useBal = bal && n(bal) > 1;
    // 2. Signo: si solo lo llevan los de un lado, los que no lo llevan son del otro
    const has = k => ix.some(i => l[i].s === k), full = i => l[i].s || (has('-') ? '+' : has('+') ? '-' : '');
    const sign = i => { const k = full(i); return !k ? '' : k === '+' ? I : G; };
    // En una tarjeta (o si las compras salen "al revés") el signo significa lo contrario
    let yes = 0, nope = 0; for (const i of ix) { const g = guess1(l[i]), k = sign(i); if (g && k) g === k ? yes++ : nope++; } const flip = nope > yes && (nope > 1 || card) || card && !yes && !nope;
    ix.forEach((i,k) => {
      const e = l[i], w = word(e), g = guess1(e), sg = sign(i) && (flip ? no(sign(i)) : sign(i)), ev = useBal && bal[k] || (e.col === 'in' ? I : e.col === 'out' ? G : '');
      if (ev) out[i] = {t:ev, ok:true};
      else if (sg) out[i] = {t:sg, ok:!g || g === sg};
      else if (g || src === 'recibo') out[i] = {t:g || e.ai || G, ok:!e.ai || !g || e.ai === g};
      else out[i] = {t:e.ai || G, ok:false};
    });
  }
  return out;
}
// Cómo la persona ha anotado siempre ese nombre: solo sirve si nunca lo usó para los dos lados
export function sideOf(R, d) {
  const n = norm(d), t = new Set(); if (n) for (const y of Object.values(R)) if (!y.del && (norm(y.d) === n || y.s && norm(y.s) === n)) { if (y.k === 'tx') t.add(y.t); else if (y.k === 'paso') t.add(PASO[y.c] > 0 ? 'ingreso' : PASO[y.c] < 0 ? 'gasto' : '?'); }
  return t.size === 1 && !t.has('?') ? [...t][0] : '';
}
// Un estado de cuenta trae un saldo {tipo:'tarjeta'|'inversion', n, a, f}: ¿de cuál de las tuyas es y hace falta cambiar algo?
// {same: la que coincide por nombre, l: opciones, s:'igual'|'vieja'|'preguntar'}
export function acctMatch(R, x) {
  const debt = x.tipo === 'tarjeta', all = debt ? live(R,'debt') : live(R,'inv'), hit = x.n ? all.filter(o => similar(o.n,x.n)) : [], cs = debt ? cards(R) : all;
  const same = hit.find(o => norm(o.n) === norm(x.n)) || (hit.length === 1 ? hit[0] : null) || (!x.n && cs.length === 1 ? cs[0] : null), l = [...new Set([...(same ? [same] : []), ...hit, ...cs])].slice(0,4); if (!same) return {same, l, s:'preguntar'};
  const now = debt ? debtLeft(R,same) : invVal(R,same), v = debt ? debtVal(R,same) : invLast(R,same);
  return {same, l, s:(v ? v.f : same.f) > x.f ? 'vieja' : Math.abs(now - x.a) < .01 ? 'igual' : 'preguntar'};
}
// Lo que se guarda al aceptar. o = la que ya existe, o null para crearla
export function acctSave(R, x, o, t = Date.now()) {
  const v = ref => ({id:uid(), k:'val', ref, a:r2(x.a), f:x.f, t, via:'foto'}), extra = {}; for (const k of ['cuota','dia','tasa']) if (x[k] > 0) extra[k] = x[k];
  if (o) { const add = {}; for (const k in extra) if (!(o[k] > 0)) add[k] = extra[k]; return [...(x.tipo === 'tarjeta' && Object.keys(add).length ? [{...o, ...add}] : []), v(o.id)]; }
  const id = uid(), it = x.tipo === 'tarjeta' ? {id, k:'debt', n:x.n || L('Tarjeta de crédito','Credit card'), total:r2(x.a), cuota:0, dia:0, tasa:0, ...extra, f:x.f, card:1} : {id, k:'inv', n:x.n || L('Mi inversión','My investment'), tipo:x.clase || 'Otra', base:r2(x.base > 0 ? x.base : x.a), adj:0, f:x.f};
  return [it, v(id)];
}
// Texto sacado de una foto sin IA: busca el TOTAL; si no hay, cada línea con monto.
export function parseReceipt(text, R = {}, today = ymd()) {
  const S = settings(R), lines = text.split('\n').map(x => x.trim()).filter(Boolean);
  const amt = l => { const m = l.match(/-?\d[\d.,]*[.,]\d{2}(?!\d)/g); return m ? Math.abs(num(m[m.length-1])) : NaN; };
  const two = S.cur2 === 'VES' && /\bbs\.?\b/i.test(text), f = findDate(text, today) || today, nof = !findDate(text, today);
  const tot = lines.filter(l => /total/i.test(l) && !/sub\s*-?\s*total|items|art[ií]culos/i.test(l)).map(amt).filter(x => x > 0);
  if (tot.length) {
    const d = lines.find(l => /[a-záéíóúñ]{3}/i.test(l) && !/total|fecha|factura|rif|seniat|\bdate\b|invoice|receipt|\d{5}/i.test(l)) || L('Compra','Purchase');
    return [{t:'gasto', a:Math.max(...tot), two, d:d.slice(0,40), ...classify(d,R), f, nof}];
  }
  const rows = lines.map(l => ({l, a:amt(l)})).filter(x => x.a > 0 && /[a-záéíóúñ]{3}/i.test(x.l)), side = orient(rows.map(({l,a}) => ({a, x:l, s:/[-−–]\s*[$€]?\s*\d[\d.,]*\s*$|\(\s*[$€]?\d[\d.,]*\)/.test(l) ? '-' : /\+\s*[$€]?\s*\d/.test(l) ? '+' : '', hint:INC.test(norm(l)) ? 'ingreso' : ''})));
  return rows.map(({l,a}, i) => {
    const d = l.replace(/-?[$€]?\s*\d[\d.,/:-]*/g,' ').replace(/\s+/g,' ').trim().slice(0,40) || L('Compra','Purchase'), t = side[i].t;
    return {t, dir:side[i].ok || classify(d,R,t).sure && t === 'gasto', a, two, d, ...classify(d,R,t), f:findDate(l,today) || f, nof:nof && !findDate(l,today)};
  });
}
// Montos de una línea: con símbolo, decimales o miles; sin porcentajes, fechas ni ganancias con signo
const amts = l => [...(l || '').matchAll(/([+\-−]\s*)?([$€£]|\b(?:bs|usd|eur)\b\.?)?\s*(\d[\d.,]*)(\s*%)?/gi)].filter(m => !m[1] && !m[4] && (m[2] || /[.,]\d{2}$/.test(m[3]) || /\d[.,]\d{3}/.test(m[3])) && !/^\d{1,2}[.]\d{1,2}[.]\d{2,4}$/.test(m[3])).map(m => num(m[3])).filter(x => x > 0);
// Estado de cuenta de una deuda leído sin IA
export function parseDebt(text, R = {}) {
  const S = settings(R), lines = text.split('\n').map(x => x.trim()).filter(Boolean), no = /disponible|available|limite de credito|credit limit|anterior|previous/;
  const near = (want, get, bad = no) => { for (const [i,l] of lines.entries()) { const n = norm(l); if (want.test(n) && !bad.test(n)) { const v = get(l) || get(lines[i+1] || ''); if (v) return v; } } return 0; };
  const amt = l => amts(l)[0], min = /minimo|minimum|cuota|pago mensual|monthly payment/;
  const cuota = near(min, amt), skip = new RegExp(no.source + '|' + min.source);
  const a = near(/saldo (total|actual|pendiente|al corte|insoluto)|deuda total|total adeudado|(current|new|outstanding|statement) balance/, amt, skip) || near(/saldo|balance|deuda|adeud|total/, amt, skip) || Math.max(0, ...lines.filter(l => !no.test(norm(l))).flatMap(amts));
  const due = near(/vence|vencimiento|fecha limite|limite de pago|due|pagar antes/, l => findDate(l,'2999-12-31'), /^$/), tasa = near(/tasa|interes|\bapr\b|\btea\b|\btna\b|rate/, l => num(l.match(/(\d[\d.,]*)\s*%/)?.[1]), /^$/);
  return a ? {a:r2(a), cuota:cuota < a ? r2(cuota) : 0, dia:due ? +due.slice(8,10) : 0, tasa:tasa > 0 && tasa < 1000 ? tasa : 0, n:'', two:S.cur2 === 'VES' && /\bbs\.?(?![a-z])/i.test(text), odd:''} : null;
}
// Comprobante de un pago o transferencia leído sin IA
export function parsePay(text, R = {}, today = ymd()) {
  const S = settings(R), l = parseReceipt(text,R,today), a = Math.max(0, ...(l.length ? l.map(x => x.a) : text.split('\n').flatMap(amts)));
  return a ? {a:r2(a), n:l.length === 1 && l[0].d !== L('Compra','Purchase') ? l[0].d : '', two:S.cur2 === 'VES' && /\bbs\.?(?![a-z])/i.test(text), odd:'', f:findDate(text,today) || today} : null;
}
// Foto de una cuenta de inversión leída sin IA: el monto junto a "valor total", "saldo", etc.; si no, el más grande.
export function parseBalance(text, R = {}, today = ymd()) {
  const S = settings(R), lines = text.split('\n').map(x => x.trim()).filter(Boolean);
  const strong = /(valor|saldo|balance|patrimonio|value|equity)\s*(total|de (la|tu) cuenta|actual|neto|del portafolio)?|total\s*(balance|value|equity)|portafolio|portfolio/, bad = /disponible|available|efectivo|cash|ganancia|gain|rendimiento|aportad|invertid[oa]|deposit/;
  let a = 0;
  for (const want of [l => strong.test(l) && /total|cuenta|portafolio|portfolio|patrimonio|net/.test(l), l => strong.test(l), l => /\btotal\b/.test(l)]) {
    const i = lines.findIndex((l,i) => { const n = norm(l); return want(n) && !bad.test(n) && (amts(l).length || amts(lines[i+1]).length); });
    if (i >= 0) { a = (amts(lines[i]).length ? amts(lines[i]) : amts(lines[i+1]))[0]; break; }
  }
  if (!a) a = Math.max(0, ...lines.filter(l => !bad.test(norm(l))).flatMap(amts));
  return a ? {a:r2(a), two:S.cur2 === 'VES' && /\bbs\.?(?![a-z])/i.test(text), odd:'', f:findDate(text, today) || today, n:'', tipo:'', base:0} : null;
}
// ---------- repetidos ----------
const gap = (a, b) => Math.abs(Date.parse(a) - Date.parse(b)) / 864e5;
const COMMON = new Set(['pago','pagos','compra','compras','transferencia','tarjeta','banco','cuenta','movil','debito','credito','consumo','deposito','para','desde','payment','purchase','transfer','card','bank','debit']);
const words = t => norm(t).split(/[^a-z0-9]+/).filter(w => w.length >= 4 && !/^\d+$/.test(w) && !COMMON.has(w));
export const similar = (a, b) => alike(a,b) || words(a).some(w => words(b).includes(w));
const sameAmt = (R, x, y) => { const r = settings(R).rate; return !x.two ? Math.abs(y.a - x.a) < .01 : y.o ? Math.abs(y.o.a - x.a) < .01 : r > 0 && Math.abs(y.a - x.a/r) <= Math.max(.01, y.a*.01); };
// Compara lo leído con lo ya registrado, uno a uno: si hay un café anotado y la foto trae dos, solo uno es repetido.
// Devuelve por cada línea null o {y, sure}. sure = mismo monto, fecha y nombre; si no, conviene preguntar.
export function findDups(R, list) {
  const whole = y => y.sp ? {a:y.sp.a, o:y.o && {...y.o, a:y.sp.o}} : {a:y.a, o:y.o}; // un monto partido en dos cuenta entero, una sola vez
  const have = [...live(R,'tx').filter(y => !y.sp?.i).map(y => ({y, t:y.t, n:[y.d, y.s], label:y.d, ...whole(y), f:y.f})),
    ...live(R,'paso').filter(y => !y.sp?.i).flatMap(y => (PASO[y.c] ? [PASO[y.c]] : [1,-1]).map(g => ({y, t:g > 0 ? 'ingreso' : 'gasto', n:[y.d, y.s], label:y.d, ...whole(y), f:y.f}))),
    ...live(R,'move').filter(y => (!y.cargo || y.s) && !y.sp?.i && R[y.ref] && !R[y.ref].del).map(y => ({y, move:1, t:(y.a < 0) ? 'ingreso' : 'gasto', n:[R[y.ref].n, y.s], label:`${y.cargo ? L('Deuda:','Debt:') : y.rk === 'debt' ? L('Pago de','Payment to') : y.a < 0 ? L('Retiro de','Withdrawal from') : L('Aporte a','Money added to')} ${R[y.ref].n}`, a:Math.abs(y.sp ? y.sp.a : y.a), f:y.f}))];
  const pairs = [];
  list.forEach((x,i) => have.forEach((h,j) => {
    if (h.t !== x.t || !sameAmt(R,x,h)) return;
    const d = gap(x.f,h.f), sim = h.n.some(n => n && similar(n,x.d));
    if (d > (sim ? (x.nof ? 10 : 3) : h.move ? 3 : x.a % 1 ? 1 : 0)) return;
    pairs.push({i, j, h, sure: sim && !d && (!h.move || !!h.y.s && norm(h.y.s) === norm(x.d)) && !x.nof, score: d + (sim ? 0 : 20) + (h.move ? 5 : 0)});
  }));
  const out = list.map(() => null), used = new Set();
  for (const p of pairs.sort((a,b) => a.score - b.score)) if (!out[p.i] && !used.has(p.j)) { used.add(p.j); out[p.i] = {id:p.h.y.id, label:p.h.label, f:p.h.f, sure:p.sure}; }
  return out;
}
// ---------- pasar un movimiento a Deudas ----------
// how: 'pago' = era un pago de esa deuda · 'compra' = se compró con esa tarjeta · 'debo' = aún se debe, o es dinero prestado
// inn = ya estaba dentro de lo que se debe (true/false); undefined = la fecha lo dice. Devuelve lo que hay que guardar.
export const debtDoubt = (R, x, d) => x.f <= (debtVal(R,d) || d).f;
const isIn = x => x.t === 'ingreso' || x.k === 'paso' && PASO[x.c] > 0;
export function toDebt(R, x, how, d, inn, t = Date.now()) {
  const flag = inn === true ? {pre:1} : inn === false ? {post:t} : {}, {u, del, pre, post, ...o} = x;
  if (how === 'compra') { const {pay, ...y} = o; return [{...y, card:d.id, ...flag}]; }
  const mv = {id:uid(), k:'move', rk:'debt', ref:d.id, a:x.a, f:x.f, t, s:x.s || x.d, from:x.id, ...(x.o ? {o:x.o} : {}), ...(x.sp ? {sp:x.sp} : {}), ...(how === 'debo' ? {cargo:1} : {}), ...flag};
  if (isIn(x)) { const {card, pay, ...y} = o; delete mv.s; return [{...y, k:'paso', t:'paso', c:'Me prestaron'}, mv]; } // el dinero sí entró, pero no es ingreso
  return [{...o, del:1}, mv];
}
// El movimiento del que salió un pago o cargo, para poder cambiarlo; si no hay, uno nuevo con los mismos datos
export function origin(R, mv) {
  const y = R[mv.from]?.del && R[mv.from] || Object.values(R).filter(y => y.del && (y.k === 'tx' || y.k === 'paso') && y.f === mv.f && Math.abs(y.a - mv.a) < .01 && mv.s && (y.d === mv.s || y.s === mv.s)).sort((a,b) => b.u - a.u)[0];
  const {del, u, pre, post, ...o} = y || {id:uid(), k:'tx', t:'gasto', d:mv.s || R[mv.ref]?.n || '', c:'Otros', ...(mv.s ? {s:mv.s} : {})}; return {...o, a:mv.a, f:mv.f, ...(mv.o ? {o:mv.o} : {})};
}
// ---------- transferencias: ¿qué fue este dinero? ----------
// Lo que la persona ya respondió para ese nombre: 'gasto|Casa', 'paso|Me devolvieron', 'move|<id>'. '' si no se sabe.
export function known(R, x) {
  const n = norm(x.d), dir = y => y.k === 'tx' ? y.t : y.k === 'move' ? (y.a < 0 ? 'ingreso' : 'gasto') : PASO[y.c] ? (PASO[y.c] > 0 ? 'ingreso' : 'gasto') : x.t;
  const y = [...live(R,'tx'), ...live(R,'paso'), ...live(R,'move').filter(y => y.s && !y.cargo && R[y.ref] && !R[y.ref].del)].filter(y => !y.sp && (norm(y.d) === n || norm(y.s) === n) && dir(y) === x.t).sort((a,b) => b.u - a.u)[0];
  return !y ? '' : y.k === 'move' ? 'move|' + y.ref : `${y.k === 'paso' ? 'paso' : y.t}|${y.c}`;
}
// Sin IA: dos a cuatro palabras sin números y sin pinta de comercio, o una transferencia
export const looksPerson = x => /\b(zelle|transfer\w*|pago movil|venmo|bizum|paypal|nequi|yape)\b/.test(norm(x.d)) || x.sure === false && /^[a-záéíóúñ.]+( [a-záéíóúñ.]+){1,3}$/i.test(x.d.trim()) && !/\b(c\.?a|s\.?a|llc|inc|corp|store|shop|market|inversiones|grupo|tdas?|materiales|bar|grill)\b/i.test(x.d);
// Entró y salió lo mismo en tres días o menos: puede que una cosa compense a la otra
export function matches(l) {
  const c = []; l.forEach((x,i) => l.forEach((y,j) => { if (x.t === 'ingreso' && y.t === 'gasto' && !x.dup && !y.dup && !x.to && !y.to && x.twice !== 2 && y.twice !== 2 && !x.two === !y.two && Math.abs(x.a - y.a) < .01 && gap(x.f,y.f) <= 3) c.push([i, j, gap(x.f,y.f) + (alike(x.d,y.d) ? -4 : 0)]); }));
  const used = new Set(), out = []; for (const [i,j] of c.sort((a,b) => a[2] - b[2])) if (!used.has(i) && !used.has(j)) { used.add(i).add(j); out.push([i,j]); } return out;
}
// Lo mismo para una sola cosa leída de una foto. Devuelve el texto de lo que ya existe, o ''.
export function dupForm(R, kind, x, {ref, s, t} = {}) {
  const S = settings(R), $ = n => money(n, S.cur), eq = (a,b) => Math.abs(a-b) < .01, named = k => live(R,k).find(o => x.n && similar(o.n,x.n)), day = f => dName(f);
  if (!(x.a > 0)) return '';
  if (kind === 'move') {
    const mv = moves(R,ref).find(m => eq(Math.abs(m.a),x.a) && !!m.cargo === (s === 'cargo') && (m.a < 0) === (s === '-1') && gap(m.f,x.f) <= 3);
    if (mv) return L(`${R[ref].n}: ${$(x.a)} el ${day(mv.f)}`,`${R[ref].n}: ${$(x.a)} on ${day(mv.f)}`);
    const o = s === 'cargo' ? null : live(R,'tx').find(y => y.t === (s === '-1' ? 'ingreso' : 'gasto') && eq(y.a,x.a) && gap(y.f,x.f) <= 1 && (similar(y.d, R[ref].n) || x.n && similar(y.d,x.n)));
    return o ? L(`${o.d}: ${$(o.a)} el ${day(o.f)}, en tus ${o.t}s`,`${o.d}: ${$(o.a)} on ${day(o.f)}, in your ${o.t === 'ingreso' ? 'income' : 'expenses'}`) : '';
  }
  if (kind === 'inv') { const v = ref && live(R,'val').find(v => v.ref === ref && v.f === x.f && eq(v.a,x.a)); return v ? L(`${R[ref].n}: ${$(v.a)} el ${day(v.f)}`,`${R[ref].n}: ${$(v.a)} on ${day(v.f)}`) : ''; }
  if (kind === 'debt') { const d = named('debt') || live(R,'debt').find(d => eq(debtLeft(R,d),x.a) || eq(d.total,x.a)); return d ? L(`${d.n}: debes ${$(Math.max(0,debtLeft(R,d)))}`,`${d.n}: you owe ${$(Math.max(0,debtLeft(R,d)))}`) : ''; }
  if (kind === 'goal') { const g = named('goal') || live(R,'goal').find(g => eq(goalHas(R,g),x.a)); return g ? L(`${g.n}: tienes ${$(goalHas(R,g))}`,`${g.n}: you have ${$(goalHas(R,g))}`) : ''; }
  if (kind === 'fix') { const f = live(R,'fix').find(f => f.t === (t || 'gasto') && x.n && similar(f.n,x.n)); return f ? `${f.n}: ${$(fixAmt(R,f))}` : ''; }
  return '';
}

// ---------- plan del mes: repartir lo que entra ----------
export function plan(R, m, now = ymd()) {
  const S = settings(R), x = month(R, m), P = S.plan || {}, isCur = m === ym(now);
  const cuotas = isCur ? sum(live(R,'debt').filter(d => d.cuota && !d.card), d => { const u = debtDue(R,d,now); return u.s === 'proxima' ? 0 : Math.min(d.cuota, Math.max(0,u.left) + (u.paid||0)); }) : 0;
  const o = {inc:x.inc, debt:Math.max(cuotas, x.debt), ahorro:P.ahorro||0, inversion:P.inversion||0, cats:S.budgets||{}, used:x};
  o.set = !!(o.ahorro || o.inversion || Object.keys(o.cats).length);
  o.total = r2(o.debt + o.ahorro + o.inversion + sum(Object.values(o.cats), v => v)); o.rest = r2(o.inc - o.total);
  // Lo planeado que todavía no se ha apartado este mes
  o.pend = r2(Math.max(0, o.ahorro - Math.max(0,x.goal)) + Math.max(0, o.inversion - Math.max(0,x.inv)));
  return o;
}
const NEED = ['Mercado','Casa','Servicios','Salud','Transporte','Educación'];
// Propuesta según lo que de verdad se gasta: lo necesario completo, los gustos
// recortados hasta 30% si no alcanza, y de 10% a 20% del ingreso para ahorro.
export function suggest(R, m, now = ymd()) {
  const p = plan(R, m, now), inc = p.inc; if (!(inc > 0)) return null;
  let h = [1,2,3].map(i => month(R, addM(m,-i))).filter(x => x.exp > 0); if (!h.length) h = [p.used].filter(x => x.exp > 0);
  const step = 10 ** (Math.floor(Math.log10(inc)) - 2) / 2, up = v => r2(Math.ceil(v/step - 1e-9)*step), down = v => r2(Math.max(0, Math.floor(v/step + 1e-9)*step));
  const avg = {}; for (const x of h) for (const [c,v] of Object.entries(x.cats)) avg[c] = (avg[c]||0) + v/h.length;
  const free = inc - p.debt, need = sum(Object.keys(avg).filter(c => NEED.includes(c)), c => up(avg[c])), fun = Object.keys(avg).filter(c => !NEED.includes(c));
  const funAll = sum(fun, c => up(avg[c])), k = funAll ? Math.max(.7, Math.min(1, (free - need - inc*.1)/funAll)) : 1;
  const cats = {}; for (const c of Object.keys(avg)) cats[c] = NEED.includes(c) ? up(avg[c]) : Math.max(step, down(up(avg[c])*k));
  return {cats, ahorro:down(Math.min(inc*.2, free - sum(Object.values(cats), v => v))), months:h.length, trimmed:k < 1};
}

// ---------- primeros pasos ----------
// Guía para quien empieza. null cuando ya no hace falta: pasos hechos, ocultada, o ya usa la app.
// link = {drive, ia}: qué está ya conectado en este aparato
export function guide(R, link = {}) {
  const off = settings(R).guia || [], any = (...k) => k.some(k => live(R,k).length), tx = live(R,'tx');
  if (off.includes('todo') || tx.length >= 15) return null;
  const l = [{id:'conectar', opt:1, ok:!!(link.drive && link.ia)}, {id:'ingreso', ok:tx.some(x => x.t === 'ingreso')}, {id:'gasto', ok:tx.some(x => x.t === 'gasto')}, {id:'fijo', opt:1, ok:any('fix')}, {id:'cuentas', opt:1, ok:any('debt','goal','inv','target')}].map(s => ({...s, ok:s.ok || off.includes(s.id)}));
  const now = l.find(s => !s.ok); return now ? {l, now:now.id, n:l.indexOf(now) + 1} : null;
}
// ---------- recomendaciones ----------
export function tips(R, now = ymd()) {
  const S = settings(R), $ = n => money(n, S.cur), m = ym(now), day = +now.slice(8,10), cur = month(R,m), prev = month(R,addM(m,-1)), out = [];
  const add = (w, i, h, p, go) => out.push({w, i, h, p, go});
  const debts = live(R,'debt').filter(d => debtLeft(R,d) > 0);
  for (const d of debts) {
    const s = debtDue(R,d,now);
    if (s.s === 'vencida') add(100,'alert',L(`La cuota de ${d.n} ya venció`,`Your ${d.n} payment is overdue`),L(`Era el día ${s.due} y faltan ${$(s.need)}. Si ya la pagaste, regístrala.`,`It was due on day ${s.due} and ${$(s.need)} is missing. If you already paid, add it.`),'deudas');
    else if (s.s === 'pendiente' && s.in <= 7) add(90,'clock',L(`${d.n} vence ${s.in === 0 ? 'hoy' : s.in === 1 ? 'mañana' : `en ${s.in} días`}`,`${d.n} is due ${s.in === 0 ? 'today' : s.in === 1 ? 'tomorrow' : `in ${s.in} days`}`),L(`Aparta ${$(s.need)} antes de gastar en otra cosa.`,`Set aside ${$(s.need)} before spending on anything else.`),'deudas');
  }
  if (cur.inc > 0 && cur.free < 0) add(95,'alert',L('Este mes está saliendo más de lo que entra','More is going out than coming in this month'),L(`Vas ${$(-cur.free)} por encima de tus ingresos.`,`You’re ${$(-cur.free)} over your income.`),'movimientos');
  if (!cur.inc) add(98,'plus',L(`Falta tu ingreso de ${mName(m)}`,`Your ${mName(m)} income is missing`),L('Agrégalo para saber cuánto te queda disponible de verdad.','Add it to see what you really have available.'),'plan');
  const pl = plan(R,m,now);
  if (cur.inc && pl.set && pl.rest < 0) add(75,'alert',L('Tu plan suma más de lo que entra','Your plan adds up to more than you earn'),L(`Repartiste ${$(-pl.rest)} de más. Baja algún límite.`,`You planned ${$(-pl.rest)} too much. Lower a limit.`),'plan');
  if (cur.inc && !pl.set) add(58,'plan',L('Reparte tu ingreso','Split your income'),L(`Tienes ${$(cur.inc)} este mes. Decide cuánto va a cada cosa.`,`You have ${$(cur.inc)} this month. Decide how much goes where.`),'plan');
  for (const [c,b] of Object.entries(S.budgets||{})) if (b > 0) {
    const x = cur.cats[c] || 0;
    if (x > b) add(85,'alert',L(`Te pasaste del límite en ${c}`,`You went over your ${tr(c)} limit`),L(`Llevas ${$(x)} de ${$(b)}.`,`You’ve spent ${$(x)} of ${$(b)}.`),'movimientos');
    else if (x === b) add(35,'check',L(`Usaste todo lo de ${c}`,`You’ve used all of ${tr(c)}`),L(`Llegaste justo a los ${$(b)} que planeaste.`,`You hit exactly the ${$(b)} you planned.`),'movimientos');
    else if (x >= b*.8) add(70,'clock',L(`Cerca del límite en ${c}`,`Close to your ${tr(c)} limit`),L(`Te quedan ${$(b-x)} para lo que falta del mes.`,`You have ${$(b-x)} for the rest of the month.`),'movimientos');
  }
  // Mismo tramo del mes pasado, para comparar parejo
  const same = {}; for (const x of prev.tx) if (x.t === 'gasto' && +x.f.slice(8,10) <= day) same[x.c] = (same[x.c]||0) + x.a;
  const up = Object.entries(cur.cats).filter(([c,x]) => same[c] > 0 && x > same[c]*1.25 && x - same[c] > cur.exp*.05).sort((a,b) => (b[1]-same[b[0]]) - (a[1]-same[a[0]]))[0];
  if (up) add(65,'up',L(`Gastaste más en ${up[0]}`,`You spent more on ${tr(up[0])}`),L(`${$(up[1])} frente a ${$(same[up[0]])} a esta altura del mes pasado.`,`${$(up[1])} versus ${$(same[up[0]])} by this point last month.`),'movimientos');
  const rep = {}; for (const x of cur.tx) if (x.t === 'gasto') (rep[norm(x.d)] ??= []).push(x);
  const small = Object.values(rep).filter(v => v.length >= 4).map(v => ({d:v[0].d, n:v.length, a:sum(v,x=>x.a)})).sort((a,b) => b.a-a.a)[0];
  if (small) add(50,'repeat',L(`${small.d}: ${small.n} veces este mes`,`${small.d}: ${small.n} times this month`),L(`En total suma ${$(small.a)}.`,`It adds up to ${$(small.a)}.`),'movimientos');
  const rated = debts.filter(d => d.tasa > 0).sort((a,b) => b.tasa-a.tasa);
  if (rated.length && debts.length > 1) add(60,'debt',L(`${rated[0].n} es tu deuda más cara`,`${rated[0].n} is your most expensive debt`),L(`Cobra ${rated[0].tasa}% al año. Todo pago extra ahorra más intereses ahí que en las otras.`,`It charges ${rated[0].tasa}% a year. Any extra payment saves more interest there than on the others.`),'deudas');
  for (const g of live(R,'goal')) {
    const miss = r2((g.meta||0) - goalHas(R,g)); if (!g.meta) continue;
    if (miss <= 0) { add(40,'check',L(`Completaste ${g.n}`,`You completed ${g.n}`),L(`Ya tienes ${$(goalHas(R,g))}.`,`You have ${$(goalHas(R,g))}.`),'ahorros'); continue; }
    if (g.fin && ym(g.fin) >= m) { const n = Math.max(1,(+g.fin.slice(0,4)-+m.slice(0,4))*12 + +g.fin.slice(5,7) - +m.slice(5,7)); add(45,'goal',L(`${g.n}: ${$(Math.ceil(miss/n*100)/100)} al mes`,`${g.n}: ${$(Math.ceil(miss/n*100)/100)} a month`),L(`Con eso llegas en ${mName(g.fin,1)}. Te faltan ${$(miss)}.`,`That gets you there by ${mName(g.fin,1)}. ${$(miss)} to go.`),'ahorros'); }
  }
  for (const t of targets(R,now)) if (!(S.hush||[]).includes(`${m}:${t.x.id}`)) {
    const n = targetName(R,t.x), v = TIPO[t.x.tipo][1].toLowerCase();
    if (t.s === 'cierre') add(56,'clock',L(`Tu meta termina ${t.days ? `en ${t.days} día${t.days > 1 ? 's' : ''}` : 'hoy'}`,`Your goal ends ${t.days ? `in ${t.days} day${t.days > 1 ? 's' : ''}` : 'today'}`),L(`${n}. Faltan ${$(t.left)}, si puedes.`,`${n}. ${$(t.left)} to go, if you can.`),'metas');
    else if (t.s === 'atras' && t.need) add(59,'flag',L('Una meta va un poco por debajo','One goal is a little behind'),L(`${n}. Si puedes, ${v} ${$(t.need)} más este mes.`,`${n}. If you can, ${v} ${$(t.need)} more this month.`),'metas');
    else if (t.s === 'lograda' && t.to >= m) add(57,'check',L('¡Meta cumplida!','Goal reached!'),L(`${n}: llegaste a ${$(t.done)}.`,`${n}: you got to ${$(t.done)}.`),'metas');
  }
  if (cur.inc > 0 && !cur.goal && cur.free > 0 && day >= 10) add(55,'goal',L('Todavía no has ahorrado este mes','You haven’t saved this month yet'),L(`Tienes ${$(cur.free)} disponibles. Aunque sea poco, aparta algo.`,`You have ${$(cur.free)} available. Even a little helps.`),'ahorros');
  return out.sort((a,b) => b.w - a.w);
}

export function sample(now = ymd()) {
  const R = {}, m = ym(now), D = +now.slice(8,10); let n = 0;
  const put = o => { const id = o.id || 'ej' + (++n); R[id] = {id, u:1, ...o}; return id; };
  const at = (mm,d) => `${mm}-${p2(Math.min(d, daysIn(mm)))}`;
  const list = [[L('Alquiler','Rent'),320,1],[tr('Mercado'),84.2,2],[L('Café','Coffee'),4.5,3],['Uber',7.8,4],['Netflix',9.99,5],['Internet',30,6],[L('Almuerzo','Lunch'),14,8],[tr('Mercado'),66.35,9],[L('Café','Coffee'),4.5,10],[L('Farmacia','Pharmacy'),18.4,11],['Uber',6.2,12],[L('Cena','Dinner'),32,13],[L('Café','Coffee'),5,15],['Zara',48,16],[tr('Mercado'),71.1,17],['Gym',35,18],[L('Cine','Movies'),12,20],[L('Café','Coffee'),4.5,21],[L('Gasolina','Gas'),20,22],['Uber',9.1,24]];
  for (const [mm,f] of [[m,1],[addM(m,-1),.86]]) {
    put({k:'tx',t:'ingreso',a:1450,d:tr('Sueldo'),c:'Sueldo',f:at(mm,1)});
    for (const [d,a,day] of list) if (mm !== m || day <= D) put({k:'tx',t:'gasto',a:r2(day === 1 || d === 'Netflix' ? a : a*f),d,c:guess(d),f:at(mm,day)});
  }
  if (D >= 15) put({k:'tx',t:'ingreso',a:260,d:L('Proyecto extra','Side project'),c:'Trabajos extra',f:at(m,15)});
  for (const [t,n,a,c,d] of [['ingreso',tr('Sueldo'),1450,'Sueldo',1],['gasto',L('Alquiler','Rent'),320,'Casa',1],['gasto','Netflix',9.99,'Suscripciones',5],['gasto','iCloud',2.99,'Suscripciones',Math.max(1,D-1)],['gasto',L('Plan del teléfono','Phone plan'),18,'Servicios',28]]) put({k:'fix',t,n,a,c,cada:'1',dia:d,f:at(m,d)});
  put({k:'fix',t:'gasto',n:L('Seguro del carro','Car insurance'),a:480,c:'Servicios',cada:'12',dia:10,f:at(addM(m,2),10)});
  const s = at(addM(m,-4),1);
  const c = put({k:'debt',n:L('Tarjeta Visa','Visa card'),total:1200,cuota:150,dia:28,tasa:24,f:s}), p = put({k:'debt',n:L('Préstamo de mamá','Loan from mom'),total:600,cuota:50,dia:15,tasa:0,f:s});
  [150,150,0,200].forEach((a,i) => a && put({k:'move',rk:'debt',ref:c,a,f:at(addM(m,i-4),20)}));
  [50,50,50,50].forEach((a,i) => put({k:'move',rk:'debt',ref:p,a,f:at(addM(m,i-4),14)}));
  if (D >= 14) put({k:'move',rk:'debt',ref:p,a:50,f:at(m,14)});
  const v = put({k:'goal',n:L('Viaje a la playa','Beach trip'),base:180,meta:900,fin:at(addM(m,6),1),f:s}), e = put({k:'goal',n:L('Fondo de emergencia','Emergency fund'),base:700,meta:2000,fin:'',f:s});
  put({k:'move',rk:'goal',ref:v,a:120,f:at(addM(m,-1),5)}); put({k:'move',rk:'goal',ref:v,a:100,f:at(m,1)}); put({k:'move',rk:'goal',ref:e,a:80,f:at(m,1)});
  const i = put({k:'inv',n:L('Fondo indexado','Index fund'),tipo:'Fondo',base:850,adj:0,f:s}), z = put({k:'inv',n:L('Certificado del banco','Bank certificate'),tipo:'Plazo fijo',base:400,adj:0,f:s});
  [[862,404],[841.5,408],[914.3,412]].forEach((v,j) => [i,z].forEach((ref,q) => put({k:'val',ref,a:v[q],t:1,f:at(addM(m,j-3),25),...(q ? {} : {via:'foto'})})));
  put({k:'move',rk:'inv',ref:i,a:75,f:at(m,1)});
  put({k:'target',tipo:'goal',a:1500,meses:12,m0:addM(m,-5)}); put({k:'target',tipo:'inv',a:225,meses:3,m0:addM(m,-1),rep:1});
  put({...DEFAULTS, u:1, budgets:{Casa:320,Mercado:250,Servicios:35,Transporte:60,Salud:60,Restaurantes:80,Compras:60,Entretenimiento:40,'Suscripciones':15}, plan:{ahorro:250,inversion:75}});
  return R;
}

// ---------- resumen para el asesor ----------
// Lo único que el chat manda a Gemini: totales por mes y categoría, y los nombres de deudas, metas, cuentas y fijos.
// Sin el nombre de la persona, su correo ni la lista de movimientos.
export function brief(R, now = ymd()) {
  const S = settings(R), m = ym(now), cur = month(R,m), cats = x => Object.fromEntries(Object.entries(x.cats).sort((a,b) => b[1]-a[1]).map(([c,v]) => [tr(c),r2(v)])), p = S.plan || {};
  return {
    today:now, currency:S.cur, day_of_month:+now.slice(8,10), days_in_month:daysIn(m),
    this_month:{income:cur.inc, spent:cur.exp, debt_payments:cur.debt, saved:cur.goal, invested:cur.inv, available:cur.free, by_category:cats(cur)},
    previous_months:[1,2,3].map(i => addM(m,-i)).map(k => [k, month(R,k)]).filter(([,x]) => x.inc || x.exp).map(([k,x]) => ({month:k, income:x.inc, spent:x.exp, by_category:cats(x)})),
    monthly_limits:Object.fromEntries(Object.entries(S.budgets || {}).map(([c,v]) => [tr(c),v])), monthly_plan:{savings:p.ahorro || 0, investments:p.inversion || 0},
    recurring:live(R,'fix').filter(x => !x.end).map(x => ({name:x.n, type:x.t === 'ingreso' ? 'income' : 'expense', amount:fixAmt(R,x), repeats:(CADA.find(c => c[0] === x.cada) || CADA[0])[1]})),
    debts:live(R,'debt').map(d => ({name:d.n, owed:Math.max(0,debtLeft(R,d)), monthly_payment:d.cuota || 0, due_day:d.dia || null, annual_interest_percent:d.tasa || null, credit_card:!!d.card})),
    savings:live(R,'goal').map(g => ({name:g.n, saved:goalHas(R,g), target:g.meta || null, by:g.fin || null})),
    investments:live(R,'inv').map(i => ({name:i.n, value:invVal(R,i), put_in:invIn(R,i)})),
    goals:targets(R,now).map(t => ({name:targetName(R,t.x), amount:t.x.a, left:t.left, status:{atras:'behind',bien:'on track',adelante:'ahead',lograda:'reached',proxima:'not started',cierre:'ending soon',terminada:'ended'}[t.s] || t.s}))
  };
}
