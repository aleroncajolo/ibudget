// Lo mismo en inglés: textos, fechas y lo que la app entiende al escribir. Los datos se guardan igual en los dos idiomas.
globalThis.IDIOMA = 'en';
const C = await import('../js/core.js'), {tr, L} = await import('../js/lang.js'), {book} = await import('../js/xlsx.js');
let bad = 0, n = 0; const eq = (a,b,l) => { n++; a = JSON.stringify(a); b = JSON.stringify(b); if (a !== b) { bad++; print('FALLA', l, a, '≠', b); } };
const P = {set:{...C.DEFAULTS,cur2:'VES',rate:100}};
eq([L('a','b'),C.mName('2026-12-01',1),C.dName('2026-12-25')],['b','December 2026','Dec 25'],'fechas');
eq(C.parseText('coffee 5, uber 12.30 yesterday, groceries 800 bs\ngot paid 500; spent 20 on movies',P,'2026-03-01').map(x => [x.d,x.a,x.c,x.t,x.two,x.f]),[['Coffee',5,'Restaurantes','gasto',false,'2026-03-01'],['Uber',12.3,'Transporte','gasto',false,'2026-02-28'],['Groceries',800,'Mercado','gasto',true,'2026-03-01'],['Got paid',500,'Otros ingresos','ingreso',false,'2026-03-01'],['Movies',20,'Entretenimiento','gasto',false,'2026-03-01']],'texto');
eq(C.parseText('salary 500 and 20000 bs',P,'2026-03-01').map(x => [x.d,x.a,x.two,x.c]),[['Salary',500,false,'Sueldo'],['Salary',20000,true,'Sueldo']],'mixto');
eq(['rent','electricity','pharmacy','clothes','subscription','course'].map(x => C.guess(x)),['Casa','Servicios','Salud','Compras','Suscripciones','Educación'],'categorías');
const names = [...Object.keys(C.CATS),...C.INCATS,...Object.keys(C.PASO)]; eq(names.filter(k => !tr(k) || tr(k) === k),[],'todas las categorías tienen nombre'); eq(new Set(names.map(tr)).size,names.length,'nombres distintos'); eq(tr('Mi categoría'),'Mi categoría','lo desconocido queda igual');
// Nada en español: consejos, historial y hoja de cálculo con datos de ejemplo
const es = /[áéíóúñ¿¡]|\b(de|del|la|el|tu|tus|este|mes|para|con|que|los|las|más|pago|gasto|ingreso)\b/i;
for (const now of ['2026-12-25','2026-12-03','2026-12-31','2027-02-14']) {
  const R = C.sample(now), T = [...C.tips(R,now).flatMap(t => [t.h,t.p]), ...C.targetPlan(R,now).tips.flatMap(t => [t.h,t.p]), ...C.events(R).flatMap(e => [e.h,e.p]), ...C.targets(R,now).map(t => C.targetName(R,t.x)), ...C.CADA.map(c => c[1])];
  eq(T.filter(t => es.test(t)),[],'español en '+now);
  const b = book(R,now); let s = ''; for (const c of b) s += String.fromCharCode(c); eq([...s.matchAll(/<t xml:space="preserve">([^<]*)<|<sheet name="([^"]*)"/g)].map(m => m[1] || m[2]).filter(t => t && es.test(t)),[],'hoja en '+now);
}
print(bad ? `${bad} FALLAS de ${n}` : `TODO BIEN (${n})`);
