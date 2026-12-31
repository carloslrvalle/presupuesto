// Presupuesto: domain.js — ver README.md del proyecto para responsabilidades y orden de carga.
/* ---------- Helpers de datos ---------- */
const getCat = id => state.categories.find(c => c.id === id) || {id:null, name:'Sin categoría', icon:'svg:circle-help', color:'#94a3b8'};
const categoryOfTx = t => { const c=getCat(t.catId); return c.type===t.type ? c : getCat(null); };
// La nota se omite cuando repite el nombre de la categoría (así no aparece dos veces en las filas).
const txNote = (t,c) => t.desc && searchText(t.desc.trim()) !== searchText(c.name) ? t.desc : '';
const catsOf = type => state.categories.filter(c => c.type === type);
// Categorías activas (para elegir en formularios, presupuesto y sugerencias); las archivadas siguen en reportes si tienen datos
const isArch = (c, m) => !!(c && c.archived && (!m || m >= c.archived));
const catsActive = type => catsOf(type).filter(c => !c.archived);
// Programado = movimiento con fecha futura: se muestra, pero no cuenta como gastado/cobrado hasta su fecha
const isPlanned = t => t.date > todayISO();
// Índice de movimientos por mes: se arma una vez por tarea (o tras save) en lugar de recorrer todo en cada consulta
function txIndex(){
  const tx = state.transactions;
  if (_txIdx && _txIdx.src === tx && _txIdx.n === tx.length) return _txIdx;
  const all = new Map(), real = new Map(), today = todayISO();
  for (const t of tx){ const m = t.date.slice(0, 7); (all.get(m) || all.set(m, []).get(m)).push(t); if (!(t.date > today)) (real.get(m) || real.set(m, []).get(m)).push(t); }
  _txIdx = {src:tx, n:tx.length, all, real}; qMicro(() => { _txIdx = null; });
  return _txIdx;
}
const txOfMonthAll = m => (txIndex().all.get(m) || []).slice();
const txOfMonth = m => (txIndex().real.get(m) || []).slice();
const sum = arr => arr.reduce((a,t) => a + Number(t.amount||0), 0);
// Un ingreso con día de pago en ciertos meses o fechas exactas solo se espera en esos meses
const payActive = (c, m) => { if (!c || c.type !== 'income' || !c.pay) return true; const g = payCfg(c.pay);
  return g.mode === 'months' ? g.months.includes(Number(m.slice(5, 7))) : g.mode === 'dates' ? g.dates.some(d => d.slice(0, 7) === m) : true; };
const getBudget = (m, catId) => { const cc = state.categories.find(x => x.id === catId); if (cc && (!payActive(cc, m) || isArch(cc, m))) return 0; const b = state.budgets[m]; if (b && b[catId] != null) return Number(b[catId]); return Number(getCat(catId).defaultBudget || 0); };
const totalBudget = (m, type) => catsOf(type).reduce((a,c) => a + getBudget(m, c.id), 0);
/* ---------- Planificación por ciclo de sueldo (sin cambiar las fechas reales) ---------- */
function cycleConfig(){ return state.settings.budgetCycle || {}; }
function cycleDay(){ const n=Number(cycleConfig().day); return Number.isInteger(n)&&n>=1&&n<=31?n:25; }
function cycleEnabled(){ return cycleConfig().enabled === true; }
function cycleView(name=activeTab()){ return !bothMode && cycleEnabled() && ['dashboard','budget'].includes(name); }
function dateOffset(iso,n){return BudgetFinance.dateOffset(iso,n);}
function cyclePeriod(m,day=cycleDay()){return BudgetFinance.cyclePeriod(m,day);}
function cycleMonthForDate(date=todayISO(),day=cycleDay()){return BudgetFinance.cycleMonthForDate(date,day);}
function cycleLabel(m){ const p=cyclePeriod(m);return fmtDateLong(p.start)+' – '+fmtDateLong(p.end); }
function cycleBudgetKey(id){ return 'cycle'+cycleDay()+':'+id; }
function cycleBudget(m,id){
  if (isArch(getCat(id),cyclePeriod(m).start.slice(0,7))) return 0;
  const key=cycleBudgetKey(id),budgets=state.budgets;
  if(Object.prototype.hasOwnProperty.call(budgets[m]||{},key))return Number(budgets[m][key])||0;
  const base=(cycleConfig().defaults||{})[cycleDay()];
  if(base&&Object.prototype.hasOwnProperty.call(base,id))return Number(base[id])||0;
  const previous=Object.keys(budgets).filter(x=>x<m&&Object.prototype.hasOwnProperty.call(budgets[x]||{},key)).sort().pop();
  return previous?Number(budgets[previous][key])||0:getBudget(cyclePeriod(m).start.slice(0,7),id);
}
// Un ciclo futuro sin importes propios sigue a la base: solo se fija al llegar.
function ensureCyclePlan(m){
  if(!cycleView()||m>planCurrentMonth())return;
  let changed=false;const out=state.budgets[m]||(state.budgets[m]={});
  state.categories.forEach(c=>{const key=cycleBudgetKey(c.id);if(!Object.prototype.hasOwnProperty.call(out,key)){out[key]=cycleBudget(m,c.id);changed=true;}});
  if(changed)save();
}
function cycleTx(m,all=false){const p=cyclePeriod(m);return BudgetFinance.transactions(state.transactions,p.start,p.end,todayISO(),all);}
function cycleReal(m,id){return sum(cycleTx(m).filter(t=>t.catId===id));}
function cycleTotal(m,type){return catsOf(type).filter(c=>!isArch(c,cyclePeriod(m).start.slice(0,7))||cycleReal(m,c.id)).reduce((s,c)=>s+cycleBudget(m,c.id),0);}
function cycleSavings(m){const txs=cycleTx(m);return BudgetFinance.savings(txs,{savingIds:savingCategoryIds(),mode:saveMode(),pct:Number((state.settings.savePctM||{})[cycleBudgetKey(m)]??state.settings.savePct)||0,incomeBudget:sum(txs.filter(t=>t.type==='income'))>0?0:cycleTotal(m,'income')});}
function cycleBalance(m){const p=cyclePeriod(m);return BudgetFinance.balance(state.transactions,p.start,p.end,todayISO());}
function cycleProjection(m){
  const total=type=>budgetRows(m,type,true).reduce((n,r)=>n+Math.max(r.real+r.planned,r.budget),0);
  return {projInc:total('income'),projExp:total('expense')};
}
function planTx(m){return cycleView()?cycleTx(m):txOfMonth(m);}
function planTxAll(m){return cycleView()?cycleTx(m,true):txOfMonthAll(m);}
function planReal(m,id){const c=getCat(id);return sum(planTx(m).filter(t=>belongsToBudgetCategory(t,c)));}
function planBudget(m,id){return cycleView()?cycleBudget(m,id):getBudget(m,id);}
function planTotal(m,type){return cycleView()?cycleTotal(m,type):totalBudget(m,type);}
function planSavings(m){return cycleView()?cycleSavings(m):savingsOf(m);}
function planBalance(m){return cycleView()?cycleBalance(m):balanceOfMonth(m);}
function planCurrentMonth(){return cycleView()?cycleMonthForDate():thisMonth();}
// Períodos con datos anteriores a `from`: al cambiar la base o la meta general se fijan para que conserven su plan.
function periodsBefore(from,cycle=cycleView()){
  const period=cycle?t=>cycleMonthForDate(t.date):t=>t.date.slice(0,7);
  return [...new Set([...Object.keys(state.budgets),...state.transactions.map(period),cycle?cycleMonthForDate():thisMonth()])].filter(m=>m<from);
}
// Período anterior para comparar. Con el período abierto llega solo hasta el mismo día: medio mes contra uno entero siempre parece una caída.
function planCompare(m){
  const pm=shiftMonth(m,-1),today=todayISO(),now=cycleView()?cyclePeriod(m):{start:m+'-01',end:dateFor(m,31)},prev=cycleView()?cyclePeriod(pm):{start:pm+'-01',end:dateFor(pm,31)};
  const cut=today>=now.start&&today<now.end?BudgetFinance.sameDayBefore(today):null,end=cut&&cut<prev.end?cut:prev.end;
  const txs=BudgetFinance.transactions(state.transactions,prev.start,end,today);
  return {pm,cut:end===prev.end?null:end,txs,balance:BudgetFinance.balance(state.transactions,prev.start,end,today).total,
    rate:BudgetFinance.savings(txs,{savingIds:savingCategoryIds(),mode:saveMode()}).rate};
}
// 'past', 'now' o 'future': los textos de un período cerrado van en pasado y no prometen datos.
function periodWhen(m){
  const today=todayISO(),p=cycleView()?cyclePeriod(m):{start:m+'-01',end:dateFor(m,31)};
  return p.end<today?'past':p.start>today?'future':'now';
}
// Con ingresos todavía por llegar, una tasa negativa no dice nada del ahorro: falta registrar el sueldo.
const rateWaits=(rate,inc,expected,open)=>open&&rate!=null&&rate<0&&expected>inc+.005;
function planLabel(m){return cycleView()?cycleLabel(m):monthLong(m);}

// ---- Ahorro: meta (% de ingresos) y forma de medirlo ----
// 'set'  = lo que separo: gastos en la categoría de ahorro + aportes a metas
// 'left' = lo que sobra: ingresos − gastos de consumo (lo separado también cuenta como ahorro)
const saveMode = () => state.settings.saveMode === 'set' ? 'set' : 'left';
const savePctOf = m => { const o = (state.settings.savePctM || {})[m]; return Number(o != null ? o : state.settings.savePct) || 0; };
function savingsOf(m){const txs=txOfMonth(m);return BudgetFinance.savings(txs,{savingIds:savingCategoryIds(),mode:saveMode(),pct:savePctOf(m),incomeBudget:sum(txs.filter(t=>t.type==='income'))>0?0:totalBudget(m,'income')});}
// ---- Días de pago por categoría de ingreso: "25-fin", "15, 26-fin", "30" ----
const MES_L = L(['enero','febrero','marzo','abril','mayo','junio','julio','agosto','setiembre','octubre','noviembre','diciembre'], ['January','February','March','April','May','June','July','August','September','October','November','December']);
function payWindows(str){
  str = String(str || ''); if (str.startsWith('#')) return [];
  return str.split('@')[0].toLowerCase().split(/[,;]+/).map(x => x.trim()).filter(Boolean).map(x => {
    const [a, b] = x.split(/\s*(?:-|–)\s*/).map(v => /fin|ult|últ/.test(v) ? 31 : parseInt(v, 10));
    const from = Math.min(31, Math.max(1, a || 0)), to = Math.min(31, Math.max(from, b || from));
    return a ? [from, to] : null; }).filter(Boolean).sort((p, q) => p[0] - q[0]);
}
// Configuración completa del día de pago de una categoría
function payCfg(str){
  str = String(str || '');
  if (str.startsWith('#')) return {mode:'dates', w:[], months:[], dates: str.slice(1).split(',').filter(d => /^\d{4}-\d{2}-\d{2}$/.test(d)).sort()};
  const months = str.includes('@') ? str.split('@')[1].split(',').map(Number).filter(n => n >= 1 && n <= 12).sort((a, b) => a - b) : [];
  return {mode: months.length ? 'months' : 'monthly', w: payWindows(str), months, dates:[]};
}
function payEncode(cfg){
  if (cfg.mode === 'dates') return cfg.dates.length ? '#' + [...new Set(cfg.dates)].sort().join(',') : '';
  const d = payText(cfg.w);
  if (cfg.mode === 'months' && cfg.months.length) return (d ? d + ' ' : '') + '@' + cfg.months.join(',');
  return d;
}
const listY = arr => arr.length > 1 ? arr.slice(0, -1).join(', ') + L(' y ', ' and ') + arr[arr.length - 1] : arr[0] || '';
const dateLong = iso => { const [y, m, d] = iso.split('-').map(Number), other = y !== new Date().getFullYear(); return L(`${d} de ${MES_L[m - 1]}${other ? ' de ' + y : ''}`, `${MES_L[m - 1]} ${d}${other ? ', ' + y : ''}`); };
const dayRange = (a, b, end) => a === b ? (a >= end ? L('a fin de mes', 'at month end') : L(`el ${a}`, `on the ${a}`)) : b >= end ? (a === 1 ? L('durante el mes', 'during the month') : L(`del ${a} a fin de mes`, `from the ${a} to month end`)) : L(`del ${a} al ${b}`, `from the ${a} to the ${b}`);
const daysTxt = w => listY(w.map(([a, b]) => dayRange(a, b, 31)));
const payShort = w => w.map(([a, b]) => a === b ? (a >= 31 ? (w.length > 1 ? L('fin', 'end') : L('Fin de mes', 'End of month')) : (w.length > 1 ? String(a) : L('Día ', 'Day ') + a)) : `${a} – ${b >= 31 ? L('fin', 'end') : b}`).join(' · ');
function payLabel(str){ // texto corto del botón
  const c = payCfg(str);
  if (c.mode === 'dates') return c.dates.length === 1 ? (([y, m, d]) => `${d} ${MONTHS_ES[m - 1].toLowerCase()} ${String(y).slice(2)}`)(c.dates[0].split('-').map(Number)) : `${c.dates.length} ${L('fechas', 'dates')}`;
  const ms = c.months.map(n => MONTHS_ES[n - 1].toLowerCase()).join(', ');
  if (c.mode === 'months') return (c.w.length && !(c.w.length === 1 && c.w[0][0] === 1 && c.w[0][1] >= 31) ? payShort(c.w) + ' · ' : '') + ms;
  return payShort(c.w);
}
function payHumanCfg(c){ // frase completa
  if (c.mode === 'dates') return c.dates.length ? L('Llega el ', 'Arrives on ') + listY(c.dates.map(dateLong)) : L('Sin fechas elegidas', 'No dates chosen');
  const full = c.w.length === 1 && c.w[0][0] === 1 && c.w[0][1] >= 31, d = c.w.length && !(full && c.mode === 'months') ? daysTxt(c.w) : '';
  if (c.mode === 'months') return c.months.length ? L(`Llega ${d ? d + ' ' : ''}en `, `Arrives ${d ? d + ' ' : ''}in `) + listY(c.months.map(n => MES_L[n - 1])) : L('Elige en qué meses llega', 'Choose which months it arrives');
  return d ? L('Llega ', 'Arrives ') + d + L(', todos los meses', ', every month') : L('Sin día de cobro', 'No payday');
}
const payText = w => w.map(([a, b]) => a === b ? String(a) : `${a}-${b >= 31 ? 'fin' : b}`).join(', ');
const payRange = (a, b, m) => { const dim = daysIn(m), B = Math.min(b, dim), A = Math.min(a, dim); return A === B ? L(`el ${A}`, `on the ${A}`) : A === 1 && B === dim ? L('este mes', 'this month') : B === dim && b >= 28 ? L(`del ${A} a fin de mes`, `from the ${A} to month end`) : L(`del ${A} al ${B}`, `from the ${A} to the ${B}`); };
// Ingresos que aún deben llegar en el mes según su día de pago (si ya hay un ingreso de esa categoría en la ventana, cuenta como recibido)
function pendingPays(m){
  const out = [], today = m === thisMonth() ? new Date().getDate() : m < thisMonth() ? 99 : 0, dim = daysIn(m), mo = Number(m.slice(5, 7));
  const got = (c, A, B) => txOfMonthAll(m).some(t => t.type === 'income' && t.catId === c.id && Number(t.date.slice(8, 10)) >= A - 3 && Number(t.date.slice(8, 10)) <= B + 3);
  state.categories.filter(c => c.type === 'income' && c.pay && !isArch(c,m)).forEach(c => {
    const cfg = payCfg(c.pay);
    if (cfg.mode === 'dates'){ cfg.dates.filter(d => d.slice(0, 7) === m).forEach(d => { const D = Number(d.slice(8, 10)); if (D >= today && !got(c, D, D)) out.push({c, a:D, b:D}); }); return; }
    if (cfg.mode === 'months' && !cfg.months.includes(mo)) return;
    (cfg.w.length ? cfg.w : [[1, 31]]).forEach(([a, b]) => { const A = Math.min(a, dim), B = Math.min(b, dim); if (!got(c, A, B) && B >= today) out.push({c, a:A, b:B}); });
  });
  return out.sort((x, y) => x.a - y.a);
}
const isSavingCat = id => Object.hasOwn(state.settings.savingCategories||{},id) && state.settings.savingCategories[id];
const savingCategoryIds = () => Object.keys(state.settings.savingCategories||{}).filter(isSavingCat);
const activeSavingCats = () => catsActive('expense').filter(c => isSavingCat(c.id));
// Separar dinero (categoría de ahorro o aporte a meta) no es gasto: mismo criterio que BudgetFinance.savings.
const isSavingTx = t => t.type === 'expense' && (isSavingCat(t.catId) || !!t.goalId);
function belongsToBudgetCategory(t,c){
  return t.catId===c.id && t.type===c.type && (!isSavingTx(t) || isSavingCat(c.id));
}
function budgetRows(m,type,cycle=cycleView()){
  const budgetOf=cycle?cycleBudget:getBudget;
  const start = cycle ? cyclePeriod(m).start.slice(0,7) : m;
  const rows = new Map(catsOf(type).map(c=>[c.id,{c,saving:type==='expense'&&isSavingCat(c.id),budget:budgetOf(m,c.id),real:0,planned:0}]));
  for (const tx of cycle?cycleTx(m,true):txOfMonthAll(m)){
    if (tx.type!==type) continue;
    let row=rows.get(tx.catId);
    if (!row || !belongsToBudgetCategory(tx,row.c)){
      const saving=Boolean(isSavingTx(tx));
      row=rows.get(saving);
      if (!row){
        const c={...getCat(null),name:saving?'Ahorro y aportes sin categoría de ahorro':'Sin categoría'};
        row={c,saving,budget:0,real:0,planned:0};
        rows.set(saving,row);
      }
    }
    row[isPlanned(tx)?'planned':'real']+=Number(tx.amount);
  }
  return [...rows.values()].filter(({c,real,planned})=>!isArch(c,start)||real||planned);
}
const spendSum = txs => sum(txs.filter(t => t.type === 'expense' && !isSavingTx(t)));
const saveSum = txs => sum(txs.filter(isSavingTx));
// Presupuesto de gasto sin las categorías de ahorro (mismo filtro de archivadas que planTotal)
function planSpendTotal(m, cycle = cycleView()){
  const cats = catsOf('expense').filter(c => !isSavingCat(c.id));
  if (!cycle) return cats.reduce((s, c) => s + getBudget(m, c.id), 0);
  const start = cyclePeriod(m).start.slice(0, 7);
  return cats.filter(c => !isArch(c, start) || cycleReal(m, c.id)).reduce((s, c) => s + cycleBudget(m, c.id), 0);
}

function balanceOfMonth(month,data=state,today=todayISO()){return BudgetFinance.balance(data.transactions||[],month+'-01',dateFor(month,31),today);}
/* ---------- Proyección del mes en curso ---------- */
// Proyección del cierre del mes en curso:
//  ya registrado + programado + gasto variable estimado.
//  Solo se extrapolan categorías con 3+ gastos sueltos ya ocurridos (comida, transporte…);
//  pagos puntuales como el alquiler o gastos con fecha futura no se multiplican.
// Proyección del cierre de un mes en curso o futuro para el Resumen.
// Por categoría: lo registrado + programado + ritmo diario (si es frecuente).
// si el presupuesto es mayor, se asume que lo usarás completo. Ingresos: lo recibido + por cobrar, o lo esperado si es mayor.
function projection(m){
  const tm=thisMonth(); if(m<tm) return null;
  const dim=daysIn(m), day=m===tm?new Date().getDate():0, left=dim-day, txs=txOfMonth(m);
  const cats=budgetRows(m,'expense',false).map(({c,saving,budget,real:reg,planned:plan})=>{
    const all=c.id?txs.filter(t=>belongsToBudgetCategory(t,c)):txs.filter(t=>t.type==='expense'&&!belongsToBudgetCategory(t,categoryOfTx(t))&&Boolean(isSavingTx(t))===saving);
    const loose=c.id&&!saving?all.filter(t=>!t.recId):[];
    const frequent=loose.length>=3&&day>0, perDay=frequent?sum(loose)/day:0;
    const pace=perDay*left, base=reg+plan+pace;
    return {c,reg,plan,pace,perDay,frequent,n:all.length,base,rest:Math.max(0,budget-base),proj:Math.max(base,budget),budget};
  });
  const total=key=>cats.reduce((n,row)=>n+row[key],0);
  const spent=total('reg'), paceTot=total('pace'), planTot=total('plan'), restTot=total('rest');
  const incomes=budgetRows(m,'income',false);
  const incReg=incomes.reduce((n,r)=>n+r.real+r.planned,0);
  const projInc=incomes.reduce((n,r)=>n+Math.max(r.real+r.planned,r.budget),0);
  return {day,dim,left,cats,projExp:total('proj'),projInc,spent,paceTot,planTot,restTot,incReg};
}
