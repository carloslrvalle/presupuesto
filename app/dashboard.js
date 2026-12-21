// Presupuesto: dashboard.js — ver README.md del proyecto para responsabilidades y orden de carga.
/* ---------- Dashboard ---------- */
let chBars;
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
  renderPlanCard({m,exp,bExp,pExp,daysLeft,closing,closed});
  renderActivity(false);

  const before = planCompare(m), {pm, cut} = before;
  $('#kBalancePreview').innerHTML = deltaTxt(cash.total, before.balance, 'balance', pm, cut) || 'Al cierre del período';
  $('#kSavingsPreview').innerHTML = waiting ? L('Faltan ingresos por registrar', 'Income still to be recorded') : sv.rate != null && before.rate != null ? deltaTxt(sv.rate, before.rate, 'rate', pm, cut) : (cycleView()?'Sobre tus ingresos del ciclo':'Sobre tus ingresos del mes');

  if (mobileLayout.matches){
    if (movView==='cal') renderMobileHomeChart(txOfMonth(m),'month');
    else if (!dirty.has('movs')) renderMovs(false);
    renderBalanceTrends(trendPeriods(txs, planTx(pm)));
    if (activeTab()==='dashboard') loadChartFor(); // Prepara el script sin crear los gráficos de PC ocultos.
    return;
  }

  const previous = planTx(pm);
  $('#kIncomePreview').innerHTML = deltaTxt(inc, sum(before.txs.filter(t=>t.type==='income')), 'income', pm, cut) || 'Aún sin ingresos';
  $('#kExpensePreview').innerHTML = deltaTxt(exp, spendSum(before.txs), 'expense', pm, cut) || 'Aún sin gastos';
  $('#topExp').innerHTML = recentMovementRows(txs);
  renderCharts(txs, previous);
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
const WASH = [[0,.16],[.3,.09],[.62,.03],[1,0]]; // Relleno apenas sugerido: la línea lleva el dato.
const TREND_WASH = [[0,.34],[.5,.16],[1,.03]]; // Tendencias de las cifras: más color bajo la línea, que es corta.
const BAR_FADE = [[0,1],[.3,.84],[.65,.54],[1,.26]]; // Igual que --bar-fade en app.css.
// Columnas: tinta plena arriba y el difuminado común hacia la base.
function barFade(chart, value, ink) {
  if (!chart.chartArea) return ink;
  const y = chart.scales.y, fade = chart.ctx.createLinearGradient(0,y.getPixelForValue(value),0,y.getBasePixel());
  for (const [at,alpha] of BAR_FADE) fade.addColorStop(at,withAlpha(ink,alpha));
  return fade;
}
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
const glowLine = (ctx, color) => { ctx.shadowColor = withAlpha(color, .45); ctx.shadowBlur = 8; };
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
      const {borderColor, borderDash = [], endDash = borderDash} = chart.data.datasets[meta.index];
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
      if (opts?.glow) glowLine(ctx, borderColor);
      for (const [point,edge] of opts?.extend === false ? [] : [[meta.data[0],left],[meta.data.at(-1),right]]) {
        if (!point || point.skip) continue;
        ctx.setLineDash(edge === right ? endDash : borderDash);
        ctx.beginPath(); ctx.moveTo(point.x,point.y); ctx.lineTo(edge,point.y); ctx.stroke();
      }
      ctx.restore();
    });
  },
  // Con glow, cada línea lleva el halo de las tendencias de las cifras.
  beforeDatasetDraw(chart, {meta}, opts) { if (opts?.glow) { chart.ctx.save(); glowLine(chart.ctx, chart.data.datasets[meta.index].borderColor); } },
  afterDatasetDraw(chart, args, opts) { if (opts?.glow) chart.ctx.restore(); },
  afterDatasetsDraw(chart, args, opts) {
    if (opts?.fade === false) return;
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
    // Los datos ocupan del 6% al 94%: la línea sigue plana hasta cada borde y el punto final queda antes del extremo, como en móvil.
    // La curva usa la franja 10–38 de 64: el relleno cae largo hasta el pie de la tarjeta.
    points.push({i:index, x:12 + index * 176 / (data.length - 1), y:high === low ? 24 : 38 - (value - low) * 28 / (high - low)});
  });
  // Sin dato en el último período la curva se desvanece a la derecha: cortada en vertical parecía caer a cero.
  const tail = data.at(-1) == null ? runs.at(-1).at(-1).x : 0;
  const paths = runs.map(group => {
    const first = group[0], last = group.at(-1);
    if (group.length === 1) return `<circle cx="${first.x}" cy="${first.y}" r="1.6" fill="currentColor"/>`;
    const start = first.i ? first.x : 0, path = trendLine(group, last.i === data.length - 1 ? 200 : last.x, start);
    return `<path d="${path} V64 H${start} Z" fill="url(#fade-${id})"/><path d="${path}" fill="none" stroke="currentColor" stroke-width="8" stroke-opacity=".08" vector-effect="non-scaling-stroke" stroke-linecap="round" stroke-linejoin="round"/><path d="${path}" fill="none" stroke="currentColor" stroke-width="4" stroke-opacity=".2" vector-effect="non-scaling-stroke" stroke-linecap="round" stroke-linejoin="round"/><path d="${path}" fill="none" stroke="currentColor" stroke-width="2" vector-effect="non-scaling-stroke" stroke-linecap="round" stroke-linejoin="round"/>`;
  });
  if (data.at(-1) != null && runs.at(-1).length > 1) {
    const {x,y} = runs.at(-1).at(-1);
    paths.push(`<path class="metric-trend-end" d="M${x} ${y}h.01" vector-effect="non-scaling-stroke"/>`);
  }
  const values = data.map((v,i)=>`${labels[i]}: ${v == null ? 'sin datos' : role === 'savings' ? pctTxt(v) : fmt(v)}`).join(', ');
  trend.innerHTML = `<svg viewBox="0 0 200 64" preserveAspectRatio="none" shape-rendering="geometricPrecision" role="img" aria-label="${esc(values)}" style="color:var(--${role}-chart)"><title>${esc(values)}</title><defs><linearGradient id="fade-${id}" x2="0" y2="1">${TREND_WASH.map(([at,alpha]) => `<stop offset="${at}" style="stop-color:currentColor;stop-opacity:${alpha}"/>`).join('')}</linearGradient>${tail ? `<linearGradient id="tail-${id}" gradientUnits="userSpaceOnUse" x1="${tail - 44}" x2="${tail}"><stop stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient><mask id="end-${id}" maskUnits="userSpaceOnUse" x="0" y="0" width="200" height="64"><path d="M0 0H200V64H0z" fill="url(#tail-${id})"/></mask>` : ''}</defs>${tail ? `<g mask="url(#end-${id})">${paths.join('')}</g>` : paths.join('')}</svg>`;
  if (activeTab() === 'dashboard') revealTrend(trend.firstChild);
}
// Las tendencias se dibujan de izquierda a derecha, en el sentido del tiempo.
function revealTrend(plot) {
  return motionAnimate(plot, [{opacity:.5,clipPath:'inset(0 100% 0 0)'}, {opacity:1,clipPath:'inset(0)'}], 'data');
}

// Los últimos seis períodos, desde el primero con datos.
function trendPeriods(txs,previous){
  const periods = Array.from({length:6}, (_,i) => {
    const month = shiftMonth(currentMonth,i-5);
    return {month, items:i===5 ? txs : i===4 ? previous : planTx(month)};
  });
  return periods.slice(Math.max(0, periods.findIndex(p=>p.items.length)));
}
// Saldo y tasa de ahorro llevan la misma curva en PC y en el teléfono.
function renderBalanceTrends(series){
  const labels = series.map(p=>monthLong(p.month));
  renderMetricTrend('kBalance', series.map(p=>p.items.length ? planBalance(p.month).total : null), 'balance', labels);
  renderMetricTrend('kSavings', series.map(p=>p.items.length ? planSavings(p.month).rate : null), 'savings', labels);
}
function renderCharts(txs,previous){
  renderCharts.last = [txs, previous];
  const m = currentMonth, series = trendPeriods(txs,previous), empty = !series.some(p=>p.items.length);
  const months = series.map(p=>p.month), labels = months.map(monthLong);
  const income = series.map(p=>p.items.length ? sum(p.items.filter(t=>t.type==='income')) : null);
  const expense = series.map(p=>p.items.length ? spendSum(p.items) : null);
  renderMetricTrend('kIncome', income, 'income', labels);
  renderMetricTrend('kExpense', expense, 'expense', labels);
  renderBalanceTrends(series);
  const values = [{label:tr('Ingresos'),data:income}, {label:tr('Gastos'),data:expense}];
  renderDesktopChartValues($('#dashboardEvolutionValues'), cycleView() ? months.map(month=>cycleLabel(month)) : labels, values, !empty);
  const start = months[0], end = months.at(-1);
  const startLabel = start.slice(0,4) === end.slice(0,4) ? monthLong(start).split(' ')[0] : labels[0];
  $('#dashboardEvolutionPeriod').textContent = months.length === 1 ? planLabel(m) :
    `${startLabel} – ${L(labels.at(-1).toLocaleLowerCase('es-PE'), labels.at(-1))}${cycleView() ? ' · Ciclos' : ''}`;
  const wrap = $('#barsWrap');
  if (empty) {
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
  const colors = ['--evo-income','--evo-expense'].map(cssVar), view = evoViewNow(), bars = view === 'bar';
  const datasets = values.map((v,i)=>({
    ...v, borderColor:colors[i], backgroundColor:colors[i], borderWidth:2, borderCapStyle:'round', borderJoinStyle:'round',
    cubicInterpolationMode:'monotone', spanGaps:false, borderDash:i && !bars ? [6,5] : [],
    pointRadius:ctx => ctx.dataIndex === months.length-1 || (v.data[ctx.dataIndex-1] == null && v.data[ctx.dataIndex+1] == null) ? 4 : 0,
    pointHitRadius:12, pointHoverRadius:5, pointBorderWidth:2, pointHoverBorderWidth:2, pointBorderColor:cssVar('--bg'), pointHoverBorderColor:cssVar('--bg'),
    // El área la dibuja softEdges: lo rojo es lo gastado y lo verde, lo que queda encima.
    fill:false
  }));
  // En barras: columnas finas en cápsula. El mes actual y el señalado van en tinta plena; los demás se difuminan hacia la base.
  // Grosor fijo: ingreso y gasto van siempre juntos (4 px), también con uno o dos meses; antes se separaban con el ancho de cada mes.
  const barWidth = months.length > 3 ? 16 : 24;
  if (bars) datasets.forEach((d,i) => Object.assign(d, {borderWidth:0, borderRadius:99, borderSkipped:'start', barThickness:barWidth+4, maxBarThickness:barWidth, hoverBackgroundColor:colors[i],
    backgroundColor:({type,chart,raw,dataIndex}) => type !== 'data' || !raw || dataIndex === months.length-1 ? colors[i] : barFade(chart,raw,colors[i])}));
  const yRange = bars ? {min:undefined, max:undefined, beginAtZero:true} : {...lineRange(income.concat(expense).filter(Number.isFinite)), beginAtZero:false};
  wrap.dataset.view = view;
  const signature = JSON.stringify([labels, income, expense, colors, cssVar('--border'), cycleView(), view]);
  if (chBars && chBars.canvas === wrap.querySelector('canvas') && chBars.config.type === view) {
    if (chBars.$signature !== signature) {
      chBars.$cursor = null;
      chBars.setActiveElements([]);
      chBars.tooltip.setActiveElements([],{x:0,y:0});
      chBars.data.labels = labels;
      datasets.forEach((d,i)=>Object.assign(chBars.data.datasets[i],d));
      chBars.options.plugins.tooltip.callbacks.title = title;
      chBars.options.scales.x.ticks.callback = monthTick;
      chBars.options.scales.x.ticks.color=chBars.options.scales.y.ticks.color=cssVar('--muted');
      Object.assign(chBars.options.scales.y, yRange);
      chBars.$tick = monthTick;
      chBars.update(chartMorph && !reduceMotion() ? undefined : 'none');
      chBars.$signature = signature;
    }
    return;
  }
  chBars?.destroy();
  chBars = new Chart(canvas, {
    plugins:bars ? [monthBand] : [softEdges, insideMonths, insideScale, dayGuide],
    type:view, data:{labels,datasets},
    options:{maintainAspectRatio:false, animation:stagger(), interaction:{mode:'index',intersect:false},
      // Sin eje ni relleno automático en líneas: el área llega a los dos bordes de la cápsula.
      layout:{autoPadding:bars,padding:bars ? {top:8,left:12,right:12,bottom:2} : {top:7}},
      // Como las tendencias de las cifras: trazo con halo y líneas de borde a borde, sin difuminar los extremos.
      plugins:{...(bars ? {} : {softEdges:{fade:false,glow:true}}),legend:{display:false},tooltip:{filter:item=>item.raw!=null,...(bars ? {yAlign:'center',caretPadding:({chart}) => bandWidth(chart)/2} : {}),callbacks:{title,labelColor:ctx=>({borderColor:ctx.chart.options.plugins.tooltip.bodyColor,backgroundColor:ctx.dataset.borderColor}),label:ctx=>` ${ctx.dataset.label}: ${fmt(ctx.parsed.y)}`,
        footer:items=>items.length===2?`${tr('Diferencia')}: ${fmt(items[0].parsed.y-items[1].parsed.y)}`:''}}},
      scales:{
        x:{display:bars,offset:true,grid:{display:false},border:{display:false},ticks:{color:cssVar('--muted'),maxRotation:0,callback:monthTick,font:{size:12}}},
        y:{...yRange,display:bars,grid:bars ? chartGrid('--bg') : {display:false},border:{display:false},afterBuildTicks:trimTicks,ticks:{color:cssVar('--muted'),callback:compactS,maxTicksLimit:4,padding:8,font:{size:12}}}
      }}
  });
  chBars.$signature = signature;
  chBars.$tick = monthTick;
}
// Guía vertical del período o día señalado.
const dayGuide = {id:'periodGuide', beforeDatasetsDraw(chart) {
  const hit = chart.tooltip?.getActiveElements()[0];
  if (!hit) return;
  const x = chart.scales.x.getPixelForValue(hit.index), {ctx,chartArea} = chart;
  ctx.save(); ctx.globalAlpha=.5*chart.tooltip.opacity; ctx.strokeStyle=cssVar('--muted'); ctx.setLineDash([2,3]);
  ctx.beginPath(); ctx.moveTo(x,chartArea.top); ctx.lineTo(x,chartArea.bottom); ctx.stroke(); ctx.restore();
}};
// La franja rodea las dos columnas del mes con 12 px por lado.
const bandWidth = chart => Math.min(chart.scales.x.width / chart.data.labels.length - 4, chart.data.datasets[0].maxBarThickness * 2 + 28);
// En barras, una franja marca el mes actual y sigue al puntero, como el disco de los calendarios; con teclado salta sin recorrido.
const monthBand = {id:'monthBand', beforeDraw(chart) {
  if (!chart.chartArea) return;
  const {ctx, chartArea:{top}, scales:{x}} = chart, to = chart.tooltip?.getActiveElements()[0]?.index ?? chart.data.labels.length-1;
  const band = chart.$band ??= {from:to, to, start:0}, now = performance.now();
  const at = () => { const t = Math.min(1,(now-band.start)/MOTION.popup); return band.from + (band.to-band.from) * (1-(1-t)**3); };
  if (band.to !== to) Object.assign(band, {from:reduceMotion() || chart.$cursor != null ? to : at(), to, start:now});
  const step = x.width / chart.data.labels.length, width = bandWidth(chart), center = x.left + step * (at()+.5);
  ctx.save(); ctx.fillStyle = cssVar('--surface-2');
  ctx.beginPath(); ctx.roundRect(center-width/2, top-8, width, x.bottom-top+8, 12); ctx.fill(); ctx.restore();
  if (now-band.start < MOTION.popup) requestAnimationFrame(() => { if (chart.ctx) chart.draw(); });
}};
// En líneas los meses van dentro del gráfico, sobre el relleno, como en las curvas de las cifras sin eje propio.
const insideMonths = {id:'insideMonths', afterDatasetsDraw(chart) {
  const {ctx, chartArea:{left, right, bottom}, scales:{x}} = chart, tick = chart.$tick;
  if (!tick) return;
  ctx.save(); ctx.fillStyle = cssVar('--muted'); ctx.font = `500 12px ${cssVar('--font-body') || 'sans-serif'}`; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
  chart.data.labels.forEach((_, i) => { const text = tick(i), half = ctx.measureText(text).width / 2 + 16; if (text) ctx.fillText(text, Math.max(left + half, Math.min(right - half, x.getPixelForValue(i))), bottom - 14); });
  ctx.restore();
}};
// Sin eje propio, la escala va dentro: hasta tres montos redondos con línea tenue. El eje y empieza bajo cero para que
// las curvas floten, así que sus marcas no sirven; los pasos salen del máximo (1, 2, 2.5 o 5 por potencia de 10).
const niceSteps = max => {
  const raw = max / 3;
  if (!(raw > 0)) return [];
  const mag = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 2.5, 5, 10].map(m => m * mag).find(s => s >= raw), out = [];
  for (let v = step; v < max; v += step) out.push(v);
  return out;
};
const scaleSteps = ({chartArea:{top}, scales:{y}}) => niceSteps(y.max).map(v => [v, y.getPixelForValue(v)]).filter(([, py]) => py > top + 16);
// Las curvas ocupan la franja alta y el relleno cae hasta el pie. La usan PC y Resumen móvil.
const lineRange = values => {
  const low = Math.min(...values), high = Math.max(...values), span = (high - low) || Math.abs(high) || 1;
  return {min:low - span * .8, max:high + span * .12};
};
const insideScale = {id:'insideScale',
  // La guía va sobre el relleno: debajo, el degradado la tapaba y la etiqueta quedaba suelta.
  afterDatasetsDraw(chart) {
    const {ctx, chartArea:{left, right}} = chart;
    ctx.save(); ctx.strokeStyle = cssVar('--border'); ctx.setLineDash([2, 4]);
    scaleSteps(chart).forEach(([, py]) => { ctx.beginPath(); ctx.moveTo(left, py); ctx.lineTo(right, py); ctx.stroke(); });
    ctx.restore();
    ctx.save(); ctx.font = `500 12px ${cssVar('--font-body') || 'sans-serif'}`; ctx.textBaseline = 'middle';
    scaleSteps(chart).forEach(([v, py]) => {
      const text = compactS(v), w = ctx.measureText(text).width + 12;
      ctx.fillStyle = cssVar('--bg'); ctx.beginPath(); ctx.roundRect(left + 12, py - 10, w, 20, 10); ctx.fill();
      ctx.fillStyle = cssVar('--muted'); ctx.fillText(text, left + 18, py);
    });
    ctx.restore();
  }};

// Líneas o barras: la preferencia queda en este dispositivo; el cambio se funde y el gráfico nuevo crece con su animación.
let evoView = null;
function evoViewNow() {
  if (evoView == null) { try { evoView = localData.readText('budgetPlanner.evoView') === 'bar' ? 'bar' : 'line'; } catch (e) { evoView = 'line'; } syncEvoButtons(); }
  return evoView;
}
function syncEvoButtons() {
  const group = $('#evoSwitch'); if (!group) return;
  group.dataset.view = evoView;
  group.querySelectorAll('[data-evo-view]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.evoView === evoView)));
}
$('#evoSwitch').addEventListener('click', async event => {
  const view = event.target.closest('[data-evo-view]')?.dataset.evoView;
  if (!view || view === evoViewNow() || !renderCharts.last) return;
  evoView = view; syncEvoButtons();
  try { localData.writeText('budgetPlanner.evoView', view); } catch (e) { /* La preferencia dura solo esta sesión. */ }
  const wrap = $('#barsWrap'), smooth = !reduceMotion();
  if (smooth) await wrap.animate([{opacity:1},{opacity:0,transform:'scale(.985)'}], {duration:MOTION.fast, easing:MOTION.ease, fill:'forwards'}).finished.catch(() => {});
  chBars?.destroy(); chBars = null;
  renderCharts(...renderCharts.last);
  if (smooth) { wrap.getAnimations().forEach(a => a.cancel()); wrap.animate([{opacity:0,transform:'scale(.985)'},{opacity:1,transform:'none'}], {duration:MOTION.panel, easing:MOTION.ease}); }
});
// Teclado común de los gráficos de Inicio: flechas, Inicio, Fin y Escape; la lectura se anuncia en su <output>.
function chartKeys(wrap, current, reading){
  const clear = chart => { chart.$cursor = null; chart.setActiveElements([]); chart.tooltip.setActiveElements([],{x:0,y:0}); chart.update('none'); reading.value = ''; };
  wrap.addEventListener('keydown', event => {
    const chart = current();
    if (!chart || event.target !== chart.canvas || !['ArrowLeft','ArrowRight','Home','End','Escape'].includes(event.key)) return;
    event.preventDefault();
    if (event.key === 'Escape') return clear(chart);
    const last = chart.data.labels.length-1, at = chart.$cursor;
    const index = event.key === 'Home' ? 0 : event.key === 'End' ? last : event.key === 'ArrowLeft' ? (at == null ? last : Math.max(0,at-1)) : at == null ? 0 : Math.min(last,at+1);
    const series = chart.data.datasets.flatMap((d,i)=>chart.isDatasetVisible(i) && d.data[index]!=null ? [{datasetIndex:i,index}] : []);
    chart.$cursor = index;
    chart.setActiveElements(series);
    chart.tooltip.setActiveElements(series,{x:chart.scales.x.getPixelForValue(index),y:chart.chartArea.top});
    chart.update('none');
    reading.value = `${chart.data.labels[index]} · ${series.map(({datasetIndex})=>{
      const d=chart.data.datasets[datasetIndex];return d.label+' '+fmt(d.data[index]);
    }).join(' · ') || 'Sin datos visibles'}`;
  });
  wrap.addEventListener('focusout', () => { if (current()?.$cursor != null) clear(current()); });
}
chartKeys($('#barsWrap'), () => chBars, $('#trendReading'));
chartKeys($('#planChart'), () => chPlan, $('#planReading'));


/* ---------- Presupuesto en Inicio: cuánto queda, hasta cuánto por día y cómo va el gasto frente al plan ---------- */
// Categorías de gasto excedidas o a menos del 15 % del límite, la más ajustada primero.
const tightRows = rows => rows.filter(r => !r.saving && ['over','near'].includes(budgetStatus(r.real, r.budget)))
  .sort((a, b) => b.real / b.budget - a.real / a.budget);
function renderPlanCard({m, exp, bExp, pExp, daysLeft, closing, closed}){
  const left = bExp - exp, free = left - pExp, over = left < -.005, none = bExp <= 0, main = $('#planLeft'), chip = $('#planChip');
  $('#planView').dataset.empty = none ? '1' : '';
  syncPlanView();
  $('#planCardMeter').innerHTML = mobileLayout.matches ? budgetMeter(bExp, exp) : '';
  if (none) {
    main.textContent = ''; main.removeAttribute('aria-label');
    chPlan?.destroy(); chPlan = null;
    $('#planFacts').innerHTML = '';
    $('#planEmpty').innerHTML = `<p>${L('Define cuánto quieres gastar y aquí verás lo que te queda y hasta cuánto puedes gastar por día.', 'Set how much you want to spend to see what is left and how much you can spend per day.')}</p><button type="button" class="btn" data-metric-go="budget">${L('Definir presupuesto', 'Set a budget')}</button>`;
    return;
  }
  $('#planEmpty').innerHTML = '';
  countUp(main, Math.abs(left), 'money', 'value' + (over ? ' neg' : ''));
  $('#planLeftNote').textContent = over ? L('de exceso', 'over budget') : closed ? L('sin gastar', 'unspent') : L('disponible', 'left to spend');
  chip.textContent = L(`${pctTxt(exp / bExp * 100)} usado`, `${pctTxt(exp / bExp * 100)} used`);
  chip.title = `${fmt(exp)} ${L('de', 'of')} ${fmt(bExp)}`;
  chip.dataset.dir = over ? 'down' : '';
  // Cada dato: [rótulo, valor, ayuda, clase, atributo si lleva a su detalle].
  const facts = [], {start, end} = planSpan(m), days = Math.round((Date.parse(end) - Date.parse(start)) / 864e5) + 1;
  if (daysLeft && free > .005) facts.push([L('Máximo por día', 'Max per day'), fmt(free / daysLeft), L(`${daysLeft === 1 ? 'Queda 1 día' : `Quedan ${daysLeft} días`}. Es un tope para no pasarte del presupuesto${pExp ? ', ya sin los pagos programados' : ''}; no es dinero en tu cuenta.`, `${daysLeft} day${daysLeft === 1 ? '' : 's'} to go. A cap to stay within budget${pExp ? ', after scheduled payments' : ''}; it is not money in your account.`)]);
  if (closed) facts.push([L('Gasto por día', 'Spent per day'), fmt(exp / days), '']);
  if (pExp > .005) facts.push([L('Por pagar', 'To pay'), fmt(pExp), free < -.005 ? L(`Al pagarlo te pasas por ${fmt(-free)}`, `${fmt(-free)} over after paying it`) : L(`Al pagarlo te quedan ${fmt(free)}`, `${fmt(free)} left after paying it`), '', 'data-metric-go="expense"']);
  if (!closed) facts.push([L('Saldo al cierre', 'Closing balance'), fmt(closing), L('Estimado con lo registrado, lo programado y lo que falta de tu presupuesto.', 'Estimated from what is recorded, scheduled and left in your budget.'), closing < 0 ? 'neg' : '']);
  // La categoría más ajustada; en Presupuesto las excedidas y cercanas al límite van primero.
  const [tight] = tightRows(budgetRows(m, 'expense'));
  if (tight) { const d = tight.budget - tight.real; facts.push([esc(tight.c.name), d < -.005 ? L(`${fmt(-d)} de exceso`, `${fmt(-d)} over`) : L(`Quedan ${fmt(d)}`, `${fmt(d)} left`), L('La categoría más cerca de su límite. Ver sus movimientos.', 'The category closest to its limit. See its transactions.'), d < -.005 ? 'neg' : '', `data-go-cat="${esc(tight.c.id)}"`]); }
  $('#planFacts').innerHTML = facts.map(([k, v, hint, cls = '', go]) => `<div${hint ? ` title="${esc(hint)}"` : ''}><dt>${k}</dt><dd class="${cls}">${go ? `<button type="button" ${go}>${v}</button>` : v}</dd></div>`).join('');
  renderPlanChart(m, bExp);
}
const planSpan = m => cycleView() ? cyclePeriod(m) : {start:`${m}-01`, end:`${m}-${daysIn(m)}`};

// Gasto acumulado por día frente al presupuesto, con el trazo y el relleno de «Ingresos y gastos». Después de hoy, a trazos: lo ya programado.
let chPlan = null;
function renderPlanChart(m, limit){
  const wrap = $('#planChart');
  // En el teléfono la gráfica de Inicio ya compara el gasto con el presupuesto.
  if (mobileLayout.matches || !loadChartFor(wrap)) return;
  chartTheme();
  const {start, end} = planSpan(m), days = [], byDay = {};
  for (let d = start; d <= end; d = dateOffset(d, 1)) days.push(d);
  for (const t of planTxAll(m)) if (t.type === 'expense' && !isSavingTx(t)) (byDay[t.date < start ? start : t.date > end ? end : t.date] ??= []).push(t);
  let total = 0;
  const data = days.map(d => total += sum(byDay[d] || [])), now = days.filter(d => d <= todayISO()).length - 1, top = Math.max(limit, total) * 1.12;
  if (chPlan && chPlan.canvas !== wrap.querySelector('canvas')) { chPlan.destroy(); chPlan = null; }
  const ink = cssVar('--evo-income'), paper = cssVar('--surface');
  const dataset = {label:L('Gastado', 'Spent'), data, borderColor:ink, backgroundColor:ink, borderWidth:2, borderCapStyle:'round', borderJoinStyle:'round', cubicInterpolationMode:'monotone', fill:false,
    segment:{borderDash:({p0DataIndex}) => p0DataIndex >= now ? [6,5] : undefined}, endDash:now < days.length - 1 ? [6,5] : [],
    pointRadius:days.map((_, i) => i === now ? 4 : 0), pointHitRadius:12, pointHoverRadius:5, pointBorderWidth:2, pointHoverBorderWidth:2, pointBorderColor:paper, pointHoverBorderColor:paper};
  // Bajo cero queda el sitio de las fechas (38 px).
  const y = {min:-top * 38 / Math.max(60, wrap.clientHeight - 38), max:top}, labels = days.map(d => fmtDateLong(d));
  const info = {days, byDay, now, limit};
  if (!wrap.querySelector('canvas')) wrap.innerHTML = '<canvas id="chPlan" tabindex="0"></canvas>';
  const canvas = wrap.querySelector('canvas'), signature = JSON.stringify([days[0], data, now, limit, ink, paper]);
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', L(`Gasto acumulado por día: ${fmt(data[Math.max(0, now)])} de ${fmt(limit)}. Usa las flechas para recorrer los días.`, `Spending to date: ${fmt(data[Math.max(0, now)])} of ${fmt(limit)}. Use the arrows to move through the days.`));
  if (chPlan) {
    if (chPlan.$signature === signature) return;
    chPlan.$cursor = null; chPlan.$plan = info; chPlan.$signature = signature;
    chPlan.data.labels = labels; Object.assign(chPlan.data.datasets[0], dataset); Object.assign(chPlan.options.scales.y, y);
    chPlan.update(chartMorph && !reduceMotion() ? undefined : 'none');
    return;
  }
  chPlan = new Chart(canvas, {type:'line', data:{labels, datasets:[dataset]}, plugins:[softEdges, insideMonths, planLimit, dayGuide],
    options:{maintainAspectRatio:false, animation:stagger(), interaction:{mode:'index', intersect:false}, layout:{autoPadding:false, padding:{top:7}},
      plugins:{softEdges:{fade:false, glow:true}, legend:{display:false}, tooltip:{displayColors:false, callbacks:{
        label:({chart, dataIndex:i, parsed}) => `${i > chart.$plan.now ? L('Con lo programado', 'With scheduled') : L('Gastado', 'Spent')}: ${fmt(parsed.y)}`,
        footer:([item]) => { const list = item && item.chart.$plan.byDay[item.chart.$plan.days[item.dataIndex]] || []; return list.slice(0, 3).map(t => { const c = categoryOfTx(t); return `${txNote(t, c) || c.name} · ${fmt(t.amount)}`; }).concat(list.length > 3 ? L(`y ${list.length - 3} más`, `and ${list.length - 3} more`) : []); }}}},
      scales:{x:{display:false, offset:true}, y:{...y, display:false}}}});
  chPlan.$plan = info; chPlan.$signature = signature;
  // Una fecha por semana; la primera y la última no se salen del gráfico.
  chPlan.$tick = i => { const d = chPlan.$plan.days[i]; return i % 7 ? '' : L(`${Number(d.slice(8))} ${monthAbbr(d)}`, `${monthAbbr(d)} ${Number(d.slice(8))}`); };
  chPlan.update('none');
}
// Límite del plan: guía a trazos con su importe dentro, como la escala de «Ingresos y gastos».
const planLimit = {id:'planLimit', afterDatasetsDraw(chart) {
  if (!chart.$plan) return;
  const {ctx, chartArea:{left, right}, scales:{y}} = chart, py = y.getPixelForValue(chart.$plan.limit), text = `${L('Presupuesto', 'Budget')} ${fmt(chart.$plan.limit)}`;
  ctx.save(); ctx.strokeStyle = cssVar('--muted'); ctx.globalAlpha = .7; ctx.setLineDash([2, 4]);
  ctx.beginPath(); ctx.moveTo(left, py); ctx.lineTo(right, py); ctx.stroke(); ctx.globalAlpha = 1;
  ctx.font = `500 12px ${cssVar('--font-body') || 'sans-serif'}`; ctx.textBaseline = 'middle';
  ctx.fillStyle = cssVar('--surface'); ctx.beginPath(); ctx.roundRect(left + 10, py - 10, ctx.measureText(text).width + 12, 20, 10); ctx.fill();
  ctx.fillStyle = cssVar('--muted'); ctx.fillText(text, left + 16, py); ctx.restore();
}};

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
// Una columna por semana (lunes a domingo) y un cuadro por día en cinco niveles de tinta. Caben tantas semanas como permite el ancho;
// al cambiar el ancho se recuentan los totales. Comparte tarjeta con Presupuesto (planView). Las rachas cuentan días seguidos con al menos un registro.
const ACT = {min:10, max:12, gap:3, label:28, weeks:53}; // 10 a 12 px (1.10.223: gráfico más bajo en Inicio); la rejilla llena el ancho exacto del gráfico.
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
  // Al cambiar el ancho caben otras semanas: se vuelve a dibujar sin animar.
  if (!card._ro) (card._ro = new ResizeObserver(() => { if (activeTab() === 'dashboard') renderActivity(false); })).observe(plot);
  const room = width - ACT.label + ACT.gap;
  const weeks = Math.max(4, Math.min(ACT.weeks, Math.floor(room / (ACT.min + ACT.gap))));
  // Los cuadros crecen hasta llenar el ancho: la rejilla termina justo en el borde derecho.
  const cell = Math.min(ACT.max, Math.floor((room / weeks - ACT.gap) * 100) / 100);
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
