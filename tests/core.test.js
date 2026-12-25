// Correr: /System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc -m tests/core.test.js
import * as C from '../js/core.js';
let bad = 0, n = 0; const eq = (a,b,l) => { n++; a = JSON.stringify(a); b = JSON.stringify(b); if (a !== b) { bad++; print('FALLA', l, a, '≠', b); } };
[['1,234.56',1234.56],['1.234,56',1234.56],['12,5',12.5],['80',80],['12.500',12500],['$5.00',5],['1.234.567',1234567],['0.125',.125],['1,234,567.8',1234567.8],['x',null]].forEach(([s,v]) => eq(C.num(s), v, 'num '+s));
const R = {set:{...C.DEFAULTS,u:1,cur2:'VES',rate:100}};
const q = C.parseText('café 5, uber 12.30 ayer, mercado 800 bs\nme pagaron 500; gasté 20 en cine', R, '2026-03-01');
eq(q.map(x => [x.d,x.a,x.c,x.t,x.two,x.f]), [['Café',5,'Restaurantes','gasto',false,'2026-03-01'],['Uber',12.3,'Transporte','gasto',false,'2026-02-28'],['Mercado',800,'Mercado','gasto',true,'2026-03-01'],['Me pagaron',500,'Otros ingresos','ingreso',false,'2026-03-01'],['Cine',20,'Entretenimiento','gasto',false,'2026-03-01']], 'texto');
eq(C.guess('Uber Eats'),'Restaurantes','uber eats'); eq(C.guess('Barbería'),'Otros','bar no coincide dentro de palabra');
eq(C.guess('Kiosko',{a:{id:'a',k:'tx',t:'gasto',d:'kiosko',c:'Mercado',u:2}}),'Mercado','aprende');
// Deudas: paga, no paga (se mantiene), cargo nuevo
const D = {d:{id:'d',k:'debt',n:'V',total:1000,cuota:100,dia:10,f:'2026-01-05'},p:{id:'p',k:'move',rk:'debt',ref:'d',a:100,f:'2026-01-10'},c:{id:'c',k:'move',rk:'debt',ref:'d',a:50,f:'2026-03-02',cargo:1}};
eq(C.debtMonths(D,D.d,'2026-03-20').map(x => [x.m,x.start,x.paid,x.left]), [['2026-01',1000,100,900],['2026-02',900,0,900],['2026-03',900,0,950]], 'mes a mes');
eq(C.debtDue(D,D.d,'2026-03-20').s,'vencida','vencida'); eq(C.debtDue(D,D.d,'2026-03-05').in,5,'faltan 5'); eq(C.debtDue(D,D.d,'2026-01-20').s,'pagada','pagada');
eq(C.month(D,'2026-03').debt,0,'un cargo no es un pago');
// Combinar aparatos
const a = {x:{id:'x',k:'tx',u:1,a:1},y:{id:'y',k:'tx',u:5,a:2}}, b = {x:{id:'x',k:'tx',u:3,del:1},y:{id:'y',k:'tx',u:4,a:9},z:{id:'z',k:'tx',u:1}};
eq([C.merge(a,b).x.del,C.merge(a,b).y.a,!!C.merge(a,b).z],[1,2,true],'combinar'); eq(C.live(C.merge(a,b),'tx').length,2,'borrado se respeta');
eq(C.merge({set:{id:'set',k:'set',u:1,name:'Drive'}},{set:{id:'set',k:'set',u:1,name:'Nuevo'}}).set.name,'Drive','aparato nuevo adopta ajustes');
eq(C.parseReceipt('FARMATODO CA\nRIF J-1234\nFecha 02/03/2026\nJabon 3,50\nSUBTOTAL 10,00\nTOTAL 11,60',{}, '2026-03-05').map(x=>[x.d,x.a,x.c,x.f]),[['FARMATODO CA',11.6,'Salud','2026-03-02']],'factura');
eq(C.parseReceipt('Netflix -15.99\nUber 12.30',{}, '2026-03-05').length,2,'lista');
// Dudas de categoría
eq([C.classify('Inversiones Pérez').sure,C.classify('Netflix').sure,C.classify('kiosko',{a:{id:'a',k:'tx',t:'gasto',d:'Kiosko',c:'Mercado',u:2}}).sure],[false,true,true],'pregunta solo si no sabe');
// Plan
const PR = {set:{...C.DEFAULTS,budgets:{Casa:300},plan:{ahorro:100}},i:{id:'i',k:'tx',t:'ingreso',a:1000,d:'S',c:'Sueldo',f:'2026-03-01'},g:{id:'g',k:'tx',t:'gasto',a:301,d:'A',c:'Casa',f:'2026-02-01'},h:{id:'h',k:'tx',t:'gasto',a:700,d:'Z',c:'Compras',f:'2026-02-01'},d:{id:'d',k:'debt',n:'V',total:500,cuota:50,dia:10,f:'2026-01-05'}};
const pl = C.plan(PR,'2026-03','2026-03-05'); eq([pl.debt,pl.total,pl.rest,pl.pend],[50,450,550,100],'plan');
const sg = C.suggest(PR,'2026-03','2026-03-05'); eq([sg.cats,sg.trimmed],[{Casa:305,Compras:545},true],'sugerencia'); eq(50+sg.ahorro+305+545 <= 1000,true,'la sugerencia alcanza');
eq(C.suggest({},'2026-03'),null,'sin ingreso no sugiere');
// Inversiones: valores con fecha
const V = {i:{id:'i',k:'inv',n:'Fondo',base:100,adj:0,f:'2026-01-01'},m:{id:'m',k:'move',rk:'inv',ref:'i',a:50,f:'2026-02-01',t:5},v:{id:'v',k:'val',ref:'i',a:170,f:'2026-02-01',t:9}};
eq([C.invVal(V,V.i),C.invIn(V,V.i),C.invHist(V,V.i).pop().d],[170,150,20],'el valor anotado manda');
const V2 = {...V, n:{id:'n',k:'move',rk:'inv',ref:'i',a:-20,f:'2026-03-01',t:12}, o:{id:'o',k:'val',ref:'i',a:90,f:'2026-01-15',t:20}};
eq([C.invVal(V2,V.i),C.invLast(V2,V.i).id],[150,'v'],'aportes después se suman y una fecha vieja no cambia el valor de hoy');
eq(C.invVal({...V, v:{...V.v,del:1}},V.i),150,'borrar un valor vuelve al anterior'); eq(C.invVal({i:{...V.i,adj:7}},{...V.i,adj:7}),107,'datos de antes siguen igual');
eq(C.events(V2,'inv').map(e => e.id),['n','v','m','o','i'],'historial en orden'); eq(C.events({...V, i:{...V.i,del:1}}).length,0,'historial sin borrados');
const bal = (t, S) => { const x = C.parseBalance(t, S || {}, '2026-03-05'); return x && [x.a, x.two]; };
eq(bal('Mi cuenta\nValor total\n$12,345.67\n+$234.10 (1.9%)\nEfectivo disponible $20,000.00'),[12345.67,false],'saldo debajo del título');
eq(bal('Portfolio value $1,020.50\nAAPL $800.00\n+2.5%'),[1020.5,false],'saldo en la misma línea'); eq(bal('BTC\n$310.20\nETH\n$95.00'),[310.2,false],'sin título, el mayor');
eq(bal('Saldo total Bs 45.300,20',{set:{...C.DEFAULTS,cur2:'VES',rate:40}}),[45300.2,true],'bolívares'); eq(bal('hola 12:30 5%'),null,'sin montos');
const de = t => { const x = C.parseDebt(t); return x && [x.a,x.cuota,x.dia,x.tasa]; };
eq(de('Banco Uno\nLímite de crédito $5,000.00\nSaldo actual $1,240.55\nPago mínimo $62.00\nFecha límite de pago 28/01/2027\nTasa anual 24.5%'),[1240.55,62,28,24.5],'estado de cuenta');
eq(de('Cuota\n$50.00\nSaldo pendiente\n$350.00'),[350,50,0,0],'préstamo con montos debajo'); eq(de('hola'),null,'sin deuda');
const pa = t => { const x = C.parsePay(t,{},'2026-03-05'); return x && [x.a,x.f]; }; eq([pa('Transferencia exitosa\nMonto\n$150.00\nFecha 02/03/2026'),pa('Pago realizado $75.25')],[[150,'2026-03-02'],[75.25,'2026-03-05']],'comprobante');
const YR = {}; [['a',10,'2026-01-05'],['b',5.5,'2026-01-20'],['c',20,'2026-03-01'],['d',99,'2025-12-31']].forEach(([id,a,f]) => YR[id] = {id,k:'tx',t:'gasto',a,c:'Mercado',d:'x',f}); YR.e = {id:'e',k:'tx',t:'ingreso',a:500,c:'Sueldo',d:'x',f:'2026-01-01'};
const yc = C.yearCats(YR,2026); eq([Object.keys(yc),yc.Mercado.months.slice(0,3),yc.Mercado.total,yc.Mercado.avg],[['Mercado'],[15.5,0,20],35.5,17.75],'categoría por mes y año'); eq([C.yearCats(YR,2025).Mercado.total,C.firstYear(YR)],[99,2025],'año anterior aparte');
const s = C.sample('2026-12-25'), mo = C.month(s,'2026-12');
eq(C.r2(mo.inc-mo.exp-mo.debt-mo.goal-mo.inv),mo.free,'disponible cuadra'); eq(C.sum(C.live(s,'inv'), i => C.invVal(s,i)),1401.3,'ejemplo de inversiones'); eq(C.sum(mo.days,x=>x),mo.exp,'días = gastos'); eq(C.sum(Object.values(mo.cats),x=>x),mo.exp,'categorías = gastos');
print(JSON.stringify({...mo,tx:0,days:0})); print(C.tips(s,'2026-12-25').map(t=>'- '+t.h+' | '+t.p).join('\n'));
print(bad ? bad+' FALLAS' : 'TODO BIEN ('+n+')');
