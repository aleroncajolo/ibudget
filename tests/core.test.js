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
// Fijos
eq([C.nextDate('2026-01-31','1',31),C.nextDate('2026-02-28','1',31),C.nextDate('2026-12-10','12',10),C.nextDate('2026-12-29','semana')],['2026-02-28','2026-03-31','2027-12-10','2027-01-05'],'fechas que se repiten');
eq([C.nextDate('2026-02-05','quincena'),C.nextDate('2026-02-15','quincena'),C.nextDate('2026-02-28','quincena')],['2026-02-15','2026-02-28','2026-03-15'],'quincenas');
const FX = {r:{id:'r',k:'fix',t:'gasto',n:'Alquiler',a:300,c:'Casa',cada:'1',dia:5,f:'2026-02-05'}}, due = (R, n) => C.fixDue(R,n).map(e => [e.f,e.due]);
eq(due(FX,'2026-03-04'),[['2026-02-05',true],['2026-03-05',false]],'pendiente y por venir'); eq(due(FX,'2026-01-20'),[],'todavía no empieza');
eq(due({...FX,'r:2026-02-05':{id:'r:2026-02-05',k:'tx',t:'gasto',d:'Alquiler',a:300,c:'Casa',f:'2026-02-05'}},'2026-03-06'),[['2026-03-05',true]],'confirmado no vuelve');
const sk = {id:'r:2026-02-05',k:'tx',t:'gasto',d:'Alquiler',a:300,c:'Casa',f:'2026-02-05',del:1}; eq([due({...FX,[sk.id]:sk},'2026-02-10').length,due({...FX,[sk.id]:{...sk,open:1}},'2026-02-10').length],[0,1],'saltar y deshacer');
eq(due({...FX,m:{id:'m',k:'tx',t:'gasto',d:'ALQUILER febrero',a:310,c:'Casa',f:'2026-02-03'}},'2026-02-10'),[],'si ya se anotó a mano no se duplica');
eq([C.fixMonthly({}, {a:480,cada:'12'}),C.fixMonthly({}, {a:100,cada:'quincena'}),C.fixMonthly({set:{...C.DEFAULTS,cur2:'VES',rate:40}}, {a:400,two:1,cada:'1'})],[40,200,10],'equivalente al mes');
eq(due({r:{...FX.r,end:'2026-03-01'}},'2026-04-10'),[],'cancelado desde marzo: febrero ya salió de los dos meses'); eq(due({r:{...FX.r,end:'2026-03-01'}},'2026-03-10'),[['2026-02-05',true]],'cancelar no borra lo anterior');
const wk = {id:'w',k:'fix',t:'gasto',n:'Clases',a:10,c:'Otros',cada:'semana',f:'2026-03-02'}, wm = C.fixMonth({w:wk},wk,'2026-03'), WP = {w:wk}; wm.forEach(f => WP['w:'+f] = {id:'w:'+f,k:'tx',del:1,skip:1,f,a:0});
eq([wm.length,due(WP,'2026-03-20').length,due(WP,'2026-04-01')[0][0],C.fixPaused(WP,wk,'2026-03-20').length,C.fixPaused(WP,wk,'2026-04-20').length],[5,0,'2026-04-06',5,0],'pausar solo ese mes');
eq([C.fixResume({...FX.r,end:'2026-03-01'},'2026-06-10').f,C.fixResume({...FX.r,end:'2026-03-01'},'2026-06-10').end,C.fixes({r:{...FX.r,end:'2026-03-01'}}).length],['2026-07-05',undefined,0],'reactivar sigue desde hoy');
const ID = {}; [['Gym',35,'2026-01-10'],['Gym',35,'2026-02-10'],['Café',4,'2026-01-03'],['Café',4,'2026-01-09'],['Café',4,'2026-02-03'],['Luz',20,'2026-01-08'],['Luz',60,'2026-02-08']].forEach(([d,a,f],i) => ID[i] = {id:''+i,k:'tx',t:'gasto',d,a,c:'Otros',f});
eq(C.fixIdeas(ID,'2026-02-20').map(i => i.x.d),['Gym'],'detecta lo que parece fijo'); eq(C.fixIdeas({...ID,x:{id:'x',k:'fix',t:'gasto',n:'gym',a:35,cada:'1',f:'2026-03-10'}},'2026-02-20'),[],'no sugiere lo que ya es fijo');
eq(C.fixDue(C.sample('2026-12-25'),'2026-12-25').map(e => [e.x.n,e.due]),[['iCloud',true],['Plan del teléfono',false]],'ejemplo de fijos');
// Repetidos
const T = (id,d,a,f,o) => ({id,k:'tx',t:'gasto',d,a,c:'Otros',f,u:1,...o}), DR = {a:T('a','Café',4.5,'2026-03-03'), b:T('b','Mi súper',66.35,'2026-03-05'), c:T('c','Almuerzo',12,'2026-03-05',{s:'REST EL PATIO'}), v:{id:'v',k:'debt',n:'Visa',total:500,cuota:50,dia:10,f:'2026-01-01'}, w:{id:'w',k:'move',rk:'debt',ref:'v',a:50,f:'2026-03-08'}};
const dp = (...l) => C.findDups(DR, l.map(([d,a,f,o]) => ({t:'gasto',d,a,f,...o}))).map(x => x && [x.id,x.sure]);
eq(dp(['CAFE',4.5,'2026-03-03'],['Café',4.5,'2026-03-03'],['Café',4.5,'2026-03-04']),[['a',true],null,null],'uno a uno: los otros cafés sí se guardan');
eq(dp(['Cafe',4.5,'2026-03-05'],['Excelsior Gama',66.35,'2026-03-05'],['Rest El Patio',12,'2026-03-05']),[['a',false],['b',false],['c',true]],'pregunta si cambia fecha o nombre; recuerda el nombre de la foto');
eq(dp(['Taxi',12,'2026-03-05'],['Pago tarjeta',50,'2026-03-09'],['Café',4.5,'2026-03-20'],['Café',4.6,'2026-03-03']),[['c',false],['w',false],null,null],'pago de deuda ya registrado; otra fecha u otro monto no');
eq(dp(['Café',4.5,'2026-03-10',{nof:true}]),[['a',false]],'foto sin fecha: pregunta'); eq(C.findDups({x:T('x','Pan',2,'2026-03-03',{o:{a:80,c:'VES',r:40}})},[{t:'gasto',d:'Pan',a:80,two:true,f:'2026-03-03'}])[0].sure,true,'misma compra en bolívares');
eq([C.dupForm(DR,'move',{a:50,f:'2026-03-09'},{ref:'v',s:'pago'}),C.dupForm(DR,'move',{a:50,f:'2026-04-09'},{ref:'v',s:'pago'}),C.dupForm(DR,'debt',{a:900,n:'Visa Oro'}),C.dupForm(DR,'debt',{a:900,n:'Mamá'})],['Visa: $50.00 el 8 mar','','Visa: debes $450.00',''],'repetidos en pagos y deudas');
// Metas por periodo
const MV = (id,a,f,o) => ({id,k:'move',rk:'goal',ref:'g',a,f,...o}), TG = {g:{id:'g',k:'goal',n:'Viaje',base:500,f:'2026-01-01'}, g2:{id:'g2',k:'goal',n:'Fondo',base:0,f:'2026-01-01'}, a:MV('a',100,'2026-01-10'), b:MV('b',50,'2026-03-05'), c:MV('c',30,'2026-03-06',{ref:'g2'})};
const an = {id:'t',k:'target',tipo:'goal',a:1200,meses:12,m0:'2026-01'}, st = (x, n, R = TG) => { const t = C.targetState(R,x,n); return [t.s,t.done,t.quota,t.need,t.next]; };
eq(st(an,'2026-03-10'),['atras',180,110,30,110],'anual atrasada: recalcula por mes'); eq(C.targetState(TG,an,'2026-03-10').gap,-20,'cuánto atrás'); eq(C.targetState(TG,an,'2026-03-10').proj,600,'a este ritmo');
eq(st({...an,ref:'g2'},'2026-03-10'),['atras',30,120,90,120],'solo una cuenta'); eq(st({...an,m0:'2026-04'},'2026-03-10'),['proxima',0,0,0,100],'todavía no empieza');
eq(st({...an,a:80,meses:1,m0:'2026-01',rep:1},'2026-03-10'),['lograda',80,0,0,0],'mensual que se repite'); eq(C.targetState(TG,{...an,a:80,meses:1,m0:'2026-01',rep:1},'2026-03-10').past.map(p => [p.from,p.a,p.ok]),[['2026-02',0,false],['2026-01',100,true]],'periodos anteriores');
eq(st({...an,a:200,meses:3},'2026-03-28'),['cierre',180,100,20,0],'últimos días'); eq(st({...an,a:200,meses:3},'2026-05-01')[0],'terminada','terminó sin llegar'); eq(st({...an,a:600,meses:6},'2026-01-20')[0],'bien','primer mes al día'); eq(st({...an,a:240},'2026-03-10')[0],'adelante','adelantada');
const DT = {d:{id:'d',k:'debt',n:'Visa',total:100,f:'2026-01-01'}, p:{id:'p',k:'move',rk:'debt',ref:'d',a:40,f:'2026-03-02'}}; eq(st({id:'t',k:'target',tipo:'debt',a:500,meses:6,m0:'2026-03'},'2026-03-10',DT),['bien',40,16.67,0,12],'deuda: no pide más de lo que debes');
const both = {...TG, t:an, t2:{...an,id:'t2',a:150,meses:1,m0:'2026-03'}, t3:{...an,id:'t3',ref:'g2'}}, bp = C.targetPlan(both,'2026-03-10'); eq([bp.T.goal.quota,bp.T.goal.need],[150,90],'dos metas de ahorro no se cuentan doble');
const TP = {...both, i1:{id:'i1',k:'tx',t:'ingreso',d:'Sueldo',c:'Sueldo',a:400,f:'2026-03-01'}, i0:{id:'i0',k:'tx',t:'ingreso',d:'Sueldo',c:'Sueldo',a:400,f:'2026-02-01'}, e0:{id:'e0',k:'tx',t:'gasto',d:'Cena',c:'Restaurantes',a:300,f:'2026-02-05'}, e1:{id:'e1',k:'tx',t:'gasto',d:'Cena',c:'Restaurantes',a:290,f:'2026-03-05'}, set:{...C.DEFAULTS,plan:{ahorro:50}}}, tp = C.targetPlan(TP,'2026-03-10');
eq([tp.free,tp.usual,tp.short,tp.fix.ahorro,tp.tips.filter(t => t.cut).map(t => t.h)],[30,100,60,150,['Una idea: $60.00 menos en Restaurantes']],'si no alcanza, propone de dónde sacarlo');
eq(C.targetPlan({...TP,set:{...TP.set,hush:['2026-03:t','2026-03:justo','2026-02:t3']}},'2026-03-10').tips.map(t => t.id).slice(0,2),['t3','cutRestaurantes'],'ocultar una sugerencia por este mes');
eq(C.targetPlan({},'2026-03-10').tips,[],'sin metas no dice nada');
// Dos monedas
const RT = [['2026-12-18',940.77],['2026-12-21',947.4],['2026-12-23',948.97],['2026-12-28',949.22]];
eq([C.rateAt(RT,'2026-12-20').r,C.rateAt(RT,'2026-12-25').f,C.rateAt(RT,'2026-12-28').r,C.rateAt(RT,'2026-12-01'),C.rateAt(RT,'2027-02-01'),C.rateAt(null,'2026-12-20')],[940.77,'2026-12-23',949.22,null,null,null],'tasa vigente ese día');
eq([C.settings({}).cur2,C.settings({set:{cur:'COP'}}).cur2,C.settings({set:{cur2:'no'}}).cur2,C.settings({set:{cur2:'EUR'}}).cur2],['VES','','','EUR'],'segunda moneda');
const W = (id,t,a,o,x) => ({id,k:'tx',t,a,d:id,c:'Mercado',f:'2026-12-10',...(o ? {o:{a:o,c:'VES',r:o/a,s:'oficial'}} : {}),...x}), BR = {s:W('s','ingreso',100), n:W('n','ingreso',50,47000), g:W('g','gasto',10,9400), h:W('h','gasto',30), v:{id:'v',k:'debt',n:'Visa',total:90,f:'2026-12-01'}, p:{id:'p',k:'move',rk:'debt',ref:'v',a:5,f:'2026-12-11',o:{a:4700,c:'VES',r:940,s:'oficial'}}}, bc = C.byCur(BR,'2026-12');
eq([bc.a,bc.b,bc.bA],[{inc:100,exp:30,put:0,back:0,left:70},{inc:47000,exp:9400,put:4700,back:0,left:32900},{inc:50,exp:10,put:5,back:0,left:35}],'separado por moneda'); eq(C.r2(bc.a.left+bc.bA.left),C.month(BR,'2026-12').free,'las dos monedas suman lo disponible');
const oc = C.onlyCur(BR,'2026-12','b'); eq([oc.tx.length,oc.cats.Mercado,oc.main.Mercado,C.onlyCur(BR,'2026-12','a').cats.Mercado,C.hasTwo(BR),C.byCur(BR,'2026-11').any],[2,9400,10,30,true,false],'solo bolívares');
C.useRate(950); eq([C.settings({}).rate,C.settings({set:{src:'mano',rate:900}}).rate,BR.g.a],[950,900,10],'la tasa de hoy no toca lo anotado'); C.useRate(0);
const mixt = t => C.parseText(t,{}).map(x => [x.d,x.a,x.two,x.t]);
eq(mixt('sueldo 500 y 20000 bs'),[['Sueldo',500,false,'ingreso'],['Sueldo',20000,true,'ingreso']],'pago mixto escrito'); eq(mixt('mercado 3000 bs y 12 usd, café 5'),[['Mercado',3000,true,'gasto'],['Mercado',12,false,'gasto'],['Café',5,false,'gasto']],'mixto al revés');
eq(mixt('café 5 y pan 1900 bs'),[['Café',5,false,'gasto'],['Pan',1900,true,'gasto']],'dos cosas distintas no son mixto'); eq(mixt('sueldo $500 + 20000 bolívares'),[['Sueldo',500,false,'ingreso'],['Sueldo',20000,true,'ingreso']],'mixto con +');
const YR = {}; [['a',10,'2026-01-05'],['b',5.5,'2026-01-20'],['c',20,'2026-03-01'],['d',99,'2025-12-31']].forEach(([id,a,f]) => YR[id] = {id,k:'tx',t:'gasto',a,c:'Mercado',d:'x',f}); YR.e = {id:'e',k:'tx',t:'ingreso',a:500,c:'Sueldo',d:'x',f:'2026-01-01'};
const yc = C.yearCats(YR,2026); eq([Object.keys(yc),yc.Mercado.months.slice(0,3),yc.Mercado.total,yc.Mercado.avg],[['Mercado'],[15.5,0,20],35.5,17.75],'categoría por mes y año'); eq([C.yearCats(YR,2025).Mercado.total,C.firstYear(YR)],[99,2025],'año anterior aparte');
const s = C.sample('2026-12-25'), mo = C.month(s,'2026-12');
eq(C.r2(mo.inc-mo.exp-mo.debt-mo.goal-mo.inv),mo.free,'disponible cuadra'); eq(C.sum(C.live(s,'inv'), i => C.invVal(s,i)),1401.3,'ejemplo de inversiones'); eq(C.sum(mo.days,x=>x),mo.exp,'días = gastos'); eq(C.sum(Object.values(mo.cats),x=>x),mo.exp,'categorías = gastos');
print(JSON.stringify({...mo,tx:0,days:0})); print(C.tips(s,'2026-12-25').map(t=>'- '+t.h+' | '+t.p).join('\n'));
// Dinero que se compensa y transferencias
const PZ = (id,c,a,d,f,x) => ({id,k:'paso',t:'paso',c,a,d,f,u:1,...x}), RP = {i:{id:'i',k:'tx',t:'ingreso',a:1000,d:'Sueldo',c:'Sueldo',f:'2026-12-01',u:1}, a:PZ('a','Era para otra persona',500,'Pedro','2026-12-10'), b:PZ('b','Pagué por alguien',500,'Luis','2026-12-10'), c:PZ('c','Me devolvieron',40,'Ana Paz','2026-12-11'), d:PZ('d','Entre mis cuentas',300,'Pago tarjeta','2026-12-12')}, mp = C.month(RP,'2026-12');
eq([mp.inc,mp.exp,mp.back,mp.free],[1000,0,40,1040],'se compensa sin ser ingreso ni gasto'); eq(C.byCur(RP,'2026-12').a.left,1040,'por moneda también'); eq(C.events(RP).length,5,'sale en el historial');
const T1 = (t,a,d,f,x) => ({t,a,d,f,two:false,...x});
eq(C.matches([T1('ingreso',900,'Pedro R','2026-12-18'),T1('gasto',900,'Luis M','2026-12-18'),T1('ingreso',140,'Empresa','2026-12-15'),T1('gasto',140,'Pedro R','2026-12-16'),T1('gasto',50,'Eva','2026-12-22'),T1('ingreso',50,'Ana','2026-12-02')]),[[0,1],[2,3]],'montos que se contrarrestan');
eq(C.matches([T1('gasto',24.56,'KFC','2026-12-15'),T1('ingreso',24.56,'KFC','2026-12-15'),T1('gasto',24.56,'Otro','2026-12-15')]),[[1,0]],'prefiere el mismo nombre');
eq([C.known(RP,T1('ingreso',9,'ANA PAZ','2026-12-20')),C.known(RP,T1('gasto',9,'Ana Paz','2026-12-20')),C.known(RP,T1('gasto',9,'luis','2026-12-20'))],['paso|Me devolvieron','','paso|Pagué por alguien'],'recuerda la respuesta por persona');
eq(C.findDups(RP,[T1('ingreso',500,'Pedro','2026-12-10'),T1('gasto',500,'Luis','2026-12-10'),T1('ingreso',300,'Pago tarjeta','2026-12-12')]).map(x=>x&&x.sure),[true,true,true],'lo que se compensa tampoco se repite');
eq(C.findDups({v:{id:'v',k:'inv',n:'Broker',base:1,f:'2026-12-01'},m:{id:'m',k:'move',rk:'inv',ref:'v',a:300,f:'2026-12-10',s:'Mi Nombre'}},[T1('gasto',300,'Mi Nombre','2026-12-10')])[0].sure,true,'aporte con el mismo nombre de la foto');
const RS = {p:PZ('p','Me devolvieron',126,'Taller','2026-12-21',{s:'Marta R',sp:{a:200,i:0}}), g:{id:'g',k:'tx',t:'ingreso',a:70,d:'Regalo',c:'Regalos',s:'Marta R',f:'2026-12-21',u:1,sp:{a:200,i:1}}};
eq(C.findDups(RS,[T1('ingreso',200,'Marta R','2026-12-21'),T1('ingreso',70,'Marta R','2026-12-21')]).map(x=>x&&x.sure),[true,null],'un monto dividido se reconoce entero');
eq(['Rosa M Peralta','Zelle Transfer 123','Restaurant Bar','Materiales del Sur','KFC'].map(d => !!C.looksPerson({d,...C.classify(d)})),[true,true,false,false,false],'reconoce personas sin IA');
// Tarjeta de crédito: compra = gasto que sube la deuda; pago = baja la deuda sin restarse dos veces
const TC = {i:{id:'i',k:'tx',t:'ingreso',a:1000,d:'S',c:'Sueldo',f:'2026-12-01',u:1}, v:{id:'v',k:'debt',n:'Visa',total:500,cuota:50,dia:19,card:1,f:'2026-12-10'}, a:{id:'a',k:'tx',t:'gasto',a:80,d:'Ropa',c:'Compras',f:'2026-12-12',card:'v',u:1}, b:{id:'b',k:'tx',t:'gasto',a:30,d:'Antes',c:'Compras',f:'2026-12-05',card:'v',u:1}, p:{id:'p',k:'move',rk:'debt',ref:'v',a:200,f:'2026-12-20',t:1}}, tm = C.month(TC,'2026-12');
eq([C.debtLeft(TC,TC.v),tm.exp,tm.debt,tm.free],[380,110,0,890],'tarjeta sin contar doble'); eq(C.byCur(TC,'2026-12').a.left,890,'tarjeta por moneda'); eq(C.debtMonths(TC,TC.v,'2026-12-25').pop(),{m:'2026-12',start:500,paid:200,added:80,left:380,adj:0},'tarjeta mes a mes');
eq(C.month({...TC,v:{...TC.v,card:undefined}},'2026-12').free,690,'un préstamo sí se resta al pagar'); eq([C.events(TC,'debt').length,C.events(TC).length],[3,5],'la compra no sale dos veces en el historial'); eq(C.plan(TC,'2026-12','2026-12-15').debt,0,'la cuota de la tarjeta no se aparta otra vez');
// Primeros pasos
const G = (R, l = {drive:1,ia:1}) => { const g = C.guide(R,l); return g && [g.now, g.n]; }, gi = {id:'gi',k:'tx',t:'ingreso',a:9,d:'S',c:'Sueldo',f:'2026-12-01',u:1}, gg = {...gi,id:'gg',t:'gasto',c:'Otros'}, gf = {id:'gf',k:'fix',t:'gasto',n:'Luz',a:5,c:'Servicios',cada:'1',f:'2027-01-01',u:1};
eq([G({}),G({gg}),G({gi}),G({gi,gg}),G({gi,gg,gf}),G({gi,gg,gf,d:{id:'d',k:'debt',n:'V',total:5,f:'2026-12-01'}})],[['ingreso',2],['ingreso',2],['gasto',3],['fijo',4],['cuentas',5],null],'la guía avanza paso a paso');
eq([G({set:{guia:['todo']}}),G({gi,gg,set:{guia:['fijo','cuentas']}}),G({gi:{...gi,del:1}})],[null,null,['ingreso',2]],'saltar, ocultar y borrar'); eq(G(C.sample('2026-12-25')),null,'sin guía si ya usa la app');
eq([G({},{}),G({},{drive:1}),G({set:{guia:['conectar']}},{})],[['conectar',1],['conectar',1],['ingreso',2]],'primero conectar, y se puede dejar para después');
const cero = C.month({},'2026-12'); eq([cero.inc,cero.exp,cero.free,cero.back],[0,0,0,0],'persona nueva en cero');
// Actualizar nunca borra: datos creados con cada versión publicada deben abrirse completos y dar los mismos totales.
// Al publicar una versión que cambie los datos, agrega aquí un archivo hecho con ella. Los viejos no se tocan.
for (const v of ['f9e07e9','80b57f0','916c6a9','b30bf12','069b594','e2d5e26','c859d2e','compensa']) {
  const raw = read(`tests/versiones/${v}.json`), o = JSON.parse(raw), R = JSON.parse(raw).R, m = C.month(R,'2026-12');
  eq({inc:m.inc,exp:m.exp,free:m.free,debe:C.sum(C.live(R,'debt'), d => C.debtLeft(R,d))}, o.total, `versión ${v}: mismos totales`);
  C.tips(R,'2026-12-25'); C.fixDue(R,'2026-12-25'); C.targets(R); C.byCur(R,'2026-12'); eq(R, o.R, `versión ${v}: abrir no cambia nada`);
  eq(C.merge(o.R,{}), o.R, `versión ${v}: llega completa desde Drive`); eq(C.merge({nuevo:{id:'nuevo',k:'algo-futuro',u:5}}, o.R), {nuevo:{id:'nuevo',k:'algo-futuro',u:5}, ...o.R}, `versión ${v}: se combina sin perder`);
}
const vieja = {set:{id:'set',k:'set',cur:'USD',cur2:'VES',rate:900,u:1}, a:{id:'a',k:'tx',t:'gasto',a:10,d:'Pan',c:'Mercado',f:'2026-12-10',o:{a:9000,c:'VES',r:900},u:1}};
eq([C.month(vieja,'2026-12').exp,C.byCur(vieja,'2026-12').b.exp,C.settings(vieja).rate],[10,9000,900],'bolívares anotados antes conservan su monto y su tasa');
const app = read('js/app.js'); eq([/LS = 'mio\.datos'/.test(app),/\['ibudget','mio'\]\.includes\(d\.app\)/.test(app),/ibudget-datos\.json/.test(read('js/drive.js'))],[true,true,true],'los datos siguen guardados en el mismo lugar');
// Categorías propias y cómo se pagó
{ const it = [], R = {set:{...C.DEFAULTS}}, a = C.newCat(' mascotas ',it), b = C.newCat('Mascotas',it); eq([a,b,it.length,it[0].id],['Mascotas','Mascotas',1,'cat:mascotas'],'categoría nueva una sola vez');
  eq([C.newCat('mercado',it),C.newCat('  ',it),it.length],['Mercado','Otros',1],'no repite las que ya existen');
  R[it[0].id] = {...it[0],u:1}; C.useCats(R); eq([Object.keys(C.CATS).at(-1),C.guess('mascotas perro',R),Object.keys(C.CATS).length],['Mascotas','Mascotas',C.BASE.length+1],'la categoría propia se usa');
  C.useCats({}); eq(Object.keys(C.CATS),C.BASE,'sin restos de otra persona');
  R.v = {id:'v',k:'debt',card:1,n:'Visa'}; eq([{t:'gasto',card:'v'},{t:'gasto',pay:'zelle'},{t:'gasto'},{t:'ingreso',pay:'zelle'}].map(x => C.payName(R,x)),['Visa','Zelle','',''],'pagado con'); }
// Resumen para el asesor: totales correctos, sin nombre ni movimientos sueltos
{ const R = C.sample('2026-12-25'); R.set = {...R.set,name:'Persona Secreta'}; R.zz = {id:'zz',k:'tx',t:'gasto',a:7,d:'Compra Privada',c:'Otros',f:'2026-12-20',u:1}; const b = C.brief(R,'2026-12-25'), m = C.month(R,'2026-12'), j = JSON.stringify(b);
  eq([b.this_month.available,b.this_month.spent,b.debts.length],[m.free,m.exp,C.live(R,'debt').length],'resumen: totales'); eq([j.includes('Secreta'),j.includes('Privada'),/undefined|NaN/.test(j)],[false,false,false],'resumen: sin datos de más'); eq(b.goals.every(g => g.name && g.status && g.left !== undefined),true,'resumen: metas'); }
// Meta por valor total de las inversiones
{ const R = {set:{...C.DEFAULTS},i:{id:'i',k:'inv',n:'F',base:8000,f:'2026-11-01',u:1},v:{id:'v',k:'val',ref:'i',a:10000,f:'2026-12-20',u:1}}, x = {id:'t',k:'target',tipo:'inv',a:22000,meses:12,m0:'2027-01',val:1}; R.t = x;
  let t = C.targetState(R,x,'2026-12-25'); eq([t.s,t.done,t.left,t.next],['proxima',10000,12000,1000],'valor: antes de empezar');
  R.m = {id:'m',k:'move',rk:'inv',ref:'i',a:500,f:'2027-01-05',u:1}; t = C.targetState(R,x,'2027-01-10'); eq([t.s,t.done,t.left,t.quota,t.need,t.mine],['bien',10500,11500,1000,500,500],'valor: con un aporte');
  R.v2 = {id:'v2',k:'val',ref:'i',a:22100,f:'2027-03-02',u:1}; t = C.targetState(R,x,'2027-03-10'); eq([t.s,t.done,t.left],['lograda',22100,0],'valor: lograda con el crecimiento'); eq(C.targetName(R,x),'Inversión · valor a diciembre 2027','valor: nombre'); }
// Clave de la IA: se encuentra aunque peguen el comando completo
{ const {cleanKey} = await import('../js/ai.js'), k = 'AIza' + 'x'.repeat(35), k2 = 'AQ.' + 'y_-1'.repeat(10);
  eq([k,` "${k}" `,`curl "https://g.com/v1beta/models/m:generateContent" -H 'Content-Type: application/json' -H 'X-goog-api-key: ${k2}' -X POST -d '{}'`,`https://g.com/x?key=${k}&a=1`,`mi clave es ${k}`].map(cleanKey),[k,k,k2,k,k],'clave encontrada');
  eq(['','hola que tal como estas hoy','curl -H "x-goog-api-key: $GEMINI_API_KEY"','abc'].map(cleanKey),['','','',''],'sin clave'); }
// Archivos del banco
{ const F = await import('../js/files.js'), T = '2026-12-25', S = {set:{...C.DEFAULTS,cur:'USD',cur2:'VES'}}, tx = (t, r = S) => F.tableTx(F.csvRows(t), r, T)?.map(x => [x.t,x.a,x.d,x.f,x.two]);
  eq(tx('Date,Description,Amount,Balance\n12/24/2026,"Coffee, big",-4.50,"1,000.00"\n12/03/2026,PAYROLL,"1,500.00","1,004.50"\n'),[['gasto',4.5,'Coffee, big','2026-12-24',false],['ingreso',1500,'PAYROLL','2026-12-03',false]],'csv con signo, mes primero');
  eq(tx('Cuenta;;;;\nFecha;Descripción;Débito;Crédito;Saldo\n24/12/2026;Mercado;1.234,56;;10,00\n03/12/2026;Abono;;20,00;30,00\n'),[['gasto',1234.56,'Mercado','2026-12-24',false],['ingreso',20,'Abono','2026-12-03',false]],'csv débito y crédito, día primero');
  eq(tx('Transaction Date,Post Date,Description,Category,Type,Amount\n12/20/2026,12/21/2026,UBER,Travel,Sale,12.00\n12/19/2026,12/20/2026,Payment Thank You,,Payment,-300.00\n12/18/2026,12/19/2026,NETFLIX,Fun,Sale,15.00').map(x => x.slice(0,2)),[['gasto',12],['ingreso',300],['gasto',15]],'tarjeta');
  eq(tx('Date,Description,Type,Amount\n12/20/2026,UBER,Sale,-12.00\n12/21/2026,LIDL,Sale,-8.00\n12/19/2026,Payment Thank You,Payment,300.00').map(x => x.slice(0,2)),[['gasto',12],['gasto',8],['ingreso',300]],'tarjeta con compras en negativo');
  eq(tx('Date,Description,Type,Amount\n12/20/2026,UBER,Debit,12.00\n12/21/2026,ACME,Credit,8.00').map(x => x.slice(0,2)),[['gasto',12],['ingreso',8]],'columna débito o crédito');
  eq(tx('Date,Name,Amount\n2026-12-01,A,(5.00)\n2026-12-02,B,7.00\nTotal,,2.00').map(x => x.slice(0,2)),[['gasto',5],['ingreso',7]],'paréntesis y total');
  eq(tx('Fecha\tConcepto\tMonto Bs\n01/12/2026\tFarmacia\t-500,00\n02/12/2026\tPan\t-100,00')[0],['gasto',500,'Farmacia','2026-12-01',true],'bolívares');
  eq(tx('Name,Phone\nAna,555\nLuis,444'),undefined,'sin columnas de dinero'); eq(F.csvRows('hola que tal'),null,'texto suelto');
  eq(['Dec 24, 2026','24-dic-26','24 de diciembre de 2026','20261224'].map(F.dateCol([],T)),Array(4).fill('2026-12-24'),'fechas con nombre');
  eq(F.ofxRows('<STMTTRN><TRNTYPE>DEBIT<DTPOSTED>20261224120000<TRNAMT>-9.99<NAME>Spotify &amp; co</STMTTRN>')[1],['2026-12-24','Spotify & co','-9.99'],'ofx');
  eq(F.htmlRows('<table><tr><th>Date</th><th>Amount</th></tr><tr><td>1</td><td><b>2</b></td></tr></table>'),[['Date','Amount'],['1','2']],'html con extensión xls');
  eq(F.sheetRows('<row r="1"><c r="A1" t="s"><v>0</v></c><c r="C1" t="s"><v>1</v></c></row><row r="2"><c r="A2" s="1"><v>46380</v></c><c r="B2" s="0"/><c r="C2"><v>12.300000000000001</v></c></row>','<si><t>Date</t></si><si><r><t>Am</t></r><r><t xml:space="preserve">ount</t></r></si>','<cellXfs count="2"><xf numFmtId="0"/><xf numFmtId="14"/></cellXfs>'),[['Date','','Amount'],['2026-12-24','','12.3']],'excel');
  const many = ['Date,Description,Amount',...Array.from({length:200},(_,i) => `12/24/2026,Item ${i},-1`)].join('\n'), ch = F.chunks({rows:F.csvRows(many)}); eq([ch.length, ch.every(x => x.text.startsWith('Date | Description')), ch.map(x => x.text).join('\n').match(/Item \d+/g).length, /^1\) 2026-12-24 \| Item 0 /m.test(ch[0].text) && /^200\) /m.test(ch[2].text)],[3,true,200,true],'por partes sin perder líneas'); }
// ¿Entró o salió?
{ const o = l => C.orient(l.map(x => ({s:'',col:'',bal:null,src:'cuenta',x:'',clase:'',...x}))).map(x => (x.t === 'ingreso' ? 'E' : 'S') + (x.ok ? '' : '?')).join(' ');
  eq(o([{a:10,bal:90,ai:'ingreso'},{a:50,bal:140,ai:'gasto'},{a:40,bal:100,ai:'ingreso'}]),'E? E S','el saldo manda sobre la IA');
  eq(o([{a:40,bal:100,ai:'ingreso'},{a:50,bal:140,ai:'gasto'},{a:10,bal:90}]),'S E S?','saldo, lo más nuevo arriba');
  eq(o([{a:5,col:'in',ai:'gasto'},{a:5,col:'out',ai:'ingreso'}]),'E S','columna'); eq(o([{a:5,s:'-',ai:'ingreso'},{a:9,ai:'gasto'}]),'S E','solo los gastos llevan signo'); eq(o([{a:5,s:'+'},{a:9,ai:'ingreso'}]),'E S','solo los ingresos llevan signo');
  eq(o([{a:5,src:'tarjeta',clase:'compra',ai:'ingreso'},{a:7,src:'tarjeta',clase:'compra'},{a:90,s:'-',src:'tarjeta',clase:'pago_tarjeta',ai:'gasto'}]),'S? S E?'.replace('?','').replace('?',''),'tarjeta: compras sin signo, pago con menos');
  eq(o([{a:5,s:'-',src:'tarjeta',clase:'compra'},{a:7,s:'-',src:'tarjeta',clase:'compra'},{a:90,s:'+',src:'tarjeta',clase:'pago_tarjeta'}]),'S S E','tarjeta con compras en negativo');
  eq(o([{a:5,ai:'ingreso',clase:'persona',x:'Ana Perez'},{a:6,ai:'gasto',clase:'persona',x:'Zelle payment from Luis'},{a:7,x:'Zelle payment to Luis',clase:'persona'}]),'E? E? S','sin pruebas pregunta; las palabras ayudan');
  eq(o([{a:5,src:'recibo',clase:'compra',ai:'gasto'}]),'S','recibo'); eq(o([{a:5,s:'+',x:'Starbucks',clase:'compra'},{a:9,s:'-',x:'Payroll'},{a:3,s:'+',x:'Uber',clase:'compra'}]),'S E S','archivo con el signo al revés');
  eq(o([{a:5,s:'-',x:'Ana',hint:'ingreso'},{a:6,s:'-',x:'Cafe',clase:'compra'},{a:6,s:'-',x:'Pan',clase:'compra'}]),'S? S S','si contradice lo de siempre, pregunta');
  const F = await import('../js/files.js'), R = {set:{...C.DEFAULTS,cur:'USD'}}, ai = new Map([[1,{n:1,t:'ingreso',d:'Bakery',c:'Sueldo',cat:'Restaurantes',clase:'compra',src:'cuenta'}],[2,{n:2,t:'gasto',d:'Acme pay',c:'Otros',clase:'otro',src:'cuenta'}],[9,{n:9,t:'gasto',d:'inventado',clase:'compra'}]]);
  eq(F.tableTx(F.csvRows('Date,Description,Amount\n12/20/2026,BAKERY 01,-6.20\n12/21/2026,ACME PAYROLL,800\n12/22/2026,UBER,-5'),R,'2026-12-25',ai).map(x => [x.t,x.a,x.d,x.dir,x.c]),[['gasto',6.2,'Bakery',true,'Restaurantes'],['ingreso',800,'Acme pay',true,C.classify('Acme pay',R,'ingreso').c],['gasto',5,'UBER',true,'Transporte']],'la tabla corrige a la IA y no falta ninguna línea'); }
// Saldo de una tarjeta o inversión leído de un estado de cuenta
{ const T = new Date('2026-12-26T10:00:00').getTime(), x = {tipo:'tarjeta',n:'Sample Visa',a:245.1,f:'2026-12-20',cuota:35,dia:19,tasa:24.99}, put = (R, ...l) => l.reduce((o, y) => ({...o,[y.id]:y}), R), R0 = {set:{...C.DEFAULTS}};
  const R1 = put(R0, ...C.acctSave(R0,x,null,T)), d = C.cards(R1)[0]; eq([d.n,d.total,d.cuota,d.dia,C.debtLeft(R1,d)],['Sample Visa',245.1,35,19,245.1],'tarjeta nueva');
  const buy = (id, f, a) => ({id,k:'tx',t:'gasto',a,d:id,c:'Compras',f,card:d.id,u:T+5}); let R2 = put(R1, buy('a','2026-12-16',200), buy('b','2026-12-20',45.1)); eq(C.debtLeft(R2,d),245.1,'las compras del estado no se suman otra vez');
  R2 = put(R2, buy('c','2026-12-24',10), {id:'p',k:'move',rk:'debt',ref:d.id,a:300,f:'2026-12-18',t:T+9}, {id:'p2',k:'move',rk:'debt',ref:d.id,a:50,f:'2026-12-25',t:T+9}); eq(C.debtLeft(R2,d),205.1,'solo cuenta lo de después');
  eq(C.debtMonths(R2,d,'2026-12-26').at(-1).left,205.1,'mes a mes coincide'); eq(C.acctMatch(R2,{...x,a:205.1,f:'2026-12-26'}).s,'igual','al día'); eq(C.acctMatch(R2,{...x,f:'2026-11-20',a:9}).s,'vieja','estado viejo'); eq(C.acctMatch(R2,{...x,f:'2026-12-26',a:9}).s,'preguntar','cambia');
  const R3 = put(R2, ...C.acctSave(R2,{...x,a:0,f:'2026-12-26'},d,T+20)); eq([C.debtLeft(R3,d),C.live(R3,'debt').length],[0,1],'pagada del todo, sin duplicar'); eq(C.debtLeft(put(R3,{...buy('e','2026-12-26',7),u:T+30}),d),7,'compra hecha después, el mismo día');
  const old = {id:'v',k:'debt',n:'Visa vieja',total:100,cuota:60,dia:0,tasa:0,f:'2026-12-01',card:1}, up = C.acctSave({},x,old,T); eq([up[0].cuota,up[0].dia,up[1].ref],[60,19,'v'],'respeta tu cuota y completa lo vacío');
  const I = put(R0, ...C.acctSave(R0,{tipo:'inversion',n:'Broker Uno',a:900,base:700,f:'2026-12-20',clase:'Acciones'},null,T)), inv = C.live(I,'inv')[0]; eq([C.invVal(I,inv),C.invIn(I,inv),inv.tipo,C.live(I,'inv').length],[900,700,'Acciones',1],'inversión nueva');
  const I2 = put(I, ...C.acctSave(I,{tipo:'inversion',n:'Broker Uno',a:950,f:'2026-12-26'},inv,T)); eq([C.invVal(I2,inv),C.invIn(I2,inv)],[950,700],'inversión actualizada'); }
{ // Pasar un movimiento a Deudas
  const T = Date.parse('2026-12-27T12:00:00'), put = (R,...l) => { const o = {...R}; for (const x of l) o[x.id] = {...x, u:T}; return o; };
  const inc = {id:'i',k:'tx',t:'ingreso',a:1000,d:'Salary',c:'Sueldo',f:'2026-12-01',u:1}, card = {id:'v',k:'debt',n:'Visa',total:500,cuota:0,dia:0,card:1,f:'2026-12-10',u:1}, mom = {id:'m',k:'debt',n:'Mom',total:200,cuota:0,dia:0,f:'2026-12-10',u:1}, x = {id:'x',k:'tx',t:'gasto',a:50,d:'ONLINE PMT',c:'Otros',f:'2026-12-20',u:1}, B = {i:inc,v:card,m:mom,x};
  const free = R => C.month(R,'2026-12').free, left = (R,d) => C.debtLeft(R,d), go = (how,d,inn,y = x,R = B) => put(R, ...C.toDebt(R,y,how,d,inn,T));
  let R = go('pago',card); eq([left(R,card),free(B),free(R),C.month(R,'2026-12').exp],[450,950,1000,0],'pago de tarjeta: baja la deuda y no es gasto');
  eq(C.findDups(R,[{t:'gasto',a:50,d:'ONLINE PMT',f:'2026-12-20'}])[0]?.sure,true,'subirlo otra vez no lo repite'); eq(C.known(R,{t:'gasto',d:'ONLINE PMT'}),'move|v','la próxima vez sabe que es un pago');
  R = go('pago',mom); eq([left(R,mom),free(R)],[150,950],'pago de préstamo: el disponible no cambia');
  R = go('compra',card); eq([left(R,card),free(R),R.x.card],[550,950,'v'],'compra con tarjeta: sigue siendo gasto');
  R = go('debo',mom); eq([left(R,mom),free(R),R.x.del],[250,1000,1],'aún lo debo: sale de gastos'); eq(C.findDups(R,[{t:'gasto',a:50,d:'ONLINE PMT',f:'2026-12-20'}])[0]?.sure,true,'lo que se debe tampoco se repite');
  const inn = {...x,t:'ingreso',c:'Otros ingresos'}; R = put({...B,x:inn}, ...C.toDebt(B,inn,'debo',mom,undefined,T)); eq([left(R,mom),C.month(R,'2026-12').inc,free(R)],[250,1000,1050],'prestado: entra, pero no es ingreso');
  const old = {...x,f:'2026-12-05'}, O = {...B,x:old}; eq([C.debtDoubt(O,old,card),C.debtDoubt(B,x,card)],[true,false],'pregunta solo si es de antes');
  for (const [how,no] of [['pago',450],['compra',550],['debo',550]]) { const a = go(how,card,true,old,O), b = go(how,card,false,old,O); eq([left(a,card),left(b,card)],[500,no],how+' de antes: ya incluido o no'); eq([C.debtMonths(a,card,'2026-12-27').pop().left,C.debtMonths(b,card,'2026-12-27').pop().left],[500,no],how+' mes a mes'); }
  const V = {...O, w:{id:'w',k:'val',ref:'v',a:300,f:'2026-12-26',t:T-9e7,u:1}}; for (const [inn,r] of [[true,300],[false,250]]) { const a = go('pago',card,inn,old,V); eq([left(a,card),C.debtMonths(a,card,'2026-12-27').pop().left],[r,r],'con saldo leído '+inn); }
  const N = put(go('pago',card,false,old,V), {id:'w2',k:'val',ref:'v',a:240,f:'2026-12-27',t:T+5}); eq([left(N,card),C.debtMonths(N,card,'2026-12-27').pop().left],[240,240],'un saldo nuevo manda otra vez');
  const P = {...B, y:{id:'y',k:'val',ref:'v',a:400,f:'2027-01-05',t:T-1,u:1}}, nov = go('pago',card,false,x,P); eq([left(nov,card),C.debtMonths(nov,card,'2027-01-06').pop().left],[350,350],'pago de un mes anterior al saldo');
}
{ // Pagué con la tarjeta por alguien y me lo devolvió por Zelle: se compensa, pero la tarjeta se debe
  const T = Date.parse('2026-12-28T12:00:00'), put = (R,...l) => { const o = {...R}; for (const x of l) o[x.id] = {...x, u:T}; return o; };
  const v = {id:'v',k:'debt',n:'Visa',total:500,cuota:0,dia:0,card:1,f:'2026-12-10',u:1}, x = {id:'x',k:'paso',t:'paso',a:162,d:'Sample Grill',c:'Pagué por alguien',f:'2026-12-20',u:1}, B = {v,x,i:{id:'i',k:'tx',t:'ingreso',a:1000,d:'S',c:'Sueldo',f:'2026-12-01',u:1},z:{id:'z',k:'paso',t:'paso',a:162,d:'Zelle',c:'Me devolvieron',f:'2026-12-21',u:1}};
  const see = R => { const m = C.month(R,'2026-12'); return [C.debtLeft(R,v), m.free, m.exp, C.debtMonths(R,v,'2026-12-28').pop().left]; };
  eq(see(B),[500,1000,0,500],'antes'); const R = put(B, ...C.toDebt(B,x,'compra',v,undefined,T)); eq(see(R),[662,1000,0,662],'sube la tarjeta y se sigue compensando');
  eq(see(put(R,{id:'p',k:'move',rk:'debt',ref:'v',a:162,f:'2026-12-27',t:T})),[500,1000,0,500],'al pagar la tarjeta baja la deuda y nada más'); eq(C.payName(R,R.x),'Visa','dice con qué se pagó');
  eq(C.events(R,'debt').filter(e => e.id === 'x').map(e => e.a),[162],'sale en el historial de la tarjeta'); eq(C.findDups(R,[{t:'gasto',a:162,d:'Sample Grill',f:'2026-12-20'}])[0]?.sure,true,'no se repite');
  // Quedó como pago por error, con la versión anterior (sin from)
  const bad = put(B, {...x,del:1}, {id:'mv',k:'move',rk:'debt',ref:'v',a:162,f:'2026-12-20',t:T,s:'Sample Grill'}); eq(see(bad)[0],338,'mal anotado'); const o = C.origin(bad,bad.mv); eq([o.id,o.k,o.c,o.del],['x','paso','Pagué por alguien',undefined],'encuentra el movimiento original');
  eq(see(put(bad,{...bad.mv,del:1},...C.toDebt(bad,o,'compra',v,undefined,T))),[662,1000,0,662],'cambiado a compra'); eq(C.origin(B,{id:'q',ref:'v',a:20,f:'2026-12-22'}).k,'tx','un pago escrito a mano también se puede cambiar');
}
print(bad ? bad+' FALLAS' : 'TODO BIEN ('+n+')');
