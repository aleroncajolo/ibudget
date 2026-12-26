// Archivos además de fotos: Excel, CSV, Word, texto y OFX del banco. Se abren en el propio aparato, sin librerías.
import {CATS, INCATS, num, ymd, classify, settings, r2, norm, orient, sideOf} from './core.js';
import {L, EN} from './lang.js';

export const ACCEPT = 'image/*,application/pdf,.pdf,.csv,.tsv,.txt,.xlsx,.xls,.docx,.ofx,.qfx,text/csv,text/plain,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const p2 = n => String(n).padStart(2,'0');
const plain = s => s.replace(/<[^>]*>/g,'').replace(/&#(x?)([\da-f]+);/gi, (_, x, n) => { try { return String.fromCodePoint(parseInt(n, x ? 16 : 10)); } catch { return ''; } }).replace(/&nbsp;/g,' ').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&apos;/g,"'").replace(/&amp;/g,'&');
const tidy = rows => rows.map(r => Array.from(r, c => String(c ?? '').replace(/\s+/g,' ').trim())).filter(r => r.some(Boolean));

export function csvRows(t) {
  // El separador que más se repite por igual entre líneas, sin contar lo que va entre comillas
  const ls = t.replace(/"[^"]*"/g,'').split(/\r?\n/).filter(l => l.trim()).slice(0,40), score = s => { const c = {}; for (const l of ls) { const n = l.split(s).length - 1; if (n) c[n] = (c[n] || 0) + 1; } return Math.max(0, ...Object.values(c)); };
  const sep = ['\t',';',',','|'].reduce((a, b) => score(b) > score(a) ? b : a); if (score(sep) < 2) return null;
  const rows = [[]]; let v = '', q = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (q) { if (c !== '"') v += c; else if (t[i+1] === '"') { v += c; i++; } else q = false; }
    else if (c === '"' && !v.trim()) { q = true; v = ''; }
    else if (c === sep) { rows.at(-1).push(v); v = ''; }
    else if (c === '\n') { rows.at(-1).push(v); v = ''; rows.push([]); }
    else if (c !== '\r') v += c;
  }
  rows.at(-1).push(v); return tidy(rows);
}
export function ofxRows(t) {
  const g = (b, k) => plain((new RegExp(`<${k}>([^<\\r\\n]*)`,'i').exec(b) || [])[1] || '');
  return [['Date','Description','Amount'], ...t.split(/<STMTTRN>/i).slice(1).map(b => [g(b,'DTPOSTED').replace(/^(\d{4})(\d\d)(\d\d).*/,'$1-$2-$3'), g(b,'NAME') || g(b,'MEMO'), g(b,'TRNAMT')])];
}
export const htmlRows = t => tidy([...t.matchAll(/<tr[\s>][\s\S]*?<\/tr>/gi)].map(m => [...m[0].matchAll(/<t[dh][\s>][\s\S]*?<\/t[dh]>/gi)].map(c => plain(c[0]))));

// Excel: strings compartidos, qué estilos son fecha y las celdas de cada hoja
export function sheetRows(xml, strings = '', styles = '', d1904 = false) {
  const text = s => plain([...s.replace(/<rPh[\s\S]*?<\/rPh>/g,'').matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map(m => m[1]).join('')), at = (s, k) => (new RegExp(`\\b${k}="([^"]*)"`).exec(s) || [])[1];
  const ss = [...strings.matchAll(/<si>([\s\S]*?)<\/si>|<si\/>/g)].map(m => text(m[1] || ''));
  const own = {}; for (const m of styles.matchAll(/<numFmt\s[^>]*>/g)) own[at(m[0],'numFmtId')] = plain(at(m[0],'formatCode') || '').replace(/"[^"]*"|\[[^\]]*\]|\\./g,'');
  const isDate = [...((/<cellXfs[\s\S]*?<\/cellXfs>/.exec(styles) || [''])[0]).matchAll(/<xf\s[^>]*>/g)].map(m => { const n = +at(m[0],'numFmtId'); return n >= 14 && n <= 17 || n === 22 || /[dy]/i.test(own[n] || ''); });
  const rows = [];
  for (const r of xml.matchAll(/<row[\s>][\s\S]*?<\/row>/g)) {
    const row = []; let j = 0;
    for (const m of r[0].matchAll(/<c(\s[^>]*?)?(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const a = m[1] || '', ref = /^[A-Z]+/.exec(at(a,'r') || ''); if (ref) j = [...ref[0]].reduce((n, c) => n*26 + c.charCodeAt(0) - 64, 0) - 1;
      const t = at(a,'t'), v = (/<v(?:\s[^>]*)?>([\s\S]*?)<\/v>/.exec(m[2] || '') || [])[1]; let o = '';
      if (t === 'inlineStr') o = text(m[2] || ''); else if (v !== undefined) {
        if (t === 's') o = ss[+v] ?? ''; else if (t === 'str' || t === 'b' || t === 'e') o = plain(v); else if (t === 'd') o = v.slice(0,10);
        else if (isDate[+at(a,'s') || 0] && +v > 0) o = new Date(Date.UTC(1899,11,30) + (Math.floor(+v) + (d1904 ? 1462 : 0))*864e5).toISOString().slice(0,10);
        else o = String(+(+v).toPrecision(12)); // sin colas de decimales, tipo 12.300000000000001
      }
      if (j < 60) row[j] = o; j++;
    }
    rows.push(row);
  }
  return tidy(rows);
}
const MON = {jan:1,ene:1,feb:2,mar:3,apr:4,abr:4,may:5,jun:6,jul:7,aug:8,ago:8,sep:9,set:9,oct:10,nov:11,dec:12,dic:12};
function monthName(s) { // "Dec 24, 2026", "24-dic-2026", "24 de diciembre de 2026"
  const w = norm(s), m = /\b([a-z]{3})[a-z]*\.?/.exec(w.replace(/\b(de|del|of)\b/g,' ')), n = w.match(/\d+/g); if (!m || !MON[m[1]] || !n || n.length < 2) return '';
  let [a, b] = n.map(Number); if (a > 31) [a, b] = [b, a]; if (b < 100) b += 2000; return a >= 1 && a <= 31 && b > 2000 && b < 2100 ? `${b}-${p2(MON[m[1]])}-${p2(a)}` : '';
}
// 03/04 puede ser marzo o abril: se decide mirando toda la columna
export function dateCol(vals, today = ymd()) {
  const sp = vals.map(v => /^\D*(\d{1,2})[-/.](\d{1,2})[-/.](\d{4}|\d{2})\b/.exec(v)).filter(Boolean).map(m => [+m[1], +m[2], +m[3] < 100 ? +m[3] + 2000 : +m[3]]);
  const okD = sp.every(x => x[1] <= 12), okM = sp.every(x => x[0] <= 12), late = (d, m) => sp.filter(x => `${x[2]}-${p2(x[m])}-${p2(x[d])}` > today).length;
  const mdy = okD !== okM ? okM : late(0,1) !== late(1,0) ? late(1,0) < late(0,1) : EN;
  return v => {
    const m = /^\D*(\d{1,2})[-/.](\d{1,2})[-/.](\d{4}|\d{2})\b/.exec(v);
    if (m) { const y = +m[3] < 100 ? +m[3] + 2000 : +m[3], [mo, d] = mdy ? [+m[1], +m[2]] : [+m[2], +m[1]]; return mo >= 1 && mo <= 12 && d >= 1 && d <= 31 ? `${y}-${p2(mo)}-${p2(d)}` : ''; }
    const i = /^\s*(20\d\d)[-/.]?(\d\d)[-/.]?(\d\d)(?!\d)/.exec(v); return i && +i[2] <= 12 && +i[3] <= 31 ? `${i[1]}-${i[2]}-${i[3]}` : monthName(v);
  };
}
const money = v => { const s = String(v || '').trim(); if (!/\d/.test(s) || /[a-z]{4}/i.test(s)) return NaN; const a = num(s.replace(/[a-z$€£]+\.?/gi,'')); return /^\(.*\)$|-\s*$|\b(dr|db)\b/i.test(s) ? -Math.abs(a) : a; };
// Busca la fila de títulos y dice qué columna es cada cosa
export function columns(rows) {
  const K = {f:/^(fecha|date|posting|posted|transaction date|trans\.? date|f\.)|\b(fecha|date)\b/, d:/descrip|concept|detalle|detail|comercio|merchant|payee|\bname\b|nombre|memo|movimiento|glosa|beneficiario/, out:/debit|debito|cargo|egreso|retiro|withdraw|salida|money out|paid out|gasto/, in:/credit|credito|abono|ingreso|deposit|entrada|money in|paid in|haber/, a:/amount|monto|importe|valor|cantidad|total/, t:/^(type|tipo|transaction type|tipo de movimiento|debit\/credit|cr\/dr|details)$/, m:/^(currency|moneda|divisa)/};
  for (let i = 0; i < Math.min(rows.length, 40); i++) {
    const h = rows[i].map(norm), c = {}; if (h.some(x => x.length > 60)) continue;
    const find = (k, not = /$^/) => { const j = h.findIndex((x, j) => K[k].test(x) && !not.test(x) && !Object.values(c).includes(j)); if (j >= 0) c[k] = j; };
    find('f'); find('t'); find('m'); find('a',/balance|saldo|original/); find('d',/balance|saldo/); if (c.a === undefined) { find('out',/balance|saldo|card/); find('in',/balance|saldo|card/); }
    if (c.f !== undefined && (c.a ?? c.out ?? c.in) !== undefined) return {...c, i};
  }
  return null;
}
// Deja las fechas como AAAA-MM-DD para que nadie confunda día y mes
export function fixDates(rows) {
  const c = columns(rows); if (!c) return {rows, head:0}; const f = dateCol(rows.slice(c.i+1).map(r => r[c.f] || ''));
  return {rows:rows.map((r, i) => i <= c.i ? r : r.map((v, j) => j === c.f ? f(v) || v : v)), head:c.i + 1};
}
// Tabla del banco → movimientos, con las pistas para saber si entró o salió. null si no se reconocen las columnas.
// n = número de línea, el mismo que ve la IA en chunks()
export function tableRows(rows, R = {}, today = ymd()) {
  const c = columns(rows); if (!c) return null; const S = settings(R), body = rows.slice(c.i+1), date = dateCol(body.map(r => r[c.f] || ''), today), title = rows.slice(0,c.i+1).flat().join(' '), hb = rows[c.i].findIndex(h => /balance|saldo/.test(norm(h)) && !/original/.test(norm(h)));
  return body.map((r, i) => {
    let a, col = '', s = ''; const raw = r[c.a] || '';
    if (c.a !== undefined) { a = money(raw); s = a < 0 ? '-' : /\+/.test(raw) ? '+' : ''; } else { const o = Math.abs(money(r[c.out])) || 0, n = Math.abs(money(r[c.in])) || 0; a = n || o; col = n ? 'in' : 'out'; }
    const f = date(r[c.f] || ''), d = (r[c.d] || '').slice(0,60), k = norm(r[c.t] || ''); if (!f || !a || /^(saldo|balance|total|beginning balance|ending balance|opening balance)\b/.test(norm(d))) return null;
    if (/^(debit|debito|cargo|dr|d|gasto|expense|egreso|withdrawal)$/.test(k)) col = 'out'; else if (/^(credit|credito|abono|cr|c|h|ingreso|income|deposit)$/.test(k)) col = 'in';
    const cur = norm(r[c.m] || '').toUpperCase(), bs = /^(VES|VEF|VED|BS\.?|BOLIVARES)$/.test(cur) || !cur && /\bbs\.?\b|bol[ií]var/i.test(title + ' ' + (r[c.a ?? c.out] || '')), two = !!S.cur2 && (S.cur2 === 'VES' ? bs : cur === S.cur2), b = hb >= 0 && /\d/.test(r[hb] || '') ? money(r[hb]) : NaN;
    return {n:i+1, a:r2(Math.abs(a)), s, col, bal:isNaN(b) ? null : b, x:`${d} ${r[c.t] || ''}`, src:/\b(credit card|tarjeta de credito|card no|card number)\b/.test(norm(title)) ? 'tarjeta' : '', d:d || L('Sin nombre','No name'), f:f <= today ? f : today, nof:f > today, two, odd:!two && /^[A-Z]{3}$/.test(cur) && cur !== S.cur ? cur : ''};
  }).filter(Boolean);
}
// Junta la tabla con lo que entendió la IA (ai: línea → {d, clase, src, t...}). Montos, fechas y signo salen siempre de la tabla.
export function tableTx(rows, R = {}, today = ymd(), ai) {
  const l = tableRows(rows, R, today); if (!l) return null;
  const votes = ai ? [...ai.values()].map(x => x.src) : [], src = l[0]?.src || (votes.filter(v => v === 'tarjeta').length > votes.length/2 ? 'tarjeta' : ''), of = x => ai?.get(x.n), g = x => classify(x.d,R,'gasto');
  const side = orient(l.map(x => { const y = of(x); return {...x, src, clase:y ? y.clase : g(x).sure ? 'compra' : '', ai:y?.t, hint:sideOf(R,x.d) || y && sideOf(R,y.d)}; }));
  return l.map((x, i) => {
    const {t, ok} = side[i], y = of(x), same = y && y.t === t, fit = y && y.cat !== 'Otros' && (t === 'gasto' ? y.cat in CATS : INCATS.includes(y.cat)), d = y?.d || x.d, base = {t, src, dir:ok || !ai && t === 'gasto' && g(x).sure, a:x.a, two:x.two, odd:x.odd, d, f:x.f, nof:x.nof};
    return y ? {...base, clase:y.clase, ...(same ? {c:y.c, sure:y.sure, opts:y.opts} : {opts:[], ...(fit ? {c:y.cat, sure:true} : classify(d,R,t))})} : {...base, ...classify(d,R,t)};
  });
}

async function unzip(buf) {
  const v = new DataView(buf), n = buf.byteLength; let e = n - 22; while (e >= 0 && v.getUint32(e,true) !== 0x06054b50) e--; if (e < 0) throw 0;
  const out = {}; let p = v.getUint32(e+16,true);
  for (let k = v.getUint16(e+10,true); k-- && v.getUint32(p,true) === 0x02014b50;) {
    const m = v.getUint16(p+10,true), size = v.getUint32(p+20,true), nl = v.getUint16(p+28,true), o = v.getUint32(p+42,true); out[new TextDecoder().decode(new Uint8Array(buf,p+46,nl))] = {m, size, o};
    p += 46 + nl + v.getUint16(p+30,true) + v.getUint16(p+32,true);
  }
  return {names:Object.keys(out), text:async name => {
    const f = out[name]; if (!f) return ''; const s = f.o + 30 + v.getUint16(f.o+26,true) + v.getUint16(f.o+28,true), b = new Blob([new Uint8Array(buf,s,f.size)]);
    return new Response(f.m ? b.stream().pipeThrough(new DecompressionStream('deflate-raw')) : b).text();
  }};
}
const no = (es, en) => Object.assign(new Error(L(es,en)), {mine:1});
// Dice qué es cada archivo por su contenido, no por el nombre: {kind:'img'|'pdf'|'doc', f, rows?, text}
export async function openFile(f) {
  if (f.size > 14e6 && !/^image\//.test(f.type)) throw no('El archivo pesa demasiado. Sube uno de menos de 14 MB.','That file is too big. Upload one under 14 MB.');
  if (/^image\//.test(f.type) || /\.(jpe?g|png|heic|heif|webp|gif)$/i.test(f.name)) return {kind:'img', f};
  if (!f.size) throw no('El archivo está vacío.','That file is empty.');
  const buf = await f.arrayBuffer(), u = new Uint8Array(buf), h = String.fromCharCode(...u.slice(0,8)), doc = rows => ({kind:'doc', f, rows, text:rows.map(r => r.join(' | ')).join('\n')});
  if (h.startsWith('%PDF')) return {kind:'pdf', f};
  if (h.startsWith('\xd0\xcf\x11\xe0')) throw no('Es un archivo de Office antiguo o con contraseña. Guárdalo como .xlsx o CSV, sin contraseña, y súbelo otra vez.','That’s an older or password-protected Office file. Save it as .xlsx or CSV, without a password, and upload it again.');
  if (h.startsWith('PK\x03\x04')) {
    try {
      const z = await unzip(buf), sh = z.names.filter(n => /^xl\/worksheets\/[^/]+\.xml$/.test(n)).sort((a, b) => num(a.replace(/\D/g,'')) - num(b.replace(/\D/g,'')));
      if (sh.length) {
        const [ss, st, wb] = await Promise.all(['xl/sharedStrings.xml','xl/styles.xml','xl/workbook.xml'].map(z.text)), all = await Promise.all(sh.map(async n => sheetRows(await z.text(n), ss, st, /date1904="(1|true)"/.test(wb))));
        const good = all.filter(columns), pick = good.length ? good : all; if (pick.some(r => r.length)) return {...doc(pick.flat()), parts:pick};
      }
      if (z.names.includes('word/document.xml')) { const x = await z.text('word/document.xml'), text = plain(x.replace(/<\/w:tc>/g,' | ').replace(/<w:tab\/>/g,' ').replace(/<\/w:(p|tr)>/g,'\n')).replace(/\n\s*\|/g,' |').replace(/\n{2,}/g,'\n').trim(); if (text) return {kind:'doc', f, text}; }
    } catch { throw no('No pude abrir ese archivo. Puede estar dañado. Prueba a guardarlo como CSV o PDF.','I couldn’t open that file. It may be damaged. Try saving it as CSV or PDF.'); }
    throw no('No encontré datos ahí. Sube PDF, Excel, CSV, Word o una foto.','I didn’t find any data there. Upload a PDF, Excel, CSV, Word file or a photo.');
  }
  let t; if (h.startsWith('\xff\xfe')) t = new TextDecoder('utf-16le').decode(buf); else if (h.startsWith('\xfe\xff')) t = new TextDecoder('utf-16be').decode(buf); else {
    if (u.slice(0,2000).includes(0)) throw no('No puedo leer ese tipo de archivo. Sube PDF, Excel, CSV, Word o una foto.','I can’t read that kind of file. Upload a PDF, Excel, CSV, Word file or a photo.');
    try { t = new TextDecoder('utf-8',{fatal:true}).decode(buf); } catch { t = new TextDecoder('windows-1252').decode(buf); }
  }
  if (!t.trim()) throw no('El archivo está vacío.','That file is empty.');
  if (/<STMTTRN>/i.test(t)) return doc(ofxRows(t));
  const rows = /<tr[\s>]/i.test(t) ? htmlRows(t) : csvRows(t); return rows?.length ? doc(rows) : {kind:'doc', f, text:/<(html|body)[\s>]/i.test(t) ? plain(t) : t.trim()};
}
// Para la IA: pedazos de pocas líneas, cada uno con los títulos de la tabla y las líneas numeradas. {text, part: índice de la tabla}
export const MAX = 500;
export function chunks(d, size = 80) {
  const out = []; let total = 0;
  for (const [part, rows] of (d.parts || [d.rows]).entries()) {
    const g = rows ? fixDates(rows) : null, ls = g ? g.rows.map(r => r.join(' | ')) : d.text.split('\n').filter(x => x.trim()), head = ls.slice(0, g?.head || 0), body = ls.slice(head.length).map((x, i) => head.length ? `${i+1}) ${x}` : x); total += body.length;
    for (let i = 0; i < body.length; i += size) out.push({part, text:[...head, ...body.slice(i, i+size)].join('\n').slice(0,40000)});
  }
  if (total > MAX) throw no(`Ese archivo tiene ${total} líneas. Sube hasta ${MAX} a la vez, por ejemplo un mes o dos.`,`That file has ${total} lines. Upload up to ${MAX} at a time, like a month or two.`);
  return out;
}
