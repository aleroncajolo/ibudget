// Arma una hoja de cálculo .xlsx sin librerías. Google Drive la convierte en Google Sheets.
import {live, settings, month, addM, ym, ymd, mName, moves, debtLeft, debtMonths, debtDue, goalHas, invIn, invVal, events, yearCats, MONTHS, plan, sum, r2, SYM} from './core.js';
const x = s => String(s ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'').replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const T = new Uint32Array(256).map((_,n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1; return n; });
const crc = b => { let c = -1; for (const v of b) c = T[(c ^ v) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
function utf8(s) { const o = []; for (const ch of s) { let c = ch.codePointAt(0); if (c < 128) o.push(c); else if (c < 2048) o.push(192|c>>6, 128|c&63); else if (c < 65536) o.push(224|c>>12, 128|c>>6&63, 128|c&63); else o.push(240|c>>18, 128|c>>12&63, 128|c>>6&63, 128|c&63); } return Uint8Array.from(o); }
function zip(files) {
  const le = (n,w) => Array.from({length:w}, (_,i) => n >>> 8*i & 255), parts = [], dir = []; let at = 0;
  for (const [name, text] of files) {
    const n = utf8(name), d = utf8(text), h = [...le(20,2),...le(0x800,2),0,0,0,0,...le(33,2),...le(crc(d),4),...le(d.length,4),...le(d.length,4),...le(n.length,2),0,0];
    dir.push(Uint8Array.from([80,75,1,2,20,0,...h,...Array(10).fill(0),...le(at,4),...n])); const loc = Uint8Array.from([80,75,3,4,...h,...n]); parts.push(loc, d); at += loc.length + d.length;
  }
  const size = dir.reduce((s,d) => s + d.length, 0), all = [...parts, ...dir, Uint8Array.from([80,75,5,6,0,0,0,0,...le(dir.length,2),...le(dir.length,2),...le(size,4),...le(at,4),0,0])];
  const out = new Uint8Array(all.reduce((s,p) => s + p.length, 0)); let p = 0; for (const a of all) { out.set(a, p); p += a.length; } return out;
}
// Estilos: 0 texto · 1 título · 2 encabezado · 3 monto · 4 monto fuerte · 5 nota · 6 fecha · 7 texto fuerte · 8 porcentaje · 9 número grande
const styles = sym => { const f = x(`"${sym}"#,##0.00;[Red]-"${sym}"#,##0.00`), font = (sz,c,b) => `<font>${b ? '<b/>' : ''}<sz val="${sz}"/><color rgb="FF${c}"/><name val="Poppins"/></font>`;
  const xf = (n,fo,fi,b,al='') => `<xf numFmtId="${n}" fontId="${fo}" fillId="${fi}" borderId="${b}" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" ${al}/></xf>`;
  return `<?xml version="1.0" encoding="UTF-8"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="${f}"/></numFmts><fonts count="6">${font(10,'0D1F35')}${font(20,'FFFFFF',1)}${font(10,'FFFFFF',1)}${font(10,'0D1F35',1)}${font(9,'52637A')}${font(18,'0B2C54',1)}</fonts><fills count="5"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>${['0B2C54','1F66B5','EAF1FA'].map(c => `<fill><patternFill patternType="solid"><fgColor rgb="FF${c}"/></patternFill></fill>`).join('')}</fills><borders count="2"><border/><border><left/><right/><top/><bottom style="thin"><color rgb="FFDDE6F1"/></bottom><diagonal/></border></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="10">${xf(0,0,0,1)}${xf(0,1,2,0,'indent="1"')}${xf(0,2,3,0)}${xf(164,0,0,1)}${xf(164,3,4,1)}${xf(0,4,0,0)}${xf(14,0,0,1,'horizontal="left"')}${xf(0,3,4,1)}${xf(9,0,0,1)}${xf(164,5,0,0,'horizontal="left"')}</cellXfs></styleSheet>`; };
const col = i => String.fromCharCode(65 + i), serial = f => Math.round((Date.UTC(+f.slice(0,4), +f.slice(5,7)-1, +f.slice(8,10)) - Date.UTC(1899,11,30)) / 864e5);
const cell = (v,s) => ({v,s}), H = a => a.map(v => cell(v,2)), $ = v => cell(v,3), B = v => cell(v,4), D = f => cell(serial(f),6), N = v => cell(v,5), X = v => cell(v,7);
function sheetXml({title, widths, rows, freeze}) {
  const w = widths.length, all = [[cell(title,1), ...Array(w-1).fill(cell('',1))], [], ...rows];
  return `<?xml version="1.0" encoding="UTF-8"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetPr><tabColor rgb="FF1F66B5"/></sheetPr><sheetViews><sheetView showGridLines="0" workbookViewId="0">${freeze ? `<pane ySplit="${freeze}" topLeftCell="A${freeze+1}" activePane="bottomLeft" state="frozen"/>` : ''}</sheetView></sheetViews><sheetFormatPr defaultRowHeight="22" customHeight="1"/><cols>${widths.map((v,i) => `<col min="${i+1}" max="${i+1}" width="${v}" customWidth="1"/>`).join('')}</cols><sheetData>${all.map((r,i) => `<row r="${i+1}" ht="${i ? r[0]?.s === 9 ? 34 : 22 : 46}" customHeight="1">${r.map((c,j) => { if (c == null) return ''; const {v,s} = typeof c === 'object' ? c : {v:c,s:0}, a = `r="${col(j)}${i+1}" s="${s}"`; return typeof v === 'number' ? `<c ${a}><v>${v}</v></c>` : v === '' ? `<c ${a}/>` : `<c ${a} t="inlineStr"><is><t xml:space="preserve">${x(v)}</t></is></c>`; }).join('')}</row>`).join('')}</sheetData><mergeCells count="1"><mergeCell ref="A1:${col(w-1)}1"/></mergeCells></worksheet>`;
}
export function book(R, now = ymd()) {
  const S = settings(R), m = ym(now), c = month(R,m), p = plan(R,m,now), debts = live(R,'debt'), goals = live(R,'goal'), inv = live(R,'inv'), cap = s => s[0].toUpperCase() + s.slice(1);
  const cats = [...new Set([...Object.keys(p.cats), ...Object.keys(c.cats)])].sort((a,b) => (c.cats[b]||0) - (c.cats[a]||0));
  const line = (n,pl,re) => [n, $(pl), $(re), $(r2(pl-re))], sheets = [
    {name:'Resumen', title:`ibudget · ${cap(mName(m,1))}`, widths:[30,18,18,18], rows:[
      [N('Disponible este mes'),null,N('Debes hoy')], [cell(c.free,9),null,cell(sum(debts, d => Math.max(0,debtLeft(R,d))),9)],
      [N('Ahorrado'),null,N('Invertido')], [cell(sum(goals, g => goalHas(R,g)),9),null,cell(sum(inv, i => invVal(R,i)),9)], [],
      H(['Tu plan del mes','Planeado','Real','Diferencia']), line('Deudas',p.debt,c.debt), line('Ahorro',p.ahorro,c.goal), line('Inversión',p.inversion,c.inv), ...cats.map(k => line(k, p.cats[k]||0, c.cats[k]||0)), [],
      H(['Últimos 6 meses','Entró','Salió','Quedó']), ...[0,1,2,3,4,5].map(i => { const k = addM(m,-i), o = month(R,k); return [cap(mName(k,1)), $(o.inc), $(r2(o.inc-o.free)), B(o.free)]; }), [],
      [N('ibudget actualiza esta hoja sola. Los cambios que hagas aquí no vuelven a la app.')]]},
    {name:'Movimientos', title:'Movimientos', widths:[14,34,20,14,18], freeze:3, rows:[H(['Fecha','Descripción','Categoría','Tipo','Monto']), ...live(R,'tx').sort((a,b) => a.f < b.f ? 1 : -1).map(t => [D(t.f), t.d, t.c, t.t === 'ingreso' ? 'Ingreso' : 'Gasto', $(t.t === 'ingreso' ? t.a : -t.a)])]},
    {name:'Categorías', title:`Gastos por categoría · ${m.slice(0,4)}`, widths:[24,...Array(12).fill(13),16], freeze:3, rows:[H(['Categoría',...MONTHS.map(n => cap(n.slice(0,3))),'Año']), ...Object.entries(yearCats(R,m.slice(0,4))).sort((a,b) => b[1].total-a[1].total).map(([k,o]) => [k, ...o.months.map(v => v ? $(v) : ''), B(o.total)])]},
    {name:'Deudas', title:'Deudas', widths:[30,18,18,18,18], rows:debts.length ? debts.flatMap(d => [[X(d.n), X(''), X(''), X(debtDue(R,d,now).s === 'saldada' ? 'Saldada' : 'Debes hoy'), B(Math.max(0,debtLeft(R,d)))], H(['Mes','Debías','Compras nuevas','Pagaste','Quedó']), ...debtMonths(R,d,now).reverse().map(o => [cap(mName(o.m,1)), $(o.start), $(o.added), $(o.paid), $(o.left)]), []]) : [[N('Todavía no hay deudas.')]]},
    {name:'Ahorros', title:'Ahorros', widths:[30,18,18,16,18], freeze:3, rows:[H(['Meta','Tienes','Objetivo','Avance','Para']), ...goals.map(g => [g.n, B(goalHas(R,g)), g.meta ? $(g.meta) : '', g.meta ? cell(goalHas(R,g)/g.meta,8) : '', g.fin ? cap(mName(g.fin,1)) : ''])]},
    {name:'Inversiones', title:'Inversiones', widths:[30,18,18,18,18], freeze:3, rows:[H(['Inversión','Tipo','Pusiste','Vale hoy','Ganancia']), ...inv.map(i => [i.n, i.tipo, $(invIn(R,i)), B(invVal(R,i)), $(r2(invVal(R,i)-invIn(R,i)))])]},
    {name:'Historial', title:'Historial de todo', widths:[14,16,32,28,18], freeze:3, rows:[H(['Fecha','Sección','Nombre','Qué pasó','Monto']), ...events(R).map(e => [D(e.f), {tx:'Movimientos',debt:'Deudas',goal:'Ahorros',inv:'Inversiones'}[e.s], e.h, e.p, $(e.a)])]}
  ], ns = 'http://schemas.openxmlformats.org/', head = '<?xml version="1.0" encoding="UTF-8"?>', ct = 'application/vnd.openxmlformats-officedocument.spreadsheetml.';
  return zip([
    ['[Content_Types].xml', `${head}<Types xmlns="${ns}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${ct}sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="${ct}styles+xml"/>${sheets.map((_,i) => `<Override PartName="/xl/worksheets/sheet${i+1}.xml" ContentType="${ct}worksheet+xml"/>`).join('')}</Types>`],
    ['_rels/.rels', `${head}<Relationships xmlns="${ns}package/2006/relationships"><Relationship Id="rId1" Type="${ns}officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ['xl/workbook.xml', `${head}<workbook xmlns="${ns}spreadsheetml/2006/main" xmlns:r="${ns}officeDocument/2006/relationships"><sheets>${sheets.map((s,i) => `<sheet name="${s.name}" sheetId="${i+1}" r:id="rId${i+1}"/>`).join('')}</sheets></workbook>`],
    ['xl/_rels/workbook.xml.rels', `${head}<Relationships xmlns="${ns}package/2006/relationships">${sheets.map((_,i) => `<Relationship Id="rId${i+1}" Type="${ns}officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i+1}.xml"/>`).join('')}<Relationship Id="rId99" Type="${ns}officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`],
    ['xl/styles.xml', styles(SYM[S.cur] ?? S.cur + ' ')], ...sheets.map((s,i) => [`xl/worksheets/sheet${i+1}.xml`, sheetXml(s)])
  ]);
}
