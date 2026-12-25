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
eq(C.parseReceipt('FARMATODO CA\nRIF J-1234\nFecha 02/03/2026\nJabon 3,50\nSUBTOTAL 10,00\nTOTAL 11,60',{}, '2026-03-05').map(x=>[x.d,x.a,x.c,x.f]),[['FARMATODO CA',11.6,'Salud','2026-03-02']],'factura');
eq(C.parseReceipt('Netflix -15.99\nUber 12.30',{}, '2026-03-05').length,2,'lista');
const s = C.sample('2026-12-25'), mo = C.month(s,'2026-12');
eq(C.r2(mo.inc-mo.exp-mo.debt-mo.goal-mo.inv),mo.free,'disponible cuadra'); eq(C.sum(mo.days,x=>x),mo.exp,'días = gastos'); eq(C.sum(Object.values(mo.cats),x=>x),mo.exp,'categorías = gastos');
print(JSON.stringify({...mo,tx:0,days:0})); print(C.tips(s,'2026-12-25').map(t=>'- '+t.h+' | '+t.p).join('\n'));
print(bad ? bad+' FALLAS' : 'TODO BIEN ('+n+')');
