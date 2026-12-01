// Presupuesto: dashboard.js — ver README.md del proyecto para responsabilidades y orden de carga.
/* ---------- Dashboard ---------- */
let chBars;
function deltaTxt(cur, prev, type, prevM){
  if (!prev && !cur) return '';
  if (!prev) return `<span class="delta muted">nuevo vs ${monthAbbr(prevM)}</span>`;
  const p = (cur - prev) / prev * 100;
  if (Math.abs(p) < 1) return `<span class="delta muted">= ${monthAbbr(prevM)}</span>`;
  const up = p > 0, good = type === 'expense' ? !up : up;
  return `<span class="delta ${good ? 'pos' : 'neg'}">${up ? '↑' : '↓'} ${Math.abs(p).toFixed(0)}% vs ${monthAbbr(prevM)}</span>`;
}
// Relleno de las barras de avance: degradado del tono de la categoría; ámbar/rojo suaves en alerta
// Mismo brillo y saturación para todos los tonos → barras armónicas aunque las categorías tengan colores muy distintos
function hueOf(hex){ const [r,g,b] = [1,3,5].map(i => parseInt(hex.substr(i,2),16) / 255), mx = Math.max(r,g,b), mn = Math.min(r,g,b), d = mx - mn;
  if (!d) return {h:0, s:0}; let h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; if (h < 0) h += 360;
  return {h, s: d / (1 - Math.abs(mx + mn - 1))}; }
function hslHex(h, s, l){ const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs((h / 60) % 2 - 1)), m = l - c / 2;
  const [r,g,b] = h < 60 ? [c,x,0] : h < 120 ? [x,c,0] : h < 180 ? [0,c,x] : h < 240 ? [0,x,c] : h < 300 ? [x,0,c] : [c,0,x];
  return '#' + [r,g,b].map(v => Math.round((v + m) * 255).toString(16).padStart(2,'0')).join(''); }
// Barras por categoría: tinta neutra (como en móvil). El color solo marca un rol: ingreso, ahorro o exceso; cerca del límite es discontinua.
function barFill(hex, alert){
  return alert === 'over' ? 'var(--expense-chart)' : alert === 'income' ? 'var(--income-chart)' : alert === 'saving' ? 'var(--savings-chart)'
    : alert === 'warn' ? 'repeating-linear-gradient(90deg,var(--data-ink) 0 4px,transparent 4px 6px)' : 'var(--data-ink)';
}
function prowMeta(real, budget, type, saving){
  if (!(budget > 0)) return type === 'income' ? (real > 0 ? 'Ingreso no previsto' : 'Sin monto esperado') : 'Sin presupuesto';
  if (saving){ const d = budget - real; return d > .005 ? `Faltan ${fmt(d)} por separar` : d < -.005 ? `<span class="pos">${fmt(-d)} más de lo planeado</span>` : '<span class="pos">Completo</span>'; }
  const d = budget - real;
  if (type === 'income') return d > .005 ? `Por recibir: ${fmt(d)}` : d < -.005 ? `<span class="pos">${fmt(-d)} más de lo esperado</span>` : '<span class="pos">Ingreso completo</span>';
  return Math.round(real*100)===Math.round(budget*100) ? 'Presupuesto completo · sin excedente' : d > 0 ? `Disponible del presupuesto: ${fmt(d)}` : `<span class="neg">Exceso: ${fmt(-d)}</span>`;
}
function budgetStatus(real,budget){
 const r=Math.round((Number(real)||0)*100),b=Math.round((Number(budget)||0)*100);
 return b<=0?'none':r>b?'over':r===b?'complete':r>=b*.85?'near':'available';
}
function progressRow(c, real, budget, type, prev, prevM, saving){
  const pct = budget > 0 ? real / budget * 100 : (real > 0 ? 100 : 0);
  const status=budgetStatus(real,budget);
  const color = barFill(null, type === 'income' ? 'income' : saving ? 'saving' : status==='near'?'warn':'');
  let tag = '', alert = '';
  if (saving){ if (budget > 0 && pct >= 100) tag = `<span class="alert-pill good">${ic('check')}Cumplido</span>`; }
  else if (type === 'expense' && status==='over'){ alert = 'over'; tag = `<span class="alert-pill over">${ic('triangle-alert')}Superado</span>`; }
  else if (type === 'expense' && status==='complete'){ tag = '<span class="alert-pill complete">Completo</span>'; }
  else if (type === 'expense' && status==='near'){ alert = 'warn'; tag = ''; }
  else if(type==='income'&&budget>0&&real>=budget-.005){tag='<span class="alert-pill good">Ingreso recibido</span>';}
  const coveredWidth = alert === 'over' ? budget / real * 100 : Math.min(pct, 100);
  const excessWidth = 100 - coveredWidth;
  const barDescription = alert === 'over' ? `${pct.toFixed(1)}% del presupuesto. Presupuesto: ${fmt(budget)}. Exceso: ${fmt(real-budget)}.` : '';
  const tagName = c.id ? 'button' : 'div';
  return `<${tagName} class="prow ${alert}${c.id ? ' link' : ''}"${c.id ? ` type="button" data-go-cat="${esc(c.id)}" data-go-type="${type}" title="Ver movimientos de ${esc(c.name)}"` : ''}>
    <span class="ico" style="background:${soft(c.color)}">${iconHTML(c.icon, c.color)}</span>
    <span class="pr-main">
      <span class="pr-top"><span class="name">${esc(c.name)}</span>${tag}<span class="pr-amt"><b>${fmt(real)}</b>${budget > 0 ? `<span class="muted"> de ${fmt(budget)}</span>` : ''}</span></span>
      <span class="bar"${barDescription ? ` role="img" aria-label="${esc(barDescription)}" title="${esc(barDescription)}"` : ''}><span style="width:${coveredWidth}%;background:${color}"></span>${alert==='over'?`<i class="budget-overrun" aria-hidden="true" style="width:${excessWidth.toFixed(2)}%"></i><i class="budget-limit" aria-hidden="true" style="left:${coveredWidth.toFixed(2)}%"></i>`:''}</span>
      <span class="pr-meta"><span>${status==='complete'||(saving&&tag)?'':prowMeta(real, budget, type, saving)}</span>${prevM && prev && Math.abs(real - prev) / prev >= .01 ? deltaTxt(real, prev, type, prevM) : ''}</span>
    </span>
  </${tagName}>`;
}
const zeroGroup = (items, label) => items.length ? `<details class="zero-group"><summary>${CHEV_D}${items.length} ${label}</summary><div>${items.join('')}</div></details>` : '';
// El saldo anterior es derivado: nunca crea ingresos ni cierres duplicados.
function renderDashboardKpis({m,inc,exp,bInc,bExp,pInc,pExp,pp,pace,cash,closing,closed,sv}){
 const row=(label,value,cls='')=>`<div class="metric-detail-row"><span>${label}</span><b class="${cls}">${value}</b></div>`;
 const incomeRemaining=Math.max(0,bInc-inc),expenseRemaining=bExp-exp;
 $('#kIncomePreview').textContent=inc?'Ingresos recibidos':'Aún sin ingresos';
 const expensePreview=$('#kExpensePreview'),overBudget=bExp&&expenseRemaining<-.005;
 expensePreview.textContent=!bExp?'Sin presupuesto':overBudget?`Te pasaste ${fmt(-expenseRemaining)} del presupuesto`:`Disponible del presupuesto: ${fmt(expenseRemaining)}`;
 expensePreview.classList.toggle('neg',!!overBudget);
 $('#kBalancePreview').textContent='Al cierre del período';
 $('#kSavingsPreview').textContent='Sobre tus ingresos';
 $('#kIncomeSub').innerHTML=row('Esperado',bInc?fmt(bInc):'Sin definir')+row(!bInc&&inc?'No previsto':inc>bInc&&bInc?'Adicional':'Por recibir',bInc?fmt(inc>bInc?inc-bInc:incomeRemaining):inc?fmt(inc):'—');
 const incomeFoot=$('#kIncomeFoot');
 incomeFoot.innerHTML=bInc?`${Math.round(inc/bInc*100)}% de lo esperado`:pInc?`${fmt(pInc)} programados`:'Sin expectativa de ingresos';
 incomeFoot.title=pp.length?pp.map(x=>`${x.c.name}: ${payRange(x.a,x.b,m)}`).join('\n'):pInc?`${fmt(pInc)} con fecha futura`:'';
 // Plan, disponible y porcentaje ya están en «Presupuesto», debajo de las cifras.
 const expenseSub=$('#kExpenseSub');expenseSub.innerHTML=(sv.sep>.005?row('Ahorro aparte',fmt(sv.sep)):'')+(pExp?row('Programados',fmt(pExp)):'');expenseSub.hidden=!expenseSub.innerHTML;
 const expenseFoot=$('#kExpenseFoot');expenseFoot.innerHTML=!bExp?'Define un presupuesto':pace;expenseFoot.hidden=!expenseFoot.innerHTML;
 $('#balanceParts').innerHTML=row('Saldo anterior',fmt(cash.previous))+row(cycleView()?'Resultado del ciclo':'Resultado del mes',fmt(cash.result),cash.result<0?'neg':'');
 $('#balanceParts').title=cash.provisional?'Saldo previo registrado hasta hoy; el mes anterior aún puede cambiar.':'Calculado desde tus movimientos reales registrados. No incluye movimientos programados.';
 $('#kBalanceSub').hidden=closed; // La tarjeta ya dice «Al cierre del período».
 $('#kBalanceSub').innerHTML=closed?'':cash.provisional?'Saldo previo provisional':`Cierre estimado: <b class="${closing<0?'neg':''}">${fmt(closing)}</b>`;
 $('#kSavingsSub').innerHTML=row(saveMode()==='set'?'Separado':'Ahorro calculado',fmt(sv.saved))+row(sv.pct?`Objetivo (${sv.pct}%)`:'Objetivo',sv.pct?fmt(sv.target):'Sin definir');
 const savingsFoot=$('#kSavingsFoot');
 savingsFoot.innerHTML=!sv.pct?'Define tu meta en Presupuesto':sv.target<=0?'Se calcula con tus ingresos':sv.saved>=sv.target-.005?'<span class="pos">Meta de ahorro cumplida</span>':`${closed?'Faltaron':'Faltan'} ${fmt(Math.max(0,sv.target-sv.saved))} para la meta`;
}

function renderDashboard(){
  $('#firstMovement').hidden = state.transactions.length > 0 || syncOn();
  $('#firstConnect').hidden = syncOn();
  const cy=cycleView();ensureCyclePlan(currentMonth);renderPeriodControls();
  const m = currentMonth, txs = planTx(m);
  const inc = sum(txs.filter(t => t.type === 'income')), exp = spendSum(txs);
  // Gastos y su presupuesto excluyen lo separado como ahorro: ahorrar más no es gastar de más.
  const bInc = planTotal(m,'income'), bExp = planSpendTotal(m);
  countUp($('#kIncome'), inc);
  const planned = planTxAll(m).filter(isPlanned);
  const pInc = sum(planned.filter(t => t.type === 'income')), pExp = spendSum(planned);
  const pp = cy ? [] : pendingPays(m);
  countUp($('#kExpense'), exp);
  // Cuánto puedes gastar por día hasta fin de mes (bExp ya excluye el ahorro; se descuenta lo programado)
  // Gastos: lo que el presupuesto aún permite gastar (no es dinero disponible, es el plan)
  let pace = '';
  if (m === planCurrentMonth() && bExp > exp){
    const daysLeft = cy ? Math.max(1, Math.round((Date.parse(cyclePeriod(m).end)-Date.parse(todayISO()))/864e5)+1) : daysIn(m)-new Date().getDate()+1;
    const free = bExp - exp - pExp;
    const how = [`Gastos pendientes según tu presupuesto: ${fmt(bExp - exp)}`, pExp ? `− ${fmt(pExp)} ya programados` : '', `= ${fmt(free)} para el día a día ÷ ${daysLeft} ${daysLeft === 1 ? 'día' : 'días'} que quedan`, 'Es un tope para no pasarte del presupuesto, no dinero disponible en tu cuenta.'].filter(Boolean).join('\n');
    if (free > 0) pace = `<span class="per-day" title="${how}">Para no pasarte: máx. <b>${fmt(free / daysLeft)}</b>/día</span>`;
  }
  const cash=planBalance(m);
  countUp($('#kBalance'),cash.total,'money','value'+(cash.total<0?' neg':''));
  // Balance: cuánto quedaría libre al cierre (después del presupuesto, que ya incluye lo que separas para ahorro)
  // Mes cerrado: lo real. Mes en curso o futuro: la estimación del cierre
  const closed = m < planCurrentMonth(), prj = closed ? null : cy ? cycleProjection(m) : projection(m);
  const closing=closed?cash.total:cash.previous+prj.projInc-prj.projExp;
  const sv = planSavings(m);
  const savingsValue = $('#kSavings');
  if (sv.rate != null) countUp(savingsValue, sv.rate, 'pct', 'value');
  else {
    savingsValue.textContent = '—';
    savingsValue.className = 'value';
    savingsValue.removeAttribute('role');
    savingsValue.removeAttribute('aria-label');
    numMemo.kSavings = 0;
  }
  renderDashboardKpis({m,inc,exp,bInc,bExp,pInc,pExp,pp,pace,cash,closing,closed,sv});

  if (mobileLayout.matches){
    if (movView==='cal') renderMobileHomeChart(txOfMonth(m),'month');
    else if (!dirty.has('movs')) renderMovs(false);
    if (activeTab()==='dashboard') loadChartFor(); // Prepara el script sin crear los gráficos de PC ocultos.
    return;
  }

  const pm = shiftMonth(m, -1), previous = planTx(pm);
  $('#kIncomePreview').innerHTML = deltaTxt(inc, sum(previous.filter(t=>t.type==='income')), 'income', pm) || 'Aún sin ingresos';
  const expensePreview = $('#kExpensePreview');
  expensePreview.classList.remove('neg');
  expensePreview.innerHTML = deltaTxt(exp, spendSum(previous), 'expense', pm) || 'Aún sin gastos';
  const categories = budgetRows(m,'expense').filter(x=>x.real||x.budget||x.planned).sort((a,b)=>b.real-a.real||b.budget-a.budget);
  const exceeded = categories.filter(x=>!x.saving&&budgetStatus(x.real,x.budget)==='over').length;
  $('#bvaExpense').innerHTML = renderDashboardCategoryDetail(m, pm, categories);
  renderDashboardStatus(bExp, exceeded, planned);
  renderDashboardPlan(bExp, exp, txs);
  $('#topExp').innerHTML = recentMovementRows(txs);
  renderCharts(txs, previous);
}

function renderDashboardCategoryDetail(m, pm, categories) {
  if (!categories.length) return emptyBox('target', 'Define cuánto quieres gastar por categoría y aquí verás tu avance.', 'budget', 'Definir presupuesto');
  const active = categories.filter(x => x.real || x.planned);
  const row = x => progressRow(x.c,x.real,x.budget,'expense',x.c.id?planReal(pm,x.c.id):0,pm,x.saving);
  if (active.length) {
    const attention = active.filter(x => !x.saving && x.budget > 0 && x.real / x.budget >= .85)
      .sort((a, b) => b.real / b.budget - a.real / a.budget);
    const shown = attention.concat(active.filter(x => !attention.includes(x)).slice(0, Math.max(0, 4 - attention.length)));
    const more = categories.length - shown.length;
    const unplanned=active.some(x=>!x.saving && !x.budget && x.real);
    const ok = attention.length ? '' : `<div class="bva-ok">${ic(unplanned?'info':'check')} ${unplanned?'Hay gastos sin presupuesto asignado':'Todas tus categorías van dentro del presupuesto'}</div>`;
    return ok + shown.map(row).join('') +
      `<button type="button" class="bva-more" data-gotab="budget">${more > 0 ? `Ver las ${more} categorías restantes en Presupuesto` : 'Ver todo en Presupuesto'} ${ic('chevron-right')}</button>`;
  }
  return emptyBox('receipt', 'Aún no registras gastos este período.', 'expense', 'Registrar', true) +
    zeroGroup(categories.map(row), `categoría${categories.length > 1 ? 's' : ''} sin movimientos aún · ${fmt(categories.reduce((sum, x) => sum + (x.saving?0:x.budget), 0))} presupuestado`);
}

function renderDashboardStatus(budget, exceeded, planned) {
  const goals = myGoals();
  const completed = goals.filter(goalDone).length;
  const progress = goals.length ? `${goals.length - completed} en curso · ${completed} ${completed === 1 ? 'lograda' : 'logradas'}` : 'Sin metas';
  const scheduled = planned.length === 0 ? 'Sin movimientos pendientes' : `${planned.length} ${planned.length === 1 ? 'movimiento pendiente' : 'movimientos pendientes'}`;
  const budgetSummary = budget <= 0 ? 'Sin plan de gastos' : exceeded === 0 ? 'Sin categorías excedidas' :
    `${exceeded} ${exceeded === 1 ? 'categoría excedida' : 'categorías excedidas'}`;
  const statusCopy = (icon, label, value) =>
    `<span class="dashboard-status-icon" aria-hidden="true">${ic(icon)}</span>
     <span class="dashboard-status-copy"><b>${label}</b><small>${value}</small></span>`;
  $('#dashboardStatus').innerHTML = `
    <button type="button" class="dashboard-status-item" data-gotab="budget">${statusCopy('wallet', 'Presupuesto', budgetSummary)}${ic('chevron-right')}</button>
    <button type="button" class="dashboard-status-item" data-gotab="goals">${statusCopy('target', 'Metas', progress)}${ic('chevron-right')}</button>
    <div class="dashboard-status-item">${statusCopy('calendar-clock', 'Programados', scheduled)}</div>`;
}

// Medidor del presupuesto (Presupuesto en PC y móvil), adaptado del Spending Meter de Motion Brew: 10 píldoras de un 10 %.
// El relleno se desliza dentro de cada píldora, así su punta sigue redonda con cualquier importe.
const METER_STEPS = 10;
const pillX = fill => `translateX(${((fill - 1) * 100).toFixed(1)}%)`;
function budgetMeter(budget, expense) {
  if (budget <= 0) return '';
  const percent = Math.round(expense / budget * 100);
  const filled = Math.min(1, Math.max(0, expense / budget)) * METER_STEPS;
  const steps = Array.from({length:METER_STEPS}, (_, i) => {
    const fill = Math.min(1, Math.max(0, filled - i));
    return `<i><b data-fill="${fill.toFixed(3)}" style="transform:${pillX(fill)}${fill ? '' : ';opacity:0'}"></b></i>`;
  }).join('');
  return `<div class="dashboard-plan-track" data-status="${budgetStatus(expense,budget)}" role="meter" aria-label="Presupuesto usado" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.min(100,percent)}" aria-valuetext="${percent}% usado">${steps}</div>`;
}

let dashboardPlan = {budget:0, expense:0, weeks:[]}, planWeek = -1;
// Sin semana elegida se lee el período completo; con una, lo gastado hasta su cierre.
function showPlanWeek(index) {
  const meter = $('#dashboardPlanMeter'), {budget, expense, weeks} = dashboardPlan, week = weeks[index];
  const total = meter.querySelector('.dashboard-plan-total');
  if (!total) return;
  markMobileChartWeek(meter, index);
  const spent = week ? week.total : expense;
  total.querySelector('strong').innerHTML = budget > 0 ? Math.round(spent / budget * 100) + '<small>%</small>' : fmt(spent);
  total.querySelector('span').textContent = (budget > 0 ? week ? 'usado' : 'del presupuesto usado' : week ? 'gastado' : 'gastado sin plan') +
    (week ? ` al ${weekDate(week.until)}${budget > 0 ? ' · ' + fmt(spent) : ''}` : '');
}

function renderDashboardPlan(budget, expense, txs) {
  const meter = $('#dashboardPlanMeter'), cycle = cycleView(), today = todayISO();
  const spending = txs.filter(t => t.type === 'expense' && !isSavingTx(t));
  let sumToDate = 0;
  const weeks = mobilePeriodWeeks(cycle, true).map(week => week.start > today ? {...week, total:null}
    : {...week, until:week.end < today ? week.end : today, total:sumToDate += weekTotal(spending, week)});
  const period = JSON.stringify([activeProfile, currentMonth, cycle ? cycleDay() : null]);
  const key = JSON.stringify([period, budget, expense, weeks]);
  if (meter._content === key) return;
  if (meter._period !== period) planWeek = -1;
  meter._content = key;
  meter._period = period;
  dashboardPlan = {budget, expense, weeks};
  if (!budget && !expense) {
    meter.innerHTML = emptyBox('chart-column','Aún no hay gastos en este período.','expense','Registrar gasto');
    return;
  }
  const from = visibleBarHeights(meter), percent = budget > 0 ? Math.round(expense / budget * 100) : 0, over = budgetStatus(expense, budget) === 'over';
  const reading = budget > 0 ? ` role="meter" aria-label="Presupuesto usado" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.min(100,percent)}" aria-valuetext="${percent}% usado"` : '';
  meter.innerHTML = `<div class="dashboard-plan-total"${reading}><strong></strong><span></span></div>
    ${budgetWeekBars(weeks, budget, 'dashboardPlanWeeks')}
    ${budget > 0 ? `<div class="dashboard-plan-key"><span>${over ? 'Exceso' : 'Disponible'} <b class="${over ? 'neg' : ''}">${fmt(Math.abs(budget - expense))}</b></span><span class="dashboard-plan-line">Plan <b>${fmt(budget)}</b></span></div>` : ''}`;
  showPlanWeek(planWeek);
  if (activeTab() === 'dashboard') revealBudgetBars(meter, from);
}
$('#dashboardPlanMeter').addEventListener('click', event => {
  const button = event.target.closest('[data-budget-week]');
  if (!button) return;
  const index = Number(button.dataset.budgetWeek);
  showPlanWeek(planWeek = planWeek === index ? -1 : index);
});
$('#dashboardPlanMeter').addEventListener('keydown', event => stepMobileChartWeek(event));
// El puntero consulta una semana sin cambiar la elegida.
$('#dashboardPlanMeter').addEventListener('pointerover', event => {
  if (event.pointerType !== 'mouse') return;
  const button = event.target.closest('[data-budget-week]');
  showPlanWeek(button ? Number(button.dataset.budgetWeek) : planWeek);
});
$('#dashboardPlanMeter').addEventListener('pointerleave', () => showPlanWeek(planWeek));

function visiblePlanFill(container) {
  return [...container.querySelectorAll('.dashboard-plan-track b')].map(fill => fill.offsetWidth && getComputedStyle(fill).opacity !== '0' ? 1 + new DOMMatrixReadOnly(getComputedStyle(fill).transform).e / fill.offsetWidth : 0);
}

// Un solo avance recorre las píldoras en orden, desde lo que ya se veía (al cambiar de mes no vuelve a cero).
function revealPlanMeter(container, from = []) {
  const fills = [...container.querySelectorAll('.dashboard-plan-track b')];
  if (!fills.length || !fills[0].offsetWidth || reduceMotion()) return;
  const end = fills.map(fill => Number(fill.dataset.fill)), start = fills.map((_, i) => from[i] ?? 0);
  const changed = end.map((_, i) => i).filter(i => Math.abs(start[i] - end[i]) > .001);
  if (!changed.length) return;
  const order = end[changed[0]] > start[changed[0]] ? changed : changed.reverse(), step = MOTION.data / order.length;
  order.forEach((i, n) => motionAnimate(fills[i], [{transform:pillX(start[i]), opacity:1}, {transform:pillX(end[i]), opacity:1}], 'data', n === order.length - 1 ? undefined : 'linear', {duration:step, delay:n * step, fill:'backwards'}));
}

function recentMovementRows(txs) {
  const recent = [...txs].sort((a, b) => b.date.localeCompare(a.date) || (Number(b.created) || 0) - (Number(a.created) || 0)).slice(0, 5);
  return recent.length ? recent.map(t => {
    const c = categoryOfTx(t), note = txNote(t, c), saving = isSavingTx(t), incoming = t.type === 'income' && !saving;
    const kind = saving ? 'saving' : incoming ? 'income' : 'expense';
    const label = saving ? 'Ahorro' : incoming ? 'Ingreso' : 'Gasto';
    const sign = saving ? '↗' : incoming ? '+' : '−';
    const context = [note ? c.name : '', t.method, fmtDate(t.date)].filter(Boolean).map(esc).join(' · ');
    return `<button type="button" class="prow link dashboard-activity-row" data-go-tx="${esc(t.id)}" data-kind="${kind}" title="Editar movimiento">
      <span class="ico" aria-hidden="true" style="background:${soft(c.color)}">${iconHTML(c.icon, c.color)}</span>
      <span class="dashboard-activity-copy"><b>${esc(note || c.name)}</b><small>${context}</small></span>
      <span class="dashboard-activity-kind">${label}</span>
      <span class="dashboard-activity-amount">${sign} ${fmt(t.amount)}</span>
    </button>`;
  }).join('') : emptyBox('receipt', 'Aún no hay movimientos registrados en este período.', 'tx', 'Nuevo movimiento');
}

// Estilo común de los gráficos
function chartTheme(){
  Chart.defaults.font.family = cssVar('--font-body') || 'system-ui, sans-serif';
  Chart.defaults.color = cssVar('--muted');
  Chart.defaults.animation.duration=reduceMotion()?0:MOTION.data;
  Chart.defaults.animation.easing=MOTION.dataEasing;
  Chart.defaults.transitions.active.animation.duration=reduceMotion()?0:MOTION.fast;
  Chart.defaults.plugins.tooltip.animation={duration:reduceMotion()?0:MOTION.popup,easing:'easeOutQuart'};
  const tt = Chart.defaults.plugins.tooltip;
  const dk = isDarkUI();
  Object.assign(tt, {backgroundColor: cssVar(dk ? '--surface-2' : '--text'), titleColor: dk ? cssVar('--text') : cssVar('--bg'), bodyColor: dk ? cssVar('--muted') : cssVar('--bg'), borderColor: dk ? cssVar('--border') : 'transparent', borderWidth: dk ? 1 : 0, padding:10, cornerRadius:8, boxPadding:4, usePointStyle:true, titleFont:{weight:'600'}, footerFont:{weight:'600'}, footerColor: cssVar(dk ? '--text' : '--bg')});
}
// Difuminado común de las áreas: cae en cuatro pasos, sin un corte visible, hasta desaparecer en cero.
const WASH = [[0,.28],[.3,.17],[.62,.06],[1,0]];
const BAR_FADE = [[0,1],[.3,.84],[.65,.54],[1,.26]]; // Igual que --bar-fade en app.css.
const withAlpha = (hex, alpha) => hex + Math.round(alpha * 255).toString(16).padStart(2,'0');
const washStops = color => WASH.map(([at,alpha]) => `<stop offset="${at}" style="stop-color:${color};stop-opacity:${alpha}"/>`).join('');
// Empieza en el punto más alto de la serie (o en el más bajo, si es negativo) y termina en cero.
function chartWash(chart, index) {
  const {y} = chart.scales, {data, borderColor} = chart.data.datasets[index], values = data.filter(Number.isFinite);
  const zero = y.getPixelForValue(0), top = y.getPixelForValue(Math.max(0,...values)), bottom = y.getPixelForValue(Math.min(0,...values));
  const span = bottom - top;
  if (!(span > 0)) return 'transparent';
  const fade = chart.ctx.createLinearGradient(0,top,0,bottom), stop = (at, alpha) => fade.addColorStop(Math.min(1,Math.max(0,at)),withAlpha(borderColor,alpha));
  for (const [at,alpha] of WASH) {
    if (zero > top) stop(at * (zero-top) / span, alpha);
    if (bottom > zero) stop(1 - at * (bottom-zero) / span, alpha);
  }
  return fade;
}
// Las líneas siguen planas hasta los bordes y se difuminan junto con la cuadrícula, como en móvil. Los puntos conservan su color.
// Cada área es un solo contorno de borde a borde (dos tramos contiguos dejan una costura). Si hay otra serie debajo, solo se rellena lo que la supera.
const softEdges = {id:'softEdges',
  beforeDatasetsDraw(chart) {
    const {ctx, chartArea} = chart, {left,right,top} = chartArea, zero = chart.scales.y.getPixelForValue(0), metas = chart.getSortedVisibleDatasetMetas();
    const contour = ({dataset:line, data:points}, floor) => {
      ctx.beginPath();
      for (const segment of line.segments) {
        const first = points[segment.start], last = points[segment.end];
        const from = segment.start ? first.x : left, to = segment.end === points.length-1 ? right : last.x;
        ctx.moveTo(from,first.y); ctx.lineTo(first.x,first.y);
        line.pathSegment(ctx, segment, {move:false});
        ctx.lineTo(to,last.y); ctx.lineTo(to,floor); ctx.lineTo(from,floor); ctx.closePath();
      }
    };
    for (const meta of metas) meta.dataset.updateControlPoints(chartArea,'x');
    metas.forEach((meta,i) => {
      const {borderColor, borderDash = []} = chart.data.datasets[meta.index];
      ctx.save();
      if (metas[i+1]) { contour(metas[i+1], top-24); ctx.clip(); }
      contour(meta, zero);
      ctx.fillStyle = chartWash(chart, meta.index);
      ctx.fill();
      ctx.restore();
      ctx.save();
      ctx.lineWidth = 2; ctx.strokeStyle = borderColor; ctx.setLineDash(borderDash);
      for (const [point,edge] of [[meta.data[0],left],[meta.data.at(-1),right]]) {
        if (!point || point.skip) continue;
        ctx.beginPath(); ctx.moveTo(point.x,point.y); ctx.lineTo(edge,point.y); ctx.stroke();
      }
      ctx.restore();
    });
  },
  afterDatasetsDraw(chart) {
    const {ctx, chartArea:{left,right,top,bottom}, scales:{x}} = chart, last = chart.data.labels.length-1;
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    for (const [edge,point] of [[left,x.getPixelForValue(0)],[right,x.getPixelForValue(last)]]) {
      const side = edge === left ? 1 : -1, inner = edge + side * Math.max(Math.abs(point-edge) - 8, 24), fade = ctx.createLinearGradient(edge,0,inner,0);
      for (const [at,alpha] of [[0,1],[.25,.85],[.55,.5],[1,0]]) fade.addColorStop(at,`rgb(0 0 0 / ${alpha})`);
      ctx.fillStyle = fade;
      ctx.fillRect(Math.min(edge,inner)-(side > 0 ? 2 : 0), top-12, Math.abs(inner-edge)+2, bottom-top+24);
    }
    ctx.restore();
    // Si hay poco espacio, el difuminado alcanza el primer o el último dato: su punto se dibuja encima, completo.
    if (chart.$analysisTrace?.progress < 1) return;
    for (const meta of chart.getSortedVisibleDatasetMetas()) for (const point of new Set([meta.data[0],meta.data.at(-1)])) point?.draw(ctx, chart.chartArea);
  }
};
// Cuadrícula común: líneas finas y continuas. El cero solo se marca si sostiene columnas o separa importes negativos.
const chartGrid = background => ({drawTicks:false, lineWidth:1, color:({chart,scale,tick}) => tick?.value === 0 && (chart.config.type === 'bar' || scale?.min < 0) ? mixHex(cssVar('--muted'),cssVar(background),.5) : mixHex(cssVar('--border'),cssVar(background),.35)});
const stagger=()=>reduceMotion()?false:{duration:MOTION.data,easing:MOTION.dataEasing};
const compactS = v => { const a = Math.abs(v), r = x => (Math.round(x * 10) / 10).toString().replace(/\.0$/, ''); return (v < 0 ? '−' : '') + 'S/ ' + (a >= 1e6 ? r(a / 1e6) + 'M' : a >= 1000 ? r(a / 1000) + 'k' : Math.round(a)); };
// Quita la marca del borde del eje si queda pegada a la anterior (evita etiquetas encimadas como «S/ 440» sobre «S/ 400»)
function trimTicks(sc){ const t = sc.ticks; if (t.length < 4) return; const h = Math.floor(t.length / 2), step = t[h].value - t[h - 1].value;
  if (t[t.length - 1].value - t[t.length - 2].value < step * .6) t.pop();
  if (t[1].value - t[0].value < step * .6) t.shift(); }
// Separa la leyenda del gráfico y deja aire entre círculo y texto
const legendGap = {id:'legendGap', beforeInit(chart){ const lg = chart.legend; if (!lg) return; const fit = lg.fit; lg.fit = function(){ fit.call(this); this.height += 14; }; }};
const LEGEND = {position:'top', align:'start', labels:{usePointStyle:true, boxWidth:7, boxHeight:7, padding:10, font:{size:12, weight:'500'}}};
// Colores de la dona: si varias categorías comparten color (temas de un solo color), se escalonan en claridad
// Ajusta un color del tema para que se vea sobre el fondo actual (sin cambiar su carácter)

function renderDesktopChartValues(container, labels, series, hasData = series.some(({data})=>data.some(Boolean))) {
  const head = series.map(({label}) => `<th scope="col">${esc(label)}</th>`).join('');
  const rows = labels.map((label, index) => {
    const values = series.map(({data, periods}) => {
      const value = data[index] == null ? '—' : fmt(data[index]);
      const period = periods?.[index]?.label;
      return `<td>${value}${period ? `<small>${esc(period)}</small>` : ''}</td>`;
    }).join('');
    return `<tr><th scope="row">${esc(label)}</th>${values}</tr>`;
  }).join('');
  const table = hasData
    ? `<div class="table-wrap"><table aria-label="Valores de la evolución"><thead><tr><th scope="col">Período</th>${head}</tr></thead><tbody>${rows}</tbody></table></div>` : '';
  if (container._table === table) return;
  const open = container.querySelector('details')?.open ? ' open' : '';
  container._table = table;
  container.innerHTML = table ? `<details${open}><summary>Ver valores por período ${ic('chevron-down')}</summary>${table}</details>` : '';
}

// Curva monótona, como la de Chart.js: pasa por cada dato sin crear picos. Sus extremos son planos para unirse con los bordes.
function trendLine(points, end, start = 0){
  const slopes = points.slice(1).map(({x,y},i) => (y-points[i].y)/(x-points[i].x));
  const tangents = points.map((_,i) => {
    const before = slopes[i-1], after = slopes[i];
    return before*after > 0 ? 2*before*after/(before+after) : 0;
  });
  return points.map(({x,y},index) => {
    if (!index) return `M${start} ${y} H${x}`;
    const prev = points[index-1], step = (x-prev.x)/3;
    return `C${prev.x+step} ${prev.y+tangents[index-1]*step} ${x-step} ${y-tangents[index]*step} ${x} ${y}`;
  }).join(' ') + ` H${end}`;
}

function renderMetricTrend(id, data, role, labels) {
  const summary = document.getElementById(id).closest('summary');
  if (!summary) return; // La cifra sigue en la tarjeta móvil; main.js repinta al terminar el cambio a PC.
  let trend = summary.querySelector('.metric-trend');
  if (!trend) {
    trend = document.createElement('span');
    trend.className = 'metric-trend desktop-report-only';
    summary.append(trend);
  }
  const key = JSON.stringify([data, labels]);
  if (key === trend.dataset.series) return;
  trend.dataset.series = key;
  const valid = data.filter(Number.isFinite);
  if (valid.length < 2) { trend.replaceChildren(); return; }
  const low = Math.min(...valid), high = Math.max(...valid);
  const runs = [];
  let points;
  data.forEach((value, index) => {
    if (value == null) { points = null; return; }
    if (!points) { points = []; runs.push(points); }
    // 6% por lado, igual que la máscara de .metric-trend: los extremos planos se difuminan, los datos no.
    points.push({i:index, x:12 + index * 176 / (data.length - 1), y:high === low ? 14 : 23 - (value - low) * 18 / (high - low)});
  });
  const paths = runs.map(group => {
    const first = group[0], last = group.at(-1);
    if (group.length === 1) return `<circle cx="${first.x}" cy="${first.y}" r="1.6" fill="currentColor"/>`;
    const start = first.i ? first.x : 0, path = trendLine(group, last.i === data.length - 1 ? 200 : last.x, start);
    return `<path d="${path} V28 H${start} Z" fill="url(#fade-${id})"/><path d="${path}" fill="none" stroke="currentColor" stroke-width="2" vector-effect="non-scaling-stroke" stroke-linecap="round" stroke-linejoin="round"/>`;
  });
  if (data.at(-1) != null && runs.at(-1).length > 1) {
    const {x,y} = runs.at(-1).at(-1);
    paths.push(`<path class="metric-trend-end" d="M${x} ${y}h.01" vector-effect="non-scaling-stroke"/>`);
  }
  const values = data.map((v,i)=>`${labels[i]}: ${v == null ? 'sin datos' : role === 'savings' ? pctTxt(v) : fmt(v)}`).join(', ');
  trend.innerHTML = `<svg viewBox="0 0 200 28" preserveAspectRatio="none" role="img" aria-label="${esc(values)}" style="color:var(--${role}-chart)"><title>${esc(values)}</title><defs><linearGradient id="fade-${id}" x2="0" y2="1">${washStops('currentColor')}</linearGradient></defs>${paths.join('')}</svg>`;
  if (activeTab() === 'dashboard') revealTrend(trend.firstChild);
}
// Las tendencias se dibujan de izquierda a derecha, en el sentido del tiempo.
function revealTrend(plot) {
  return motionAnimate(plot, [{opacity:.5,clipPath:'inset(0 100% 0 0)'}, {opacity:1,clipPath:'inset(0)'}], 'data');
}

function renderCharts(txs,previous){
  const m = currentMonth;
  const periods = Array.from({length:6}, (_,i) => {
    const month = shiftMonth(m,i-5);
    return {month, items:i===5 ? txs : i===4 ? previous : planTx(month)};
  });
  const first = periods.findIndex(p=>p.items.length);
  const series = periods.slice(Math.max(0, first));
  const months = series.map(p=>p.month), labels = months.map(monthLong);
  const income = series.map(p=>p.items.length ? sum(p.items.filter(t=>t.type==='income')) : null);
  const expense = series.map(p=>p.items.length ? spendSum(p.items) : null);
  renderMetricTrend('kIncome', income, 'income', labels);
  renderMetricTrend('kExpense', expense, 'expense', labels);
  renderMetricTrend('kBalance', series.map(p=>p.items.length ? planBalance(p.month).total : null), 'balance', labels);
  renderMetricTrend('kSavings', series.map(p=>p.items.length ? planSavings(p.month).rate : null), 'savings', labels);
  const values = [{label:'Ingresos',data:income}, {label:'Gastos',data:expense}];
  renderDesktopChartValues($('#dashboardEvolutionValues'), cycleView() ? months.map(month=>cycleLabel(month)) : labels, values, first >= 0);
  const start = months[0], end = months.at(-1);
  const startLabel = start.slice(0,4) === end.slice(0,4) ? monthLong(start).split(' ')[0] : labels[0];
  $('#dashboardEvolutionPeriod').textContent = months.length === 1 ? planLabel(m) :
    `${startLabel} – ${labels.at(-1).toLocaleLowerCase('es-PE')}${cycleView() ? ' · Ciclos' : ''}`;
  const wrap = $('#barsWrap'), legend = $('.trend-legend');
  legend.hidden = first < 0;
  if (first < 0) {
    chBars?.destroy();
    chBars = null;
    wrap.innerHTML = emptyBox('chart-line','Aún no hay movimientos en estos períodos.','tx','Nuevo movimiento');
    return;
  }
  if (!loadChartFor(wrap)) return;
  chartTheme();
  if (!wrap.querySelector('canvas')) wrap.innerHTML = '<canvas id="chBars"></canvas>';
  const canvas = wrap.querySelector('canvas');
  canvas.tabIndex = 0;
  canvas.setAttribute('role','img');
  canvas.setAttribute('aria-labelledby','dashboardEvolutionTitle');
  canvas.setAttribute('aria-description','Usa las flechas para consultar los períodos. Inicio y Fin llevan a los extremos.');
  $('#trendReading').value = '';
  const title = items => items.length ? planLabel(months[items[0].dataIndex]) : '';
  const monthTick = index => monthShort(months[index]).slice(0,3);
  const colors = ['--income-chart','--expense-chart'].map(cssVar);
  const datasets = values.map((v,i)=>({
    ...v, borderColor:colors[i], backgroundColor:colors[i], borderWidth:2, borderCapStyle:'round', borderJoinStyle:'round',
    cubicInterpolationMode:'monotone', spanGaps:false, borderDash:i ? [5,3] : [],
    pointRadius:ctx => ctx.dataIndex === months.length-1 || (v.data[ctx.dataIndex-1] == null && v.data[ctx.dataIndex+1] == null) ? 4 : 0,
    pointHitRadius:12, pointHoverRadius:5, pointBorderWidth:2, pointHoverBorderWidth:2, pointBorderColor:cssVar('--surface'), pointHoverBorderColor:cssVar('--surface'),
    // El área la dibuja softEdges: lo rojo es lo gastado y lo verde, lo que queda encima.
    fill:false
  }));
  const signature = JSON.stringify([labels, income, expense, colors, cssVar('--border'), cycleView()]);
  if (chBars && chBars.canvas === wrap.querySelector('canvas')) {
    if (chBars.$signature !== signature) {
      chBars.$cursor = null;
      chBars.setActiveElements([]);
      chBars.tooltip.setActiveElements([],{x:0,y:0});
      chBars.data.labels = labels;
      datasets.forEach((d,i)=>Object.assign(chBars.data.datasets[i],d));
      chBars.options.plugins.tooltip.callbacks.title = title;
      chBars.options.scales.x.ticks.callback = monthTick;
      chBars.options.scales.x.ticks.color=cssVar('--muted');
      chBars.options.scales.y.ticks.color=cssVar('--muted');
      chBars.update(chartMorph && !reduceMotion() ? undefined : 'none');
      chBars.$signature = signature;
    }
    return;
  }
  chBars?.destroy();
  chBars = new Chart(canvas, {
    plugins:[softEdges,{id:'periodGuide',beforeDatasetsDraw(chart){
      const hit = chart.tooltip?.getActiveElements()[0];
      if (!hit) return;
      const x = chart.scales.x.getPixelForValue(hit.index), {ctx,chartArea} = chart;
      ctx.save(); ctx.globalAlpha=.5*chart.tooltip.opacity; ctx.strokeStyle=cssVar('--muted'); ctx.setLineDash([2,3]);
      ctx.beginPath(); ctx.moveTo(x,chartArea.top); ctx.lineTo(x,chartArea.bottom); ctx.stroke(); ctx.restore();
    }}],
    type:'line', data:{labels,datasets},
    options:{maintainAspectRatio:false, animation:stagger(), interaction:{mode:'index',intersect:false},
      layout:{padding:{top:7}},
      plugins:{legend:{display:false},tooltip:{filter:item=>item.raw!=null,callbacks:{title,label:ctx=>` ${ctx.dataset.label}: ${fmt(ctx.parsed.y)}`,
        footer:items=>items.length===2?`Diferencia: ${fmt(items[0].parsed.y-items[1].parsed.y)}`:''}}},
      scales:{
        x:{offset:true,grid:{display:false},border:{display:false},ticks:{color:cssVar('--muted'),maxRotation:0,callback:monthTick,font:{size:12}}},
        y:{beginAtZero:true,grid:chartGrid('--surface'),border:{display:false},ticks:{color:cssVar('--muted'),callback:compactS,maxTicksLimit:5,padding:8}}
      }}
  });
  chBars.$signature = signature;
  legend.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed','true'));
}

$('#barsWrap').addEventListener('keydown', event => {
  if (event.target !== chBars?.canvas || !['ArrowLeft','ArrowRight','Home','End','Escape'].includes(event.key)) return;
  event.preventDefault();
  const last = chBars.data.labels.length-1, current = chBars.$cursor;
  let index = null;
  switch (event.key) {
    case 'Home': index = 0; break;
    case 'End': index = last; break;
    case 'ArrowLeft': index = current == null ? last : Math.max(0,current-1); break;
    case 'ArrowRight': index = current == null ? 0 : Math.min(last,current+1); break;
  }
  const series = chBars.data.datasets.flatMap((d,i)=>index!=null && chBars.isDatasetVisible(i) && d.data[index]!=null ? [{datasetIndex:i,index}] : []);
  chBars.$cursor = index;
  chBars.setActiveElements(series);
  chBars.tooltip.setActiveElements(series,{x:chBars.scales.x.getPixelForValue(index ?? 0),y:chBars.chartArea.top});
  chBars.update('none');
  $('#trendReading').value = index==null ? '' : `${chBars.data.labels[index]} · ${series.map(({datasetIndex})=>{
    const d=chBars.data.datasets[datasetIndex];return d.label+' '+fmt(d.data[index]);
  }).join(' · ') || 'Sin datos visibles'}`;
});
$('#barsWrap').addEventListener('focusout', () => {
  if (chBars?.$cursor == null) return;
  chBars.$cursor = null;
  chBars.setActiveElements([]);
  chBars.tooltip.setActiveElements([],{x:0,y:0});
  chBars.update('none');
  $('#trendReading').value = '';
});

$('.trend-legend').addEventListener('click', event => {
  const button = event.target.closest('[data-trend-series]');
  if (!button || !chBars) return;
  const index = Number(button.dataset.trendSeries), visible = !chBars.isDatasetVisible(index);
  chBars.setDatasetVisibility(index,visible);
  button.setAttribute('aria-pressed',String(visible));
  chBars.update(reduceMotion() ? 'none' : undefined);
});
