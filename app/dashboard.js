// Presupuesto: dashboard.js — ver README.md del proyecto para responsabilidades y orden de carga.
/* ---------- Dashboard ---------- */
let chBars;
function deltaTxt(cur, prev, type, prevM){
  if (!prev && !cur) return '';
  if (!prev) return `<span class="delta muted">nuevo vs ${monthAbbr(prevM)}</span>`;
  // Tasa: diferencia en puntos; importes: variación sobre el valor absoluto anterior (el saldo puede ser negativo).
  const rate = type === 'rate', p = rate ? cur - prev : (cur - prev) / Math.abs(prev) * 100;
  if (Math.abs(p) < 1) return `<span class="delta muted">= ${monthAbbr(prevM)}</span>`;
  const up = p > 0, good = type === 'expense' ? !up : up;
  return `<span class="delta ${good ? 'pos' : 'neg'}">${up ? '↑' : '↓'} ${Math.abs(p).toFixed(0)}${rate ? ' pts' : '%'} vs ${monthAbbr(prevM)}</span>`;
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
 $('#kSavingsPreview').textContent='Sobre tus ingresos del mes';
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
  $('#kBalancePreview').innerHTML = deltaTxt(cash.total, cash.previous, 'balance', pm) || 'Al cierre del período';
  const prevRate = planSavings(pm).rate;
  $('#kSavingsPreview').innerHTML = sv.rate != null && prevRate != null ? deltaTxt(sv.rate, prevRate, 'rate', pm) : 'Sobre tus ingresos del mes';
  $('#topExp').innerHTML = recentMovementRows(txs);
  renderCharts(txs, previous);
  renderActivity(false);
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

// Gráfico mixto del presupuesto (adaptado del Mix chart de Motion Brew, sin React): gasto por categoría en barras apiladas.
// Semana: días; Mes: semanas del período; Año: meses. Las dos categorías con más gasto del período y «Otras».
const MIX_RANGES = [['week','Semana'],['month','Mes'],['year','Año']];
let mixRange = 'month', mixHidden = new Set(), mixBar = -1, mixSeg = -1, mixData = null, mixShown = 0;
const mixReal = (start, end) => state.transactions.filter(t => t.date >= start && t.date <= end && t.type === 'expense' && !isSavingTx(t) && !isPlanned(t));
const mixDay = new Intl.DateTimeFormat('es-PE',{weekday:'short',timeZone:'UTC'});
function mixBuckets(range, shift = 0) {
  const today = todayISO();
  if (range === 'year') {
    const year = Number(currentMonth.slice(0,4)) + shift;
    return Array.from({length:12}, (_, i) => { const m = `${year}-${String(i+1).padStart(2,'0')}`;
      return {label:monthShort(m).slice(0,3), title:monthLong(m), start:dateFor(m,1), end:dateFor(m,daysIn(m))}; });
  }
  const weeks = mobilePeriodWeeks(cycleView(), true);
  if (range === 'month') {
    if (!shift) return weeks.map(w => ({label:weekDate(w.end), title:`Semana al ${weekDate(w.end)}`, start:w.start, end:w.end}));
    const pm = shiftMonth(currentMonth, -1);
    return [cycleView() ? cyclePeriod(pm) : {start:dateFor(pm,1), end:dateFor(pm,daysIn(pm))}];
  }
  const last = weeks.at(-1).end < today ? weeks.at(-1).end : today, end = dateOffset(last, shift * 7);
  return Array.from({length:7}, (_, i) => { const day = dateOffset(end, i - 6), name = mixDay.format(new Date(day+'T00:00:00Z')).replace('.','');
    return {label:name[0].toUpperCase()+name.slice(1,3), title:`${name} ${weekDate(day)}`, start:day, end:day}; });
}
function mixSeries(range) {
  const buckets = mixBuckets(range), period = mixBuckets('month');
  const ranked = {};
  for (const t of mixReal(period[0].start, period.at(-1).end)) ranked[t.catId] = (ranked[t.catId] || 0) + Number(t.amount || 0);
  const top = Object.entries(ranked).sort((a,b) => b[1]-a[1]).slice(0,2).map(([id]) => id);
  const sources = [...top.map(id => ({id, name:getCat(id).name})), {id:'other', name:'Otras'}];
  const split = txs => sources.map(s => sum(txs.filter(t => s.id === 'other' ? !top.includes(t.catId) : t.catId === s.id)));
  const previous = mixBuckets(range, -1), today = todayISO();
  // El año en curso se compara con el mismo tramo del anterior, no con el año completo.
  const lastYear = (Number(today.slice(0,4)) - 1) + today.slice(4), until = range === 'year' && previous.at(-1).end > lastYear ? lastYear : previous.at(-1).end;
  return {range, sources, buckets:buckets.map(b => ({...b, values:split(mixReal(b.start, b.end))})),
    before:split(mixReal(previous[0].start, until))};
}
const mixNice = v => { if (v <= 0) return 1; const p = 10 ** Math.floor(Math.log10(v)), n = v / p; return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p; };
function mixScale() {
  const on = (_, j) => !mixHidden.has(j);
  const max = mixNice(Math.max(0, ...mixData.buckets.map(b => b.values.filter(on).reduce((a,v) => a+v, 0))));
  const total = mixData.buckets.reduce((a,b) => a + b.values.filter(on).reduce((x,v) => x+v, 0), 0);
  const before = mixData.before.filter(on).reduce((a,v) => a+v, 0);
  return {max, total, change: before > 0 ? Math.round((total - before) / before * 100) : null};
}
function mixCount(el, to) {
  const from = el._mixValue ?? 0;
  el._mixValue = to;
  cancelAnimationFrame(el._mixFrame);
  if (reduceMotion() || from === to) { el.textContent = fmt(to); return; }
  const start = performance.now();
  const step = now => { const k = Math.min(1, (now - start) / MOTION.number), e = 1 - (1 - k) ** 3;
    el.textContent = fmt(from + (to - from) * e); if (k < 1) el._mixFrame = requestAnimationFrame(step); };
  el._mixFrame = requestAnimationFrame(step);
}
// Cada cambio de escala o de categorías reescribe las alturas una vez; cada segmento viaja desde su caja anterior
// solo con transform (FLIP, 300 ms): antes se animaban height y margin 620 ms con rebote.
function mixApply(root) {
  const segs = [...root.querySelectorAll('.mix-seg')], flip = !reduceMotion() && root.isConnected && segs.some(seg => seg.offsetHeight);
  const old = flip ? segs.map(seg => seg.getBoundingClientRect()) : null;
  const {max, total, change} = mixScale();
  root.querySelectorAll('.mix-grid>div').forEach((line, i, all) => {
    const value = max * (all.length - 1 - i) / (all.length - 1);
    line.querySelector('span').textContent = compactS(value);
  });
  root.querySelectorAll('.mix-bar').forEach((bar, i) => {
    const values = mixData.buckets[i].values;
    bar.querySelectorAll('.mix-seg').forEach((seg, j) => { const off = mixHidden.has(j) || !values[j];
      seg.classList.toggle('off', off); seg.style.setProperty('--v', off ? 0 : values[j] / max); });
    const shown = values.reduce((a,v,j) => a + (mixHidden.has(j) ? 0 : v), 0);
    bar.setAttribute('aria-label', `${mixData.buckets[i].title}: ${fmt(shown)}`);
  });
  root.querySelectorAll('[data-mix-source]').forEach(key => key.setAttribute('aria-pressed', String(!mixHidden.has(Number(key.dataset.mixSource)))));
  mixCount(root.querySelector('.mix-total strong'), total);
  const chip = root.querySelector('.mix-chip');
  chip.hidden = change == null;
  if (change != null) { chip.dataset.dir = change > 0 ? 'up' : change < 0 ? 'down' : 'flat';
    chip.textContent = `${change > 0 ? '↑' : change < 0 ? '↓' : '='} ${Math.abs(change)}%`;
    chip.title = `Frente ${mixRange === 'week' ? 'a los 7 días anteriores' : mixRange === 'month' ? 'al período anterior' : 'al año anterior'}`; }
  mixFocus(root, mixBar, mixSeg);
  if (!flip) return;
  const zoom = Number(getComputedStyle(document.documentElement).zoom) || 1;
  segs.forEach((seg, k) => {
    const a = old[k], b = seg.getBoundingClientRect();
    if (!b.height || (Math.abs(a.top - b.top) < .5 && Math.abs(a.height - b.height) < .5)) return;
    seg.animate([{transform:`translateY(${(a.top - b.top) / zoom}px) scaleY(${a.height / b.height})`},{transform:'none'}], {duration:300, easing:'cubic-bezier(.23,1,.32,1)'});
  });
}
function mixFocus(root, bar, seg = -1) {
  const bars = [...root.querySelectorAll('.mix-bar')], tip = root.querySelector('.mix-tip');
  mixBar = Math.max(0, Math.min(bars.length - 1, bar));
  bars.forEach((b, i) => { b.classList.toggle('on', i === mixBar); b.tabIndex = i === mixBar ? 0 : -1; });
  const segs = [...bars[mixBar].querySelectorAll('.mix-seg')];
  mixSeg = segs[seg] && !segs[seg].classList.contains('off') ? seg : -1;
  segs.forEach((s, j) => s.classList.toggle('hot', j === mixSeg));
  bars[mixBar].classList.toggle('picking', mixSeg >= 0);
  tip.classList.toggle('show', mixSeg >= 0);
  if (mixSeg < 0) { tip.textContent = ''; return; }
  const plot = root.querySelector('.mix-plot').getBoundingClientRect(), box = segs[mixSeg].getBoundingClientRect();
  const value = mixData.buckets[mixBar].values[mixSeg];
  tip.innerHTML = `<span style="--c:var(--mix-${mixSeg})"></span>${esc(mixData.sources[mixSeg].name)} <b>${fmt(value)}</b>`;
  // El globo se queda dentro del gráfico aunque la barra esté en un borde.
  const half = tip.offsetWidth / 2, x = Math.max(half, Math.min(plot.width - half, box.left - plot.left + box.width / 2));
  tip.style.transform = `translate(${x - half}px, ${box.top - plot.top - tip.offsetHeight - 6}px)`;
}
function mixGrow(root) {
  // Al entrar a Presupuesto lo piden el dibujo y la transición: crece una sola vez.
  if (reduceMotion() || !root.isConnected || root.getAnimations({subtree:true}).some(a => a.playState === 'running')) return;
  root.querySelectorAll('.mix-grid>div').forEach((line, i) => line.animate([{transform:'scaleX(0)'},{transform:'scaleX(1)'}], {duration:MOTION.data, delay:i * 40, easing:MOTION.ease, fill:'backwards'}));
  // Cada barra crece desde la base con transform (300 ms, 40 ms entre barras y 200 ms como máximo).
  root.querySelectorAll('.mix-stack').forEach((stack, i) =>
    stack.animate([{transform:'scaleY(0)'},{transform:'none'}], {duration:300, delay:Math.min(i * 40, 200), easing:'cubic-bezier(.23,1,.32,1)', fill:'backwards'}));
}
function mixPill(root, animate) {
  const pill = root.querySelector('.mix-pill'), button = root.querySelector('.mix-switch [aria-pressed=true]');
  if (!button) return;
  pill.style.transition = animate && !reduceMotion() ? '' : 'none';
  pill.style.width = button.offsetWidth + 'px';
  pill.style.transform = `translateX(${button.offsetLeft - 3}px)`;
}
function renderMixChart(meter, footer) {
  mixData = mixSeries(mixRange);
  const today = todayISO(), current = mixData.buckets.findLastIndex(b => b.start <= today && b.values.some(Boolean));
  mixBar = current < 0 ? mixData.buckets.length - 1 : current; mixSeg = -1;
  meter.innerHTML = `<div class="mix" style="--mix-n:${mixData.buckets.length}">
    <div class="mix-top">
      <div class="mix-total"><strong></strong><span class="mix-chip" hidden></span></div>
      <div class="mix-switch" role="group" aria-label="Rango del gráfico"><span class="mix-pill" aria-hidden="true"></span>${MIX_RANGES.map(([id,label]) => `<button type="button" data-mix-range="${id}" aria-pressed="${id === mixRange}">${label}</button>`).join('')}</div>
    </div>
    <div class="mix-legend" role="group" aria-label="Categorías del gráfico">${mixData.sources.map((s,j) => `<button type="button" data-mix-source="${j}" aria-pressed="true" style="--c:var(--mix-${j})">${esc(s.name)}</button>`).join('')}</div>
    <div class="mix-plot">
      <div class="mix-grid" aria-hidden="true">${Array.from({length:5}, () => '<div><span></span></div>').join('')}</div>
      <div class="mix-bars" role="toolbar" aria-label="Gasto por ${mixRange === 'week' ? 'día' : mixRange === 'month' ? 'semana' : 'mes'}. Flechas izquierda y derecha cambian de barra; arriba y abajo, de categoría.">
        ${mixData.buckets.map(b => `<button type="button" class="mix-bar"><span class="mix-stack">${mixData.sources.map((_,j) => `<span class="mix-seg" style="--c:var(--mix-${j})"></span>`).join('')}</span><span class="mix-x">${esc(b.label)}</span></button>`).join('')}
      </div>
      <div class="mix-tip" role="status" aria-live="polite"></div>
    </div>
    ${footer}
  </div>`;
  const root = meter.querySelector('.mix');
  mixApply(root);
  mixPill(root, false);
  if (activeTab() === 'budget') requestAnimationFrame(() => mixGrow(root));
}
let dashboardPlan = {budget:0, expense:0, txs:[]};
function renderDashboardPlan(budget, expense, txs) {
  const meter = $('#dashboardPlanMeter');
  const key = JSON.stringify([activeProfile, currentMonth, cycleView() ? cycleDay() : null, budget, expense, mixRange, txs.length, state.transactions.length]);
  if (meter._content === key) return;
  meter._content = key;
  dashboardPlan = {budget, expense, txs};
  if (!budget && !expense) {
    meter.innerHTML = emptyBox('chart-column','Aún no hay gastos en este período.','expense','Registrar gasto');
    return;
  }
  const percent = budget > 0 ? Math.round(expense / budget * 100) : 0, over = budgetStatus(expense, budget) === 'over';
  const footer = budget > 0 ? `<div class="mix-foot"><span role="meter" aria-label="Presupuesto usado" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.min(100,percent)}" aria-valuetext="${percent}% usado"><b>${percent}%</b> del plan usado</span><span>${over ? 'Exceso' : 'Disponible'} <b class="${over ? 'neg' : ''}">${fmt(Math.abs(budget - expense))}</b></span><span>Plan <b>${fmt(budget)}</b></span></div>` : '';
  renderMixChart(meter, footer);
}
const mixRoot = () => $('#dashboardPlanMeter .mix');
$('#dashboardPlanMeter').addEventListener('click', event => {
  const root = mixRoot(), range = event.target.closest('[data-mix-range]'), source = event.target.closest('[data-mix-source]'), bar = event.target.closest('.mix-bar');
  if (!root) return;
  if (range && range.dataset.mixRange !== mixRange) {
    mixRange = range.dataset.mixRange;
    root.querySelectorAll('[data-mix-range]').forEach(b => b.setAttribute('aria-pressed', String(b === range)));
    mixPill(root, true);
    $('#dashboardPlanMeter')._content = '';
    // La píldora termina de deslizarse antes de que crezcan las barras nuevas.
    setTimeout(() => { const {budget, expense, txs} = dashboardPlan; renderDashboardPlan(budget, expense, txs); $('#dashboardPlanMeter [data-mix-range][aria-pressed=true]')?.focus({preventScroll:true}); }, reduceMotion() ? 0 : MOTION.fast);
  } else if (source) {
    const j = Number(source.dataset.mixSource);
    if (mixHidden.has(j)) mixHidden.delete(j);
    else if (mixHidden.size < mixData.sources.length - 1) mixHidden.add(j);
    mixApply(root);
  } else if (bar) mixFocus(root, [...root.querySelectorAll('.mix-bar')].indexOf(bar), mixSeg);
});
$('#dashboardPlanMeter').addEventListener('pointermove', event => {
  const root = mixRoot(), bar = event.target.closest('.mix-bar');
  if (!root || !bar) return;
  const seg = event.target.closest('.mix-seg');
  const i = [...root.querySelectorAll('.mix-bar')].indexOf(bar), j = seg ? [...bar.querySelectorAll('.mix-seg')].indexOf(seg) : -1;
  if (i !== mixBar || j !== mixSeg) mixFocus(root, i, j);
});
$('#dashboardPlanMeter').addEventListener('pointerleave', () => { const root = mixRoot(); if (root && mixSeg >= 0) mixFocus(root, mixBar, -1); });
$('#dashboardPlanMeter').addEventListener('keydown', event => {
  const root = mixRoot();
  if (!root || !event.target.closest('.mix-bar')) return;
  const bars = root.querySelectorAll('.mix-bar'), visible = mixData.sources.map((_, j) => j).filter(j => !mixHidden.has(j) && mixData.buckets[mixBar].values[j]);
  let bar = mixBar, seg = mixSeg;
  if (event.key === 'ArrowLeft') bar--; else if (event.key === 'ArrowRight') bar++;
  else if (event.key === 'Home') bar = 0; else if (event.key === 'End') bar = bars.length - 1;
  else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
    if (!visible.length) return;
    const at = visible.indexOf(seg), next = event.key === 'ArrowUp' ? (at < 0 ? 0 : Math.min(visible.length - 1, at + 1)) : (at <= 0 ? 0 : at - 1);
    seg = visible[next];
  } else if (event.key === 'Escape') seg = -1;
  else return;
  event.preventDefault();
  if (bar !== mixBar) seg = -1;
  mixFocus(root, bar, seg);
  root.querySelectorAll('.mix-bar')[mixBar].focus({preventScroll:true});
});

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
      if (opts?.glow) glowLine(ctx, borderColor);
      for (const [point,edge] of [[meta.data[0],left],[meta.data.at(-1),right]]) {
        if (!point || point.skip) continue;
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
    // Los datos ocupan del 6% al 94%: la línea sigue plana hasta cada borde y el punto final queda antes del extremo, como en móvil.
    // La curva usa la franja 10–38 de 64: el relleno cae largo hasta el pie de la tarjeta.
    points.push({i:index, x:12 + index * 176 / (data.length - 1), y:high === low ? 24 : 38 - (value - low) * 28 / (high - low)});
  });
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
  trend.innerHTML = `<svg viewBox="0 0 200 64" preserveAspectRatio="none" shape-rendering="geometricPrecision" role="img" aria-label="${esc(values)}" style="color:var(--${role}-chart)"><title>${esc(values)}</title><defs><linearGradient id="fade-${id}" x2="0" y2="1">${TREND_WASH.map(([at,alpha]) => `<stop offset="${at}" style="stop-color:currentColor;stop-opacity:${alpha}"/>`).join('')}</linearGradient></defs>${paths.join('')}</svg>`;
  if (activeTab() === 'dashboard') revealTrend(trend.firstChild);
}
// Las tendencias se dibujan de izquierda a derecha, en el sentido del tiempo.
function revealTrend(plot) {
  return motionAnimate(plot, [{opacity:.5,clipPath:'inset(0 100% 0 0)'}, {opacity:1,clipPath:'inset(0)'}], 'data');
}

function renderCharts(txs,previous){
  renderCharts.last = [txs, previous];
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
  const wrap = $('#barsWrap');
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
  const colors = ['--evo-income','--evo-expense'].map(cssVar);
  const datasets = values.map((v,i)=>({
    ...v, borderColor:colors[i], backgroundColor:colors[i], borderWidth:2, borderCapStyle:'round', borderJoinStyle:'round',
    cubicInterpolationMode:'monotone', spanGaps:false, borderDash:[],
    pointRadius:ctx => ctx.dataIndex === months.length-1 || (v.data[ctx.dataIndex-1] == null && v.data[ctx.dataIndex+1] == null) ? 4 : 0,
    pointHitRadius:12, pointHoverRadius:5, pointBorderWidth:2, pointHoverBorderWidth:2, pointBorderColor:cssVar('--bg'), pointHoverBorderColor:cssVar('--bg'),
    // El área la dibuja softEdges: lo rojo es lo gastado y lo verde, lo que queda encima.
    fill:false
  }));
  const view = evoViewNow(), bars = view === 'bar';
  // En barras: columnas redondeadas, sin áreas ni bordes; los colores y la guía del período son los mismos.
  if (bars) datasets.forEach(d => Object.assign(d, {borderWidth:0, borderRadius:6, borderSkipped:'start', maxBarThickness:28, barPercentage:.72, categoryPercentage:.62}));
  // En líneas, como las curvas de las cifras: los datos ocupan la franja alta y el relleno cae hasta el pie de la cápsula.
  const shown = income.concat(expense).filter(Number.isFinite), low = Math.min(...shown), high = Math.max(...shown), span = (high - low) || Math.abs(high) || 1;
  const yRange = bars ? {min:undefined, max:undefined, beginAtZero:true} : {min:low - span * .8, max:high + span * .12, beginAtZero:false};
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
      chBars.options.scales.x.ticks.color=cssVar('--muted');
      Object.assign(chBars.options.scales.y, yRange);
      chBars.$tick = monthTick;
      chBars.update(chartMorph && !reduceMotion() ? undefined : 'none');
      chBars.$signature = signature;
    }
    return;
  }
  chBars?.destroy();
  chBars = new Chart(canvas, {
    plugins:[...(bars ? [] : [softEdges, insideMonths, insideScale]),{id:'periodGuide',beforeDatasetsDraw(chart){
      const hit = chart.tooltip?.getActiveElements()[0];
      if (!hit) return;
      const x = chart.scales.x.getPixelForValue(hit.index), {ctx,chartArea} = chart;
      ctx.save(); ctx.globalAlpha=.5*chart.tooltip.opacity; ctx.strokeStyle=cssVar('--muted'); ctx.setLineDash([2,3]);
      ctx.beginPath(); ctx.moveTo(x,chartArea.top); ctx.lineTo(x,chartArea.bottom); ctx.stroke(); ctx.restore();
    }}],
    type:view, data:{labels,datasets},
    options:{maintainAspectRatio:false, animation:stagger(), interaction:{mode:'index',intersect:false},
      // Sin eje ni relleno automático en líneas: el área llega a los dos bordes de la cápsula.
      layout:{autoPadding:bars,padding:{top:7}},
      // Como las tendencias de las cifras: trazo con halo y líneas de borde a borde, sin difuminar los extremos.
      plugins:{...(bars ? {} : {softEdges:{fade:false,glow:true}}),legend:{display:false},tooltip:{filter:item=>item.raw!=null,callbacks:{title,label:ctx=>` ${ctx.dataset.label}: ${fmt(ctx.parsed.y)}`,
        footer:items=>items.length===2?`Diferencia: ${fmt(items[0].parsed.y-items[1].parsed.y)}`:''}}},
      scales:{
        x:{display:bars,offset:true,grid:{display:false},border:{display:false},ticks:{color:cssVar('--muted'),maxRotation:0,callback:monthTick,font:{size:12}}},
        y:{...yRange,display:bars,grid:bars ? chartGrid('--bg') : {display:false},border:{display:false},ticks:{display:false,callback:compactS,maxTicksLimit:5}}
      }}
  });
  chBars.$signature = signature;
  chBars.$tick = monthTick;
}
// En líneas los meses van dentro del gráfico, sobre el relleno, como en las curvas de las cifras sin eje propio.
const insideMonths = {id:'insideMonths', afterDatasetsDraw(chart) {
  const {ctx, chartArea:{bottom}, scales:{x}} = chart, tick = chart.$tick;
  if (!tick) return;
  ctx.save(); ctx.fillStyle = cssVar('--muted'); ctx.font = `500 12px ${cssVar('--font-body') || 'sans-serif'}`; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
  chart.data.labels.forEach((_, i) => ctx.fillText(tick(i), x.getPixelForValue(i), bottom - 14));
  ctx.restore();
}};
// Sin eje propio, la escala va dentro: hasta tres montos redondos con línea tenue. El eje y empieza bajo cero para que
// las curvas floten, así que sus marcas no sirven; los pasos salen del máximo (1, 2, 2.5 o 5 por potencia de 10).
const scaleSteps = chart => {
  const {chartArea:{top}, scales:{y}} = chart, raw = y.max / 3;
  if (!(raw > 0)) return [];
  const mag = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 2.5, 5, 10].map(m => m * mag).find(s => s >= raw), out = [];
  for (let v = step; v < y.max; v += step) { const py = y.getPixelForValue(v); if (py > top + 16) out.push([v, py]); }
  return out;
};
const insideScale = {id:'insideScale',
  beforeDatasetsDraw(chart) {
    const {ctx, chartArea:{left, right}} = chart;
    ctx.save(); ctx.strokeStyle = cssVar('--border'); ctx.setLineDash([2, 4]);
    scaleSteps(chart).forEach(([, py]) => { ctx.beginPath(); ctx.moveTo(left, py); ctx.lineTo(right, py); ctx.stroke(); });
    ctx.restore();
  },
  afterDatasetsDraw(chart) {
    const {ctx, chartArea:{left}} = chart;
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
  const group = $('.evo-view'); if (!group) return;
  group.dataset.view = evoView;
  group.querySelectorAll('[data-evo-view]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.evoView === evoView)));
}
$('.evo-view')?.addEventListener('click', async event => {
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


/* ---------- Actividad: registros por día (adaptado del Activity grid de Motion Brew, sin React) ---------- */
// Una columna por semana (lunes a domingo) y un cuadro por día en cinco niveles de tinta. Caben tantas semanas como permite el ancho;
// al cambiar el ancho se recuentan los totales. Las rachas cuentan días seguidos con al menos un registro.
const ACT = {min:14, max:20, gap:3, label:28, weeks:53}; // 14 px como mínimo; la rejilla llena el ancho exacto del gráfico.
const actOffset = (iso, n) => BudgetFinance.dateOffset(iso, n);
const actShort = iso => fmtDateLong(iso).replace(/\s+\d{4}$/, '');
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
const ACT_MONTHS = ['Ene','Feb','Mar','Abr','May','Jun','Jul','Ago','Sep','Oct','Nov','Dic'];
function renderActivity(animate){
  const card = $('#activityCard');
  if (!card || mobileLayout.matches) return;
  const plot = card.querySelector('.act-plot'), width = plot.clientWidth;
  if (!width) return;
  // Al cambiar el ancho caben otras semanas: se vuelve a dibujar sin animar.
  if (!card._ro) (card._ro = new ResizeObserver(() => { if (activeTab() === 'dashboard' && !document.getElementById('desktopSidebar')?._sliding) renderActivity(false); })).observe(plot); // al plegar la barra se redibuja al terminar (desktop.js)
  const room = width - ACT.label + ACT.gap;
  const weeks = Math.max(4, Math.min(ACT.weeks, Math.floor(room / (ACT.min + ACT.gap))));
  // Los cuadros crecen hasta llenar el ancho: la rejilla termina justo en el borde derecho.
  const cell = Math.min(ACT.max, Math.floor((room / weeks - ACT.gap) * 100) / 100);
  const end = activityEnd(), counts = activityCounts();
  const endDow = (new Date(end + 'T00:00:00').getDay() + 6) % 7, first = actOffset(end, -endDow - (weeks - 1) * 7);
  const key = JSON.stringify([weeks, cell, end, activeProfile, state.transactions.length, state.transactions.at(-1)?.date]);
  if (card._key === key && !animate) return;
  const fresh = card._key !== key, initial = !card._key;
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
  card.querySelector('.act-range').textContent = `Últimas ${weeks} semanas`;
  const chip = card.querySelector('.act-chip');
  chip.hidden = change == null;
  if (change != null) { chip.dataset.dir = change > 0 ? 'up' : change < 0 ? 'down' : 'flat'; chip.textContent = `${change > 0 ? '↑' : change < 0 ? '↓' : '='} ${Math.abs(change)}%`; chip.title = `Frente a las ${weeks} semanas anteriores`; }
  plot.innerHTML = `<div class="act-months" aria-hidden="true">${months.join('')}</div><div class="act-days" aria-hidden="true"><span style="grid-row:1">Lun</span><span style="grid-row:3">Mié</span><span style="grid-row:5">Vie</span></div>
    <div class="act-grid" tabindex="0" role="group" aria-label="Registros por día, ${weeks} semanas hasta el ${fmtDateLong(end)}. Usa las flechas para recorrer los días." aria-describedby="activityReading">${cells.join('')}</div><div class="act-tip" aria-hidden="true"></div>`;
  const days = n => n === 1 ? 'día' : 'días', roll = (el, n) => rollDigits(el, String(n), fresh && el._rollText !== undefined && !reduceMotion() ? MOTION.number : 0);
  roll(card.querySelector('[data-act=total]'), stats.total);
  card.querySelector('.act-unit').textContent = stats.total === 1 ? 'registro' : 'registros';
  const tiles = card.querySelectorAll('.act-tile');
  roll(tiles[0].querySelector('.act-n'), stats.total);
  tiles[0].querySelector('small').textContent = `En ${weeks} semanas`;
  roll(tiles[1].querySelector('.act-n'), stats.best);
  tiles[1].querySelector('.act-u').textContent = days(stats.best);
  tiles[1].querySelector('small').textContent = stats.best ? (stats.best === 1 ? actShort(stats.bestFrom) : `${actShort(stats.bestFrom)} al ${actShort(stats.bestTo)}`) : 'Sin registros';
  roll(tiles[2].querySelector('.act-n'), stats.current);
  tiles[2].querySelector('.act-u').textContent = days(stats.current);
  tiles[2].querySelector('small').textContent = stats.current ? `Desde el ${actShort(stats.currentFrom)}` : 'Sin racha activa';
  if ((animate || initial) && activeTab() === 'dashboard') requestAnimationFrame(() => revealActivity(card));
}
// Ola diagonal: cada cuadro entra con resorte según su columna y fila; las cifras aparecen con un fundido (en teléfono, giran).
function revealActivity(card){
  if (reduceMotion() || !card.isConnected || card.classList.contains('act-in')) return;
  void card.offsetWidth; card.classList.add('act-in');
  const values = card.querySelectorAll('[data-act=total],.act-n');
  if (mobileLayout.matches) values.forEach(spinValue); else fadeValues(values);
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
