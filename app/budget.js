// Presupuesto: budget.js — ver README.md del proyecto para responsabilidades y orden de carga.
/* ---------- Presupuesto ---------- */
// Lo que pide atención va primero: excedidas y luego cerca del límite; el resto conserva su orden.
// Mientras se edita un importe el orden no cambia, para que la fila no salte bajo el cursor.
let budgetOrderKept = {key:'', ids:[]};
function budgetInOrder(rows){
  const key = [activeProfile, currentMonth, cycleView()].join('|'), kept = budgetOrderKept;
  if (kept.key === key && ($('#tab-budget').contains(document.activeElement) || mobileBudgetDraft))
    return rows.map(r => [(kept.ids.indexOf(r.c.id) + 1) || 1e6, r]).sort((a,b) => a[0] - b[0]).map(x => x[1]);
  const rank = r => r.saving ? 2 : ({over:0, near:1})[budgetStatus(r.real, r.budget)] ?? 2;
  const sorted = rows.slice().sort((a,b) => rank(a) - rank(b) || (rank(a) < 2 ? b.real / (b.budget || 1) - a.real / (a.budget || 1) : 0));
  budgetOrderKept = {key, ids:sorted.map(r => r.c.id)};
  return sorted;
}
function budgetTable(type){
  const m = currentMonth, isE = type === 'expense', rows = isE ? budgetInOrder(budgetRows(m,type)) : budgetRows(m,type);
  // Sin plan, se ofrece lo registrado el período anterior.
  const before = new Map(budgetRows(shiftMonth(m,-1),type).map(r => [r.c.id, r.real]));
  let tb = 0, tr = 0;
  const row = ({c,budget:b,real:r,planned,saving:sav}) => {
    if (!sav){ tb += b; tr += r; }
    const archived=isArch(c,cycleView()?cyclePeriod(m).start.slice(0,7):m);
    const diff = isE && !sav ? b - r : r - b, raw = b > 0 ? r / b * 100 : 0, pct = Math.min(raw, 100);
    const status=budgetStatus(r,b),alert=isE&&!sav?(status==='over'?'over':status==='near'?'warn':status==='complete'?'complete':''):'';
    const caption = isE ? budgetCaption(r,b,sav) : '';
    const largeAmounts = Math.max(Math.abs(b), Math.abs(r)) >= 100000;
    const incomeLabel = !b ? (r ? 'No previsto' : 'Sin definir') : diff > .005 ? 'Adicional' : diff < -.005 ? 'Por recibir' : 'Completo';
    const incomeDiff = diff > .005 ? `<b class="pos">+ ${fmt(diff)}</b>` : diff < -.005 ? `<span class="muted">− ${fmt(-diff)}</span>` : `<span class="muted">${fmt(0)}</span>`;
    return `<tr class="${alert}${largeAmounts ? ' large-amounts' : ''}" style="--budget-plan-ch:${amountCh(amountPlan(b))}">
      <td>${c.id ? `<button type="button" class="catcell" data-go-cat="${esc(c.id)}" title="Ver movimientos de ${esc(c.name)}">` : '<div class="catcell">'}<span class="ico" aria-hidden="true" style="background:${soft(c.color)}">${iconHTML(c.icon,c.color)}</span><span class="cname">${esc(c.name)}</span>${c.id ? '</button>' : '</div>'}</td>
      <td class="num" data-mobile-label="${isE?'Presupuesto':'Esperado'}">${!c.id || archived ? '—' : (cycleView() || payActive(c, m)) ? `<label class="budget-plan-field"><span class="budget-currency" aria-hidden="true">S/</span><input type="text" inputmode="decimal" autocomplete="off" class="budget-input" data-bud="${esc(c.id)}" aria-label="${isE?'Presupuesto':'Ingreso esperado'} de ${esc(c.name)}" value="${amountPlan(b)}" placeholder="0.00"></label>${!b && before.get(c.id) > .005 ? `<button type="button" class="use-prev" data-use-prev="${esc(c.id)}" data-amount="${Number(before.get(c.id)).toFixed(2)}" title="${cycleView() ? 'Lo registrado en el ciclo anterior' : `Lo registrado en ${monthLong(shiftMonth(m,-1))}`}">Usar ${fmt(before.get(c.id))}</button>` : ''}` : `<span class="off-month" title="Según su día de cobro no llega en ${monthLong(m).split(' ')[0].toLowerCase()}">${ic('calendar-x')}${payLabel(c.pay)}</span>`}</td>
      <td class="num${r ? '' : ' muted'}" data-mobile-label="Real"><span class="budget-real">${fmt(r)}</span>${planned ? `<div class="plan-line">+ ${fmt(planned)} prog.</div>` : ''}</td>
      <td class="num" data-mobile-label="${isE?(sav?(diff>=0?'Ahorro adicional':'Por ahorrar'):'Disponible'):incomeLabel}">${!b && !r ? '<span class="muted">—</span>' : isE ? (sav ? (diff >= 0 ? `<b class="sv">${diff > .005 ? '+ ' : ''}${fmt(diff)}</b>` : `<span class="muted">${fmt(-diff)}</span>`) : `<b class="${diff < -.005 ? 'neg' : diff > .005 ? '' : 'muted'}">${fmt(diff)}</b>${b > 0 && diff >= 0 && diff - planned < -.005 ? `<div class="plan-line neg" title="Con lo programado (${fmt(planned)}) te pasarías del presupuesto">→ ${fmt(diff - planned)}</div>` : ''}`) : `${incomeDiff}${!b && r ? '<small class="income-unplanned">No previsto</small>' : ''}`}${caption ? `<small class="bud-state">${caption}</small>` : ''}</td>
      <td class="av"><span class="av-pct ${alert}">${b > 0 ? pctTxt(raw) : '—'}</span><span class="budget-row-progress" aria-hidden="true"><i style="width:${pct}%;background:${barFill(null,sav?'saving':isE?alert:'income')}"></i></span></td>
    </tr>`;
  };
  const body = rows.filter(r=>!r.saving).map(row).join('');
  const saveCats = rows.filter(r=>r.saving);
  const saveBody = saveCats.length ? `<tbody class="bud-save-group"><tr class="bud-group-head"><th colspan="5" scope="rowgroup">Ahorro · no cuenta como gasto</th></tr>${saveCats.map(row).join('')}</tbody>` : '';
  const td = isE ? tb - tr : tr - tb;
  // Gastos: la cabecera de PC ya reúne plan, gasto, disponible y porcentaje (esta tabla solo se pinta en PC).
  const total = isE ? '' : `<tbody class="bud-total"><tr><td>Total</td><td class="num">${fmt(tb)}</td><td class="num">${fmt(tr)}</td><td class="num ${td > .005 ? 'pos' : 'muted'}">${td > .005 ? '+ ' : td < -.005 ? '− ' : ''}${fmt(Math.abs(td))}</td><td class="av"><span class="av-pct">${tb ? pctTxt(tr / tb * 100) : '—'}</span></td></tr></tbody>`;
  const wideValues = [tb,tr,td,...rows.map(r=>r.budget),...rows.map(r=>r.real)].some(v=>Math.abs(v)>=100000);
  const mobileTotal = isE ? '' : `<div class="budget-mobile-total" aria-label="Totales de ingresos"><strong>Total de ingresos</strong><div><span>Esperado</span><b data-budget-total="plan">${fmt(tb)}</b></div><div><span>Real</span><b data-budget-total="real">${fmt(tr)}</b></div><div><span>${tb<=0?(tr>0?'No previsto':'Sin definir'):td>.005?'Adicional':td<-.005?'Por recibir':'Completo'}</span><b data-budget-total="remaining" class="${td>0?'pos':'muted'}">${td>.005?'+ ':''}${fmt(Math.abs(td))}</b></div><div><span>Avance</span><b>${tb ? pctTxt(tr / tb * 100) : '—'}</b></div></div>`;
  return mobileTotal + `<table class="bud-table${wideValues?' wide-values':''}">
    <thead><tr><th>Categoría</th><th class="num c-plan">${isE ? 'Presupuesto' : 'Esperado'}</th><th class="num c-real">${isE ? 'Gastado' : 'Real'}</th><th class="num c-diff">${isE ? 'Disponible' : 'Variación'}</th><th class="num c-av">Avance</th></tr></thead>
    <tbody>${body}</tbody>${total}${saveBody}</table>`;
}
// Los ajustes de la meta van plegados bajo «Ajustar meta»; se conserva si estaba abierto al volver a pintar.
function renderSaveCard(){
  const prev = $('#budSave .sv-adjust'), wasOpen = prev ? (prev._disclosure?.open ?? prev.open) : false;
  drawSaveCard();
  const form = $('#budSave .sv-form');
  if (!form) return;
  const fold = document.createElement('details');
  fold.className = 'sv-adjust'; fold.open = wasOpen; fold.innerHTML = '<summary>Ajustar meta</summary>';
  form.before(fold); fold.append(form);
}
function drawSaveCard(){
  if(cycleView())return renderCycleSaveCard();
  const m = currentMonth, sv = savingsOf(m), own = (state.settings.savePctM || {})[m] != null, mode = saveMode();
  const mes = monthLong(m).split(' ')[0].toLowerCase();
  let status = '';
  if (sv.pct){
    const miss = Math.max(0, sv.target - sv.saved), w = sv.target ? Math.max(0,Math.min(100, sv.saved / sv.target * 100)) : 0, done = sv.target > 0 && sv.saved >= sv.target-.005;
    let tip;
    if (!sv.inc) tip = sv.base ? `Aún no registras ingresos en ${mes}; la meta se calcula sobre lo que esperas recibir.` : 'Registra tus ingresos o define cuánto esperas recibir para calcular la meta.';
    else if (done) tip = sv.saved - sv.target > .005 ? `${m < thisMonth() ? 'Ahorraste' : 'Llevas'} ${fmt(sv.saved - sv.target)} más de lo previsto.` : 'Justo lo previsto.';
    else if (m < thisMonth()) tip = mode === 'set' ? (sv.free >= miss ? `Faltaron ${fmt(miss)}. Te sobraron ${fmt(sv.free)} que no separaste como ahorro.` : `Faltaron ${fmt(miss)}; solo sobraron ${fmt(Math.max(0, sv.free))}.`)
      : `Faltaron ${fmt(miss)}: los gastos superaron lo que permitía la meta.`;
    else if (mode === 'set') tip = sv.free >= miss ? `Faltan ${fmt(miss)}. Tienes ${fmt(sv.free)} disponibles: sepáralos en tu categoría de ahorro o en una meta.` : `Faltan ${fmt(miss)} y solo te quedan ${fmt(Math.max(0, sv.free))} disponibles.`;
    else { const room = sv.inc - sv.target - sv.cons; tip = room >= 0 ? `Vas bien: puedes gastar hasta ${fmt(room)} más este mes y cumplir la meta.` : `Para cumplirla tendrías que gastar ${fmt(-room)} menos.`; }
    // Primero la cifra: lo ahorrado contra la meta, una barra del color del ahorro y una sola línea de lectura.
    status = `<div class="sv-prog${done ? ' done' : ''}"><div class="sv-amt"><b>${fmt(sv.saved)}</b><span class="muted">de ${fmt(sv.target)}</span>${done ? '<span class="sv-badge">Cumplida</span>' : ''}</div>
      <div class="bar"><span style="width:${w}%"></span></div>
      <div class="sv-tip">${tip}${sv.rate != null ? ` ${m < thisMonth() ? 'Tu ahorro fue' : 'Ahorras'} el ${sv.rate.toFixed(1)}% de tus ingresos.` : ''}</div></div>`;
  } else status = '<div class="sv-tip">Escribe qué porcentaje de tus ingresos quieres ahorrar y te diremos si vas bien.</div>';
  $('#budSave').innerHTML = `<h2 class="section-title">Meta de ahorro</h2>
    ${status}
    <div class="sv-form">
      <span class="sv-l">Meta</span>
      <div class="sv-c"><span class="sv-in"><input type="number" id="svPct" aria-label="Meta de ahorro (%)" min="0" max="100" step="1" inputmode="numeric" value="${sv.pct || ''}" placeholder="20"><i>%</i></span><span class="sv-hint">de tus ingresos</span></div>
      <span class="sv-l">Aplica a</span>
      <label class="check sv-c"><input type="checkbox" id="svAll" ${own ? '' : 'checked'}><span>Este mes y los siguientes${own ? ` <span class="muted">· ahora solo ${mes}</span>` : ''}</span></label>
      <span class="sv-l">Cuenta como ahorro</span>
      <div class="sv-c sv-seg"><div class="seg"><button type="button" data-svmode="set" class="${mode === 'set' ? 'active' : ''}">Lo que separo</button><button type="button" data-svmode="left" class="${mode === 'left' ? 'active' : ''}">Lo que sobra</button></div>
        <span class="sv-hint">${mode === 'set' ? 'Gastos en tu categoría de ahorro y aportes a metas.' : 'Ingresos menos gastos; lo que separas también cuenta.'}</span></div>
    </div>`;
}
document.addEventListener('change', e => {
  if (e.target.id === 'svPct' || e.target.id === 'svAll'){
    const v = Math.min(100, Math.max(0, Number($('#svPct').value) || 0)), all = $('#svAll').checked, m = cycleView()?cycleBudgetKey(currentMonth):currentMonth;
    if (!saveChange(() => {
      const own = {...state.settings.savePctM}, before = Number(state.settings.savePct) || 0;
      if (all){
        // La meta general rige desde el período a la vista; los anteriores conservan la que tenían.
        if (v !== before){
          for (const p of periodsBefore(currentMonth, false)) own[p] ??= before;
          if (cycleEnabled()) for (const p of periodsBefore(currentMonth, true)) own[cycleBudgetKey(p)] ??= before;
        }
        state.settings.savePct = v; delete own[m];
      } else own[m] = v;
      state.settings.savePctM = own;
    })) return renderSaveCard();
    dirty.add('analysis'); dirty.add('both'); if (e.target.id === 'svPct') playSound('edit');
    keepFocus(() => { renderSaveCard(); renderDashboard(); }); toast(v ? `Meta de ahorro: ${v}%${all ? '' : cycleView() ? ' en este ciclo' : ' en ' + monthLong(m)}` : 'Meta de ahorro quitada');
  }
});
document.addEventListener('click', e => {
  const b = e.target.closest('[data-svmode]'); if (!b) return;
  if (!saveChange(() => { state.settings.saveMode = b.dataset.svmode; })) return;
  dirty.add('analysis'); dirty.add('both');
  renderSaveCard(); renderDashboard(); if (activeTab() === 'analysis') renderView('analysis');
});
// Con importes de seis cifras las tablas pasan a una distribución más ancha.
const markWideBudget = () => $('#tab-budget').classList.toggle('has-wide', !!$('#tab-budget .wide-values'));
function renderBudget(){
  ensureCyclePlan(currentMonth);renderPeriodControls();
  renderSaveCard();
  $('#budIncome').innerHTML = budgetTable('income');
  markWideBudget();
  if (mobileLayout.matches){renderMobileBudget();return;}
  const budget = planSpendTotal(currentMonth), expense = spendSum(planTx(currentMonth)), remaining = budget - expense;
  const overview = $('#budgetOverview'), previousFill = visiblePlanFill(overview);
  // Una cifra manda: lo que queda. Plan y gasto la acompañan en pequeño, junto al avance.
  overview.innerHTML = `<div class="bo-main"><span>${remaining < 0 && budget ? 'Exceso' : 'Disponible'}</span><b class="${remaining < 0 && budget ? 'neg' : ''}">${budget ? fmt(Math.abs(remaining)) : '—'}</b></div>
    <div class="budget-use"${budget ? '' : ' hidden'}><span>Presupuesto usado</span><strong>${budget ? pctTxt(expense / budget * 100) : '—'}</strong>${budgetMeter(budget,expense)}</div>
    <p class="bo-facts"><span>Gastado <b>${fmt(expense)}</b></span><span>Presupuesto <b>${budget ? fmt(budget) : 'Sin definir'}</b></span></p>`;
  revealPlanMeter(overview,previousFill);
  $('#budExpense').innerHTML = budgetTable('expense');
  markWideBudget();
}
function saveBudgetAmount(id, value, dialog){
  const amount=Number(value), cents=Math.round(amount*100);
  if(!Number.isFinite(amount)||amount<0||!Number.isSafeInteger(cents)||Math.abs(amount-cents/100)>1e-8)return false;
  const month = currentMonth;
  const key = cycleView() ? cycleBudgetKey(id) : id;
  const saved = saveChange(() => {
    state.budgets[month] ??= {};
    state.budgets[month][key] = cents/100;
  }, dialog);
  if(saved)playSound('edit');
  return saved;
}
$('#tab-budget').addEventListener('change', e => {
  const inp = e.target.closest('[data-bud]'); if (!inp) return;
  const id = inp.dataset.bud;
  const amount = parseAmount(inp.value);
  if (Number.isNaN(amount)){inp.setCustomValidity(tr('Escribe un monto válido, como 5200 o 114.30.'));inp.reportValidity();return;}
  if (!saveBudgetAmount(id, amount)){
    inp.value = amountPlan(planBudget(currentMonth,id));
    inp.dispatchEvent(new Event('input',{bubbles:true}));
    const cell = inp.closest('td');
    let error = cell.querySelector('.budget-save-error');
    if (!error){
      error = document.createElement('p');
      error.className = 'budget-save-error';
      error.id = 'budget-save-error-' + id;
      error.setAttribute('role','alert');
      cell.append(error);
      inp.setAttribute('aria-describedby',error.id);
    }
    error.textContent = 'No se guardó. Vuelve a ingresar el importe para reintentar.';
    return;
  }
  keepFocus(() => { renderBudget(); renderDashboard(); });
});
$('#tab-budget').addEventListener('click', e => {
  const use = e.target.closest('[data-use-prev]'); if (!use) return;
  const id = use.dataset.usePrev;
  if (!saveBudgetAmount(id, use.dataset.amount)) return toast('⚠️ No se pudo guardar el presupuesto');
  renderBudget(); renderDashboard();
  const input = $(`[data-bud="${CSS.escape(id)}"]`); input?.focus({preventScroll:true}); markSaved(input?.closest('tr'));
});
$('#tab-budget').addEventListener('input', e => {
  const inp = e.target.closest('.budget-input'); if (!inp) return;
  inp.setCustomValidity('');
  inp.closest('tr').style.setProperty('--budget-plan-ch',amountCh(inp.value));
});
// En reposo el monto lleva separador de miles; al editar lo quita el manejador común de ui.js.
$('#tab-budget').addEventListener('focusout', e => {
  const inp = e.target.closest('.budget-input'), amount = inp ? parseAmount(inp.value) : NaN;
  if (Number.isNaN(amount)) return;
  inp.value = amountPlan(amount);
  inp.closest('tr').style.setProperty('--budget-plan-ch',amountCh(inp.value));
});
$('.budget-more').addEventListener('click', e => { if (e.target.closest('.cat-actions-menu button')) setMenuDisclosure(e.currentTarget, false); });
$('#btnCopyPrev').onclick = async () => {
  const m = currentMonth, prev = shiftMonth(m,-1), cycle = cycleView(), profile = activeProfile;
  const day = cycle ? cycleDay() : null, copy = {}, changedIds = [];
  let changed = 0;
  // Un ingreso que no llega en uno de los dos meses (p. ej. gratificación) conserva su monto esperado.
  for(const c of state.categories){
    if(!cycle && (!payActive(c,prev) || !payActive(c,m) || isArch(c,prev)))continue;
    const key = cycle?cycleBudgetKey(c.id):c.id, value = planBudget(prev,c.id);
    copy[key] = value;
    if(planBudget(m,c.id)!==value){changed++;changedIds.push(c.id);}
  }
  if(changed && !await ask({
    title:cycle?'¿Copiar el ciclo anterior?':'¿Copiar el mes anterior?',
    msg:changed===1?'Cambiará el importe de 1 categoría.':`Cambiarán los importes de ${changed} categorías.`,
    ok:'Copiar', danger:false, icon:'copy'
  }))return;
  if(activeProfile!==profile || currentMonth!==m || cycleView()!==cycle || (cycle && cycleDay()!==day) || localRecovery || localTabChanged)return;
  const before = {...state.budgets[m]};
  if(!saveChange(()=>{state.budgets[m] = {...before,...copy};})){renderAll();return;}
  renderAll();
  // Las categorías cuyo importe cambió reciben el realce de guardado.
  const marked=changedIds.flatMap(id=>[...document.querySelectorAll(`#tab-budget :is([data-go-cat="${CSS.escape(id)}"],[data-mobile-budget-edit="${CSS.escape(id)}"])`)]).filter(el=>el.getClientRects().length).map(el=>el.closest('tr,.mobile-budget-tile')||el);
  marked.forEach(markSaved);
  if(marked[0]&&document.documentElement.dataset.motionInput!=='keyboard'&&marked[0].getBoundingClientRect().top>innerHeight-80)marked[0].scrollIntoView({block:'center',behavior:reduceMotion()?'instant':'smooth'});
  toast(cycle?'Presupuesto copiado del ciclo anterior':'Presupuesto copiado de '+monthLong(prev), {action:'Deshacer',onAction:()=>{
    if(activeProfile!==profile || localRecovery || localTabChanged)return;
    if(!state.budgets[m])return;
    const restored = saveChange(()=>{
      const budget = state.budgets[m];
      for(const [key,value] of Object.entries(copy)){
        if(budget[key]!==value)continue;
        if(Object.hasOwn(before,key))budget[key]=before[key];
        else delete budget[key];
      }
      if(!Object.keys(budget).length)delete state.budgets[m];
    });
    renderAll();
    if(restored)toast('Presupuesto anterior restaurado');
  }});
};
$('#btnSetDefault').onclick = () => {
  const cycle = cycleView(), profile = activeProfile, day = cycle && cycleDay();
  const before = cycle ? cycleConfig().defaults?.[day] : new Map(state.categories.map(c => [c.id, c.defaultBudget]));
  if(!saveChange(() => {
    // La base rige desde el período actual: los cerrados conservan su plan. Se calculan todos antes de escribir el primero.
    const closed = periodsBefore(planCurrentMonth()).map(m => [m, state.categories.map(c => [cycle ? cycleBudgetKey(c.id) : c.id, planBudget(m, c.id)])]);
    if(cycle){
      const config=cycleConfig(),defaults={...(config.defaults||{})};
      defaults[cycleDay()]=Object.fromEntries(state.categories.map(c=>[c.id,cycleBudget(currentMonth,c.id)]));
      state.settings.budgetCycle={...config,defaults};
    }else{
      state.categories.forEach(c => { if (payActive(c, currentMonth) && !isArch(c, currentMonth)) c.defaultBudget = getBudget(currentMonth, c.id); });
    }
    for(const [m, plan] of closed){ const own = state.budgets[m] ??= {}; for(const [key, value] of plan) own[key] ??= value; }
  }))return;
  renderAll();toast(cycle?'Base guardada para los próximos ciclos':'Guardado como presupuesto base',{action:'Deshacer',onAction:()=>{
    if(activeProfile!==profile || localRecovery || localTabChanged)return;
    const restored = saveChange(()=>{
      if(cycle){
        const config=cycleConfig(),defaults={...(config.defaults||{})};
        if(before)defaults[day]=before; else delete defaults[day];
        state.settings.budgetCycle={...config,defaults};
      }else for(const c of state.categories){
        if(!before.has(c.id))continue;
        if(before.get(c.id)===undefined)delete c.defaultBudget; else c.defaultBudget=before.get(c.id);
      }
    });
    renderAll();
    if(restored)toast('Presupuesto base anterior restaurado');
  }});
};

/* ---------- Categorías ---------- */
const GRIP = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="12" r="1"/><circle cx="9" cy="5" r="1"/><circle cx="9" cy="19" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="15" cy="5" r="1"/><circle cx="15" cy="19" r="1"/></svg>';
// Ordenar categorías arrastrando el asa (puntero/táctil), con animación de los vecinos
let catDrag = null;
document.addEventListener('pointerdown', e => {
  const g = e.target.closest('#tab-cats .grip'); if (!g || e.button !== 0 || catDrag) return;
  const row = g.closest('.cat-row'); e.preventDefault();
  const r = row.getBoundingClientRect(), list = row.parentElement;
  const transform = getComputedStyle(row).transform;
  row.style.transform = transform === 'none' ? '' : transform;
  row._catSettle?.cancel();
  row._catSettle = null;
  const t = transform === 'none' ? 0 : new DOMMatrixReadOnly(transform).m42;
  catDrag = {row, list, originalNext:row.nextElementSibling, offY:e.clientY - r.top, t, id:e.pointerId};
  row.classList.add('dragging'); list.setPointerCapture(e.pointerId);
});
document.addEventListener('pointermove', e => {
  if (!catDrag || e.pointerId !== catDrag.id) return;
  const {row, list} = catDrag;
  const sibs = [...list.querySelectorAll('.cat-row:not(.dragging)')], y = e.clientY;
  const before = sibs.find(s => { const b = s.getBoundingClientRect(); return y < b.top + b.height / 2; });
  const target = before || list.querySelector('.arch-group');
  if ((target && row.nextElementSibling !== target) || (!target && list.lastElementChild !== row)){
    const tops = new Map(sibs.map(s => [s, s.getBoundingClientRect().top]));
    list.insertBefore(row, target);
    if (!reduceMotion()) sibs.forEach(s => { const d = tops.get(s) - s.getBoundingClientRect().top; if (d) motionAnimate(s,[{transform:`translateY(${d}px)`},{transform:'none'}]); });
  }
  const nat2 = row.getBoundingClientRect().top - catDrag.t;
  catDrag.t = e.clientY - catDrag.offY - nat2; row.style.transform = `translateY(${catDrag.t}px) scale(1.02)`;
});
const endCatDrag = e => {
  if (!catDrag || e.pointerId !== catDrag.id) return;
  const {row, list, originalNext} = catDrag; catDrag = null;
  if (!row.isConnected) return;
  if(e.type!=='pointerup'||localTabChanged){
    list.insertBefore(row, originalNext);
    row.classList.remove('dragging');row.style.transform='';
    return;
  }
  const transform = row.style.transform;
  row.style.transform = '';
  if (transform && !reduceMotion()){
    const settle = row.animate([{transform},{transform:'none'}],{duration:MOTION.move,easing:MOTION.ease});
    row._catSettle = settle;
    settle.onfinish = () => {
      if(row._catSettle !== settle)return;
      row._catSettle = null;
      row.classList.remove('dragging');
    };
  } else row.classList.remove('dragging');
  const ids = [...list.querySelectorAll('.cat-row')].map(r => r.dataset.id), type = list.id === 'catsIncome' ? 'income' : 'expense';
  const active = catsActive(type), before = active.map(c => c.id).join();
  if (ids.join() === before) return;
  const byId = new Map(active.map(c => [c.id, c]));
  if(ids.length!==active.length||ids.some(id=>!byId.has(id))){renderCats();return;}
  let next = 0;
  const saved = saveChange(() => { state.categories = state.categories.map(c => byId.has(c.id) ? byId.get(ids[next++]) : c); });
  if (!saved) renderCats();
  dirty = new Set(Object.keys(VIEWS)); dirty.delete('cats');
  if(saved)toast('Orden actualizado', {icon:'list'});
};
document.addEventListener('pointerup', endCatDrag); document.addEventListener('pointercancel', endCatDrag);
document.addEventListener('lostpointercapture', endCatDrag);
// ---- Selector visual de días de pago (categorías de ingreso) ----
const ppEl = document.createElement('div'); ppEl.id='payPicker'; ppEl.className = 'pp'; ppEl.setAttribute('role', 'dialog');ppEl.setAttribute('aria-labelledby','ppTitle');
if ('popover' in HTMLElement.prototype) ppEl.setAttribute('popover', 'manual');
document.body.appendChild(ppEl);
let ppS = null;
function openPayPicker(btn, id){
  if (ppS && ppS.id === id) return closePayPicker();
  closePayPicker();
  clearTimeout(ppEl._hideTimer);
  const c = state.categories.find(x => x.id === id); if (!c) return;
  ppS = {id, btn, c, ...payCfg(c.pay), pend: null, orig: c.pay || ''};
  btn.classList.add('open');btn.setAttribute('aria-expanded','true'); renderPayPicker();
  ppEl.inert=false;
  if (ppEl.showPopover){ try{ if (!ppEl.matches(':popover-open')) ppEl.showPopover(); }catch(e){} }
  placePayPicker();
  const opened=ppS;
  requestAnimationFrame(() => {if(ppS!==opened)return;ppEl.classList.add('show');placePayPicker();ppEl.querySelector('.pp-d.in,.pp-seg button.active')?.focus({preventScroll:true});});
}
function placePayPicker(){
  if (!ppS) return;
  const r = ppS.btn.getBoundingClientRect(), w = ppEl.offsetWidth, h = ppEl.offsetHeight;
  const left = Math.max(12, Math.min(r.right - w, innerWidth - w - 12));
  let top = r.bottom + 8; if (top + h > innerHeight - 8) top = r.top - h - 8 > 8 ? r.top - h - 8 : Math.max(8, innerHeight - h - 8);
  ppEl.style.left = left + 'px'; ppEl.style.top = top + 'px';
  ppEl.style.transformOrigin = Math.max(0,Math.min(w,r.left+r.width/2-left))+'px '+(top<r.top?'bottom':'top');
}
function commitPayPending(S){
 if(S.pend==null)return;let x=S.pend,y=S.pend;S.pend=null;
 S.w=S.w.filter(([p,q])=>{if(q>=x-1&&p<=y+1){x=Math.min(x,p);y=Math.max(y,q);return false;}return true;});
 S.w.push([x,y]);S.w.sort((a,b)=>a[0]-b[0]);
}
function closePayPicker(keep = true,focusBack = true){
  if (!ppS) return;
  const S = ppS,restoreFocus=focusBack&&ppEl.contains(document.activeElement); if(keep)commitPayPending(S); ppS = null; S.btn.classList.remove('open');S.btn.setAttribute('aria-expanded','false'); ppEl.classList.remove('show'); if (typeof dpClose === 'function') dpClose();
  ppEl.inert=true;
  ppEl._hideTimer=setTimeout(() => { if (!ppS){ if(ppEl.hidePopover){try{ppEl.hidePopover();}catch(e){}} if(restoreFocus)[...document.querySelectorAll('#catsIncome .cat-row')].find(r=>r.dataset.id===S.id)?.querySelector('.pay-btn')?.focus({preventScroll:true}); } }, reduceMotion()?0:MOTION.popup);
  const val = payEncode(S);
  // La categoría se busca al guardar: la sincronización puede haber cambiado el objeto mientras el selector estaba abierto.
  if (keep && val !== S.orig && saveChange(() => { const c = state.categories.find(x => x.id === S.id); if (!c) return false; c.pay = val; })){ renderAll(); toast(val ? `${S.c.name}: ${payHumanCfg(payCfg(val)).toLowerCase()}` : 'Día de cobro quitado', {icon:'calendar-days'}); }
}
function renderPayPicker(){
  const S = ppS, focused=document.activeElement,restore=focused?.closest('.pp')?['data-pd','data-pm','data-ppmode','data-pp'].map(k=>focused.hasAttribute(k)?'['+k+'="'+focused.getAttribute(k)+'"]':null).find(Boolean):null, inW = d => S.w.find(([a, b]) => d >= a && d <= b);
  const cell = d => { const w = inW(d), cls = ['pp-d', d >= 31 ? 'fin' : ''];
    if (w){ cls.push('in'); if (d === w[0]) cls.push('start'); if (d === w[1]) cls.push('end'); }
    if (S.pend === d) cls.push('pend');
    return `<button type="button" class="${cls.join(' ')}" data-pd="${d}" aria-label="${d===31?'Fin de mes':'Día '+d}" aria-pressed="${!!w || S.pend===d}">${d >= 31 ? 'Fin de mes' : d}</button>`; };
  const days = `<div class="pp-g">${Array.from({length:31}, (_, i) => cell(i + 1)).join('')}</div>`;
  const help = {monthly: S.pend ? `Ahora elige el último día del rango, o el mismo ${S.pend >= 31 ? 'botón' : 'día'} si llega solo ese día.` : 'Elige un día. Si llega en un rango, elige el primero y luego el último. Elige un día marcado para quitarlo.',
    months: S.pend ? 'Ahora elige el último día del rango (o el mismo día).' : 'Marca los meses en que llega y, si quieres, el día o rango.',
    dates: 'Agrega una o más fechas exactas. Al pasar la fecha deja de mostrarse como pendiente.'}[S.mode];
  let body;
  if (S.mode === 'dates') body = `<div class="pp-dates">${S.dates.map(d => `<span class="pp-date">${ic('calendar-check')}${dateLong(d)}<button type="button" data-ppdel="${d}" aria-label="Quitar">${ic('x')}</button></span>`).join('') || '<span class="small muted">Aún no hay fechas.</span>'}</div>
      <button type="button" class="pp-add" data-pp="adddate">${ic('plus')} Agregar fecha</button>`;
  else body = (S.mode === 'months' ? `<div class="pp-sub">Meses</div><div class="pp-m">${MONTHS_ES.map((n, i) => `<button type="button" class="pp-mo${S.months.includes(i + 1) ? ' on' : ''}" data-pm="${i + 1}" aria-pressed="${S.months.includes(i+1)}">${n}</button>`).join('')}</div><div class="pp-sub">Día <span>(opcional)</span></div>` : '') + days;
  const sumTxt = S.pend ? `Desde el ${S.pend >= 31 ? 'fin de mes' : S.pend}…` : payHumanCfg(S);
  const none = S.mode === 'dates' ? !S.dates.length : S.mode === 'months' ? !S.months.length : !S.w.length && !S.pend;
  ppEl.innerHTML = `<div class="pp-h"><div class="ico" style="background:${soft(S.c.color)}">${iconHTML(S.c.icon, S.c.color)}</div><div><b id="ppTitle">Día de cobro</b><span class="pp-category">${esc(S.c.name)}</span></div><button type="button" class="iconbtn" data-pp="cancel" aria-label="Cancelar selección">${ic('x')}</button></div>
    <div class="seg pp-seg">${[['monthly','Cada mes'],['months','Ciertos meses'],['dates','Fecha exacta']].map(([k, l]) => `<button type="button" aria-pressed="${S.mode===k}" data-ppmode="${k}" class="${S.mode === k ? 'active' : ''}">${l}</button>`).join('')}</div>
    <p class="pp-help">${help}</p>
    <div class="pp-body">${body}</div>
    <div class="pp-sum${none ? ' none' : ''}">${ic(none ? 'calendar' : 'calendar-check')}<span>${sumTxt}</span></div>
    <div class="pp-f"><button type="button" data-pp="clear">Quitar todo</button><button type="button" class="ok" data-pp="ok">Listo</button></div>`;
  if(restore)ppEl.querySelector(restore)?.focus({preventScroll:true});
  placePayPicker();
}
ppEl.addEventListener('click', e => {
  if (!ppS) return;
  const S = ppS, a = e.target.closest('[data-pp]');
  const md = e.target.closest('[data-ppmode]');
  if (md){ commitPayPending(S);S.mode = md.dataset.ppmode; S.pend = null; renderPayPicker(); placePayPicker(); ppEl.querySelector('.pp-body').classList.add('swap'); return; }
  const pm = e.target.closest('[data-pm]');
  if (pm){ const n = Number(pm.dataset.pm); S.months = S.months.includes(n) ? S.months.filter(x => x !== n) : [...S.months, n].sort((x, y) => x - y); renderPayPicker(); return; }
  const del = e.target.closest('[data-ppdel]');
  if (del){ S.dates = S.dates.filter(d => d !== del.dataset.ppdel); renderPayPicker(); placePayPicker(); return; }
  if (a){
    if (a.dataset.pp === 'clear'){ S.w = []; S.months = []; S.dates = []; S.pend = null; renderPayPicker(); placePayPicker(); }
    else if (a.dataset.pp === 'adddate'){ const base = S.dates.length ? S.dates[S.dates.length - 1] : todayISO();
      dpOpen(a, {mode:'date', value:'', align:'center', onPick: v => { if (v && ppS){ if (!ppS.dates.includes(v)) ppS.dates = [...ppS.dates, v].sort(); renderPayPicker(); placePayPicker(); } }}); if (dpS) { dpS.y = Number(base.slice(0, 4)); dpS.m = Number(base.slice(5, 7)); dpRender(); dpPlace(); } }
    else { shieldTaps(ppEl); closePayPicker(a.dataset.pp !== 'cancel'); }
    return;
  }
  const b = e.target.closest('[data-pd]'); if (!b) return;
  const d = Number(b.dataset.pd);
  if (S.pend == null){
    const hit = S.w.findIndex(([x, y]) => d >= x && d <= y);
    if (hit >= 0) S.w.splice(hit, 1); else S.pend = d;
  } else {
    let x = Math.min(S.pend, d), y = Math.max(S.pend, d); S.pend = null;
    // une con rangos que se toquen o se crucen
    S.w = S.w.filter(([p, q]) => { if (q >= x - 1 && p <= y + 1){ x = Math.min(x, p); y = Math.max(y, q); return false; } return true; });
    S.w.push([x, y]); S.w.sort((p, q) => p[0] - q[0]);
  }
  renderPayPicker();
});
document.addEventListener('pointerdown', e => { if (ppS && !ppEl.contains(e.target) && !ppS.btn.contains(e.target) && !dpEl.contains(e.target)) closePayPicker(true,false); }, true);
document.addEventListener('keydown', e => { if (e.key === 'Escape' && ppS && !dpS){ e.preventDefault(); e.stopPropagation(); closePayPicker(false); } }, true);
addEventListener('resize', () => ppS?.btn.getClientRects().length ? placePayPicker() : closePayPicker());
// Cambia una categoría con su vecina del mismo tipo (las archivadas no cuentan).
function moveCategory(id, step){
  const c = state.categories.find(x => x.id === id), list = c ? catsActive(c.type) : [], next = list[list.indexOf(c) + step];
  if (!next) return null;
  const a = state.categories.indexOf(c), b = state.categories.indexOf(next);
  const saved = saveChange(() => { [state.categories[a], state.categories[b]] = [state.categories[b], state.categories[a]]; });
  renderCats(); dirty = new Set(Object.keys(VIEWS)); dirty.delete('cats');
  if (saved) toast('Categoría reordenada');
  return [...document.querySelectorAll('.cat-row')].find(row => row.dataset.id === id);
}
function renderCats(){
  ['income','expense'].forEach(type => {
    const arch = catsOf(type).filter(c => c.archived);
    $(type === 'income' ? '#catsIncome' : '#catsExpense').innerHTML = catsActive(type).map((c, i, list) => `<div class="cat-row" data-id="${esc(c.id)}">
      <span class="grip" role="button" tabindex="0" title="Arrastra o usa las flechas para ordenar" aria-keyshortcuts="ArrowUp ArrowDown" aria-label="Ordenar ${esc(c.name)} con flecha arriba o abajo">${GRIP}</span>
      <button type="button" class="ico" data-act="icon" title="Cambiar ícono" aria-label="Cambiar ícono de ${esc(c.name)}"><span class="cat-icon-tile" style="background:${soft(c.color)}">${iconHTML(c.icon, c.color)}</span></button>
      <input type="text" data-act="name" aria-label="Nombre de la categoría ${esc(c.name)}"${type==='expense'&&isSavingCat(c.id)?' aria-description="Cuenta como ahorro"':''} value="${esc(c.name)}">
      <span class="cat-name-preview" aria-hidden="true">${esc(c.name)}${type==='expense'&&isSavingCat(c.id)?'<small>Cuenta como ahorro</small>':''}</span>
      ${type === 'income' ? `<button type="button" class="pay-btn${c.pay ? ' set' : ''}" data-act="pay" aria-haspopup="dialog" aria-expanded="false" aria-controls="payPicker" title="${c.pay ? esc(payHumanCfg(payCfg(c.pay))) : 'Día de cobro'}">${ic('calendar-days')}<span>${c.pay ? 'Cobro: ' + payLabel(c.pay) : 'Día de cobro'}</span></button>` : ''}
      <div class="row-acts"><details class="cat-actions"><summary class="iconbtn" aria-label="Acciones de ${esc(c.name)}" title="Acciones de categoría">${ic('ellipsis')}</summary><div class="cat-actions-menu">${type==='expense'? `<button type="button" data-act="saving">${ic('piggy-bank')} ${isSavingCat(c.id)?'Contar como gasto':'Contar como ahorro'}</button>` : ''}${i ? `<button type="button" data-act="up">${ic('arrow-up')} Subir</button>` : ''}${i < list.length - 1 ? `<button type="button" data-act="down">${ic('arrow-down')} Bajar</button>` : ''}<button type="button" data-act="arch">${ic('archive')} Archivar</button><button type="button" data-act="del">${ic('trash-2')} Eliminar</button></div></details></div>
    </div>`).join('') || '<p class="category-empty small muted">Sin categorías activas.</p>';
    if (arch.length) $(type === 'income' ? '#catsIncome' : '#catsExpense').insertAdjacentHTML('beforeend', `<details class="arch-group"><summary>${CHEV_D()}${arch.length} ${arch.length === 1 ? 'categoría archivada' : 'categorías archivadas'}</summary>${arch.map(c => `<div class="arch-row" data-id="${esc(c.id)}"><div class="ico" style="background:${soft(c.color)}">${iconHTML(c.icon, c.color)}</div><span>${esc(c.name)}<small>desde ${monthLong(c.archived).toLowerCase()}</small></span><button class="btn sm" data-unarch="${esc(c.id)}">${ic('archive-restore')} Restaurar</button></div>`).join('')}</details>`);
  });
}
$('#tab-cats').addEventListener('change', e => {
  const row = e.target.closest('.cat-row'); if (!row) return;
  const c = state.categories.find(x => x.id === row.dataset.id), act = e.target.dataset.act;
  if (act !== 'name') return;
  const name = e.target.value.trim() || 'Sin nombre';
  if(!saveChange(()=>{c.name=name;})){
    e.target.value=state.categories.find(item=>item.id===c.id).name;
    return;
  }
  keepFocus(renderAll); toast('Categoría actualizada');
});
$('#tab-cats').addEventListener('click', async e => {
  const view = e.target.closest('[data-category-view]');
  if (view){
    const section = e.currentTarget, kind = view.dataset.categoryView;
    section.dataset.categoryKind = kind;
    for (const button of section.querySelectorAll('[data-category-view]')){
      button.classList.toggle('active',button===view);
      button.setAttribute('aria-pressed',String(button===view));
    }
    const add = section.querySelector('.section-head [data-addcat]');
    add.dataset.addcat = kind;
    add.setAttribute('aria-label',kind==='income'?'Agregar categoría de ingreso':'Agregar categoría de gasto');
    return;
  }
  const pb = e.target.closest('.pay-btn'); if (pb){ openPayPicker(pb, pb.closest('.cat-row').dataset.id); return; }
  const ua = e.target.closest('[data-unarch]');
  if (ua){ const c = state.categories.find(x => x.id === ua.dataset.unarch); if (c){ const ok = saveChange(() => { delete state.categories.find(x => x.id === c.id).archived; }); renderAll(); if (ok) toast(`«${c.name}» restaurada`, {icon:'archive-restore'}); } return; }
  const ar = e.target.closest('[data-act="arch"]');
  if (ar){ setMenuDisclosure(ar.closest('.cat-actions'),false); const c = state.categories.find(x => x.id === ar.closest('.cat-row').dataset.id); if (!c) return;
    const row = ar.closest('.cat-row'), index = [...document.querySelectorAll('#tab-cats .cat-row')].indexOf(row); await fadeOut(row);
    const id = c.id, archived = saveChange(() => { c.archived = currentMonth < thisMonth() ? thisMonth() : currentMonth; }); renderAll(); focusRowAt('#tab-cats .cat-row', index, '.cat-actions>summary');
    // Tras una reversión el objeto cambia; Deshacer busca la categoría por id.
    if (archived) toast(`«${c.name}» archivada: ya no aparece al registrar ni en el presupuesto`, {icon:'archive', action:'Deshacer', onAction: () => { saveChange(() => { const x = state.categories.find(y => y.id === id); if (x) delete x.archived; }); renderAll(); }});
    return; }
  const add = e.target.closest('[data-addcat]');
  if (add){
    openNewCategory(add.dataset.addcat);
    return;
  }
  const btn = e.target.closest('[data-act]'); if (!btn) return;
  const row = btn.closest('.cat-row'), c = state.categories.find(x => x.id === row.dataset.id);
  if(btn.dataset.act==='up'||btn.dataset.act==='down'){
    moveCategory(c.id,btn.dataset.act==='up'?-1:1)?.querySelector('.cat-actions>summary').focus({preventScroll:true});
    return;
  }
  if(btn.dataset.act==='saving'){
    const profile=activeProfile, saving=!isSavingCat(c.id), classification=saving?'ahorro':'gasto';
    const summary=row.querySelector('summary');
    setMenuDisclosure(btn.closest('.cat-actions'),false);
    summary.focus({preventScroll:true});
    if(!(await ask({title:`¿Contar «${c.name}» como ${classification}?`,msg:'También se actualizarán los totales de movimientos anteriores de esta categoría.',ok:'Cambiar',danger:false,icon:'piggy-bank'})))return;
    if(profile!==activeProfile||!state.categories.some(cat=>cat.id===c.id))return;
    if(!saveChange(()=>{state.settings.savingCategories[c.id]=saving;}))return;
    keepFocus(renderAll);toast(`«${c.name}» se cuenta como ${classification}`);
    return;
  }
  // Por id: la sincronización puede cambiar el objeto mientras el selector está abierto.
  const paint = change => saveChange(() => { const cat = state.categories.find(x => x.id === c.id); if (!cat) return false; Object.assign(cat, change); });
  if (btn.dataset.act === 'icon') openIcon(icon => { paint({icon}); renderAll(); },
    {color:c.color, soft:true, themeColor: curThemeColorCat(c), onColor: color => paint({color})}, c.icon);
  if (btn.dataset.act === 'del'){
    const profile = activeProfile;
    setMenuDisclosure(btn.closest('.cat-actions'),false);
    const used = state.transactions.filter(t => t.catId === c.id).length;
    const msg = used ? `Tiene ${plural(used, 'movimiento')}; quedarán como "Sin categoría".` : 'También se quitará de tus presupuestos.';
    if (!(await ask({title:`¿Eliminar «${c.name}»?`, msg, icon:c.icon, iconColor:c.color}))) return;
    await fadeOut(row);
    if (activeProfile !== profile) return;
    const index = state.categories.findIndex(x => x.id === c.id), own = k => k === c.id || k.endsWith(':' + c.id);
    const budgets = Object.entries(state.budgets).flatMap(([m,b]) => Object.keys(b).filter(own).map(k => [m, k, b[k]]));
    const bases = Object.entries(cycleConfig().defaults || {}).filter(([,base]) => base && c.id in base).map(([day,base]) => [day, base[c.id]]);
    const saved = saveChange(() => {
      state.categories = state.categories.filter(x => x.id !== c.id);
      Object.values(state.budgets).forEach(b => Object.keys(b).forEach(k => { if (k === c.id || k.endsWith(':' + c.id)) delete b[k]; }));
      Object.values(cycleConfig().defaults || {}).forEach(base => { if (base) delete base[c.id]; });
    });
    renderAll();
    if (saved) offerRestore('Categoría eliminada', 'Categoría restaurada', () => {
      if (state.categories.some(x => x.id === c.id)) return false;
      state.categories.splice(index, 0, c);
      for (const [m,k,v] of budgets) (state.budgets[m] ||= {})[k] = v;
      for (const [day,v] of bases){ const base = cycleConfig().defaults?.[day]; if (base) base[c.id] = v; }
    });
  }
});
$('#tab-cats').addEventListener('toggle',e=>{
  const menu = e.target;
  if(!menu.matches('.cat-actions')||!menu.open)return;
  const rect = menu.querySelector('summary').getBoundingClientRect();
  const dock = $('#mobileNav')?.getBoundingClientRect();
  const above = rect.top-Math.max(8,$('.topbar').getBoundingClientRect().bottom);
  const below = (dock?.height?dock.top:innerHeight)-rect.bottom-8;
  const up = below<160&&above>below;
  menu.classList.toggle('opens-up',up);
  const zoom = Number(getComputedStyle(document.documentElement).zoom)||1;
  menu.style.setProperty('--cat-menu-space',Math.max(44,Math.min(240,(up?above:below)/zoom-4))+'px');
},true);
document.addEventListener('click', e => { document.querySelectorAll('.tab.active .cat-actions[open]').forEach(menu => { if (!menu.contains(e.target)) setMenuDisclosure(menu,false); }); });
document.addEventListener('keydown', e => { if (e.key !== 'Escape') return; const menu = document.querySelector('.tab.active .cat-actions[open]:not([data-menu-closing])'); if (menu){ setMenuDisclosure(menu,false); menu.querySelector('summary').focus({preventScroll:true}); e.preventDefault(); } });

/* ---------- Nueva categoría, con su presupuesto ---------- */
const newCatDialog = $('#newCatDialog'); let ncType = 'expense', ncIcon = 'svg:tag', ncColor = PALETTE[0];
// El presupuesto rige desde el período a la vista (o el actual): los meses cerrados conservan su plan.
const ncFrom = () => { const now = cycleEnabled() ? cycleMonthForDate() : thisMonth(); return currentMonth < now ? currentMonth : now; };
function paintNewCategory(){
  const income = ncType === 'income';
  for (const b of $('#ncSeg').children){ b.classList.toggle('active', b.dataset.type === ncType); b.setAttribute('aria-pressed', String(b.dataset.type === ncType)); }
  $('#ncAmountLabel').textContent = income ? 'Ingreso esperado al mes (opcional)' : 'Presupuesto al mes (opcional)';
  $('#ncFrom').textContent = `Se aplica desde ${monthLong(ncFrom())}. Puedes cambiarlo cada mes en Presupuesto.`;
  const icon = $('#ncIcon'); icon.innerHTML = iconHTML(ncIcon, ncColor); icon.style.background = soft(ncColor);
}
function openNewCategory(type){
  ncType = type; ncIcon = 'svg:tag'; ncColor = PALETTE[state.categories.length % PALETTE.length];
  $('#ncName').value = ''; $('#ncAmount').value = '';
  paintNewCategory(); newCatDialog.showModal(); $('#ncName').focus();
}
$('#btnNewBudget').onclick = $('#btnNewBudgetMenu').onclick = () => openNewCategory('expense');
$('#ncSeg').addEventListener('click', e => { const b = e.target.closest('[data-type]'); if (b){ ncType = b.dataset.type; paintNewCategory(); } });
$('#ncIcon').onclick = () => openIcon(icon => { ncIcon = icon; paintNewCategory(); }, {color:ncColor, soft:true, onColor: color => { ncColor = color; paintNewCategory(); }}, ncIcon);
$('#newCatForm').addEventListener('submit', e => {
  e.preventDefault();
  const name = $('#ncName').value.trim(), issue = amountError($('#ncAmount'), ''), amount = parseAmount($('#ncAmount').value) || 0;
  if (!name) return fieldError($('#ncName'), 'Escribe un nombre para la categoría.');
  if (catsOf(ncType).some(c => c.name.toLocaleLowerCase() === name.toLocaleLowerCase())) return fieldError($('#ncName'), 'Ya existe una categoría con ese nombre, incluso si está archivada.');
  if (issue) return fieldError($('#ncAmount'), issue);
  const c = {id:uid(), name, icon:ncIcon, type:ncType, color:ncColor, defaultBudget:amount}, from = ncFrom();
  if (!saveChange(() => {
    state.categories.push(c);
    if (c.type === 'expense') (state.settings.savingCategories ??= {})[c.id] = roleOf(c) === 'save';
    if (curTheme()) c.color = curThemeColorCat(c);
    if (!amount) return;
    for (const m of new Set([...Object.keys(state.budgets), ...state.transactions.map(t => t.date.slice(0, 7))])) if (m < from) (state.budgets[m] ??= {})[c.id] = 0;
    if (cycleEnabled()) (state.budgets[from] ??= {})[cycleBudgetKey(c.id)] = amount;
  }, newCatDialog)) return;
  newCatDialog.close(); renderAll(); playSound('add'); toast('Categoría creada');
  const row = [...document.querySelectorAll(`.cat-row[data-id="${CSS.escape(c.id)}"],[data-bud="${CSS.escape(c.id)}"],[data-mobile-budget-edit="${CSS.escape(c.id)}"]`)].find(el => el.getClientRects().length)?.closest('tr,.cat-row,.mobile-budget-tile');
  if (row){ markSaved(row); row.scrollIntoView({block:'center', behavior:reduceMotion() ? 'instant' : 'smooth'}); }
});

/* ---------- Selector de íconos ---------- */
// frame = {color, soft, onColor}: soft=true usa el tono suave (categorías), soft=false el color sólido (logo)
const iconDialog = $('#iconDialog'); let iconCb = null, frameCfg = null, previewIcon = '';
function frameBg(){ const col = frameCfg && frameCfg.color; return !frameCfg ? 'var(--surface-2)' : frameCfg.soft ? soft(col) : (col || '#4f46e5'); }
function iconFor(icon){ // dibuja el ícono como se verá en su marco
  return iconHTML(icon);
}
function paintPreview(){
  const p = $('#iconPreview'); p.innerHTML = iconFor(previewIcon || '❔');
  p.style.background = frameBg();
  p.style.color = frameCfg && !frameCfg.soft ? themeForeground('#ffffff', frameCfg.color || '#4f46e5') : '';
  p.style.boxShadow = frameCfg && !frameCfg.soft ? 'inset 0 0 0 1px rgba(127,127,127,.25)' : '';
  p.classList.remove('pop'); void p.offsetWidth; p.classList.add('pop');
}
// Íconos por grupos plegables: solo se dibuja el grupo abierto (evita pintar 277 íconos de golpe)
const CHEV_D = () => svgIcon('chevron-down', 'currentColor').replace('class="vi', 'class="vi chev');
const iconName = n => L((ICON_ES[n] || n).split(',')[0], n.replaceAll('-', ' ')), iconTitle = n => { const t = iconName(n); return t[0].toUpperCase() + t.slice(1); };
const groupHTML = names => names.map(n => `<button type="button" data-icon="svg:${n}" title="${iconTitle(n)}" aria-label="${iconTitle(n)}">${svgIcon(n, 'currentColor')}</button>`).join('');
function iconInk(){ return frameCfg && frameCfg.soft ? strokeOn(frameCfg.color) : ''; }
function renderIconGrid(){
  const g = $('#emojiGrid'), cur = isV(previewIcon) ? previewIcon.slice(4) : '';
  // Con búsqueda, una sola cuadrícula: coincide el comienzo de cualquier palabra del nombre, sus sinónimos o el grupo.
  const words = searchText($('#iconSearch').value.trim()).split(/\s+/).filter(Boolean);
  const found = words.length ? [...new Set(VGROUPS.flatMap(([group, names]) => names.filter(n => { const text = ' ' + searchText([n.replaceAll('-', ' '), ICON_ES[n], group, tr(group)].join(' ')).replaceAll(',', ''); return words.every(w => text.includes(' ' + w)); })))] : null;
  $('#iconNone').textContent = found && !found.length ? 'Ningún ícono coincide con tu búsqueda.' : '';
  g.style.color = iconInk();
  if (found){ g.innerHTML = found.length ? `<div class="ig"><div class="emoji-grid">${groupHTML(found)}</div></div>` : ''; return markSel(); }
  const openIdx = Math.max(0, VGROUPS.findIndex(([, names]) => names.includes(cur)));
  g.innerHTML = VGROUPS.map(([gname, names], i) => `<div class="ig${i === openIdx ? ' open' : ''}" data-g="${i}">
    <button type="button" class="ig-head" aria-expanded="${i === openIdx}"><span class="ig-prev">${names.slice(0, 4).map(n => svgIcon(n, 'currentColor')).join('')}</span><span class="ig-name">${gname}</span><span class="small muted">${names.length}</span>${CHEV_D()}</button>
    <div class="acc-body"${i === openIdx ? '' : ' inert'}><div class="acc-in"><div class="emoji-grid">${i === openIdx ? groupHTML(names) : ''}</div></div></div></div>`).join('');
  markSel();
  const sel = g.querySelector('.sel'); if (sel) requestAnimationFrame(() => sel.scrollIntoView({block:'nearest'}));
}
function markSel(){ document.querySelectorAll('#emojiGrid [data-icon]').forEach(b => b.classList.toggle('sel', b.dataset.icon === previewIcon)); }
const colorName = hex => (COLORS.find(([h]) => h.toLowerCase() === String(hex || '').toLowerCase()) || [, 'Personalizado'])[1];
function renderFrameRow(){ $('#frameField').hidden=!frameCfg||frameCfg.soft;if(!$('#frameField').hidden)paintFrameHead(); }
function openFrameColor(){
 if(!frameCfg)return;const frame=frameCfg;
 openColor(frame.color,color=>{frame.color=color;frame.onColor(color);iconDirty=true;paintFrameHead();paintPreview();$('#emojiGrid').style.color=iconInk();});
}
function paintFrameHead(){ $('#frameSw').style.background = frameCfg.color || '#4f46e5'; $('#frameName').textContent = !frameCfg.color ? 'Predeterminado' : frameCfg.themeColor && frameCfg.color.toLowerCase() === String(frameCfg.themeColor).toLowerCase() ? 'Color del tema ' + curTheme().name : colorName(frameCfg.color);
  const tc = frameCfg.themeColor, r = $('#frameReset'); r.hidden = !tc || String(tc).toLowerCase() === String(frameCfg.color || '').toLowerCase();
  if (!r.hidden) r.querySelector('span').innerHTML = `Usar color del tema <i style="display:inline-block;width:10px;height:10px;border-radius:3px;vertical-align:-1px;background:${tc}"></i>`; }
$('#frameReset').onclick = () => { if (!frameCfg || !frameCfg.themeColor) return; frameCfg.color = frameCfg.themeColor; frameCfg.onColor(frameCfg.themeColor); iconDirty = true;
  paintFrameHead(); paintPreview(); $('#emojiGrid').style.color = iconInk(); };
let iconDirty = false;
function openIcon(cb, frame, current){
  iconCb = cb; frameCfg = frame || null; previewIcon = current || ''; iconDirty = false;
  $('#iconSearch').value = '';
  paintPreview(); renderFrameRow(); renderIconGrid(); iconDialog.showModal();
}
$('#frameHead').onclick=openFrameColor;
$('#iconSearch').addEventListener('input', renderIconGrid);
$('#emojiGrid').addEventListener('click', e => {
  const h = e.target.closest('.ig-head'); if (!h) return;
  const ig = h.parentElement, open = !ig.classList.contains('open');
  for (const group of document.querySelectorAll('#emojiGrid .ig.open')){
    group.classList.remove('open');
    group.firstElementChild.setAttribute('aria-expanded','false');
    group.lastElementChild.inert = true;
  }
  if (open){ const grid = ig.querySelector('.emoji-grid'); if (!grid.children.length){ grid.innerHTML = groupHTML(VGROUPS[ig.dataset.g][1]); markSel(); } }
  ig.classList.toggle('open', open);
  h.setAttribute('aria-expanded',String(open));
  const body = ig.lastElementChild;
  body.inert = !open;
  if (!open) return;
  const scroll = () => {
    if(!iconDialog.open||!ig.isConnected||!ig.classList.contains('open'))return;
    const viewport = ig.closest('.dlg-body');
    const top = h.getBoundingClientRect().top, bounds = viewport.getBoundingClientRect();
    if(top<bounds.top||top+h.offsetHeight>bounds.bottom)
      h.scrollIntoView({block:'nearest',behavior:reduceMotion()?'instant':'smooth'});
  };
  const animation = body.getAnimations().find(a=>a instanceof CSSTransition&&a.transitionProperty==='grid-template-rows');
  if(animation)animation.finished.then(scroll,()=>{});else scroll();
});
iconDialog.addEventListener('close', () => { if (iconDirty){ iconDirty = false; renderAll(); } });
$('#emojiGrid').addEventListener('click', e => { const b = e.target.closest('[data-icon]'); if (b){ iconDialog.close(); iconCb && iconCb(b.dataset.icon); } });
