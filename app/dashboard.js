// Presupuesto: dashboard.js — ver README.md del proyecto para responsabilidades y orden de carga.
/* ---------- Dashboard ---------- */
function deltaTxt(cur, prev, type, prevM, cut){
  if (!prev && !cur) return '';
  // Con el período abierto se nombra el día: «vs 21 nov».
  const ref = cut ? L(`${Number(cut.slice(8))} ${monthAbbr(cut)}`, `${monthAbbr(cut)} ${Number(cut.slice(8))}`) : monthAbbr(prevM);
  if (!prev) return `<span class="delta muted">${L('nuevo','new')} vs ${ref}</span>`;
  // Tasa: diferencia en puntos; importes: variación sobre el valor absoluto anterior (el saldo puede ser negativo).
  const rate = type === 'rate', p = rate ? cur - prev : (cur - prev) / Math.abs(prev) * 100;
  if (Math.abs(p) < 1) return `<span class="delta muted">= ${ref}</span>`;
  const up = p > 0, good = type === 'expense' ? !up : up;
  return `<span class="delta ${good ? 'pos' : 'neg'}">${up ? '↑' : '↓'} ${rate ? Math.abs(p).toFixed(0) + ' pts' : deltaPct(Math.abs(p))} vs ${ref}</span>`;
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
function budgetStatus(real,budget){
 const r=Math.round((Number(real)||0)*100),b=Math.round((Number(budget)||0)*100);
 return b<=0?'none':r>b?'over':r===b?'complete':r>=b*.85?'near':'available';
}
// El saldo anterior es derivado: nunca crea ingresos ni cierres duplicados.
function renderDashboardKpis({m,inc,bInc,bExp,pInc,pExp,pp,cash,closing,closed,sv}){
 const row=(label,value,cls='')=>`<div class="metric-detail-row"><span>${label}</span><b class="${cls}">${value}</b></div>`;
 const incomeRemaining=Math.max(0,bInc-inc);
 $('#kIncomeSub').innerHTML=row('Esperado',bInc?fmt(bInc):'Sin definir')+row(!bInc&&inc?'No previsto':inc>bInc&&bInc?'Adicional':'Por recibir',bInc?fmt(inc>bInc?inc-bInc:incomeRemaining):inc?fmt(inc):'—');
 const incomeFoot=$('#kIncomeFoot');
 incomeFoot.innerHTML=bInc?`${Math.round(inc/bInc*100)}% de lo esperado`:pInc?`${fmt(pInc)} programados`:'Sin expectativa de ingresos';
 incomeFoot.title=pp.length?pp.map(x=>`${x.c.name}: ${payRange(x.a,x.b,m)}`).join('\n'):pInc?`${fmt(pInc)} con fecha futura`:'';
 // Plan, disponible y porcentaje ya están en «Presupuesto», debajo de las cifras.
 const expenseSub=$('#kExpenseSub');expenseSub.innerHTML=(sv.sep>.005?row('Ahorro aparte',fmt(sv.sep)):'')+(pExp?row('Programados',fmt(pExp)):'');expenseSub.hidden=!expenseSub.innerHTML;
 const expenseFoot=$('#kExpenseFoot');expenseFoot.innerHTML=bExp?'':'Define un presupuesto';expenseFoot.hidden=!expenseFoot.innerHTML;
 $('#balanceParts').innerHTML=row('Saldo anterior',fmt(cash.previous))+row(cycleView()?'Resultado del ciclo':'Resultado del mes',fmt(cash.result),cash.result<0?'neg':'');
 $('#balanceParts').title=cash.provisional?'Saldo previo registrado hasta hoy; el mes anterior aún puede cambiar.':'Calculado desde tus movimientos reales registrados. No incluye movimientos programados.';
 $('#kBalanceSub').hidden=closed; // La tarjeta ya dice «Al cierre del período».
 $('#kBalanceSub').innerHTML=closed?'':cash.provisional?'Saldo previo provisional':`Cierre estimado: <b class="${closing<0?'neg':''}">${fmt(closing)}</b>`;
 $('#kSavingsSub').innerHTML=row(saveMode()==='set'?'Separado':'Ahorro calculado',fmt(sv.saved))+row(sv.pct?`Objetivo (${sv.pct}%)`:'Objetivo',sv.pct?fmt(sv.target):'Sin definir');
 const savingsFoot=$('#kSavingsFoot');
 savingsFoot.innerHTML=!sv.pct?'Define tu meta en Presupuesto':sv.target<=0?'Se calcula con tus ingresos':sv.saved>=sv.target-.005?'<span class="pos">Meta de ahorro cumplida</span>':`${closed?'Faltaron':'Faltan'} ${fmt(Math.max(0,sv.target-sv.saved))} para la meta`;
}

// Primer uso: el ingreso y el día de cobro bastan para sugerir un presupuesto. Con presupuesto ya definido, queda registrar el primer movimiento.
function renderFirstUse(){
  const planned = state.categories.some(c => c.defaultBudget > 0) || planTotal(currentMonth,'expense') > 0;
  $('#firstForm').hidden = planned;
  $('#firstTx').classList.toggle('primary', planned);
  $('#firstTitle').textContent = planned ? L('Registra tu primer movimiento','Add your first transaction') : L('Empieza tu presupuesto','Start your budget');
  $('#firstText').textContent = planned ? L('Tu presupuesto está listo. Desde aquí verás cuánto te queda cada día.','Your budget is ready. From here you will see how much is left each day.') : L('Con lo que recibes te sugerimos un monto por categoría. Después cambias lo que quieras.','From what you earn we suggest an amount per category. You can change anything later.');
}
$('#firstForm').addEventListener('submit', e => {
  e.preventDefault();
  const issue = amountError($('#firstIncome'), L('Escribe cuánto recibes al mes.','Enter your monthly income.')), day = $('#firstPay').value.trim();
  if (issue) return fieldError($('#firstIncome'), issue);
  if (day && !(/^\d{1,2}$/.test(day) && day >= 1 && day <= 31)) return fieldError($('#firstPay'), L('Escribe un día del 1 al 31.','Enter a day from 1 to 31.'));
  const income = parseAmount($('#firstIncome').value), source = state.categories.find(c => c.type === 'income' && !c.archived), plan = BudgetFinance.starterPlan(income, state.categories);
  if (!source || !Object.keys(plan).length) return showTab('budget');
  const before = state.categories.map(c => [c.id, c.defaultBudget, c.pay]), profile = activeProfile;
  if (!saveChange(() => {
    for (const c of state.categories) if (plan[c.id]) c.defaultBudget = plan[c.id];
    source.defaultBudget = income;
    if (day) source.pay = String(Number(day));
  })) return;
  renderAll(); showTab('budget');
  toast(L('Presupuesto sugerido. Cambia los montos que quieras.','Suggested budget ready. Change any amount.'), {action:L('Deshacer','Undo'), onAction:() => {
    if (profile !== activeProfile || localRecovery || localTabChanged) return;
    if (saveChange(() => { for (const [id, amount, pay] of before){ const c = state.categories.find(x => x.id === id); if (!c) continue; c.defaultBudget = amount; if (pay === undefined) delete c.pay; else c.pay = pay; } })) renderAll();
  }});
});
function renderDashboard(){
  // Primer uso: con sesión, solo cuando la nube ya confirmó que la cuenta está vacía.
  $('#firstMovement').hidden = state.transactions.length > 0 || syncOn() && !sync.lastSync;
  if (!$('#firstMovement').hidden) renderFirstUse();
  $('#tab-dashboard').classList.toggle('no-movements', !$('#firstMovement').hidden);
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
  // Días que quedan del período abierto, hoy incluido. Con ellos se reparte lo que el plan aún permite gastar.
  const open = m === planCurrentMonth(), daysLeft = !open ? 0 : cy ? Math.max(1, Math.round((Date.parse(cyclePeriod(m).end)-Date.parse(todayISO()))/864e5)+1) : daysIn(m)-new Date().getDate()+1;
  const cash=planBalance(m);
  countUp($('#kBalance'),cash.total,'money','value'+(cash.total<0?' neg':''));
  // Balance: cuánto quedaría libre al cierre (después del presupuesto, que ya incluye lo que separas para ahorro)
  // Mes cerrado: lo real. Mes en curso o futuro: la estimación del cierre
  const closed = m < planCurrentMonth(), prj = closed ? null : cy ? cycleProjection(m) : projection(m);
  const closing=closed?cash.total:cash.previous+prj.projInc-prj.projExp;
  const sv = planSavings(m);
  const savingsValue = $('#kSavings'), waiting = rateWaits(sv.rate, inc, bInc, open);
  if (sv.rate != null && !waiting) countUp(savingsValue, sv.rate, 'pct', 'value');
  else {
    savingsValue.textContent = '—';
    savingsValue.className = 'value';
    savingsValue.removeAttribute('role');
    savingsValue.removeAttribute('aria-label');
  }
  renderDashboardKpis({m,inc,bInc,bExp,pInc,pExp,pp,cash,closing,closed,sv});
  // La tarjeta Presupuesto / Actividad es solo de PC.
  if (!mobileLayout.matches) { renderPlanCard({m,exp,bExp,pExp,daysLeft,closing,closed}); renderActivity(false); }

  const before = planCompare(m), {pm, cut} = before;
  $('#kBalancePreview').innerHTML = deltaTxt(cash.total, before.balance, 'balance', pm, cut) || 'Al cierre del período';
  $('#kSavingsPreview').innerHTML = waiting ? L('Faltan ingresos por registrar', 'Income still to be recorded') : sv.rate != null && before.rate != null ? deltaTxt(sv.rate, before.rate, 'rate', pm, cut) : (cycleView()?'Sobre tus ingresos del ciclo':'Sobre tus ingresos del mes');

  if (activeTab()==='dashboard') loadChartFor(); // Inicio no lo usa: deja listo Chart.js para Análisis.
  if (mobileLayout.matches){
    if (movView==='cal') renderMobileHomeChart(txOfMonth(m),'month');
    else if (!dirty.has('movs')) renderMovs(false);
    renderBalanceTrends(trendPeriods(txs), waiting);
    return;
  }

  $('#kIncomePreview').innerHTML = deltaTxt(inc, sum(before.txs.filter(t=>t.type==='income')), 'income', pm, cut) || 'Aún sin ingresos';
  $('#kExpensePreview').innerHTML = deltaTxt(exp, spendSum(before.txs), 'expense', pm, cut) || 'Aún sin gastos';
  $('#topExp').innerHTML = recentMovementRows(txs);
  renderSpend(m);
  renderCharts(txs, waiting);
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
  const recent = [...txs].sort((a, b) => b.date.localeCompare(a.date) || (Number(b.created) || 0) - (Number(a.created) || 0)).slice(0, 12);
  return recent.length ? recent.map(t => {
    const c = categoryOfTx(t), note = txNote(t, c), saving = isSavingTx(t), incoming = t.type === 'income' && !saving;
    const kind = saving ? 'saving' : incoming ? 'income' : 'expense';
    const label = saving ? 'Ahorro' : incoming ? 'Ingreso' : 'Gasto';
    const sign = saving ? '↗' : incoming ? '+' : '−';
    const context = [note ? c.name : '', t.method].filter(Boolean).map(esc).join(' · ');
    return `<button type="button" class="prow link dashboard-activity-row" data-go-tx="${esc(t.id)}" data-kind="${kind}" title="Editar movimiento">
      <span class="ico" aria-hidden="true" style="background:${soft(c.color)}">${iconHTML(c.icon, c.color)}</span>
      <span class="dashboard-activity-copy"><b>${esc(note || c.name)}</b><small>${context || label}</small></span>
      ${context ? `<span class="dashboard-activity-kind">${label}</span>` : ''}
      <span class="dashboard-activity-amount"><span>${sign} ${fmt(t.amount)}</span><small>${fmtDate(t.date)}</small></span>
    </button>`;
  }).join('') : emptyBox('receipt', 'Aún no hay movimientos registrados en este período.', 'tx', 'Nuevo movimiento');
}

// En qué se fue: las categorías con más gasto del período y su parte del total. desktop.js decide cuántas caben, junto a los recientes.
let spendShares = {};
function renderSpend(m){
  const rows = budgetRows(m, 'expense').filter(r => !r.saving && r.real > .005).sort((a, b) => b.real - a.real), total = rows.reduce((n, r) => n + r.real, 0), before = spendShares, list = $('#spendList');
  spendShares = {};
  list.innerHTML = rows.slice(0, 12).map(({c, real}) => {
    const share = real / total * 100, tag = c.id ? 'button' : 'div', key = c.id || '';
    spendShares[key] = share;
    return `<${tag} class="${c.id ? 'prow link ' : ''}dashboard-activity-row" data-spend="${esc(key)}"${c.id ? ` type="button" data-go-cat="${esc(c.id)}" title="${L('Ver detalle de la categoría', 'See category details')}"` : ''}>
      <span class="ico" aria-hidden="true" style="background:${soft(c.color)}">${iconHTML(c.icon, c.color)}</span>
      <span class="dashboard-activity-copy"><b>${esc(c.name)}</b><span class="spend-bar" aria-hidden="true"><i style="width:${share.toFixed(2)}%"></i></span></span>
      <span class="dashboard-activity-amount"><span>${share < .5 ? '&lt;1%' : pctTxt(share)}</span><small>${fmt(real)}</small></span>
    </${tag}>`;
  }).join('') || emptyBox('receipt', L('Aún no hay gastos en este período.', 'No spending in this period yet.'));
  // Al cambiar de mes o de datos, cada barra parte de lo que ya mostraba esa categoría.
  if (activeTab() === 'dashboard') list.querySelectorAll('[data-spend]').forEach(row => {
    const from = before[row.dataset.spend] || 0, to = spendShares[row.dataset.spend];
    if (Math.abs(from - to) > .01) motionAnimate(row.querySelector('i'), [{transform:`scaleX(${from / to})`}, {transform:'none'}], 'data');
  });
}

// Estilo común de los gráficos
function chartTheme(){
  Chart.defaults.font.family = cssVar('--font-body') || 'system-ui, sans-serif';
  Chart.defaults.color = cssVar('--subtle');
  Chart.defaults.animation.duration=reduceMotion()?0:MOTION.data;
  Chart.defaults.animation.easing=MOTION.dataEasing;
  Chart.defaults.transitions.active.animation.duration=reduceMotion()?0:MOTION.fast;
  Chart.defaults.plugins.tooltip.animation={duration:reduceMotion()?0:MOTION.popup,easing:'easeOutQuart'};
  const tt = Chart.defaults.plugins.tooltip;
  const dk = isDarkUI();
  Object.assign(tt, {backgroundColor: cssVar(dk ? '--surface-2' : '--text'), titleColor: dk ? cssVar('--text') : cssVar('--bg'), bodyColor: dk ? cssVar('--muted') : cssVar('--bg'), borderColor: dk ? cssVar('--border') : 'transparent', borderWidth: dk ? 1 : 0, padding:10, cornerRadius:8, boxPadding:4, usePointStyle:true, titleFont:{weight:'600'}, footerFont:{weight:'600'}, footerColor: cssVar(dk ? '--text' : '--bg')});
}
// Difuminado común de las áreas: cae en cuatro pasos, sin un corte visible, hasta desaparecer en cero.
const WASH = [[0,.16],[.3,.09],[.62,.03],[1,0]]; // Relleno apenas sugerido: la línea lleva el dato.
const TREND_WASH = [[0,.16],[.55,.06],[1,0]]; // Tendencias de las cifras: más color bajo la línea, que es corta.
const washStops = color => WASH.map(([at,alpha]) => `<stop offset="${at}" style="stop-color:${color};stop-opacity:${alpha}"/>`).join('');
// Curva de Inicio móvil: escala redonda, trazo en la franja alta y relleno hasta el pie.
const niceSteps = max => {
  const raw = max / 3;
  if (!(raw > 0)) return [];
  const mag = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 2.5, 5, 10].map(m => m * mag).find(s => s >= raw), out = [];
  for (let v = step; v < max; v += step) out.push(v);
  return out;
};
const lineRange = values => {
  const low = Math.min(...values), high = Math.max(...values), span = (high - low) || Math.abs(high) || 1;
  return {min:low - span * .8, max:high + span * .12};
};
const withAlpha = (hex, alpha) => hex + Math.round(alpha * 255).toString(16).padStart(2,'0');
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
  beforeDatasetsDraw(chart, args, opts) {
    const {ctx, chartArea} = chart, {left,right,top} = chartArea, zero = chart.scales.y.getPixelForValue(0), metas = chart.getSortedVisibleDatasetMetas();
    const contour = ({dataset:line, data:points}, floor) => {
      ctx.beginPath();
      for (const segment of line.segments) {
        const first = points[segment.start], last = points[segment.end];
        const ext = opts?.extend !== false, from = segment.start || !ext ? first.x : left, to = segment.end === points.length-1 && ext ? right : last.x;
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
      ctx.fillStyle = chartWash(chart, meta.index);
      // Si la serie acaba antes del borde, su relleno se apaga en los últimos 64 px, por franjas de 4.
      const end = meta.dataset.segments.at(-1)?.end, tail = end < meta.data.length-1 ? meta.data[end].x : null, wash = (from, to, alpha) => {
        ctx.save(); ctx.beginPath(); ctx.rect(from, top-24, to-from, chartArea.bottom-top+48); ctx.clip();
        ctx.globalAlpha = alpha; contour(meta, zero); ctx.fill(); ctx.restore();
      };
      if (tail == null) { contour(meta, zero); ctx.fill(); }
      else { wash(left, tail-64, 1); for (let i = 0; i < 16; i++) wash(tail-64+i*4, tail-60+i*4, 1-(i+1)/17); }
      ctx.restore();
      ctx.save();
      ctx.lineWidth = 2; ctx.strokeStyle = borderColor; ctx.setLineDash(borderDash);
      for (const [point,edge] of opts?.extend === false ? [] : [[meta.data[0],left],[meta.data.at(-1),right]]) {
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
const compactS = v => { const a = Math.abs(v), r = x => (Math.round(x * 10) / 10).toString().replace(/\.0$/, ''); return (v < 0 ? '−' : '') + 'S/ ' + (a >= 1e6 ? r(a / 1e6) + 'M' : a >= 1000 ? r(a / 1000) + 'k' : r(a)); };
// Quita la marca del borde del eje si queda pegada a la anterior (evita etiquetas encimadas como «S/ 440» sobre «S/ 400»)
function trimTicks(sc){ const t = sc.ticks; if (t.length < 4) return; const h = Math.floor(t.length / 2), step = t[h].value - t[h - 1].value;
  if (t[t.length - 1].value - t[t.length - 2].value < step * .6) t.pop();
  if (t[1].value - t[0].value < step * .6) t.shift(); }
// Colores de la dona: si varias categorías comparten color (temas de un solo color), se escalonan en claridad
// Ajusta un color del tema para que se vea sobre el fondo actual (sin cambiar su carácter)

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

// Líneas a píxel exacto: un tramo plano entre dos filas de la pantalla se ve borroso con cualquier zoom o densidad.
// Grosor y altura se ajustan a filas enteras; al cambiar el alto o la densidad, cada gráfico se vuelve a dibujar sin animarse.
const chartRows = new WeakMap();
const rowsObserver = new ResizeObserver(entries => entries.forEach(({target, contentRect, devicePixelContentBoxSize}) => {
  const height = contentRect.height * devicePixelRatio, exact = devicePixelContentBoxSize?.[0].blockSize, old = chartRows.get(target);
  const rows = Math.abs(exact - height) < 1.5 ? exact : Math.round(height); // El navegador redondea el alto según dónde empieza la caja.
  if (!rows || !old || (old.rows === rows && old.ratio === devicePixelRatio)) return;
  old.rows = rows; old.ratio = devicePixelRatio; old.draw();
}));
function drawCrisp(box, units, draw) {
  const known = chartRows.get(box), state = known || {rows:Math.round(box.getBoundingClientRect().height * devicePixelRatio), ratio:devicePixelRatio};
  state.draw = () => {
    const {rows, ratio} = state;
    // Fila más cercana para un trazo de `width` píxeles de pantalla.
    const snap = (y, width) => rows ? +((Math.round(y * rows / units - width / 2) + width / 2) * units / rows).toFixed(4) : y;
    draw(snap, Math.ceil(2 * ratio), ratio);
  };
  chartRows.set(box, state); state.draw();
  if (!known) try { rowsObserver.observe(box, {box:'device-pixel-content-box'}); } catch { rowsObserver.observe(box); } // Safari no mide en píxeles de pantalla.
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
  if (valid.length < 2) { chartRows.delete(trend); trend.replaceChildren(); return; }
  // La altura se mide desde cero, como el relleno: un cambio de 3 % no se dibuja igual que uno de 140 %.
  const low = Math.min(0,...valid), high = Math.max(0,...valid);
  const tail = data.at(-1) == null ? 12 + data.findLastIndex(v => v != null) * 176 / (data.length - 1) : 0; // Sin dato en el último período la curva se desvanece a la derecha: cortada en vertical parecía caer a cero.
  const values = data.map((v,i)=>`${labels[i]}: ${v == null ? tr('sin datos') : role === 'savings' ? pctTxt(v) : fmt(v)}`).join(', ');
  trend.innerHTML = `<svg viewBox="0 0 200 64" preserveAspectRatio="none" shape-rendering="geometricPrecision" role="img" aria-label="${esc(values)}" style="color:var(--${role}-chart)"></svg>`;
  drawCrisp(trend, 64, (snap, width, ratio) => {
    const runs = [];
    let points;
    data.forEach((value, index) => {
      if (value == null) { points = null; return; }
      if (!points) { points = []; runs.push(points); }
      // Los datos ocupan del 6% al 94%: la línea sigue plana hasta cada borde y el punto final queda antes del extremo, como en móvil.
      // La curva usa la franja 8–44 de 64: el relleno cae largo hasta el pie de la tarjeta.
      points.push({i:index, x:12 + index * 176 / (data.length - 1), y:snap(high === low ? 44 : 44 - (value - low) * 36 / (high - low), width)});
    });
    const paths = runs.map(group => {
      const first = group[0], last = group.at(-1);
      if (group.length === 1) return `<circle cx="${first.x}" cy="${first.y}" r="1.6" fill="currentColor"/>`;
      const start = first.i ? first.x : -1, path = trendLine(group, last.i === data.length - 1 ? 201 : last.x, start); // Un punto de más a cada lado: con zoom fraccionario quedaba una raya blanca junto al borde.
      return `<path d="${path} V64 H${start} Z" fill="url(#fade-${id})"/><path d="${path}" fill="none" stroke="currentColor" stroke-width="${width / ratio}" vector-effect="non-scaling-stroke" stroke-linecap="round" stroke-linejoin="round"/>`;
    });
    if (data.at(-1) != null && runs.at(-1).length > 1) {
      const {x,y} = runs.at(-1).at(-1);
      paths.push(['ring','end'].map(part => `<path class="metric-trend-${part}" d="M${x} ${y}h.01" vector-effect="non-scaling-stroke"/>`).join(''));
    }
    trend.firstChild.innerHTML = `<title>${esc(values)}</title><defs><linearGradient id="fade-${id}" x2="0" y2="1">${TREND_WASH.map(([at,alpha]) => `<stop offset="${at}" style="stop-color:currentColor;stop-opacity:${alpha}"/>`).join('')}</linearGradient>${tail ? `<linearGradient id="tail-${id}" gradientUnits="userSpaceOnUse" x1="${tail - 44}" x2="${tail}"><stop stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient><mask id="end-${id}" maskUnits="userSpaceOnUse" x="0" y="0" width="200" height="64"><path d="M0 0H200V64H0z" fill="url(#tail-${id})"/></mask>` : ''}</defs>${tail ? `<g mask="url(#end-${id})">${paths.join('')}</g>` : paths.join('')}`;
  });
  if (activeTab() === 'dashboard') revealTrend(trend.firstChild);
}
// Las tendencias se dibujan de izquierda a derecha, en el sentido del tiempo.
function revealTrend(plot) {
  return motionAnimate(plot, [{clipPath:'inset(0 100% 0 0)'}, {clipPath:'inset(0)'}], 'data');
}

// Los últimos seis períodos, desde el primero con datos. Con el período abierto, todos llegan solo hasta el mismo día, como las variaciones: medio mes contra meses enteros siempre parece una caída.
function trendPeriods(txs){
  const today = todayISO(), open = currentMonth === planCurrentMonth();
  const periods = Array.from({length:6}, (_,i) => {
    const month = shiftMonth(currentMonth,i-5), {start,end} = planSpan(month), all = i===5 ? txs : planTx(month);
    const cut = open ? BudgetFinance.dateFor(shiftMonth(today.slice(0,7),i-5), Number(today.slice(8))) : end, to = cut < end ? cut : end;
    return {month, start, to, any:all.length>0, items:to === end ? all : all.filter(t => t.date <= to), name:to === end ? monthLong(month) : fmtDateLong(to)};
  });
  return periods.slice(Math.max(0, periods.findIndex(p=>p.any)));
}
// Saldo y tasa de ahorro llevan la misma curva en PC y en el teléfono.
function renderBalanceTrends(series, waiting){
  const labels = series.map(p=>p.name), last = series.length - 1, options = {savingIds:savingCategoryIds(), mode:saveMode()};
  renderMetricTrend('kBalance', series.map(p=>p.any ? BudgetFinance.balance(state.transactions,p.start,p.to,todayISO()).total : null), 'balance', labels);
  // Mientras falta el sueldo la tasa no se conoce: la línea recorre los períodos completos y se corta antes del actual.
  renderMetricTrend('kSavings', series.map((p,i)=>!p.any || waiting && i === last ? null : waiting ? planSavings(p.month).rate : BudgetFinance.savings(p.items,options).rate), 'savings', waiting ? series.map(p=>monthLong(p.month)) : labels);
}
/* ---------- Columnas: el gráfico común de Inicio (PC y móvil) y Ambos (1.10.291) ---------- */
// Marcas redondas (1, 2, 2.5 o 5 por potencia de 10) que siempre incluyen el cero y cubren el mínimo y el máximo.
function columnSteps(low, high) {
  const raw = (high - low) / 3 || 1, mag = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 2.5, 5, 10].map(m => m * mag).find(s => s >= raw * .999);
  const from = Math.floor(low / step + 1e-9), to = Math.max(from + 1, Math.ceil(high / step - 1e-9));
  return Array.from({length:to - from + 1}, (_, i) => (from + i) * step);
}
// HTML y no lienzo: al cambiar de mes, de dato o de persona cada columna se mueve desde su altura anterior, y cada período es un botón con sus importes.
// periods: [{tick, name, values}]; una columna por valor, o apiladas (los negativos, bajo cero).
function drawColumns(box, {periods, colors, stacked = false, on = -1, label, say}) {
  const add = (values, sign) => values.reduce((total, v) => total + Math.max(0, sign * v), 0) * sign;
  const ends = periods.flatMap(({values}) => stacked ? [add(values, 1), add(values, -1)] : values);
  const steps = columnSteps(Math.min(0, ...ends), Math.max(0, ...ends)), low = steps[0], span = steps.at(-1) - low, pct = v => +(v / span * 100).toFixed(3);
  const shape = [periods.length, colors.length, stacked].join();
  if (box.dataset.shape !== shape) {
    box.dataset.shape = shape; box.classList.add('col-chart'); box.setAttribute('role', 'group'); box.style.setProperty('--cols', periods.length);
    box.innerHTML = `<div class="col-gutter" aria-hidden="true"></div><div class="col-bars"><div class="col-grid" aria-hidden="true"></div>${periods.map((_, i) => `<button type="button" data-col="${i}" style="--n:${i}"><span class="col-plot">${colors.map(() => '<i></i>').join('')}</span><span class="col-tick" aria-hidden="true"></span></button>`).join('')}</div>`;
  }
  box.setAttribute('aria-label', label);
  const marks = steps.map(compactS);
  box.firstElementChild.innerHTML = marks.map(text => `<b>${text}</b>`).join('');
  box.querySelector('.col-grid').innerHTML = steps.map((v, i) => `<span style="bottom:${pct(v - low)}%"><b>${marks[i]}</b></span>`).join('');
  box.querySelectorAll('[data-col]').forEach((button, i) => {
    const {values, tick} = periods[i], last = {1:values.findLastIndex(v => v > 0), '-1':values.findLastIndex(v => v < 0)};
    let up = 0, down = 0;
    button.querySelectorAll('i').forEach((bar, s) => {
      const v = values[s], sign = v < 0 ? -1 : 1, from = stacked ? (v < 0 ? down : up) : 0, gap = from && v ? 2 : 0;
      if (v < 0) down += v; else up += v;
      const size = pct(Math.abs(v));
      Object.assign(bar.style, {background:colors[s], height:`max(0px,calc(${size}% - ${gap}px))`, bottom:v < 0 ? `calc(${pct(from + v - low)}%)` : `calc(${pct(from - low)}% + ${gap}px)`});
      bar.dataset.end = !stacked || last[sign] === s ? (v < 0 ? 'down' : 'up') : '';
    });
    button.lastElementChild.textContent = tick;
    button.setAttribute('aria-label', say(periods[i]));
    button.setAttribute('aria-pressed', String(i === on));
    button.tabIndex = i === (on < 0 ? periods.length - 1 : on) ? 0 : -1;
  });
}
// Crecen desde la base, una tras otra; solo la primera vez que se abre la sección.
function revealColumns(box) {
  box?.querySelectorAll('.col-plot').forEach((plot, i) => motionAnimate(plot, [{clipPath:'inset(100% -20px 0)'}, {clipPath:'inset(-8px -20px 0)'}], 'data', undefined, {delay:i * 40, fill:'backwards'}));
}
// Señalar un período con el puntero o el teclado muestra sus importes; al salir vuelve la lectura del conjunto.
function readColumns(box, read) {
  let now = null;
  const show = i => { if (i !== now) read(now = i); }, index = target => { const b = target?.closest?.('[data-col]'); return b && box.contains(b) ? Number(b.dataset.col) : null; };
  box.addEventListener('pointerover', event => { if (event.pointerType !== 'touch') show(index(event.target)); });
  box.addEventListener('pointerleave', () => show(null));
  box.addEventListener('focusin', event => { if (event.target.matches(':focus-visible')) show(index(event.target)); });
  box.addEventListener('focusout', event => { if (index(event.relatedTarget) == null) show(null); });
  return () => now;
}
document.addEventListener('keydown', event => {
  const button = event.target.closest?.('[data-col]'), all = button && [...button.parentElement.querySelectorAll('[data-col]')], at = all?.indexOf(button);
  const to = !button ? null : {ArrowLeft:at - 1, ArrowRight:at + 1, Home:0, End:all.length - 1}[event.key];
  if (to == null) return;
  event.preventDefault();
  const next = all[Math.max(0, Math.min(all.length - 1, to))];
  all.forEach(b => { b.tabIndex = b === next ? 0 : -1; }); next.focus();
});
// Seis períodos a la vista: mientras el elegido siga entre ellos, la ventana no se mueve y se puede ir y volver tocando columnas.
// No termina en períodos sin movimientos.
function columnWindow(end, m, has) {
  let last = !end || m > end ? m : m < shiftMonth(end, -5) ? shiftMonth(m, 5) : end;
  while (last > m && !has(last)) last = shiftMonth(last, -1);
  return last;
}
// Promedios: el período abierto todavía no tiene todo, así que solo cuenta si no hay otro.
const closedPeriods = list => { const closed = list.filter(p => p.end < todayISO()); return closed.length ? closed : list; };
const average = (list, value) => list.reduce((total, item) => total + value(item), 0) / (list.length || 1);

// Lectura de un período: su nombre y cuánto cambió frente al anterior, si ya cerró.
function columnNote(list, i, value) {
  const p = list[i], q = list[i - 1], now = value(p), before = q?.any ? value(q) : 0, change = (now - before) / before * 100;
  return monthLong(p.month) + (before > 0 && now > 0 && p.end < todayISO() ? ` · ${Math.abs(change) < 1 ? '=' : (change > 0 ? '+' : '−') + deltaPct(Math.abs(change))} vs ${monthAbbr(q.month)}` : '');
}
const averageNote = (count, cycles) => cycles ? L(`Promedio por período, últimos ${count}`, `Average per period, last ${count}`) : L(`Promedio al mes, últimos ${count}`, `Monthly average, last ${count}`);

/* Ingresos y gastos. Cada columna llega hasta el ingreso y la parte en tinta es lo gastado; si se gastó de más, la tinta sigue por encima y un corte marca el ingreso.
   En el período abierto, el rayado es el ingreso previsto que falta recibir (due) y cuenta para ese corte. */
const FLOW_COLORS = ['var(--evo-strong)','var(--evo-soft)','var(--evo-strong)','repeating-linear-gradient(135deg,var(--evo-soft) 0 1px,transparent 1px 6px)'];
const flowStack = ({inc, exp, due = 0}, kind) => kind === 'income' ? [0, inc, 0, due] : kind === 'expense' ? [exp, 0, 0, 0] : [Math.min(inc + due, exp), Math.max(0, inc - exp), Math.max(0, exp - inc - due), Math.max(0, inc + due - Math.max(inc, exp))];
let evoPeriods = [], evoEnd = '', evoKind = 'both';
// Seis períodos hasta evoEnd, sin los vacíos del comienzo.
function flowPeriods(){
  evoEnd = columnWindow(evoEnd, currentMonth, month => planTx(month).length > 0);
  const months = Array.from({length:6}, (_, i) => {
    const month = shiftMonth(evoEnd, i - 5), items = planTx(month), inc = sum(items.filter(t => t.type === 'income'));
    return {month, tick:monthShort(month).slice(0,3), end:planSpan(month).end, any:items.length > 0, inc, exp:spendSum(items), due:month === planCurrentMonth() ? Math.max(0, planTotal(month,'income') - inc) : 0};
  });
  return months.slice(Math.max(0, Math.min(months.findIndex(p => p.any), months.findIndex(p => p.month === currentMonth))));
}
function drawFlow(box, periods, kind){
  const inc = L('ingresos','income'), exp = L('gastos','spending');
  drawColumns(box, {stacked:true, periods:periods.map(p => ({...p, values:flowStack(p, kind)})), colors:FLOW_COLORS, on:periods.findIndex(p => p.month === currentMonth),
    label:kind === 'both' ? tr('Ingresos y gastos') : tr(kind === 'income' ? 'Ingresos' : 'Gastos'),
    say:p => `${planLabel(p.month)}: ${[kind !== 'expense' && `${inc} ${fmt(p.inc)}`, kind !== 'income' && `${exp} ${fmt(p.exp)}`, kind !== 'expense' && p.due > .005 && L(`faltan ${fmt(p.due)} por recibir`, `${fmt(p.due)} still to come in`)].filter(Boolean).join(', ')}`});
}
function renderCharts(txs,waiting){
  const series = trendPeriods(txs), labels = series.map(p=>p.name);
  renderMetricTrend('kIncome', series.map(p=>p.any ? sum(p.items.filter(t=>t.type==='income')) : null), 'income', labels);
  renderMetricTrend('kExpense', series.map(p=>p.any ? spendSum(p.items) : null), 'expense', labels);
  renderBalanceTrends(series, waiting);
  evoPeriods = flowPeriods();
  const empty = !evoPeriods.some(p=>p.any), blank = $('#evoEmpty');
  $('#evoColumns').hidden = $('#evoRead').hidden = $('#evoKinds').hidden = empty; blank.hidden = !empty;
  if (empty) { evoPeriods = []; blank.innerHTML = emptyBox('chart-column','Aún no hay movimientos en estos períodos.','tx','Nuevo movimiento'); return; }
  paintEvo();
}
function paintEvo(){
  $('#evoKinds').querySelectorAll('button').forEach((b, i) => { const on = b.dataset.evoKind === evoKind; b.setAttribute('aria-pressed', String(on)); if (on) b.parentElement.style.setProperty('--at', i); });
  drawFlow($('#evoColumns'), evoPeriods, evoKind);
  readEvo(evoAt());
}
// La cifra es el promedio de los períodos cerrados, porque el resultado del elegido ya sale de las cifras de arriba; al señalar una columna, la de ese período.
// Con un solo período cerrado no hay promedio: se lee el elegido, que es el que se ve resaltado.
function readEvo(index) {
  const closed = closedPeriods(evoPeriods.filter(p => p.any)), p = evoPeriods[index] || (closed.length === 1 ? evoPeriods.find(q => q.month === currentMonth && q.any) || closed[0] : null);
  if (!closed.length) return;
  const both = evoKind === 'both', value = q => both ? q.inc - q.exp : evoKind === 'income' ? q.inc : q.exp, gap = Math.round((p ? value(p) : average(closed, value)) * 100) / 100;
  const short = both && gap < 0, wait = short && p?.due > .005, cy = cycleView();
  countUp($('#evoMain'), Math.abs(gap), 'money', 'duo-big' + (short && !wait ? ' neg' : ''));
  const what = short ? L('de más gastado', 'overspent') : both ? L('a favor', 'left over') : evoKind === 'income' ? L('de ingresos', 'income') : L('de gastos', 'spending');
  $('#evoNote').textContent = wait ? L(`de más hasta hoy, faltan ${fmt(p.due)} por recibir`, `over so far, ${fmt(p.due)} still to come in`)
    : p ? cy ? `${what}, ${planLabel(p.month)}` : `${what} ${L('en', 'in')} ${L(monthLong(p.month).toLowerCase(), monthLong(p.month))}`
    : `${what} ${cy ? L('por ciclo', 'per cycle') : L('al mes', 'per month')}, ${L(`promedio de ${closed.length}`, `average of ${closed.length}`)}`;
}
const evoAt = readColumns($('#evoColumns'), readEvo);
$('#evoColumns').addEventListener('click', event => { const button = event.target.closest('[data-col]'); if (button) goMonth(evoPeriods[button.dataset.col].month); });
$('#evoKinds').addEventListener('click', event => { const kind = event.target.closest('button')?.dataset.evoKind; if (kind) { evoKind = kind; paintEvo(); } });
/* ---------- Presupuesto en Inicio: cuánto queda, hasta cuánto por día y cómo va el gasto frente al plan ---------- */
// Categorías de gasto excedidas o a menos del 15 % del límite, la más ajustada primero.
const tightRows = rows => rows.filter(r => !r.saving && ['over','near'].includes(budgetStatus(r.real, r.budget)))
  .sort((a, b) => b.real / b.budget - a.real / a.budget);
function renderPlanCard({m, exp, bExp, pExp, daysLeft, closing, closed}){
  const left = bExp - exp, free = left - pExp, over = left < -.005, none = bExp <= 0, main = $('#planLeft'), chip = $('#planChip');
  $('#planView').dataset.empty = none ? '1' : '';
  syncPlanView();
  if (none) {
    main.textContent = ''; main.removeAttribute('aria-label');
    chPlan = null; $('#planChart').replaceChildren();
    $('#planFacts').innerHTML = '';
    $('#planEmpty').innerHTML = `<p>${L('Define cuánto quieres gastar y aquí verás lo que te queda y hasta cuánto puedes gastar por día.', 'Set how much you want to spend to see what is left and how much you can spend per day.')}</p><button type="button" class="btn" data-metric-go="budget">${L('Definir presupuesto', 'Set a budget')}</button>`;
    return;
  }
  $('#planEmpty').innerHTML = '';
  countUp(main, Math.abs(left), 'money', 'value' + (over ? ' neg' : ''));
  $('#planLeftNote').textContent = over ? L('de exceso', 'over budget') : closed ? L('sin gastar', 'unspent') : L('disponible', 'left to spend');
  chip.dataset.dir = over ? 'down' : '';
  // Cada dato: [rótulo, valor, ayuda, clase, atributo si lleva a su detalle].
  const facts = [], {start, end} = planSpan(m), days = Math.round((Date.parse(end) - Date.parse(start)) / 864e5) + 1;
  // Lo usado, junto al tiempo que pasó: solo así el porcentaje dice si vas bien.
  const used = pctTxt(exp / bExp * 100), passed = daysLeft ? pctTxt((days - daysLeft + 1) / days * 100) : '';
  chip.textContent = !daysLeft ? L(`${used} usado`, `${used} used`) : cycleView() ? L(`${used} usado al ${passed} del ciclo`, `${used} used, ${passed} into the cycle`) : L(`${used} usado al ${passed} del mes`, `${used} used, ${passed} into the month`);
  chip.title = `${fmt(exp)} ${L('de', 'of')} ${fmt(bExp)}`;
  if (daysLeft && free > .005) facts.push([L('Máximo por día', 'Max per day'), fmt(free / daysLeft), L(`${daysLeft === 1 ? 'Queda 1 día' : `Quedan ${daysLeft} días`}. Es un tope para no pasarte del presupuesto${pExp ? ', ya sin los pagos programados' : ''}; no es dinero en tu cuenta.`, `${daysLeft} day${daysLeft === 1 ? '' : 's'} to go. A cap to stay within budget${pExp ? ', after scheduled payments' : ''}; it is not money in your account.`)]);
  if (closed) facts.push([L('Gasto por día', 'Spent per day'), fmt(exp / days), '']);
  if (pExp > .005) facts.push([L('Por pagar', 'To pay'), fmt(pExp), free < -.005 ? L(`Al pagarlo te pasas por ${fmt(-free)}`, `${fmt(-free)} over after paying it`) : L(`Al pagarlo te quedan ${fmt(free)}`, `${fmt(free)} left after paying it`), '', 'data-metric-go="expense"']);
  if (!closed) facts.push([L('Saldo al cierre', 'Closing balance'), fmt(closing), L('Estimado con lo registrado, lo programado y lo que falta de tu presupuesto.', 'Estimated from what is recorded, scheduled and left in your budget.'), closing < 0 ? 'neg' : '']);
  // La categoría más ajustada; en Presupuesto las excedidas y cercanas al límite van primero.
  const [tight] = tightRows(budgetRows(m, 'expense'));
  if (tight) { const d = tight.budget - tight.real; facts.push([d < -.005 ? L(`Exceso en ${esc(tight.c.name)}`, `Over in ${esc(tr(tight.c.name))}`) : L(`Queda en ${esc(tight.c.name)}`, `Left in ${esc(tr(tight.c.name))}`), fmt(Math.abs(d)), L('La categoría más cerca de su límite. Ver sus movimientos.', 'The category closest to its limit. See its transactions.'), d < -.005 ? 'neg' : '', `data-go-cat="${esc(tight.c.id)}"`]); }
  $('#planFacts').innerHTML = facts.map(([k, v, hint, cls = '', go]) => `<div${hint ? ` title="${esc(hint)}"` : ''}><dt>${k}</dt><dd class="${cls}">${go ? `<button type="button" ${go}>${v}</button>` : v}</dd></div>`).join('');
  renderPlanChart(m, bExp);
}
const planSpan = m => cycleView() ? cyclePeriod(m) : {start:`${m}-01`, end:`${m}-${daysIn(m)}`};

// Gasto acumulado por día frente al presupuesto, en SVG y HTML: nítido con cualquier zoom o densidad de pantalla.
// Lo que pasa del límite va en rojo; después de hoy, a trazos, lo ya programado.
let chPlan = null;
function renderPlanChart(m, limit){
  const wrap = $('#planChart'), {start, end} = planSpan(m), days = [], byDay = {};
  for (let d = start; d <= end; d = dateOffset(d, 1)) days.push(d);
  for (const t of planTxAll(m)) if (t.type === 'expense' && !isSavingTx(t)) (byDay[t.date < start ? start : t.date > end ? end : t.date] ??= []).push(t);
  let total = 0;
  const data = days.map(d => total += sum(byDay[d] || [])), now = days.filter(d => d <= todayISO()).length - 1, top = Math.max(limit, total), n = days.length;
  const signature = JSON.stringify([days[0], data, now, limit, byDay]);
  if (chPlan?.signature === signature) return;
  // Porcentajes de la caja: el SVG se estira y los textos y el punto, en HTML, no se deforman.
  const x = i => +((i + .5) * 100 / n).toFixed(3), last = Math.max(0, now), over = total > limit + .005;
  chPlan = {signature, data, days, byDay, now, limit, x};
  wrap.innerHTML = `<div class="plan-plot" tabindex="0" role="img" aria-label="${esc(L(`Gasto acumulado por día: ${fmt(data[last])} de ${fmt(limit)}. Usa las flechas para recorrer los días.`, `Spending to date: ${fmt(data[last])} of ${fmt(limit)}. Use the arrows to move through the days.`))}">
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"></svg>
    <span class="plan-limit">${L('Presupuesto', 'Budget')} ${fmt(limit)}</span>
    ${now < 0 ? '' : `<i class="plan-dot${data[now] > limit + .005 ? ' over' : ''}" style="left:${x(now)}%"></i>`}
    <i class="plan-guide" hidden></i><i class="plan-dot pick" hidden></i>
    <div class="plan-days">${days.map((d, i) => i % 7 ? '' : `<span style="--x:${x(i)}%">${L(`${Number(d.slice(8))} ${monthAbbr(d)}`, `${monthAbbr(d)} ${Number(d.slice(8))}`)}</span>`).join('')}</div>
    <div class="act-tip plan-tip"></div></div>`;
  const plot = wrap.firstChild;
  drawCrisp(plot, 100, (snap, width, ratio) => {
    const y = v => snap(100 - v * 100 / top, width), at = data.map((v, i) => ({x:x(i), y:y(v)})), floor = snap(100 - limit * 100 / top, Math.max(1, Math.round(ratio)));
    chPlan.y = y;
    const done = now < 0 ? '' : trendLine(at.slice(0, now + 1), now === n - 1 ? 100.1 : at[now].x, -.1), next = now === n - 1 ? '' : trendLine(at.slice(last), 100.1, now < 0 ? -.1 : at[now].x);
    const line = (path, cls) => path && `<path class="${cls}" d="${path}" stroke-width="${width / ratio}" vector-effect="non-scaling-stroke"/>`;
    const area = (path, cls, from) => path && `<path class="${cls}" d="${path} V100 H${from} Z"/>`, areas = area(done, 'plan-area', -.1) + area(next, 'plan-area next', now < 0 ? -.1 : at[now].x), lines = line(done, 'spent-line') + line(next, 'spent-line next');
    const wash = (id, from, to, color) => `<linearGradient id="${id}" style="color:var(--${color})" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="${from}" y2="${to}">${WASH.map(([stop, alpha]) => `<stop offset="${stop}" stop-color="currentColor" stop-opacity="${alpha}"/>`).join('')}</linearGradient>`;
    plot.querySelector('svg').innerHTML = `<defs>${wash('planWash', y(total), 100, 'evo-strong')}${over ? `${wash('planOverWash', y(total), floor, 'expense-chart')}<clipPath id="planUnder"><path d="M-2 ${floor}H102V110H-2z"/></clipPath><clipPath id="planOver"><path d="M-2 -10H102V${floor}H-2z"/></clipPath>` : ''}</defs>
        <g${over ? ' clip-path="url(#planUnder)"' : ''}>${areas}${lines}</g>${over ? `<g class="plan-over" clip-path="url(#planOver)">${areas}${lines}</g>` : ''}<path class="plan-cap" d="M0 ${floor}H100" stroke-width="${Math.max(1, Math.round(ratio)) / ratio}" vector-effect="non-scaling-stroke"/>`;
    plot.querySelector('.plan-limit').style.top = floor + '%';
    if (now >= 0) plot.querySelector('.plan-dot').style.top = at[now].y + '%';
  });
  if (activeTab() === 'dashboard') revealTrend(plot.querySelector('svg'));
}
// Señalar un día con el puntero o las flechas: su total y lo que se gastó ese día.
let planDay = null;
function readPlanDay(i, announce){
  const plot = $('#planChart .plan-plot'), [guide, dot, tip] = plot ? ['.plan-guide', '.pick', '.act-tip'].map(q => plot.querySelector(q)) : [];
  planDay = i;
  if (!plot) return;
  guide.hidden = dot.hidden = i == null; tip.classList.toggle('show', i != null);
  if (i == null) { $('#planReading').value = ''; return; }
  const {data, days, byDay, now, limit, x, y} = chPlan, list = byDay[days[i]] || [], label = i > now ? L('Con lo programado', 'With scheduled') : L('Gastado', 'Spent');
  guide.style.left = dot.style.left = x(i) + '%'; dot.style.top = y(data[i]) + '%'; dot.classList.toggle('over', data[i] > limit + .005);
  tip.innerHTML = `<b>${fmtDateLong(days[i])}</b><span>${label}: ${fmt(data[i])}</span>${list.slice(0, 3).map(t => { const c = categoryOfTx(t); return `<small>${esc(txNote(t, c) || c.name)} · ${fmt(t.amount)}</small>`; }).join('')}${list.length > 3 ? `<small>${L(`y ${list.length - 3} más`, `and ${list.length - 3} more`)}</small>` : ''}`;
  const width = plot.clientWidth, px = x(i) / 100 * width, side = px + 14 + tip.offsetWidth < width - 8 ? px + 14 : px - 14 - tip.offsetWidth;
  tip.style.transform = `translate(${Math.max(8, side)}px, ${Math.max(-16, Math.min(plot.clientHeight - tip.offsetHeight, y(data[i]) / 100 * plot.clientHeight - tip.offsetHeight / 2))}px)`;
  if (announce) $('#planReading').value = `${fmtDateLong(days[i])} · ${label} ${fmt(data[i])}`;
}
{
  const wrap = $('#planChart'), inside = event => event.target.closest('.plan-plot');
  wrap.addEventListener('pointermove', event => {
    if (!inside(event)) return;
    const box = inside(event).getBoundingClientRect(), i = Math.max(0, Math.min(chPlan.days.length - 1, Math.floor((event.clientX - box.left) / box.width * chPlan.days.length)));
    if (i !== planDay) readPlanDay(i);
  });
  wrap.addEventListener('pointerleave', () => readPlanDay(null));
  wrap.addEventListener('focusout', () => readPlanDay(null));
  wrap.addEventListener('keydown', event => {
    if (!inside(event)) return;
    const last = chPlan.days.length - 1, to = {ArrowLeft:planDay == null ? last : planDay - 1, ArrowRight:planDay == null ? 0 : planDay + 1, Home:0, End:last, Escape:null}[event.key];
    if (to === undefined) return;
    event.preventDefault();
    readPlanDay(to == null ? null : Math.max(0, Math.min(last, to)), true);
  });
}

// Presupuesto o Actividad en la misma tarjeta; la elección queda en este dispositivo.
let planView = null;
function syncPlanView(){
  if (planView == null) { try { planView = localData.readText('budgetPlanner.planView') === 'act' ? 'act' : 'plan'; } catch (e) { planView = 'plan'; } }
  const act = planView === 'act', group = $('#planSwitch');
  group.dataset.view = planView;
  group.querySelectorAll('[data-plan-view]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.planView === planView)));
  $('#planCardTitle').textContent = act ? L('Actividad', 'Activity') : L('Presupuesto', 'Budget');
  $('#planGo').hidden = act || $('#planView').dataset.empty === '1'; $('#planView').inert = act; $('#activityCard').inert = !act;
}
$('#planSwitch').addEventListener('click', async event => {
  const view = event.target.closest('[data-plan-view]')?.dataset.planView;
  if (!view || view === planView) return;
  const panel = v => v === 'act' ? $('#activityCard') : $('#planView'), leaving = panel(planView), smooth = !reduceMotion();
  planView = view;
  try { localData.writeText('budgetPlanner.planView', view); } catch (e) { /* La preferencia dura solo esta sesión. */ }
  $('#planSwitch').dataset.view = view;
  const out = smooth && leaving.animate([{opacity:1},{opacity:0}], {duration:MOTION.fast, easing:MOTION.ease, fill:'forwards'});
  if (out) await out.finished.catch(() => {});
  if (planView === view) syncPlanView();
  if (out) out.cancel();
  if (planView !== view) return;
  if (view === 'act') { renderActivity(false); revealActivity($('#activityCard')); }
  if (smooth) panel(view).animate([{opacity:0},{opacity:1}], {duration:MOTION.panel, easing:MOTION.ease});
});

/* ---------- Actividad: registros por día (adaptado del Activity grid de Motion Brew, sin React) ---------- */
// Una columna por semana (lunes a domingo) y un cuadro por día en cinco niveles de tinta. El cuadro llena el alto libre y caben tantas semanas como permite el ancho;
// al cambiar el tamaño se recuentan los totales. Comparte tarjeta con Presupuesto (planView). Las rachas cuentan días seguidos con al menos un registro.
const ACT = {min:10, max:20, gap:3, label:32, head:38, weeks:53}; // head: aire de arriba (16) y meses (16 + 6).
const actOffset = (iso, n) => BudgetFinance.dateOffset(iso, n);
const actShort = iso => fmtDateLong(iso).replace(/,?\s+\d{4}$/, '');
function activityCounts(){
  const today = todayISO(), counts = new Map();
  for (const t of state.transactions) if (!(t.date > today)) counts.set(t.date, (counts.get(t.date) || 0) + 1);
  return counts;
}
function activityEnd(){
  const m = currentMonth, end = cycleView() ? cyclePeriod(m).end : `${m}-${String(daysIn(m)).padStart(2,'0')}`, today = todayISO();
  return end > today ? today : end;
}
function activityStats(counts, start, end){
  let total = 0, best = 0, bestFrom = '', bestTo = '', run = 0, runFrom = '';
  for (let d = start; d <= end; d = actOffset(d, 1)) {
    const n = counts.get(d) || 0; total += n;
    if (n) { if (!run) runFrom = d; run++; if (run > best) { best = run; bestFrom = runFrom; bestTo = d; } } else run = 0;
  }
  // La racha actual termina en el último día; si ese día aún no tiene registros, cuenta desde el anterior.
  let current = 0, d = counts.get(end) ? end : actOffset(end, -1);
  while (d >= start && counts.get(d)) { current++; d = actOffset(d, -1); }
  return {total, best, bestFrom, bestTo, current, currentFrom: current ? actOffset(d, 1) : ''};
}
const ACT_MONTHS = MONTHS_SHORT;
function renderActivity(animate){
  const card = $('#activityCard');
  const plot = card.querySelector('.act-plot'), width = plot.clientWidth;
  if (!width) return;
  // Al cambiar el tamaño caben otras semanas: se vuelve a dibujar sin animar.
  if (!card._ro) (card._ro = new ResizeObserver(() => { if (activeTab() === 'dashboard') renderActivity(false); })).observe(plot);
  const room = width - ACT.label + ACT.gap;
  // El alto libre fija el cuadro mayor posible; el ancho lo ajusta para terminar justo en el borde derecho.
  const tall = Math.max(ACT.min, Math.min(ACT.max, (plot.clientHeight - ACT.head + ACT.gap) / 7 - ACT.gap));
  const weeks = Math.min(ACT.weeks, Math.ceil(room / (tall + ACT.gap)));
  const cell = Math.min(tall, Math.floor((room / weeks - ACT.gap) * 100) / 100);
  const end = activityEnd(), counts = activityCounts();
  const endDow = (new Date(end + 'T00:00:00').getDay() + 6) % 7, first = actOffset(end, -endDow - (weeks - 1) * 7);
  const key = JSON.stringify([weeks, cell, end, activeProfile, state.transactions.length, state.transactions.at(-1)?.date]);
  if (card._key === key && !animate) return;
  const initial = !card._key;
  card._key = key;
  const stats = activityStats(counts, first, end), span = weeks * 7 - (6 - endDow);
  const prev = activityStats(counts, actOffset(first, -span), actOffset(first, -1)).total;
  let max = 0;
  for (let d = first; d <= end; d = actOffset(d, 1)) max = Math.max(max, counts.get(d) || 0);
  const today = todayISO(), cells = [], months = [];
  for (let c = 0; c < weeks; c++) {
    const monday = actOffset(first, c * 7);
    if (Number(monday.slice(8)) <= 7 && c < weeks - 1) months.push(`<span style="grid-column:${c + 1}/span 3">${ACT_MONTHS[Number(monday.slice(5,7)) - 1]}</span>`);
    for (let r = 0; r < 7; r++) {
      const d = actOffset(monday, r);
      if (d > end) continue;
      const n = counts.get(d) || 0, level = n && max ? Math.min(4, Math.ceil(n / max * 4)) : 0;
      cells.push(`<span class="act-c${d === today ? ' today' : ''}" data-l="${level}" data-d="${d}" data-n="${n}" data-r="${r}" data-c="${c}" style="grid-area:${r + 1}/${c + 1};--w:${c + r}"></span>`);
    }
  }
  const change = prev ? Math.round((stats.total - prev) / prev * 100) : null;
  card.style.setProperty('--act-cell', cell + 'px');
  card.style.setProperty('--act-weeks', weeks);
  const chip = card.querySelector('.pc-chip');
  chip.hidden = change == null;
  if (change != null) { chip.textContent = `${change > 0 ? '↑' : change < 0 ? '↓' : '='} ${deltaPct(Math.abs(change))}`; chip.title = `Frente a las ${weeks} semanas anteriores`; }
  plot.innerHTML = `<div class="act-months" aria-hidden="true">${months.join('')}</div><div class="act-days" aria-hidden="true"><span style="grid-row:1">Lun</span><span style="grid-row:3">Mié</span><span style="grid-row:5">Vie</span></div>
    <div class="act-grid" tabindex="0" role="group" aria-label="Registros por día, ${weeks} semanas hasta el ${fmtDateLong(end)}. Usa las flechas para recorrer los días." aria-describedby="activityReading">${cells.join('')}</div><div class="act-tip" aria-hidden="true"></div>`;
  const days = n => L(`${n} ${n === 1 ? 'día' : 'días'}`, `${n} day${n === 1 ? '' : 's'}`);
  card.querySelector('[data-act=total]').textContent = stats.total;
  card.querySelector('.act-unit').textContent = L(`${stats.total === 1 ? 'registro' : 'registros'} en ${weeks} semanas`, `${stats.total === 1 ? 'entry' : 'entries'} in ${weeks} weeks`);
  const range = stats.best > 1 ? `${actShort(stats.bestFrom)}${L(' al ', ' – ')}${actShort(stats.bestTo)}` : stats.best ? actShort(stats.bestFrom) : '';
  card.querySelector('.pc-facts').innerHTML = `<div><dt>${L('Racha más larga', 'Longest streak')}</dt><dd><span data-act="best">${days(stats.best)}</span>${range ? `<small>${range}</small>` : ''}</dd></div>
    <div><dt>${L('Racha actual', 'Current streak')}</dt><dd>${days(stats.current)}${stats.current ? `<small>${L('desde el ', 'since ')}${actShort(stats.currentFrom)}</small>` : ''}</dd></div>`;
  if ((animate || initial) && activeTab() === 'dashboard') requestAnimationFrame(() => revealActivity(card));
}
// Ola diagonal: cada cuadro entra según su columna y fila.
function revealActivity(card){
  if (reduceMotion() || !card.isConnected || card.classList.contains('act-in')) return;
  void card.offsetWidth; card.classList.add('act-in');
  clearTimeout(card._in); card._in = setTimeout(() => card.classList.remove('act-in'), 1500);
}
function activityFocus(cell, announce){
  const card = $('#activityCard'), grid = card.querySelector('.act-grid'), tip = card.querySelector('.act-tip');
  grid.querySelectorAll('.lit,.on').forEach(c => c.classList.remove('lit','on'));
  grid.classList.toggle('picking', !!cell);
  tip.classList.toggle('show', !!cell);
  if (!cell) { $('#activityReading').value = ''; return; }
  grid.querySelectorAll(`.act-c[data-r="${cell.dataset.r}"],.act-c[data-c="${cell.dataset.c}"]`).forEach(x => x.classList.add('lit'));
  cell.classList.add('on');
  const n = Number(cell.dataset.n), text = `${n === 0 ? 'Sin registros' : n === 1 ? '1 registro' : n + ' registros'} · ${fmtDateLong(cell.dataset.d)}`;
  tip.textContent = text;
  const plot = card.querySelector('.act-plot').getBoundingClientRect(), box = cell.getBoundingClientRect();
  const half = tip.offsetWidth / 2, x = Math.max(half, Math.min(plot.width - half, box.left - plot.left + box.width / 2));
  tip.style.transform = `translate(${x - half}px, ${box.top - plot.top - tip.offsetHeight - 6}px)`;
  if (announce) $('#activityReading').value = text;
}
{
  const card = $('#activityCard');
  card.addEventListener('pointerover', e => { const cell = e.target.closest('.act-grid .act-c'); if (cell) activityFocus(cell); });
  card.addEventListener('pointerleave', () => activityFocus(null));
  card.querySelector('.act-plot').addEventListener('pointerleave', () => activityFocus(null));
  card.addEventListener('keydown', e => {
    const grid = e.target.closest('.act-grid');
    if (!grid) return;
    const cells = [...grid.querySelectorAll('.act-c')], at = cells.indexOf(grid.querySelector('.act-c.on'));
    const step = {ArrowUp:-1, ArrowDown:1, ArrowLeft:-7, ArrowRight:7}[e.key];
    let next = at;
    if (step) next = at < 0 ? cells.length - 1 : Math.max(0, Math.min(cells.length - 1, at + step));
    else if (e.key === 'Home') next = 0; else if (e.key === 'End') next = cells.length - 1;
    else if (e.key === 'Escape') { activityFocus(null); return; } else return;
    e.preventDefault();
    activityFocus(cells[next], true);
  });
  card.addEventListener('focusout', e => { if (!card.contains(e.relatedTarget)) activityFocus(null); });
}

// Inicio de PC entra una vez por sesión: cifras, gráficos y recientes suben 12 px en orden (60 ms entre uno y otro) y quedan quietos.
function revealDashboardCards(){
  if (reduceMotion()) return;
  document.querySelectorAll('#tab-dashboard :is(.dashboard-kpis>.kpi,.dashboard-figure,.dashboard-activity)').forEach((card, i) =>
    card.animate([{opacity:0, transform:'translateY(12px)'},{opacity:1, transform:'none'}], {duration:520, delay:i * 60, easing:MOTION.ease, fill:'backwards'}));
}
