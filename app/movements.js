// Presupuesto: movements.js — ver README.md del proyecto para responsabilidades y orden de carga.
/* ---------- Movimientos ---------- */
const missingCategoryFilter = '@none';
// Método largo en una línea, cortado en el medio: los últimos dígitos distinguen una tarjeta de otra.
function fillCatFilter(){
  const sel = $('#fltCat'), v = sel.value;
  sel.innerHTML = '<option value="">Todas las categorías</option>' +
    ['income','expense'].map(t => `<optgroup label="${t==='income'?'Ingresos':'Gastos'}">` + catsOf(t).filter(c => !c.archived || state.transactions.some(x => x.catId === c.id)).map(c => `<option value="${esc(c.id)}" data-icon="${esc(c.icon)}" data-color="${esc(c.color)}">${esc(iconText(c))}</option>`).join('') + '</optgroup>').join('');
  if (state.transactions.some(t=>!categoryOfTx(t).id)) sel.add(new Option('Sin categoría',missingCategoryFilter));
  sel.value = v; if (sel.selectedIndex < 0) sel.value = '';
}
function fillMethodFilter(){
  const sel = $('#fltMethod'), v = sel.value;
  const ms = [...new Set([...(state.settings.methods || []), ...state.transactions.map(t => t.method).filter(Boolean)])];
  sel.innerHTML = '<option value="">Todos los métodos</option>' + ms.map(x => `<option value="${esc(x)}">${esc(x)}</option>`).join('');
  if (state.transactions.some(t=>!t.method)){
    let key='@none';
    while(ms.includes(key)) key+='@';
    const opt=new Option('Sin especificar',key);opt.dataset.emptyMethod='';sel.add(opt);
  }
  sel.value = v; if (sel.selectedIndex < 0) sel.value = '';
}
function movementHistoryRow(t,mobile){
   const c=categoryOfTx(t),note=txNote(t,c),isI=t.type==='income',isS=isSavingTx(t),planned=isPlanned(t);
   if (!mobile) {
     const title = esc(note || c.name), kind = isI ? 'Ingreso' : isS ? 'Ahorro' : 'Gasto';
     const pressed = selMode ? selSet.has(t.id) : inspectedMovement === t.id;
     return `<li class="history-row ledger-row${selMode && pressed ? ' picked' : ''}" data-row="${esc(t.id)}">
       <button type="button" class="history-edit ledger-entry" data-inspect="${esc(t.id)}" aria-pressed="${pressed}"${selMode ? '' : ' aria-controls="movementInsight"'} aria-description="${selMode ? 'Seleccionar' : 'Consultar'} movimiento">
         <span class="ledger-symbol" aria-hidden="true">${iconHTML(c.icon,c.color)}</span>
         <span class="ledger-concept"><b>${title}</b><small>${esc([note ? c.name : kind, t.method].filter(Boolean).join(' · '))}</small></span>
         <b class="ledger-amount ${isI ? 'pos' : isS ? 'sv' : 'xp'}">${isI ? '+' : isS ? '↗' : '−'} ${fmt(t.amount)}</b>
       </button><button type="button" class="iconbtn history-options" data-row-menu="${esc(t.id)}" aria-label="Opciones de ${title}" aria-haspopup="menu" aria-expanded="false">${ic('ellipsis')}</button></li>`;
   }
   const action = `${selMode?'Seleccionar':'Editar'} ${isI?'ingreso':isS?'ahorro':'gasto'}`;
   // La fecha está en el encabezado del día.
   const detail = [note ? c.name : '', t.method].filter(Boolean).join(' · '), meta = detail ? `<span class="history-secondary"><span class="history-row-meta">${esc(detail)}</span></span>` : '';
   return `<li class="history-row${planned?' planned':''}${selSet.has(t.id)?' picked':''}" data-row="${esc(t.id)}"><button type="button" class="history-edit" data-edit="${esc(t.id)}" aria-description="${action}"${selMode?` aria-pressed="${selSet.has(t.id)}"`:''}><span class="history-icon" aria-hidden="true" style="background:${soft(c.color)}">${iconHTML(c.icon,c.color)}</span><span class="history-copy"><span class="history-primary"><span class="history-mobile-title">${esc(note||c.name)}</span></span>${meta}</span><b class="history-amount ${isI?'pos':isS?'sv':'xp'}"${isS?' title="Separado como ahorro: no cuenta como gasto"':''}>${isI?'+':isS?'↗':'−'} ${fmt(t.amount)}${mobile&&planned?'<span class="plan-pill">Programado</span>':''}</b></button><button type="button" class="iconbtn history-options" data-row-menu="${esc(t.id)}" aria-label="Opciones de ${esc(note||c.name)}" aria-haspopup="menu" aria-expanded="false">${ic('ellipsis')}</button></li>`;
}
function movementHistory(list,dayLbl,filtered){
 if(!list.length)return filtered?emptyBox('search','Ningún movimiento coincide con tu búsqueda o filtros.','clear','Borrar filtros'):emptyBox('receipt','Aún no hay movimientos en este período.','tx','Nuevo movimiento');
 const groups=new Map();for(const t of list){if(!groups.has(t.date))groups.set(t.date,[]);groups.get(t.date).push(t);}
 return [...groups].map(([day,items])=>{
  const [label,date]=dayLbl(day),planned=isPlanned(items[0]);
  return `<section class="history-day" aria-labelledby="history-day-${day}"><header class="history-day-head"><div class="history-day-date"><h2 class="history-day-title" id="history-day-${day}">${label}</h2>${date?`<span>${date}</span>`:''}${planned?'<span class="plan-pill">Programado</span>':''}</div></header><ul class="history-items">${items.map(t=>movementHistoryRow(t,false)).join('')}</ul></section>`;
 }).join('');
}
// El año solo se escribe cuando el período elegido no lo dice.
const dayNeedsYear = iso => $('#fltScope').value === 'all' || iso.slice(0,4) !== currentMonth.slice(0,4);
// Encabezado de cada día en la lista del teléfono: «Hoy», «Ayer» o «Vie 19 dic» y, con dos o más movimientos, el resultado del día.
function mobileDayHead(iso){
  const today = todayISO(), [y,m,d] = iso.split('-').map(Number), other = dayNeedsYear(iso);
  const items = movMatches.filter(t=>t.date === iso && !isPlanned(t) && !isSavingTx(t)), net = sum(items.filter(t=>t.type === 'income')) - spendSum(items);
  const total = items.length > 1 ? `<span><span class="visually-hidden">${L('Total del día','Day total')} </span>${net < 0 ? '−' : '+'} ${fmt(Math.abs(net))}</span>` : '';
  const label = iso === today ? L('Hoy','Today') : iso === dateOffset(today,-1) ? L('Ayer','Yesterday')
    : new Date(y,m-1,d).toLocaleDateString(LOCALE,{weekday:'short',day:'numeric',month:'short',...(other?{year:'numeric'}:{})}).replace(/[.,]/g,'');
  return `<li class="history-day-sep" data-day="${iso}"><h3><time datetime="${iso}">${label[0].toUpperCase()+label.slice(1)}</time></h3>${total}</li>`;
}
function renderMobileMovementRows(body,list,append=false){
  let group = body.querySelector(':scope>.history-items');
  if (!group){
    group = document.createElement('ul');
    group.className = 'history-items';
    body.replaceChildren(group);
  }
  const existing = append ? null : new Map([...group.children].map(row=>[row.dataset.row||row.dataset.day,row]));
  let lastDay = append ? [...group.querySelectorAll('[data-day]')].at(-1)?.dataset.day : '';
  const reuse = (key,markup)=>{ const row = existing?.get(key); return {markup,row:row?._movementMarkup === markup ? row : null}; };
  const entries = list.flatMap(tx=>{
    const head = tx.date === lastDay ? [] : [reuse(tx.date,mobileDayHead(tx.date))];
    lastDay = tx.date;
    return [...head,reuse(tx.id,movementHistoryRow(tx,true))];
  });
  const template = document.createElement('template');
  template.innerHTML = entries.filter(entry=>!entry.row).map(entry=>entry.markup).join('');
  const parsed = [...template.content.children];
  let nextIndex = 0;
  const rows = entries.map(({markup,row})=>{
    if (row) return row;
    const created = parsed[nextIndex++];
    created._movementMarkup = markup;
    return created;
  });
  if(append){group.append(template.content);return;}
  const kept = new Set(rows);
  for (const row of existing.values()) if (!kept.has(row)) row.remove();
  let position = group.firstElementChild;
  for (const row of rows){
    if (row === position) position = position.nextElementSibling;
    else group.insertBefore(row,position);
  }
}
function toggleMovementFilters(){
 setMovementFiltersOpen($('#movFilterToggle').getAttribute('aria-expanded')!=='true');
}
// En PC el panel abre y cierra en altura y opacidad (180 ms); una segunda pulsación invierte desde lo que se ve.
function setMovementFiltersOpen(open){
 const filters=$('#movExtraFilters'), shown=filters.classList.contains('expanded');
 $('#movFilterToggle').setAttribute('aria-expanded',String(open));
 filters.inert=!open;
 if(mobileLayout.matches||reduceMotion()||!movementsVisible()||(!shown&&!open)){
  filters._motion?.cancel();filters._motion=null;
  filters.classList.toggle('expanded',open);return;
 }
 const style=getComputedStyle(filters);
 const from={height:(shown?motionHeight(filters):0)+'px',opacity:shown?style.opacity:0,marginTop:shown?style.marginTop:'0px',overflow:'clip'};
 filters._motion?.cancel();filters._motion=null;
 filters.classList.add('expanded');
 const to=open?{height:motionHeight(filters)+'px',opacity:1,marginTop:getComputedStyle(filters).marginTop,overflow:'clip'}:{height:'0px',opacity:0,marginTop:'0px',overflow:'clip'};
 const animation=motionAnimate(filters,[from,to],'popup',MOTION.ease,{fill:open?'none':'forwards'});
 if(!open)animation.finished.then(()=>{if((!filters._motion||filters._motion===animation)&&$('#movFilterToggle').getAttribute('aria-expanded')!=='true'){animation.cancel();filters.classList.remove('expanded');}}).catch(()=>{});
}

// 1.10.244: la lista sigue el período de la cabecera en PC y en móvil; Filtros ofrece solo ese período, no los dos.
// Quien pide el período por defecto también deja lista su opción, así asignarlo nunca deja el filtro vacío.
function defaultMovementScope(){
  const period=cycleView('dashboard') ? 'cycle' : 'month',option=$('#fltScope').options[0];
  if(option.value!==period){option.value=period;option.textContent=period==='cycle'?'Ciclo de sueldo':'Mes seleccionado';}
  return period;
}
function displayedCycle(){
  return movementsVisible() ? movView==='list' && $('#fltScope').value==='cycle' : cycleView();
}
function movementsVisible(){return activeTab() === (mobileLayout.matches ? 'dashboard' : 'movs');}
const MOV_PAGE_SIZE = 40;
const movMore = $('#movMore');
let inspectedMovement = null;
let movPage = 0, movMobileLimit = MOV_PAGE_SIZE, movQuery = '', movMatches = [], movFiltered = false, movSearchFrame = 0;
function renderMovs(refreshFilters = true){
  cancelAnimationFrame(movSearchFrame);
  movSearchFrame = 0;
  if (refreshFilters){ fillCatFilter(); fillMethodFilter(); }
  defaultMovementScope();
  const ft = $('#fltType').value, fc = $('#fltCat').value, fm = $('#fltMethod').value, scope = $('#fltScope').value, q = searchText($('#fltText').value.trim());
  const emptyMethod=$('#fltMethod').selectedOptions[0]?.hasAttribute('data-empty-method');
  if (mobileLayout.matches) syncMobileHomeKind();
  const extraCount = Number(!!fc) + Number(!!fm) + Number(!!ft && !mobileLayout.matches) + Number(scope !== defaultMovementScope());
  $('#movFilterToggle').textContent = extraCount ? `Filtros (${extraCount})` : 'Filtros';
  $('#movFilterClear').hidden = !$('#fltText').value && !extraCount;
  const y = currentMonth.slice(0, 4);
  const base = scope === 'cycle' ? cycleTx(currentMonth,true) : scope === 'all' ? state.transactions : scope === 'year' ? state.transactions.filter(t => t.date.slice(0, 4) === y) : txOfMonthAll(currentMonth);
  const match = t => !q || [t.desc || '', categoryOfTx(t).name, t.method || '', String(t.amount)]
    .some(text => searchText(text).includes(q)) || searchText(fmt(t.amount)).includes(q);
  const list = base.filter(t => (!ft || (t.type===ft && !(ft==='expense' && isSavingTx(t)))) &&
    (!fc || (categoryOfTx(t).id || missingCategoryFilter)===fc) && (!fm || (emptyMethod ? !t.method : t.method===fm)) && match(t))
    .sort((a,b) => b.date.localeCompare(a.date) || (b.created||0) - (a.created||0));
  const query = JSON.stringify([activeProfile,currentMonth,scope,ft,fc,fm,q]);
  if (query !== movQuery){inspectedMovement = null;movPage = 0;movMobileLimit = MOV_PAGE_SIZE;}
  movQuery = query;
  movMatches = list;
  if (selMode && selSet.size){
    const visible=new Set(list.map(t=>t.id));
    for(const id of selSet)if(!visible.has(id))selSet.delete(id);
    renderSelUI();
  }
  movFiltered = Boolean(q || extraCount);
  const pl = list.filter(isPlanned);
  const real = list.filter(t => !isPlanned(t)); // los programados se cuentan aparte, igual que en el Resumen
  const inc = sum(real.filter(t => t.type === 'income')), exp = spendSum(real), saved = saveSum(real);
  $('#movSummary').innerHTML='<span class="mov-count">'+plural(list.length,'movimiento')+' '+(scope==='all'?'en total':'en '+(scope==='year'?y:scope==='cycle'?cycleLabel(currentMonth):L(monthLong(currentMonth).toLocaleLowerCase('es'), monthLong(currentMonth))))+'</span>'+(ft!=='expense'?'<span class="mov-total"><span>Ingresos</span><b class="pos">'+fmt(inc)+'</b></span>':'')+(ft!=='income'?'<span class="mov-total"><span>Gastos</span><b class="xp">'+fmt(exp)+'</b></span>':'')+(saved?'<span class="mov-total"><span>Ahorro</span><b class="sv">'+fmt(saved)+'</b></span>':'')+(pl.length?'<span class="mov-planned-total">'+plural(pl.length,'programado')+' · '+fmt(sum(pl))+'</span>':'');

  renderMovementPage(movPage);
  planningHeader();
  if (mobileLayout.matches){
    const filtered=Boolean(q||fc||fm);
    const scoped=filtered||scope!==defaultMovementScope();
    renderMobileHomeChart(scoped?real:planTx(currentMonth),scope,filtered);
    renderMobileMovements(scope, extraCount);
  }
}

function renderMovementPage(index){
  closeMovActionMenu(false);
  const body = $('#movBody');
  body.classList.toggle('selecting',selMode);
  if(mobileLayout.matches){
    movMore.hidden = movMatches.length <= movMobileLimit;
    if(movMatches.length)renderMobileMovementRows(body,movMatches.slice(0,movMobileLimit));
    else body.innerHTML = movementHistory([],null,movFiltered);
    return;
  }
  // Desde 1.10.237 PC no pagina: muestra los primeros y carga más al llegar al final, como en móvil.
  movMore.hidden = movMatches.length <= movMobileLimit;
  const list = movMatches.slice(0,movMobileLimit);
  if (selMode || !list.some(t=>t.id === inspectedMovement)) inspectedMovement = null;
  renderMovementInsight();
  const dayLbl = iso => {
    const [year,month,day] = iso.split('-').map(Number);
    const date = new Date(year,month-1,day), weekday = movementWeekday.format(date);
    return [`<time datetime="${iso}" title="${esc(fmtDateLong(iso))}">${dayNeedsYear(iso) ? fmtDateLong(iso) : fmtDayMonth(iso)}</time>`, weekday];
  };
  body.innerHTML = movementHistory(list,dayLbl,movFiltered);
}
// La lectura es la única cifra del gráfico: fecha en gris e importe destacado.
const timelineReadout = text => { const [when,amount] = text.split(' · '); return `<span>${esc(when)}</span> <strong>${esc(amount)}</strong>`; };
function movementTimeline(items, kind, selectedDate, name = kind) {
  if (!items.length) return '';
  const scope = $('#fltScope').value, daily = scope === 'month' || scope === 'cycle';
  const years = [...new Set(items.map(t=>t.date.slice(0,4)))].sort();
  const yearly = scope === 'all' && years.length > 1;
  // Un mes se lee por semanas (1–7, 8–14…): 30 barras finas sin cifras no se podían leer.
  const buckets = new Map(), spans = new Map();
  let keyOf;
  if (daily) {
    const period = scope === 'cycle' ? cyclePeriod(currentMonth) : {start:currentMonth+'-01',end:dateFor(currentMonth,daysIn(currentMonth))};
    for (let start = period.start; start <= period.end; start = dateOffset(start,7)) {
      const end = dateOffset(start,6) < period.end ? dateOffset(start,6) : period.end;
      buckets.set(start,0); spans.set(start,end);
    }
    const starts = [...buckets.keys()];
    keyOf = date => starts.findLast(start => start <= date) ?? '';
  } else if (yearly) {
    for (const year of years) buckets.set(year,0);
    keyOf = date => date.slice(0,4);
  } else {
    const year = scope === 'year' ? currentMonth.slice(0,4) : years[0];
    for (let i=0;i<12;i++) buckets.set(shiftMonth(year+'-01',i),0);
    keyOf = date => date.slice(0,7);
  }
  for (const t of items) {
    const key = keyOf(t.date);
    if (buckets.has(key)) buckets.set(key,buckets.get(key)+Number(t.amount||0));
  }
  const entries = [...buckets], max = Math.max(1,...buckets.values());
  const index = selectedDate ? entries.findIndex(([key])=>key===keyOf(selectedDate)) : -1;
  // El resumen abre sin semana elegida (-1) y muestra el total; el detalle de un movimiento, la suya.
  const whole = !selectedDate, current = whole ? -1 : Math.max(0,index);
  const day = key => Number(key.slice(8));
  const label = key => daily ? fmtDayMonth(key) : yearly ? key : monthShort(key).slice(0,3);
  const longLabel = key => daily ? `${day(key)}–${day(spans.get(key))} ${monthAbbr(spans.get(key))}` : yearly ? key : monthShort(key);
  const title = `${name} por ${daily ? 'semana' : yearly ? 'año' : 'mes'}`;
  const readout = ([key,value])=>`${longLabel(key)} · ${fmt(value)}`;
  const bars = entries.map(([key,value],i)=>`<span class="timeline-col${i===current?' current':''}" data-timeline-value="${esc(readout([key,value]))}"><i style="--bar-level:${value/max}"></i><small>${esc(label(key))}</small></span>`).join('');
  const start = whole ? `Total del período · ${fmt(sum(items))}` : readout(entries[current]);
  return `<div class="movement-timeline${whole ? ' whole' : ''}" data-kind="${kind}">
    <div class="timeline-heading">${whole ? '' : `<span>${title}</span>`}<output for="movementTime">${timelineReadout(start)}</output></div>
    <div class="timeline-plot"><div class="timeline-bars" aria-hidden="true">${bars}</div>
    <input id="movementTime" type="range" min="${whole ? -1 : 0}" max="${entries.length-1}" value="${current}" data-rest="${current}" data-total="${esc(start)}" step="1" aria-label="${title}" aria-valuetext="${esc(start)}"></div>
  </div>`;
}

function highlightMovementTime(input, index) {
  const timeline = input.closest('.movement-timeline'), bars = timeline.querySelector('.timeline-bars');
  const target = bars.children[index], text = target ? target.dataset.timelineValue : input.dataset.total;
  bars.querySelector('.current')?.classList.remove('current');
  target?.classList.add('current');
  input.value = index;
  input.setAttribute('aria-valuetext',text);
  timeline.querySelector('output').innerHTML = timelineReadout(text);
}
// La barra bajo el puntero. El navegador reparte el rango de otra forma, así que su valor no sirve al hacer clic.
let timelinePointer = null;
const timelineIndex = e => {
  const rect = e.target.getBoundingClientRect(), count = Number(e.target.max)+1;
  return Math.min(count-1,Math.max(0,Math.floor((e.clientX-rect.left)/rect.width*count)));
};
$('#movementInsight').addEventListener('pointerdown',e=>{
  if (e.target.id==='movementTime') timelinePointer = {index:timelineIndex(e),start:Number(e.target.dataset.rest)};
});
$('#movementInsight').addEventListener('input',e=>{
  if (e.target.id!=='movementTime') return;
  // Clic, arrastre o teclado fijan la barra: es a la que vuelve la lectura cuando el cursor sale.
  const index = timelinePointer?.index ?? e.target.valueAsNumber;
  e.target.dataset.rest = index;
  highlightMovementTime(e.target,index);
});
$('#movementInsight').addEventListener('pointermove',e=>{
  const input = e.target;
  if (input.id!=='movementTime') return;
  const index = timelineIndex(e);
  if (timelinePointer) timelinePointer.index = index;
  else if (e.pointerType!=='mouse') return;
  if (index!==input.valueAsNumber) highlightMovementTime(input,index);
});
// Fija al soltar; un clic en la barra ya fijada la suelta y vuelve el total.
$('#movementInsight').addEventListener('pointerup',e=>{
  if (e.target.id!=='movementTime' || !timelinePointer) return;
  const {index,start} = timelinePointer, input = e.target;
  timelinePointer = null;
  input.dataset.rest = index===start ? input.min : index;
  highlightMovementTime(input,Number(input.dataset.rest));
});
$('#movementInsight').addEventListener('pointercancel',()=>{timelinePointer = null;});
// Pasar el cursor solo asoma otras barras; al salir vuelve la fijada o el total.
$('#movementInsight').addEventListener('pointerout',e=>{
  const input = e.target;
  if (input.id!=='movementTime' || e.pointerType!=='mouse' || e.buttons) return;
  const rest = Number(input.dataset.rest);
  if (rest!==input.valueAsNumber) highlightMovementTime(input,rest);
});

function renderMovementInsight() {
  const panel = $('#movementInsight');
  const active = movMatches.find(t=>t.id === inspectedMovement);
  const real = movMatches.filter(t=>!isPlanned(t));
  if (active) {
    const c = categoryOfTx(active), planned = isPlanned(active);
    const peers = movMatches.filter(t=>categoryOfTx(t).id===c.id && t.type===active.type && isPlanned(t)===planned && isSavingTx(t)===isSavingTx(active));
    const total = sum(peers), percent = total ? Math.min(100,active.amount / total * 100) : 0;
    const kind = active.type==='income' ? 'Ingreso' : isSavingTx(active) ? 'Ahorro' : 'Gasto';
    panel.innerHTML = `<header class="insight-head"><h2 class="section-title">Detalle del movimiento</h2><button type="button" class="iconbtn" data-insight-back aria-label="Volver al resumen" title="Volver al resumen">${ic('x')}</button></header>
      <p class="insight-name">${esc(txNote(active,c) || c.name)}</p><strong class="report-number">${fmt(active.amount)}</strong>
      <dl class="insight-facts"><div><dt>Fecha</dt><dd>${esc(fmtDateLong(active.date))}</dd></div><div><dt>Categoría</dt><dd>${esc(c.name)}</dd></div><div><dt>Método</dt><dd>${esc(active.method || 'Sin registrar')}</dd></div><div><dt>Tipo</dt><dd>${kind}${planned ? ' · Programado' : ''}</dd></div></dl>
      ${movementTimeline(peers,'Categoría',active.date,c.name)}
      <div class="insight-share"><span>${planned ? 'Del total programado' : 'Del total registrado'} en ${esc(c.name)}</span><b>${pctTxt(percent)}</b></div>
      <div class="insight-track" aria-hidden="true"><i style="width:${percent}%"></i></div>
      <p class="insight-caption">${fmt(active.amount)} de ${fmt(total)} en la selección actual</p>
      <button type="button" class="btn sm insight-edit" data-insight-edit>${ic('pencil')} Editar movimiento</button>`;
    return;
  }
  const expenses = real.filter(t=>t.type==='expense'&&!isSavingTx(t));
  const incoming = real.filter(t=>t.type==='income');
  const items = expenses.length ? expenses : incoming.length ? incoming : real.filter(isSavingTx);
  const kind = expenses.length ? 'Gastos' : incoming.length ? 'Ingresos' : items.length ? 'Ahorro' : 'Gastos';
  const total = sum(items), amounts = new Map();
  for (const t of items){const id=categoryOfTx(t).id || missingCategoryFilter;amounts.set(id,(amounts.get(id)||0)+Number(t.amount||0));}
  const groups = [...amounts].sort((a,b)=>b[1]-a[1]).map(([id,value])=>({id,c:getCat(id),value}));
  // Cada categoría con su icono y su parte del total (barra y %), para comparar de un vistazo.
  const key = ({id,c,value}) => { const share = pctTxt(value / total * 100);
    return `<button type="button" class="insight-category" data-insight-cat="${esc(id)}"${$('#fltCat').value===id ? ' disabled' : ''} aria-label="Filtrar ${esc(c.name)}, ${fmt(value)}, ${share} del total">
      <span class="insight-cat-ico" aria-hidden="true">${iconHTML(c.icon)}</span><span class="insight-cat-name">${esc(c.name)}</span><b>${share}</b>
      <span class="insight-cat-bar" aria-hidden="true"><i style="width:${Math.max(2, value / total * 100)}%"></i></span><small aria-hidden="true">${fmt(value)}</small></button>`; };
  const rest = groups.slice(4);
  const empty = movMatches.length && !real.length ? 'Los movimientos programados se sumarán en su fecha.' : 'Aún no hay importes registrados con estos filtros.';
  const before = panel._shares || {};
  panel.innerHTML = `<header class="insight-head"><h2 class="section-title">${kind} por categoría</h2></header>
    ${total ? `${movementTimeline(items,kind==='Gastos'?'Gasto':kind==='Ingresos'?'Ingreso':'Ahorro')}
    <div class="insight-categories">${groups.slice(0,4).map(key).join('')}${rest.length ? `<details><summary>Otras ${rest.length} ${rest.length===1?'categoría':'categorías'}<b>${fmt(rest.reduce((n,g)=>n+g.value,0))}</b>${ic('chevron-down')}</summary><div>${rest.map(key).join('')}</div></details>` : ''}</div>` : `<p class="insight-empty">${empty}</p>`}`;
  // Al cambiar filtros o datos, cada barra pasa de su parte anterior a la nueva (solo transform); la primera vez crece desde cero.
  const shares = panel._shares = {};
  for (const bar of panel.querySelectorAll('.insight-category')) {
    const fill = bar.querySelector('.insight-cat-bar>i'), id = bar.dataset.insightCat, to = parseFloat(fill.style.width);
    shares[id] = to;
    if (!reduceMotion() && before[id] !== to) fill.animate([{transform:`scaleX(${(before[id] || 0) / to})`},{transform:'none'}], {duration:MOTION.data, easing:MOTION.dataEase});
  }
}

function inspectMovement(id) {
  const panel = $('#movementInsight'), previous = inspectedMovement;
  inspectedMovement = id;
  for (const button of $('#movBody').querySelectorAll('[data-inspect][aria-pressed="true"]')) button.setAttribute('aria-pressed','false');
  const rowButton = value => value && $('#movBody').querySelector(`[data-inspect="${CSS.escape(value)}"]`);
  rowButton(id)?.setAttribute('aria-pressed','true');
  renderMovementInsight();
  motionAnimate(panel,[{opacity:.6},{opacity:1}],'fast');
  if (!id) rowButton(previous)?.focus({preventScroll:true});
  else if (document.documentElement.dataset.motionInput==='keyboard' || panel.getBoundingClientRect().bottom < $('.topbar').getBoundingClientRect().bottom) {
    panel.querySelector('[data-insight-back]').focus({preventScroll:true});
    panel.scrollIntoView({block:'nearest',behavior:reduceMotion()?'instant':'smooth'});
  }
}

$('#movementInsight').addEventListener('click', event => {
  if (event.target.closest('[data-insight-back]')) inspectMovement(null);
  else if (event.target.closest('[data-insight-edit]')) openTx(inspectedMovement);
  else {
    const category = event.target.closest('[data-insight-cat]');
    if (!category) return;
    $('#fltCat').value = category.dataset.insightCat;
    $('#fltCat').dispatchEvent(new Event('change',{bubbles:true}));
    $('#movFilterClear').focus({preventScroll:true});
  }
});
$('#tab-movs').addEventListener('keydown', event => {
  if (event.key==='Escape' && inspectedMovement && !selMode && !movAction && !mobileLayout.matches && !$('#view-list').hidden) {
    event.preventDefault(); inspectMovement(null);
  }
});

function loadMoreMovements(){
  if(movMore.hidden || !movementsVisible() || movView !== 'list')return;
  const start = movMobileLimit, focusNew = document.activeElement === movMore;
  movMobileLimit += MOV_PAGE_SIZE;
  const body = $('#movBody');
  if(!mobileLayout.matches){
    const top = scrollY; renderMovementPage(0); scrollTo(0,top);
    if(focusNew)body.querySelectorAll('.ledger-entry')[start]?.focus({preventScroll:true});
    return;
  }
  renderMobileMovementRows(body,movMatches.slice(start,movMobileLimit),true);
  movMore.hidden = movMobileLimit >= movMatches.length;
  if(focusNew)body.querySelectorAll('.history-row')[start]?.querySelector('.history-edit').focus();
}
movMore.addEventListener('click',loadMoreMovements);
const movementLoader = new IntersectionObserver(([entry])=>{
  if(entry.isIntersecting && document.activeElement !== movMore)loadMoreMovements();
},{rootMargin:'0px 0px 240px'});
movementLoader.observe(movMore);
const movementWeekday = new Intl.DateTimeFormat(LOCALE, {weekday:'long'});
['#fltType','#fltCat'].forEach(s => $(s).addEventListener('change', () => renderMovs(false)));

/* ---------- Desplegables con el estilo de la app ---------- */
const CHEV = '<svg class="chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>';
const CHECK = '<svg class="chk" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>';
function optInner(o){
  const ic = o.dataset.icon, col = o.dataset.color;
  const name = ic && !isV(ic) && o.textContent.startsWith(ic + ' ') ? o.textContent.slice(ic.length + 1) : o.textContent;
  return (ic ? `<span class="ico" style="background:${soft(col)}">${iconHTML(ic, col)}</span>` : '') + `<span>${esc(name)}</span>`;
}
function enhanceSelect(sel){
  const w = document.createElement('div'); w.className = 'fsel';
  sel.parentNode.insertBefore(w, sel); w.appendChild(sel); sel.hidden = true;
  const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'fsel-btn';btn.setAttribute('aria-label',sel.getAttribute('aria-label')||'Filtrar movimientos');
  const menu = document.createElement('div'); menu.className = 'fsel-menu'; menu.setAttribute('role','listbox');
  menu.id = sel.id + '-options';
  menu.setAttribute('aria-hidden','true');
  btn.setAttribute('role','combobox');
  btn.setAttribute('aria-haspopup','listbox');
  btn.setAttribute('aria-controls',menu.id);
  btn.setAttribute('aria-expanded','false');
  btn.setAttribute('aria-describedby',sel.id + '-value');
  menu.setAttribute('aria-label',btn.getAttribute('aria-label'));
  w.append(btn, menu);
  let hl = -1;
  const opts = () => [...sel.options];
  const sync = () => { const o = sel.options[sel.selectedIndex]; btn.innerHTML = `<span class="lbl" id="${sel.id}-value">${o ? optInner(o) : ''}</span>${CHEV}`; requestAnimationFrame(() => { const l = btn.firstElementChild; if (l) l.classList.toggle('ov', l.scrollWidth > l.clientWidth + 1); }); };
  const build = () => {
    let html = '';
    [...sel.children].forEach(n => {
      const one = o => `<div class="fsel-opt${o.selected ? ' sel' : ''}" id="${menu.id}-${o.index}" data-i="${o.index}" role="option" aria-selected="${o.selected}">${optInner(o)}${CHECK}</div>`;
      if (n.tagName === 'OPTGROUP') html += `<div class="fsel-grp">${esc(n.label)}</div>` + [...n.children].map(one).join('');
      else html += one(n);
    });
    menu.innerHTML = html;
  };
  const setHl = i => { hl = i; menu.querySelectorAll('.fsel-opt').forEach(el => el.classList.toggle('hl', +el.dataset.i === i));
    const el = menu.querySelector(`.fsel-opt[data-i="${i}"]`);
    if (!el) return;
    btn.setAttribute('aria-activedescendant',el.id);
    const top = el.offsetTop, bottom = top + el.offsetHeight;
    if (top < menu.scrollTop) menu.scrollTop = top;
    else if (bottom > menu.scrollTop + menu.clientHeight) menu.scrollTop = bottom - menu.clientHeight;
  };
  const open = () => {
    document.querySelectorAll('.fsel.open').forEach(x => x !== w && x._close());
    build();
    const rect = btn.getBoundingClientRect(), dock = $('#mobileNav')?.getBoundingClientRect();
    // Dentro de un diálogo, el menú cabe en su cuerpo desplazable.
    const body = w.closest('.dlg-body')?.getBoundingClientRect();
    const zoom = Number(getComputedStyle(document.documentElement).zoom) || 1;
    // En PC y móvil el menú toma el ancho de su opción más larga; si no cabe a la derecha, se alinea al borde derecho del selector.
    menu.style.setProperty('--filter-menu-width', (innerWidth - 24) / zoom + 'px');
    const menuW = menu.offsetWidth * zoom, shift = rect.left + menuW > innerWidth - 12 ? Math.min(0, Math.max(12 - rect.left, rect.width - menuW)) : 0;
    menu.style.setProperty('--filter-menu-shift', shift / zoom + 'px');
    const above = rect.top - (body?.top || 0) - 12, below = (body?.bottom || (dock?.height ? dock.top : innerHeight)) - rect.bottom - 12;
    const up = below < menu.scrollHeight * zoom && above > below;
    w.classList.toggle('opens-up', up);
    menu.style.setProperty('--filter-menu-space', Math.max(72, (up ? above : below) / zoom) + 'px');
    w.classList.add('open'); menu.removeAttribute('aria-hidden'); btn.setAttribute('aria-expanded','true');
    menu.scrollTop = 0;
    setHl(sel.selectedIndex);
    if (!mobileLayout.matches){
      const selected = menu.querySelector('.sel');
      if (selected) menu.scrollTop = selected.offsetTop - menu.clientHeight / 2 + selected.offsetHeight / 2;
    }
  };
  const close = () => {
    if (!w.classList.contains('open')) return;
    w.classList.remove('open');
    menu.setAttribute('aria-hidden','true');
    btn.setAttribute('aria-expanded','false');
    btn.removeAttribute('aria-activedescendant');
  };
  w._close = close;
  const pick = i => { close(); btn.focus(); if (i !== sel.selectedIndex){ sel.selectedIndex = i; sync(); sel.dispatchEvent(new Event('change', {bubbles:true})); } };
  btn.addEventListener('click', () => w.classList.contains('open') ? close() : open());
  menu.addEventListener('click', e => { const o = e.target.closest('.fsel-opt'); if (o) pick(+o.dataset.i); });
  menu.addEventListener('mousemove', e => { const o = e.target.closest('.fsel-opt'); if (o && +o.dataset.i !== hl) setHl(+o.dataset.i); });
  btn.addEventListener('keydown', e => {
    const isOpen = w.classList.contains('open'), n = opts().length;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp'){ e.preventDefault(); if (!isOpen) return open();
      setHl(Math.max(0, Math.min(n - 1, hl + (e.key === 'ArrowDown' ? 1 : -1)))); }
    else if (isOpen && ['Home','End'].includes(e.key)){ e.preventDefault(); setHl(e.key === 'Home' ? 0 : n - 1); }
    else if ((e.key === 'Enter' || e.key === ' ') && isOpen){ e.preventDefault(); if (hl >= 0) pick(hl); }
    else if (e.key === 'Escape' && isOpen){ e.preventDefault(); close(); }
    else if (e.key === 'Tab') close();
  });
  new MutationObserver(sync).observe(sel, {childList:true, subtree:true});
  sel.addEventListener('change', sync);
  const desc = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value');
  Object.defineProperty(sel, 'value', {get(){ return desc.get.call(this); }, set(v){ desc.set.call(this, v); sync(); }});
  sync(); return w;
}
document.addEventListener('pointerdown', e => document.querySelectorAll('.fsel.open').forEach(w => { if (!w.contains(e.target)) w._close(); }));
['#fltScope','#fltType','#fltCat','#fltMethod','#fMethod'].forEach(s => enhanceSelect($(s)));
['#fltScope','#fltMethod'].forEach(s => $(s).addEventListener('change', () => renderMovs(false)));

/* ---------- Ir a Movimientos con filtros ---------- */
// Detalle de una categoría: últimos 6 meses, promedio y movimientos del mes
function openCatDetail(id){
  const c = state.categories.find(x => x.id === id); if (!c) return;
  const m = currentMonth, isI = c.type === 'income', ms = Array.from({length:6}, (_, i) => shiftMonth(m, i - 5));
  const vals = ms.map(mm => planReal(mm, id)), max = Math.max(1, ...vals), b = planBudget(m, id), cur = vals[5];
  // El período en curso no entra en el promedio si hay alguno cerrado, como en el resto de la app.
  const closed = closedPeriods(ms.map((mm, i) => ({end:cycleView() ? cyclePeriod(mm).end : dateFor(mm, 31), v:vals[i]})).filter(p => p.v));
  const avg = closed.length ? closed.reduce((a, p) => a + p.v, 0) / closed.length : 0;
  const txs = planTxAll(m).filter(t => belongsToBudgetCategory(t,c)).sort((a, z) => z.date.localeCompare(a.date));
  $('#cdTitle').innerHTML = `<div class="ico" style="background:${soft(c.color)}">${iconHTML(c.icon, c.color)}</div><div><h3 id="catDetailTitle" style="margin:0">${esc(c.name)}</h3><div class="small muted">${planLabel(m)}</div></div>`;
  $('#cdBody').innerHTML = `
    <div class="cd-stats">
      <div><span>Este período</span><b>${fmt(cur)}</b></div>
      <div><span>${isI ? 'Esperado' : 'Presupuesto'}</span><b>${b ? fmt(b) : '—'}</b></div>
      <div><span>Promedio por período</span><b>${fmt(avg)}</b></div>
    </div>
    <p class="small muted cd-chart-caption">Últimos seis períodos · importes en soles</p><div class="cd-chart">${ms.map((mm, i) => `<div class="cd-col${i === 5 ? ' cur' : ''}" title="${monthShort(mm)}: ${fmt(vals[i])}"><div class="cd-bar"><span class="cd-v">${vals[i] ? calendarAmount(vals[i]) : ''}</span><i style="height:${Math.max(vals[i] ? 6 : 2, vals[i] / max * 100)}%"></i></div><span class="cd-m">${MONTHS_ES[Number(mm.slice(5, 7)) - 1]}</span></div>`).join('')}
</div>
    <details class="cd-exact"><summary>Ver importes exactos</summary><dl>${ms.map((mm,i)=>`<div><dt>${cycleView()?cycleLabel(mm):monthLong(mm)}</dt><dd>${fmt(vals[i])}</dd></div>`).join('')}</dl></details>
    <div class="cd-list"><div class="cd-lh">${plural(txs.length, 'movimiento')} ${cycleView()?'en este ciclo':'en '+monthLong(m).split(' ')[0].toLowerCase()}</div>
      ${txs.length ? txs.slice(0, 8).map(t => `<button type="button" class="cd-tx" data-cd-edit="${esc(t.id)}"><span class="cd-d">${fmtDayMonth(t.date)}</span><span class="cd-n">${esc(t.desc || c.name)}${isPlanned(t) ? ' <span class="plan-pill">Programado</span>' : ''}<small>${esc(t.method || '')}</small></span><b class="${isI ? 'pos' : 'xp'}">${fmt(t.amount)}</b></button>`).join('') : '<div class="small muted" style="padding:8px 0">' + (cycleView() ? 'Sin movimientos en este ciclo.' : 'Sin movimientos este mes.') + '</div>'}
      ${txs.length > 8 ? `<div class="small muted" style="padding:6px 0 0">y ${txs.length - 8} más…</div>` : ''}</div>
    <div class="cd-foot"><button type="button" class="btn" data-cd-all>${ic('list')} Ver en Movimientos</button><button type="button" class="btn primary" data-cd-add>${ic('plus')} Registrar</button></div>`;
  $('#catDialog').dataset.cat = id;
  $('#catDialog').dataset.cycleMonth = cycleView()?m:'';
  if (!$('#catDialog').open) $('#catDialog').showModal();
}
$('#catDialog').addEventListener('click', e => {
  const d = $('#catDialog'), id = d.dataset.cat, c = state.categories.find(x => x.id === id);
  if (e.target === d) return d.close();
  const ed = e.target.closest('[data-cd-edit]'); if (ed){ d.close(); return openTx(ed.dataset.cdEdit); }
  if (e.target.closest('[data-cd-all]')){ d.close(); return openMovs({type:isSavingCat(c.id)?'':c.type, cat:id,scope:d.dataset.cycleMonth?'cycle':'month',month:d.dataset.cycleMonth||null}); }
  if (e.target.closest('[data-cd-add]')){ d.close(); return openTx(null, {type:c.type, catId:id}); }
});
function openMovs({type = '', cat = '', scope = 'month', view = 'list',month=null} = {}){
  showTab('movs');
  if(month && month !== currentMonth){
    currentMonth=month;monthInput.value=month;planningHeader();
    dirty=new Set(Object.keys(VIEWS));
    if(mobileLayout.matches)renderView('dashboard');
  }
  setMovView(view);
  if (view !== 'list') return;
  const set = (id, v) => { const el = $(id), changed = el.value !== v; el.value = v; if (changed){ const f = el.closest('.fsel'); f.classList.remove('flash'); void f.offsetWidth; f.classList.add('flash'); } };
  set('#fltScope', scope === 'month' || scope === 'cycle' ? defaultMovementScope() : scope); set('#fltType', type); fillCatFilter(); set('#fltCat', cat); set('#fltMethod', ''); $('#fltText').value = '';
  renderMovs(false);
}
function goFromCard(go){
  if (go === 'analysis') return showTab('analysis');
  if (go === 'budget') return showTab('budget');
  if (go === 'cal') return openMovs({view:'cal'});
  if(cycleView()&&!go.startsWith('y-'))return openMovs({scope:'cycle',type:go==='all'?'':go,month:currentMonth});
  const [scope, type] = go.startsWith('y-') ? ['year', go.slice(2)] : ['month', go];
  openMovs({scope, type: type === 'all' ? '' : type});
}
document.addEventListener('click', e => {
  const metric=e.target.closest('[data-metric-go]');if(metric)return goFromCard(metric.dataset.metricGo);
  const k = e.target.closest('.kpi.link[data-go]'); if (k) return goFromCard(k.dataset.go);
  const r = e.target.closest('[data-go-cat]'); if (r && r.dataset.goCat) return openCatDetail(r.dataset.goCat);
  const t = e.target.closest('[data-go-tx]'); if (t) return openTx(t.dataset.goTx);
});
document.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('.kpi.link')){ e.preventDefault(); goFromCard(e.target.dataset.go); } });

/* ---------- Vistas de Movimientos: lista y calendario ---------- */
let movView = 'list';
function moveViewInd(){
  const b = $('#movView button.active'), ind = $('#movView .vseg-ind'); if (!b || !b.offsetWidth) return;
  const left = b.offsetLeft + 'px', width = b.offsetWidth + 'px';
  if (ind.style.left !== left || ind.style.width !== width) moveIndicator(ind, {left, width});
}
function setMovView(v){
  const previous = movView;
  movView = v === 'cal' ? 'cal' : 'list';
  const view = $('#view-' + movView);
  if (movView === 'cal' && selMode) setSelMode(false);
  document.querySelectorAll('#movView button').forEach(b => {
    const selected = b.dataset.view === movView;
    b.classList.toggle('active', selected);
    b.setAttribute('aria-pressed', String(selected));
  });
  document.querySelectorAll('#tab-movs .mview').forEach(el => {
    el.hidden = el !== view;
    if(el.hidden && el._motion){el._motion.cancel();el._motion=null;}
  });
  $('#btnSelect').hidden = movView !== 'list';
  if (typeof syncMobileMovementTools === 'function') syncMobileMovementTools();
  planningHeader();
  updateCreationControls();
  moveViewInd();
  if (movView === 'cal') renderCalendar();
  else if (previous !== movView) renderMovs();
}
$('#movView').addEventListener('click', e => { const b = e.target.closest('[data-view]'); if (b) setMovView(b.dataset.view); });
window.addEventListener('resize', moveViewInd);
// Las celdas cambian de tamaño con la ventana: el disco sigue al día elegido.
new ResizeObserver(() => placeCalendarDisc($('#calGrid'), 'ink', $('#calGrid .cal-d.sel .cd-n'), false)).observe($('#calGrid'));

/* ---------- Calendario ---------- */
let calSel = null;
function calendarAmount(n){
  let value=Math.abs(n),unit=0;const units=['','k','M'];
  while(value>=1000&&unit<units.length-1){value/=1000;unit++;}
  value=Number(value.toFixed(unit&&value<100?1:0));
  if(value>=1000&&unit<units.length-1){value/=1000;unit++;}
  return value>=1000?Math.abs(n).toExponential(0):String(value)+units[unit];
}
function renderCalendar(){
  const m = currentMonth, [y, mo] = m.split('-').map(Number), dim = daysIn(m), first = (new Date(y, mo - 1, 1).getDay() + 6) % 7;
  if (mobileLayout.matches){mobileHistoryScope.textContent='';renderMobileHomeChart(txOfMonth(m),'month');}
  const tm = thisMonth(), today = m === tm ? new Date().getDate() : 0, byDay = {};
  txOfMonthAll(m).forEach(t => {
    const d = Number(t.date.slice(8, 10)), day = byDay[d] ||= {exp:0, inc:0, saving:0, plan:0};
    if (isPlanned(t)) day.plan++;
    else day[t.type === 'income' ? 'inc' : isSavingTx(t) ? 'saving' : 'exp'] += Number(t.amount) || 0;
  });
  const exps = Object.values(byDay).map(o => o.exp).filter(Boolean), max = Math.max(1, ...exps);
  const srt = [...exps].sort((a, b) => a - b), med = srt.length ? srt[Math.floor(srt.length / 2)] : 0; // mediana: un gasto 'muy alto' es >2.5× un día normal
  const maxInc = Math.max(1, ...Object.values(byDay).map(o => o.inc));
  // Raíz cuadrada en tonos pastel: un día de alquiler no deja a los demás casi blancos y un gasto chico se distingue de uno grande
  const lvlOf = (v, mx) => v ? 6 + 30 * Math.sqrt(v / mx) : 0;
  if (!calSel || calSel.slice(0, 7) !== m){
    const firstWith = Object.keys(byDay).map(Number).sort((a, b) => b - a)[0];
    calSel = dateFor(m, today || firstWith || 1);
  }
  const daysPassed = m < tm ? dim : m === tm ? today : 0;
  // El promedio diario solo cuenta lo ya ocurrido (no los gastos con fecha futura)
  const avg = daysPassed ? exps.reduce((sum,value)=>sum+value,0) / daysPassed : 0;
  let html = WEEKDAYS_SHORT.map((d, i) => `<div class="cal-h${i > 4 ? ' we' : ''}">${d}</div>`).join('');
  let col = 0, week = 0, idx = 0, weekStart = 1;
  const weeks = [];
  const closeWeek = end => { weeks.push({start:weekStart,end,total:week});weekStart=end+1;week=0;col=0; };
  // Los días de los meses vecinos se ven atenuados y, al elegirlos, cambian de mes.
  const outDay = iso => `<button type="button" class="cal-d out" data-out="${iso}" tabindex="-1" aria-label="${esc(fmtDateLong(iso))}, otro mes"><span class="cd-n">${Number(iso.slice(8))}</span></button>`;
  for (let i = 0; i < first; i++){ html += outDay(dateOffset(dateFor(m,1), i - first)); col++; }
  for (let d = 1; d <= dim; d++){
    const o = byDay[d], iso = dateFor(m, d), we = col > 4;
    if (o) week += o.exp;
    const hot = o && o.exp > med * 2.5 && exps.length > 3;
    const e = lvlOf(o && o.exp, max), g = lvlOf(o && o.inc, maxInc), kind = e && g ? ' both' : e ? ' has-exp' : g ? ' has-inc' : '';
    const dayLabel=`${fmtDateLong(iso)}. Ingresos: ${fmt(o?.inc||0)}. Gastos: ${fmt(o?.exp||0)}${hot ? '. Gasto alto' : ''}${o?.saving ? '. Ahorro: '+fmt(o.saving) : ''}${o?.plan ? '. '+plural(o.plan,'programado') : ''}`;
    html += `<button type="button" class="cal-d${we ? ' we' : ''}${kind}${d === today ? ' today' : ''}${iso === calSel ? ' sel' : ''}${today && d > today ? ' future' : ''}${o && o.plan ? ' planned' : ''}" data-day="${iso}" style="--e1:${e.toFixed(0)}%;--e2:${(e * .35).toFixed(0)}%;--g1:${g.toFixed(0)}%;--g2:${(g * .35).toFixed(0)}%;--i:${idx++}" aria-label="${esc(dayLabel)}" title="${esc(dayLabel)}" aria-pressed="${iso===calSel}" tabindex="${iso===calSel?0:-1}">
      <span class="cd-n">${d}</span>${hot ? '<span class="cd-hot" aria-hidden="true">●</span>' : ''}
      ${!mobileLayout.matches && o ? `<span class="calendar-values">${o.exp ? `<small>−${calendarAmount(o.exp)}</small>` : ''}${o.inc ? `<small class="pos">+${calendarAmount(o.inc)}</small>` : ''}${o.saving ? `<small class="sv">↗${calendarAmount(o.saving)}</small>` : ''}</span>` : ''}
      </button>`;
    if (++col === 7) closeWeek(d);
  }
  if (col){ let next = 1; while (col < 7){ html += outDay(dateOffset(dateFor(m,dim), next++)); col++; } closeWeek(dim); }
  $('#calLegend').innerHTML = exps.length ? `<span>${L('Más color, más gasto', 'More color, more spending')}</span>${exps.length > 3 && max > med * 2.5 ? `<span><i aria-hidden="true"></i>${L('Mucho más que un día normal', 'Much more than a normal day')}</span>` : ''}` : '';
  const grid = $('#calGrid'), previousMonth = grid._month;
  grid.innerHTML = html;
  grid._month = m;
  if (previousMonth && previousMonth !== m && movementsVisible()) slideCalendar([grid], m > previousMonth ? 1 : -1);
  requestAnimationFrame(() => placeCalendarDisc(grid, 'ink', grid.querySelector('.cal-d.sel .cd-n'), false));
  $('#calWeekTotals').innerHTML=weeks.map(w=>`<div><dt>${w.start===w.end?'Día '+w.start:'Días '+w.start+'–'+w.end}</dt><dd>${fmt(w.total)}</dd></div>`).join('');
  // Estadísticas del mes
  const top = Object.entries(byDay).sort((a, b) => b[1].exp - a[1].exp)[0];
  const zero = daysPassed ? Array.from({length:daysPassed}, (_, i) => i + 1).filter(d => !byDay[d] || !byDay[d].exp).length : 0;
  const wd = d => new Date(y, mo - 1, d).toLocaleDateString(LOCALE, {weekday:'short'}).replace('.', '');
  const bExp = planSpendTotal(m, false), daily = bExp ? bExp / dim : 0;
  $('#calStats').innerHTML = [
    ['Promedio por día', daysPassed ? fmt(avg) : '—', daily ? (avg <= daily ? `<span class="pos">dentro de ${fmt(daily)}/día</span>` : `<span class="neg">sobre ${fmt(daily)}/día</span>`) : ''],
    ['Día de mayor gasto', top && top[1].exp ? fmt(top[1].exp) : '—', top && top[1].exp ? `${wd(Number(top[0]))} ${Number(top[0])}` : ''],
    ['Días sin gastos', daysPassed ? `${zero} de ${daysPassed}` : '—', daysPassed ? `${Math.round(zero / daysPassed * 100)}% del mes` : '']
  ].map(([l, v, sub]) => `<div class="card cs"><div class="small muted">${l}</div><b>${v}</b>${sub ? `<div class="small muted">${sub}</div>` : ''}</div>`).join('');
  calAvg = avg;
  renderCalDay();
}
let calAvg = 0;
function renderCalDay(){
  const iso = calSel, list = state.transactions.filter(t => t.date === iso).sort((a, b) => (b.created || 0) - (a.created || 0));
  const real = list.filter(t => !isPlanned(t));
  const exp = spendSum(real), inc = sum(real.filter(t => t.type === 'income')), saved = saveSum(real);
  const vsAvg = calAvg && exp ? exp / calAvg : 0;
  const [y, mo, d] = iso.split('-').map(Number), label = new Date(y, mo - 1, d).toLocaleDateString(LOCALE, {weekday:'long', day:'numeric', month:'long'});
  $('#calDay').innerHTML = `<header class="cal-day-head">
      <div class="cal-day-summary">
        <h2 id="calDayTitle" class="section-title"><time datetime="${iso}">${label[0].toUpperCase() + label.slice(1)}</time></h2>
        ${list.length ? `<span class="small muted">${plural(list.length, 'movimiento')}</span>` : ''}
      </div>
      ${list.length > 1 && (exp || inc || saved) ? `<dl class="cal-day-totals">
        ${exp ? `<div><dt>Gastos</dt><dd class="xp">${fmt(exp)}</dd></div>` : ''}
        ${inc ? `<div><dt>Ingresos</dt><dd class="pos">+${fmt(inc)}</dd></div>` : ''}
        ${saved ? `<div><dt>Ahorro</dt><dd class="sv">${fmt(saved)}</dd></div>` : ''}
      </dl>` : ''}
      ${vsAvg ? `<div class="vs-avg ${vsAvg > 1.2 ? 'hi' : vsAvg < .8 ? 'lo' : ''}">${vsAvg >= 1 ? vsAvg.toFixed(1) + '× tu promedio diario' : Math.round(vsAvg * 100) + '% de tu promedio diario'}</div>` : ''}
    </header>
    <div class="cal-day-scroll" tabindex="0" role="region" aria-labelledby="calDayTitle">
    ${list.map(t => { const c = categoryOfTx(t), note = txNote(t, c), meta = [note ? c.name : '', t.method].filter(Boolean).join(' · '), isI = t.type === 'income', isS = isSavingTx(t); return `<div class="prow cal-transaction">
      <div class="ico" style="background:${soft(c.color)}">${iconHTML(c.icon, c.color)}</div>
      <div class="cal-copy"><div class="name" title="${esc(note || c.name)}">${esc(note || c.name)}${isPlanned(t) ? ' <span class="plan-pill">Programado</span>' : ''}</div>${meta ? `<div class="small muted" title="${esc(meta)}">${esc(meta)}</div>` : ''}</div>
      <div class="amt"><b class="${isI ? 'pos' : isS ? 'sv' : 'xp'}">${isI ? '+' : isS ? '↗' : '−'} ${fmt(t.amount)}</b></div>
      <button type="button" class="iconbtn" data-row-menu="${esc(t.id)}" title="Opciones" aria-label="Opciones de ${esc(note || c.name)}" aria-haspopup="menu" aria-expanded="false">${ic('ellipsis')}</button></div>`; }).join('')}
    ${!list.length ? emptyBox('calendar-days', 'Sin movimientos este día.', 'calendar-tx', 'Registrar movimiento', false, 'es-sm') : ''}</div>`;
}
trackCalendarHover($('#calGrid'), '.cal-d', cell => cell.querySelector('.cd-n'));
$('#calGrid').addEventListener('click', e => {
  const out = e.target.closest('[data-out]');
  if (out){ calSel = out.dataset.out; goMonth(calSel.slice(0,7)); $(`#calGrid [data-day="${calSel}"]`)?.focus({preventScroll:true}); return; }
  const b = e.target.closest('[data-day]'); if (!b) return; calSel = b.dataset.day;
  placeCalendarDisc($('#calGrid'), 'ink', b.querySelector('.cd-n'));
  document.querySelectorAll('#calGrid .cal-d').forEach(x => {
    const selected=x===b;
    x.classList.toggle('sel',selected);
    x.setAttribute('aria-pressed',String(selected));
    x.tabIndex=selected?0:-1;
  });
  renderCalDay();
  if(innerWidth<=700&&e.detail)requestAnimationFrame(()=>{const el=$('#calDay'),header=document.querySelector('.topbar'),gap=getComputedStyle(header).position==='sticky'?header.getBoundingClientRect().height:0;window.scrollTo({top:scrollY+el.getBoundingClientRect().top-gap-12,behavior:reduceMotion()?'instant':'smooth'});});
});
$('#calGrid').addEventListener('keydown', e => {
  const day=e.target.closest('[data-day]'), offset={ArrowLeft:-1,ArrowRight:1,ArrowUp:-7,ArrowDown:7}[e.key];
  if(!day || (!offset && !['Home','End','PageUp','PageDown'].includes(e.key)))return;
  e.preventDefault();
  const iso=day.dataset.day, m=currentMonth, weekday=(new Date(iso+'T00:00:00Z').getUTCDay()+6)%7;
  // Inicio y Fin van al principio y al final de la semana; Re Pág y Av Pág, al mismo día del mes vecino. Salir del mes lo cambia.
  const shift=n=>{const to=shiftMonth(m,n);return dateFor(to,Math.min(Number(iso.slice(8)),daysIn(to)));};
  const target=offset?dateOffset(iso,offset):e.key==='Home'?dateOffset(iso,-weekday):e.key==='End'?dateOffset(iso,6-weekday):shift(e.key==='PageUp'?-1:1);
  if(target.slice(0,7)!==m){calSel=target;goMonth(target.slice(0,7));$(`#calGrid [data-day="${target}"]`)?.focus();return;}
  const next=$(`#calGrid [data-day="${target}"]`);
  next?.click();
  next?.focus();
});

$('#fltText').addEventListener('input', () => {
  if (movSearchFrame) return;
  movSearchFrame = requestAnimationFrame(() => {
    movSearchFrame = 0;
    if (movementsVisible() && movView === 'list') renderMovs(false);
  });
});
// Modo selección: tocar filas para marcarlas y borrarlas juntas (con deshacer)
let selMode = false; const selSet = new Set();
const selBar = document.createElement('div'); selBar.className = 'sel-bar'; selBar.hidden = true; selBar.inert = true; document.body.appendChild(selBar);
function setSelMode(on){
  if (on) inspectedMovement = null;
  selMode = on; selSet.clear(); renderSelUI(); renderMovs();
}
function renderSelUI(){
  $('#btnSelect').setAttribute('aria-label',selMode?'Cancelar selección':'Seleccionar movimientos');
  $('#btnSelect').setAttribute('aria-pressed',String(selMode));
  $('#btnSelect').classList.toggle('on', selMode);
  $('#btnSelect .sel-ic').innerHTML = ic(selMode ? 'x' : 'list-checks'); $('#btnSelect .sel-t').textContent = selMode ? 'Cancelar' : 'Seleccionar';
  selBar.hidden = !selMode; selBar.inert = !selMode; document.body.classList.toggle('sel-on', selMode); document.documentElement.toggleAttribute('data-selecting', selMode);
  // Mantén la cifra visible hasta terminar el cierre.
  if (!selMode) return;
  const selTot = selSet.size ? `<span class="sel-total"><i> · </i>${fmt(sum(state.transactions.filter(t => selSet.has(t.id))))}</span>` : '';
  selBar.innerHTML = `<span><b>${selSet.size}</b> ${selSet.size === 1 ? 'seleccionado' : 'seleccionados'}${selTot}</span>` +
    `<button class="btn sm" data-sel="all" title="Seleccionar todos">${ic('check-check')}<span class="hide-m"> Todos</span></button><button class="btn sm danger" data-sel="del"${selSet.size ? '' : ' disabled'}>${ic('trash-2')} Eliminar</button>`;
}
$('#btnSelect').onclick = () => setSelMode(!selMode);
selBar.addEventListener('click', async e => {
  const b = e.target.closest('[data-sel]'); if (!b) return;
  if (b.dataset.sel === 'all'){
    if (movSearchFrame) renderMovs(false);
    const all = movMatches.every(transaction => selSet.has(transaction.id));
    movMatches.forEach(({id}) => all ? selSet.delete(id) : selSet.add(id));
    renderSelUI();
    renderMovementPage(movPage);
    selBar.querySelector('[data-sel="all"]').focus({preventScroll:true});
    return;
  }
  const ids = [...selSet], profile = activeProfile; if (!ids.length) return;
  if (!(await ask({title:`¿Eliminar ${plural(ids.length, 'movimiento')}?`, msg:'Podrás deshacerlo desde el aviso de abajo.'}))) return;
  if(activeProfile !== profile)return;
  let restore;
  if (!saveChange(() => { restore = removeTransactions(ids); return !!restore; })) return;
  selMode = false; selSet.clear(); renderSelUI(); renderAll(); $('#btnSelect').focus({preventScroll:true});
  toast(`${plural(ids.length, 'movimiento')} ${ids.length === 1 ? 'eliminado' : 'eliminados'}`, {icon:'trash-2', action:'Deshacer', onAction: () => {
    if (activeProfile === profile && saveChange(restore)){ renderAll(); toast('Movimientos restaurados', {icon:'undo-2'}); }
  }});
});
$('#movBody').addEventListener('click', e => {
  if (!selMode) return; const tr = e.target.closest('[data-row]'); if (!tr) return;
  e.stopImmediatePropagation(); const id = tr.dataset.row;
  selSet.has(id) ? selSet.delete(id) : selSet.add(id);
  tr.classList.toggle('picked', selSet.has(id));
  tr.querySelector('.history-edit').setAttribute('aria-pressed',String(selSet.has(id)));
  renderSelUI();
}, true);
$('#movBody').addEventListener('click', e => {
  const ed = e.target.closest('[data-edit]');
  const inspected = e.target.closest('[data-inspect]');
  if (inspected) inspectMovement(inspectedMovement === inspected.dataset.inspect ? null : inspected.dataset.inspect);
  if (ed) openTx(ed.dataset.edit);
});

const movActionMenu=document.createElement('div');movActionMenu.className='mov-action-menu';movActionMenu.setAttribute('role','menu');movActionMenu.setAttribute('aria-label','Acciones del movimiento');movActionMenu.hidden=true;
if('popover' in HTMLElement.prototype)movActionMenu.setAttribute('popover','manual');
movActionMenu.innerHTML=`<button type="button" role="menuitem" data-mov-action="edit">${ic('pencil')}<span>Editar</span></button><button type="button" role="menuitem" data-mov-action="delete">${ic('trash-2')}<span>Eliminar</span></button>`;
document.body.append(movActionMenu);let movAction=null;
function closeMovActionMenu(focus=false){
 if(!movAction)return;const anchor=movAction.anchor;anchor.setAttribute('aria-expanded','false');
 movAction=null;movActionMenu.inert=true;movActionMenu.classList.add('menu-closing');
 // WebKit retira el popover de la capa superior de inmediato: conservarlo hasta terminar la salida.
 const finish=()=>{if(movAction)return;if(movActionMenu.hidePopover&&movActionMenu.matches(':popover-open'))movActionMenu.hidePopover();movActionMenu.hidden=true;};
 clearTimeout(movActionMenu._hideTimer);
 if(reduceMotion())finish();else movActionMenu._hideTimer=setTimeout(finish,MOTION.popup);
 if(focus&&anchor.isConnected)anchor.focus({preventScroll:true});
}
function openMovActionMenu(anchor){
 if(movAction?.anchor===anchor){closeMovActionMenu(true);return;}
 closeMovActionMenu();movAction={anchor,id:anchor.dataset.rowMenu};anchor.setAttribute('aria-expanded','true');movActionMenu.hidden=false;
 clearTimeout(movActionMenu._hideTimer);movActionMenu.inert=false;movActionMenu.classList.remove('menu-closing');
 if(movActionMenu.showPopover&&!movActionMenu.matches(':popover-open'))movActionMenu.showPopover();
 positionMovActionMenu();
 movActionMenu.querySelector('button').focus({preventScroll:true});
}
function positionMovActionMenu(){
 if(!movAction)return;const anchor=movAction.anchor,r=anchor.getBoundingClientRect();
 if(!anchor.isConnected||r.bottom<0||r.top>innerHeight){closeMovActionMenu();return;}
 const w=movActionMenu.offsetWidth,h=movActionMenu.offsetHeight;
 const left=Math.max(12,Math.min(innerWidth-w-12,r.right-w)),below=r.bottom+h+8<innerHeight;
 movActionMenu.style.left=left+'px';movActionMenu.style.top=Math.max(12,below?r.bottom+6:r.top-h-6)+'px';
 movActionMenu.style.transformOrigin=Math.max(0,Math.min(w,r.left+r.width/2-left))+'px '+(below?'top':'bottom');
}
document.addEventListener('click',e=>{const b=e.target.closest('[data-row-menu]');if(b&&!selMode)openMovActionMenu(b);});
document.addEventListener('pointerdown',e=>{if(movAction&&!movActionMenu.contains(e.target)&&!movAction.anchor.contains(e.target))closeMovActionMenu();},true);
let movActionPositionFrame=null;
document.addEventListener('scroll',e=>{if(movAction&&!movActionMenu.contains(e.target)&&!movActionPositionFrame)movActionPositionFrame=requestAnimationFrame(()=>{movActionPositionFrame=null;positionMovActionMenu();});},true);
window.addEventListener('resize',()=>closeMovActionMenu());
movActionMenu.addEventListener('keydown',e=>{
 if(e.key==='Escape'){e.preventDefault();closeMovActionMenu(true);return;}
 if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();const buttons=[...movActionMenu.querySelectorAll('button')],i=buttons.indexOf(document.activeElement);buttons[(i+(e.key==='ArrowDown'?1:-1)+buttons.length)%buttons.length].focus();}
 if(e.key==='Tab')closeMovActionMenu();
});
movActionMenu.addEventListener('click',e=>{
 const b=e.target.closest('[data-mov-action]');if(!b||!movAction)return;const id=movAction.id;closeMovActionMenu();
 if(b.dataset.movAction==='edit')openTx(id);else delTxUndo(id);
});
$('#movFilterToggle').onclick=toggleMovementFilters;
$('#movFilterClear').onclick = () => {
  $('#fltText').value = '';
  $('#fltScope').value = defaultMovementScope();
  // En móvil el tipo pertenece al selector de Resumen; Limpiar no lo cambia.
  for (const id of mobileLayout.matches ? ['#fltCat', '#fltMethod'] : ['#fltType', '#fltCat', '#fltMethod']) $(id).value = '';
  renderMovs(false);
  const trigger = mobileLayout.matches ? $('.mobile-movement-tools [aria-expanded=true]') : $('#movFilterToggle');
  trigger?.focus({preventScroll:true});
};
/* ---------- Diálogo movimiento ---------- */
const txDialog = $('#txDialog');
let txType = 'expense', editingId = null, selCat = null, selMethod = null, txMethodExplicit = false, selGoal = null, contributionGoal = null;
// Las más usadas a la vista; la elegida fuera de ellas ocupa el último lugar mientras el diálogo sigue abierto.
const TX_CATEGORY_LIMIT=9;
let txCategoryPinned=null,txCategoryFits=false;
let txCategoryExpanded=false,txCategorySearchOpen=false,txNewCategoryIcon='svg:tag';
function txCategoryOrder(cats){
 const count={};state.transactions.filter(t=>t.type===txType).forEach(t=>count[t.catId]=(count[t.catId]||0)+1);
 return cats.slice().sort((a,b)=>(count[b.id]||0)-(count[a.id]||0));
}
function txCategoryMarkup(cats){
 const q=($('#txCategorySearch')?.value||'').trim().toLocaleLowerCase();
 let list=txCategoryOrder(cats);
 if(txCategoryExpanded&&q)list=list.filter(c=>c.name.toLocaleLowerCase().includes(q));
 const fits=txCategoryFits=cats.length<=TX_CATEGORY_LIMIT;
 if(!txCategoryExpanded&&!fits){
  const rest=list.slice(TX_CATEGORY_LIMIT-1);list=list.slice(0,TX_CATEGORY_LIMIT-1);
  if(rest.some(c=>c.id===selCat))txCategoryPinned=selCat;
  list.push(rest.find(c=>c.id===txCategoryPinned)||rest[0]);
 }
 // En el alta móvil la búsqueda aparece solo con la lupa, así la cuadrícula no baja.
 $('#txCategorySearchBox').hidden=!txCategoryExpanded||(txDialog.classList.contains('tx-mobile-simple')&&!txCategorySearchOpen&&!q);
 $('#txAllCategories').textContent=txCategoryExpanded?'Ver menos':fits?'Nueva categoría':`Ver todas (${cats.length})`;
 $('#txAllCategories').setAttribute('aria-expanded',String(txCategoryExpanded));
 return list.map(c=>`<button type="button" class="chip${c.id===selCat?' active':''}" data-cat="${esc(c.id)}" title="${esc(c.name)}" aria-pressed="${c.id===selCat}" tabindex="${c.id===selCat||!list.some(x=>x.id===selCat)&&c===list[0]?0:-1}" style="--chip-tint:${soft(c.color)}"><span class="cico" style="background:${soft(c.color)}">${iconHTML(c.icon,c.color)}</span><span class="cn">${esc(c.name)}</span></button>`).join('')||'<span class="small muted">No hay categorías que coincidan.</span>';
}
function resetTxCategoryUI(){
 txCategoryPinned=null;txCategoryExpanded=false;txCategorySearchOpen=false;$('#txCategorySearch').value='';$('#txCategoryEditor').hidden=true;$('#txNewCategory').setAttribute('aria-expanded','false');
}
function openTxCategoryEditor(){
 const box=$('#txCategoryEditor');motionResize($('#txForm .dlg-body'),()=>{box.hidden=false;});$('#txNewCategory').setAttribute('aria-expanded','true');$('#txCategoryError').textContent='';
 const hasAhorro = catsOf('expense').some(c => c.name.toLocaleLowerCase() === 'ahorro');
 $('#txCategoryName').value=contributionGoal ? (hasAhorro ? 'Aportes a metas' : 'Ahorro') : '';
 txNewCategoryIcon=contributionGoal ? 'svg:piggy-bank' : 'svg:tag';
 $('#txCategoryColor').value=PALETTE[state.categories.length%PALETTE.length];paintTxCategoryIcon();
 motionAnimate(box,[{opacity:0,transform:'translateY(6px)'},{opacity:1,transform:'none'}]);
 $('#txCategoryName').focus();
}
function paintTxCategoryIcon(){const button=$('#txCategoryIcon');button.innerHTML=ic('shapes')+'<span>Ícono</span>';}
function createTxCategory(){
 const name=$('#txCategoryName').value.trim(),error=$('#txCategoryError');
 if(!name){error.textContent='Escribe un nombre para la categoría.';$('#txCategoryName').focus();return;}
 if(catsOf(txType).some(c=>c.name.toLocaleLowerCase()===name.toLocaleLowerCase())){error.textContent='Ya existe una categoría con ese nombre, incluso si está archivada.';return;}
 const c={id:uid(),name,icon:txNewCategoryIcon,type:txType,color:$('#txCategoryColor').value,defaultBudget:0};
 const saving=c.type==='expense'&&roleOf(c)==='save';
 if(contributionGoal && !saving){
   error.textContent='Usa un nombre o un ícono de ahorro para esta categoría.';
   return;
 }
 if(!saveChange(() => {
   state.categories.push(c);
   if(c.type==='expense')(state.settings.savingCategories??={})[c.id]=saving;
 }, txDialog))return;
 txDialog.querySelector('.dialog-save-error')?.remove();
 selCat=c.id;dirty=new Set(Object.keys(VIEWS));
 $('#txCategoryEditor').hidden=true;$('#txNewCategory').setAttribute('aria-expanded','false');$('#txCategorySearch').value='';txCategoryExpanded=false;renderTxChips();
 if(txDialog.classList.contains('tx-mobile-simple'))setMobileTxPanel(null);
 toast('Categoría creada y seleccionada',{icon:'check'});$('#fAmount').focus({preventScroll:true});
}
$('#txAllCategories').onclick=()=>{
 // Con todas a la vista, el enlace solo sirve para crear.
 if(txCategoryFits&&!txCategoryExpanded){openTxCategoryEditor();return;}
 txCategoryExpanded=!txCategoryExpanded;$('#txCategorySearch').value='';renderTxChips();if(txCategoryExpanded&&!txPhone.matches)$('#txCategorySearch').focus({preventScroll:true});
};
$('#txCategorySearch').addEventListener('input',renderTxChips);
$('#txNewCategory').onclick=openTxCategoryEditor;
$('#txCancelCategory').onclick=()=>{motionResize($('#txForm .dlg-body'),()=>{$('#txCategoryEditor').hidden=true;});$('#txNewCategory').setAttribute('aria-expanded','false');($('#txNewCategory').getClientRects().length?$('#txNewCategory'):$('#txAllCategories')).focus();};
$('#txCreateCategory').onclick=createTxCategory;
$('#txCategoryName').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();e.stopPropagation();createTxCategory();}});
$('#txCategorySearch').addEventListener('keydown',e=>{if(e.key==='Enter')e.preventDefault();});
$('#txCategoryIcon').onclick=()=>openIcon(icon=>{txNewCategoryIcon=icon;paintTxCategoryIcon();},{color:$('#txCategoryColor').value,soft:true,onColor:color=>{$('#txCategoryColor').value=color;paintTxCategoryIcon();}},txNewCategoryIcon);
$('#txCategoryColor').addEventListener('input',paintTxCategoryIcon);

// La sugerencia se deriva de movimientos guardados del perfil: no del formulario cancelado.
function suggestedTxMethod(catId,type){
  const methods=state.settings.methods||[];
  const recent=state.transactions.filter(t=>t.type===type&&!isPlanned(t)&&(!t.method||methods.includes(t.method)))
    .slice().sort((a,b)=>(Number(b.created)||0)-(Number(a.created)||0)||b.date.localeCompare(a.date));
  const previous=recent.find(t=>t.catId===catId)||recent[0];
  return previous?(previous.method||''):(methods[0]||'');
}
function renderTxChips(){
  if (txDialog.open && !mobileLayout.matches) motionResize($('#txForm .dlg-body'), paintTxChips); else paintTxChips();
}
function paintTxChips(){
  const cats = contributionGoal ? activeSavingCats() : catsOf(txType).filter(c => !c.archived || c.id === selCat);
  // Nada se elige por la persona: una categoría marcada de antemano guardaba gastos donde no iban. Solo se marca cuando no hay otra opción.
  if (!cats.some(c => c.id === selCat)) { const open = cats.filter(c => !c.archived); selCat = open.length === 1 || contributionGoal ? txCategoryOrder(open)[0]?.id || null : null; }
  const gf = $('#fGoalField'), goals = myGoals().filter(g => !goalDone(g) || g.id === selGoal);
  gf.hidden = !!contributionGoal || !((txType === 'income' || isSavingCat(selCat) || (editingId && selGoal)) && goals.length);
  if (!gf.hidden) paintOptions($('#fGoalChips'), `<button type="button" class="chip${!selGoal ? ' active' : ''}" aria-pressed="${!selGoal}" tabindex="${selGoal ? -1 : 0}" data-goal="">Ninguna</button>` +
    goalsSorted().map(g => `<button type="button" class="chip${g.id === selGoal ? ' active' : ''}" aria-pressed="${g.id === selGoal}" tabindex="${g.id === selGoal ? 0 : -1}" data-goal="${esc(g.id)}"><span class="cico" style="background:${soft(g.color)}">${iconHTML(g.icon, g.color)}</span>${esc(g.name)}</button>`).join(''));
  const categoryMarkup = txCategoryMarkup(cats);
  const needsSavingCategory = contributionGoal && !cats.length;
  txDialog.classList.toggle('needs-saving-category', !!needsSavingCategory);
  paintOptions($('#fCatChips'), needsSavingCategory ? '' : categoryMarkup);
  $('#txAllCategories').hidden = !!needsSavingCategory;
  $('#txCategoryNote').textContent = needsSavingCategory ? 'Crea una categoría de ahorro para aportar.' : contributionGoal ? 'Categorías de ahorro activas' : '';
  // «Nueva categoría» acompaña a la lista completa; las más usadas quedan solas.
  $('#txCategoryTools').hidden = !needsSavingCategory && !txCategoryExpanded && cats.length > 0;
  if(selMethod==null)selMethod=suggestedTxMethod(selCat,txType);
  const ms=[...new Set([...(state.settings.methods||[]),...(selMethod?[selMethod]:[]),''])];
  $('#fMethodChips').innerHTML=ms.map(m=>`<button type="button" class="chip${(m||'')===(selMethod||'')?' active':''}" aria-pressed="${(m||'')===(selMethod||'')}" data-method="${esc(m)}">${esc(m||'Sin especificar')}</button>`).join('');
  $('#fMethod').innerHTML=ms.map(m=>`<option value="${esc(m)}">${esc(m||'Sin especificar')}</option>`).join('');
  $('#fMethod').value=selMethod||'';
  if(typeof syncMobileTxUI==='function')syncMobileTxUI();
}
function setTxType(type){
  if(txType!==type){quickExpanded=false;resetTxCategoryUI();if(!txMethodExplicit)selMethod=null;}
  txType = type;
  document.querySelectorAll('#txSeg button').forEach(b => {b.classList.toggle('active', b.dataset.type === type);b.setAttribute('aria-pressed',String(b.dataset.type===type));});
  const paint = () => { paintTxChips(); renderQuick(); };
  if (txDialog.open && !mobileLayout.matches) motionResize($('#txForm .dlg-body'), paint); else paint();
}
$('#txSeg').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  setTxType(b.dataset.type);
  if(txDialog.classList.contains('tx-mobile-simple')) setMobileTxPanel(null);
});
$('#fCatChips').addEventListener('click', e => {
  const button = e.target.closest('[data-cat]');
  if (!button) return;
  const restoreFocus = button === document.activeElement || e.detail === 0;
  selCat = button.dataset.cat;
  if (!txMethodExplicit) selMethod = null;
  renderTxChips();
  if (restoreFocus) $('#fCatChips .chip.active')?.focus({preventScroll:true});
});
$('#fMethodChips').addEventListener('click', e => {
  const button = e.target.closest('[data-method]');
  if (!button) return;
  const restoreFocus = button === document.activeElement || e.detail === 0;
  selMethod = button.dataset.method;
  txMethodExplicit = true;
  renderTxChips();
  if (restoreFocus) $('#fMethodChips .chip.active')?.focus();
});
$('#fGoalChips').addEventListener('click', e => {
  const button = e.target.closest('[data-goal]');
  if (!button) return;
  const restoreFocus = button === document.activeElement || e.detail === 0;
  selGoal = button.dataset.goal || null;
  renderTxChips();
  if (restoreFocus) $('#fGoalChips .chip.active')?.focus({preventScroll:true});
});
$('#fMethod').addEventListener('change', e => { selMethod = e.target.value; txMethodExplicit = true; renderTxChips(); });
arrowGroup($('#fCatChips'), '[data-cat]', true);
arrowGroup($('#fGoalChips'), '[data-goal]', true);
arrowGroup($('#txQuick'), '[data-quick]');
// La categoría enfocada ya está elegida: Enter guarda, como en el monto.
$('#fCatChips').addEventListener('keydown', e => {
  if (e.key !== 'Enter' || e.ctrlKey || e.metaKey || mobileLayout.matches || e.target.dataset.cat !== selCat) return;
  e.preventDefault(); $('#txForm').requestSubmit();
});
// preset: {type, catId, amount, method, desc, date, goalId, contribution}
// Movimientos frecuentes de los últimos 4 meses (misma descripción, categoría y monto) para registrarlos con un toque
function quickPicks(type){
  const from = shiftMonth(thisMonth(), -3) + '-01', today = todayISO(), seen = new Map();
  const categories = new Set(catsActive(type).map(c => c.id));
  for (const t of state.transactions){
    if (t.type !== type || t.date < from || t.date > today || t.recId || t.goalId || !categories.has(t.catId)) continue;
    const key = JSON.stringify([t.catId, (t.desc || '').toLowerCase(), t.amount, t.method || '']);
    const entry = seen.get(key) || {t, n:0};
    if (t.date > entry.t.date) entry.t = t;
    entry.n++;
    seen.set(key, entry);
  }
  return [...seen.values()].filter(x => x.n >= 2).sort((a, b) => b.n - a.n || b.t.date.localeCompare(a.t.date)).slice(0, 6).map(x => x.t);
}
let quickOK = false, quickExpanded = false;
function renderQuick(){
  const el = $('#txQuick'); if (!el) return;
  const list = quickOK ? quickPicks(txType) : [];
  el.hidden = !list.length;
  const first = txPhone.matches ? 3 : 4; // PC: dos columnas, dos filas
  el.innerHTML = list.length ? `<div class="quick-head"><span class="q-l">Frecuentes</span>${list.length>first?`<button type="button" class="quick-toggle" data-quick-toggle aria-controls="txQuickItems" aria-expanded="${quickExpanded}">${quickExpanded?'Ver menos':'Ver más'}</button>`:''}</div><div class="quick-items" id="txQuickItems">` + (quickExpanded?list:list.slice(0,first)).map((t, i) => { const c = getCat(t.catId);
    return `<button type="button" class="q-chip" tabindex="${i ? -1 : 0}" data-quick="${esc(t.id)}" title="${esc(`${t.desc || c.name} · ${t.method || 'Sin especificar'}`)}"><span class="cico" style="background:${soft(c.color)}">${iconHTML(c.icon, c.color)}</span><span class="q-copy">${esc(t.desc || c.name)}<small>${esc(t.method||'Sin especificar')}</small></span><b>${fmt(t.amount)}</b></button>`; }).join('')+'</div>' : '';
}
document.addEventListener('click',e=>{if(!e.target.closest('[data-quick-toggle]'))return;quickExpanded=!quickExpanded;renderQuick();$('#txQuick [data-quick-toggle]')?.focus({preventScroll:true});});

document.addEventListener('click', e => {
  const q = e.target.closest('[data-quick]'); if (!q) return;
  const t = state.transactions.find(x => x.id === q.dataset.quick); if (!t) return;
  $('#fAmount').value = amountField(t.amount); selCat = t.catId; selMethod = t.method || ''; txMethodExplicit=true; $('#fDesc').value = t.desc || '';
  $('#fAmount').dispatchEvent(new Event('input', {bubbles:true}));
  renderTxChips(); q.classList.add('picked'); setTimeout(() => q.classList.remove('picked'), 400);
  if(txDialog.classList.contains('tx-mobile-simple')){
    txDialog.classList.toggle('note-open',!!$('#fDesc').value);syncMobileTxUI();setMobileTxPanel(null);
  }else $('#txForm .dlg-foot button[type=submit]').focus();
});
function openTx(id, preset){
  if(localTabChanged)return toast('⚠️ Hay cambios en otra pestaña. Recarga antes de editar.');
  resetTxCategoryUI();
  quickExpanded=false; editingId = id || null; quickOK = !id && (!preset || Object.keys(preset).every(k => k === 'date'));
  const t = id ? state.transactions.find(x => x.id === id) : null;
  const p = t || preset || {};
  contributionGoal = p.contribution ? myGoals().find(g => g.id === p.goalId) : null;
  if (p.contribution && !contributionGoal) return toast('⚠️ La meta ya no está disponible.');
  $('#txSeg').hidden = !!contributionGoal;
  $('#txContributionGoal').hidden = !contributionGoal;
  $('#txContributionGoal').textContent = contributionGoal?.name || '';
  selCat = p.catId || null; txMethodExplicit=!!t||Object.prototype.hasOwnProperty.call(p,'method'); selMethod=txMethodExplicit?(p.method||''):null; selGoal = p.goalId || null;
  txType = p.type || txType; setTxType(txType);
  $('#txTitle').textContent = t ? 'Editar movimiento' : (preset && preset.goalId) ? 'Aporte a meta' : bothMode ? L(`Nuevo movimiento de ${profOf(activeProfile).name}`, `New transaction for ${profOf(activeProfile).name}`) : 'Nuevo movimiento';
  $('#fAmount').value = amountField(p.amount);
  $('#fDate').value = p.date || todayISO();
  $('#fDesc').value = p.desc || '';
  $('#txAgain').hidden = !!t || !!contributionGoal; $('#txSaved').textContent = '';
  $('#txDelete').style.display = t ? '' : 'none'; $('#txDup').style.display = t ? '' : 'none';
  setTxDetails(false);
  if(typeof prepareMobileTxUI==='function')prepareMobileTxUI();
  showTxDialog();
}
// Fecha y descripción plegadas en teléfono: el resumen muestra lo que se guardará.
function txDetailsLabel(){
  const d = $('#fDate').value, desc = $('#fDesc').value.trim(), today = todayISO();
  const dateText = !d || d === today ? 'Hoy' : d === BudgetFinance.dateOffset(today, -1) ? 'Ayer' : fmtDateLong(d);
  const hintText = txDialog.classList.contains('details-open') ? 'Ocultar detalles' : desc || 'Fecha y descripción';
  // WebKit puede cancelar el click si el change del campo reemplaza el texto
  // del botón pulsado. Conserva sus nodos cuando la etiqueta no cambia.
  if($('#txMoreDate').textContent!==dateText)$('#txMoreDate').textContent=dateText;
  if($('#txMoreHint').textContent!==hintText)$('#txMoreHint').textContent=hintText;
  $('#txMore').classList.toggle('has-desc', !!desc);
}
function setTxDetails(open){
  txDialog.classList.toggle('details-open', open);
  $('#txMore').setAttribute('aria-expanded', String(open));
  txDetailsLabel();
}
$('#txMore').onclick = () => {
  const details=$('#txDetails'),body=txDialog.querySelector('.dlg-body'),open=$('#txMore').getAttribute('aria-expanded')!=='true';
  setTxDetails(open);
  if(!open){dpClose();return;}
  $('#fDateField .dp-trigger').focus({preventScroll:true});
  keepTxFieldVisible(details.offsetHeight+16<=body.clientHeight?details:document.activeElement);
};
for (const ev of ['input','change']){ $('#fDate').addEventListener(ev, txDetailsLabel); $('#fDesc').addEventListener(ev, txDetailsLabel); }
// Borra con opción de deshacer (sin pedir confirmación)
// Solo al eliminar (y, en el móvil, al marcar una compra): la fila se funde y cierra su hueco antes de redibujar; filtrar o cambiar de mes sigue siendo instantáneo.
function exitRow(row){
  if (!row?.offsetHeight) return Promise.resolve();
  const reduced = reduceMotion(), h = row.offsetHeight + 'px';
  row.inert = true; row.style.overflow = 'hidden';
  // Cada tramo lleva su propia curva: primero el fundido, después el cierre del hueco.
  return row.animate(reduced ? [{opacity:1,easing:MOTION.ease},{opacity:0}] : [{opacity:1,height:h,easing:MOTION.ease},{opacity:0,height:h,offset:MOTION.fast / (MOTION.fast + MOTION.popup),easing:MOTION.ease},{opacity:0,height:'0px',paddingTop:0,paddingBottom:0,marginTop:0,marginBottom:0}],
    {duration:reduced ? MOTION.fast : MOTION.fast + MOTION.popup, fill:'forwards'}).finished.catch(() => {});
}
// Al quitar una fila, el foco pasa a la que ocupa su lugar (o a la anterior) y no al inicio de la página.
function focusRowAt(rows, index, target){
  if (index < 0 || document.activeElement && document.activeElement !== document.body) return;
  const all = [...document.querySelectorAll(rows)].filter(row => row.getClientRects().length);
  all[Math.min(index, all.length - 1)]?.querySelector(target)?.focus({preventScroll:true});
}
function delTxUndo(id){
  const profile = activeProfile, index = [...document.querySelectorAll('#movBody [data-row]')].findIndex(row => row.dataset.row === id);
  const t = state.transactions.find(x => x.id === id);
  if (!t) return false;
  let restore;
  if (!saveChange(() => { restore = removeTransactions([id]); }, txDialog)){
    renderAll();
    return false;
  }
  exitRow(document.querySelector(`#movBody [data-row="${CSS.escape(id)}"]`)).then(() => { renderAll(); focusRowAt('#movBody [data-row]', index, '.history-edit'); });
  toast('Movimiento eliminado', {icon:'trash-2', action:'Deshacer', onAction: () => {
    if (activeProfile !== profile || !saveChange(restore)) return;
    const month = displayedCycle() ? cycleMonthForDate(t.date) : t.date.slice(0,7);
    if (month !== currentMonth){ currentMonth = month; monthInput.value = month; }
    renderAll(); flashRow(t.id); toast('Movimiento restaurado', {icon:'undo-2'});
  }});
  return true;
}
function revealMovementRow(id){
  if (movementsVisible() && movView === 'list'){
    const index = movMatches.findIndex(transaction => transaction.id === id);
    const page = Math.floor(index / MOV_PAGE_SIZE);
    if (index >= movMobileLimit){
      movMobileLimit = (page+1)*MOV_PAGE_SIZE;
      renderMovementPage(movPage);
    }
  }
  return document.querySelector(`#movBody [data-row="${CSS.escape(id)}"]`);
}
// Señala el movimiento persistido en la vista actual sin cambiar filtros ni foco.
function highlightSaved(id){
  const row = revealMovementRow(id);
  const selectorId = CSS.escape(id);
  const recent = document.querySelector(`[data-go-tx="${selectorId}"]`);
  const calendar = document.querySelector(`#calDay [data-row-menu="${selectorId}"]`)?.closest('.prow');
  const target = [row, recent, calendar].find(candidate => candidate?.getClientRects().length);
  if (!target) return;
  markSaved(target);
  if (document.documentElement.dataset.motionInput !== 'keyboard' && target.getBoundingClientRect().top > innerHeight - 80) {
    target.scrollIntoView({block:'center', behavior:reduceMotion()?'instant':'smooth'});
  }
}
function flashRow(id){markSaved(revealMovementRow(id));}
function removeTransactions(ids){
  const profile = activeProfile, selected = new Set(ids), removed = [];
  state.transactions = state.transactions.filter((transaction, index) => {
    if (!selected.has(transaction.id)) return true;
    removed.push({transaction, index});
    return false;
  });
  if (!removed.length) return null;
  return () => {
    if (profile !== activeProfile || localTabChanged || localRecovery) return false;
    const existing = new Set(state.transactions.map(t => t.id));
    for (const {transaction, index} of removed){
      if (!existing.has(transaction.id)) state.transactions.splice(Math.min(index, state.transactions.length), 0, transaction);
    }
    return true;
  };
}
$('#fAmount').addEventListener('input', () => { $('#txSaved').textContent = ''; });
// «Guardar y agregar otro»: conserva fecha, categoría y método; vacía monto y nota.
let txKeepOpen = false;
function saveTxAndContinue(){
  if ($('#txAgain').hidden || mobileLayout.matches) return;
  txKeepOpen = true;
  try { $('#txForm').requestSubmit(); } finally { txKeepOpen = false; }
}
$('#txAgain').onclick = saveTxAndContinue;
$('#txForm').addEventListener('keydown', e => {
  if (e.key !== 'Enter' || !(e.ctrlKey || e.metaKey) || e.defaultPrevented) return;
  e.preventDefault(); saveTxAndContinue();
});
// Lo guardado y, si la categoría tiene presupuesto, lo que queda en el período.
function txSavedText(t){
  const text = `${fmt(t.amount)} en ${getCat(t.catId).name}`;
  const row = t.type === 'expense' && !isSavingTx(t) && budgetRows(currentMonth, 'expense', displayedCycle()).find(r => r.c.id === t.catId);
  if (!row?.budget) return text;
  const left = Math.round((row.budget - row.real) * 100) / 100;
  return `${text} · ${left < 0 ? fmt(-left) + ' de exceso' : 'Quedan ' + fmt(left)}`;
}
$('#txForm').addEventListener('submit', e => {
  e.preventDefault();
  if(localTabChanged)return toast('⚠️ Recarga para incorporar los cambios de otra pestaña.');
  if(!$('#txCategoryEditor').hidden){$('#txCategoryName').focus();$('#txCategoryError').textContent='Crea la categoría o cancela su edición antes de guardar.';return;}
  const amount = Math.round(parseFloat($('#fAmount').value) * 100) / 100, amountIssue = amountError($('#fAmount'));
  if (amountIssue) return fieldError($('#fAmount'), amountIssue);
  if (contributionGoal){
    if (!myGoals().some(g => g.id === contributionGoal.id)) return toast('⚠️ La meta ya no está disponible.');
    if (!activeSavingCats().some(c => c.id === selCat)){
      renderTxChips();
      const category = $('#fCatChips .chip.active') || $('#txNewCategory');
      category.focus();
      return;
    }
  }
  if (!selCat){
    if(txDialog.classList.contains('tx-mobile-simple')&&!txDialog.classList.contains('category-open')) $('#mobileTxCategory').click();
    return fieldError($('#txAllCategories'), 'Elige una categoría');
  }
  const desc = $('#fDesc').value.trim();
  if (!BudgetFinance.validDate($('#fDate').value)) return fieldError($('#fDate'), 'Elige una fecha válida');
  const data = {type:txType, amount, catId:selCat, date:$('#fDate').value, method:selMethod, desc,
    goalId: contributionGoal?.id || (selGoal && !$('#fGoalField').hidden ? selGoal : undefined)};
  const transaction = editingId && state.transactions.find(t => t.id === editingId);
  if (editingId && !transaction) return toast('⚠️ El movimiento ya no está disponible. Cierra y vuelve a abrir el formulario.');
  const savedId = editingId || uid();
  if (!saveChange(() => {
    if (transaction) Object.assign(transaction, data);
    else state.transactions.push({id:savedId, created:Date.now(), ...data});
  }, txDialog)) return;
  if (!txKeepOpen) txDialog.close();
  const mov = displayedCycle()?cycleMonthForDate(data.date):data.date.slice(0,7);
  if (mov !== currentMonth){ currentMonth = mov; monthInput.value = mov; }
  renderAll();
  if (!editingId) playSound('add');
  if (txKeepOpen){
    txDialog.querySelector('.dialog-save-error')?.remove();
    $('#fAmount').value = ''; $('#fDesc').value = ''; txDialog._draft = false;
    $('#txSaved').innerHTML = ic('check') + `<span>${esc(`${fmt(amount)} en ${getCat(selCat).name}`)}</span>`;
    motionAnimate($('#txSaved'), [{opacity:0, transform:'translateY(4px)'}, {opacity:1, transform:'none'}]);
    $('#fAmount').focus({preventScroll:true});
    return;
  }
  const profile = activeProfile;
  if (editingId) toast('Movimiento actualizado', {saved:true});
  else toast(txSavedText(data), {saved:true, timed:true, action:'Deshacer', onAction: () => {
    if (activeProfile !== profile || !saveChange(() => !!removeTransactions([savedId]))) return;
    renderAll(); toast('Registro deshecho', {icon:'undo-2'});
  }});
  requestAnimationFrame(() => highlightSaved(savedId));
});
// En el celular, Eliminar y Duplicar quedan como íconos para que quepan los cuatro botones
$('#txDelete').innerHTML = ic('trash-2') + '<span class="hide-m">Eliminar</span>'; $('#txDelete').setAttribute('aria-label', 'Eliminar'); $('#txDelete').title = 'Eliminar';
$('#txDup').innerHTML = ic('copy') + '<span class="hide-m">Duplicar</span>'; $('#txDup').setAttribute('aria-label', 'Duplicar');
$('#txDup').onclick = () => {
  const t = state.transactions.find(x => x.id === editingId); if (!t) return;
  txDialog.close();
  setTimeout(() => { openTx(null, {type:t.type, catId:t.catId, amount:t.amount, method:t.method, desc:t.desc, goalId:t.goalId, date:todayISO()}); $('#txTitle').textContent = 'Duplicar movimiento'; }, 120);
};
$('#txDelete').onclick = () => {
  if (delTxUndo(editingId)) txDialog.close();
};
$('#fab').onclick = () => openTx(null, activeTab()==='movs' && movView==='cal' && calSel ? {date:calSel} : {}); // el + respeta el día seleccionado en Calendario
// N registra un movimiento desde cualquier sección, salvo al escribir o con un diálogo abierto. Se apaga en Ajustes → Apariencia (WCAG 2.1.4).
const SHORTCUT_KEY = 'budgetPlanner.shortcut';
let shortcutOn = true;
try { shortcutOn = localData.readText(SHORTCUT_KEY) !== 'off'; } catch(e) { /* Sin preferencia guardada: atajo activo. */ }
function setShortcut(on){
  shortcutOn = on;
  try { localData.writeText(SHORTCUT_KEY, on ? 'on' : 'off'); } catch(e) { /* Se aplica aunque no se pueda recordar. */ }
  updateCreationControls();
}
document.addEventListener('keydown', e => {
  if (!shortcutOn || e.key?.toLowerCase() !== 'n' || e.ctrlKey || e.metaKey || e.altKey || e.repeat || e.defaultPrevented) return;
  if ($('#fab').hidden || document.querySelector('dialog[open]') || dpS || ppS || e.target.closest?.('input,textarea,select,[contenteditable],[role=combobox]')) return;
  e.preventDefault(); $('#fab').click();
});
// En la barra táctil, el botón se desvanece al desplazar y vuelve de inmediato al enfocarlo con el teclado.
const fabDock=matchMedia('(max-width:600px), (max-width:960px) and (max-height:500px) and (pointer:coarse)');
const fabTouch=matchMedia('(pointer:coarse)');
const creationButton=$('#fab');
let fabScrollTimer;
function showFloatingNew(){clearTimeout(fabScrollTimer);creationButton.classList.remove('fab-scroll-hidden');}
function fadeFloatingNewOnScroll(){
  if(!fabDock.matches||!fabTouch.matches)return;
  if(creationButton.hidden||document.querySelector('dialog[open]')||creationButton.matches(':focus-visible'))return;
  creationButton.classList.add('fab-scroll-hidden');
  clearTimeout(fabScrollTimer);
  fabScrollTimer=setTimeout(showFloatingNew,360);
}
window.addEventListener('scroll',fadeFloatingNewOnScroll,{capture:true,passive:true});
creationButton.addEventListener('focus',showFloatingNew);
fabTouch.addEventListener('change',showFloatingNew);
fabDock.addEventListener('change',()=>{showFloatingNew();updateCreationControls();moveViewInd();});
const txPhone=matchMedia('(max-width:700px), (max-width:960px) and (max-height:500px) and (pointer:coarse)');
function showTxDialog(){
 resizeTxViewport();
 txDialog.showModal();
 // Dentro del mismo toque: Safari solo permite abrir el teclado durante la activación del usuario.
 $('#fAmount').focus({preventScroll:true});
 txDialog.querySelector('.dlg-body').scrollTop=0;
}
// En el celular el teclado tapa la parte baja de la pantalla: la hoja se apoya sobre él y el campo activo queda a la vista.
function keepTxFieldVisible(field=document.activeElement){
 let body=txDialog.querySelector('.dlg-body');if(!txDialog.open||!field||!body.contains(field))return;
 if(txDialog.classList.contains('tx-mobile-simple')){
  const panel=field.closest('.tx-category-panel,.mobile-tx-extras');
  if(panel)body=panel;
  else if(txDialog.matches('.category-open,.options-open'))return;
 }
 const b=body.getBoundingClientRect(),r=field.getBoundingClientRect();
 if(r.bottom>b.bottom-8)body.scrollTop+=r.bottom-b.bottom+8;else if(r.top<b.top+8)body.scrollTop-=b.top+8-r.top;
}
let txViewportRef={w:0,h:0},txViewportFrame=0;
function resizeTxViewport(){
 const root=document.documentElement,vv=window.visualViewport, useVisual=vv&&Math.abs(vv.scale-1)<.02;
 const h=useVisual?vv.height:innerHeight;
 const bottom=useVisual?Math.max(0,Math.ceil(innerHeight-h-vv.offsetTop)):0;
 // Escribir una variable en la raíz recalcula toda la página: solo cuando cambia.
 if((root.style.getPropertyValue('--visible-bottom')||'0px')!==bottom+'px')root.style.setProperty('--visible-bottom',bottom+'px');
 txDialog.style.setProperty('--tx-viewport',Math.max(0,Math.floor(h)-12)+'px');
 // Teclado abierto (o ventana visible muy baja): la hoja oculta lo secundario para que monto, categoría y Guardar sigan a la vista.
 // La referencia es la mayor altura vista con el mismo ancho (un giro de pantalla la reinicia).
 if(txViewportRef.w!==innerWidth)txViewportRef={w:innerWidth,h:0};txViewportRef.h=Math.max(txViewportRef.h,innerHeight,h);
 txDialog.classList.toggle('kb-open',txPhone.matches&&(bottom>100||h<txViewportRef.h*.75));
}
function scheduleTxViewport(){
 if(txViewportFrame)return;
 txViewportFrame=requestAnimationFrame(()=>{txViewportFrame=0;resizeTxViewport();keepTxFieldVisible();});
}
window.addEventListener('resize',scheduleTxViewport);
window.visualViewport?.addEventListener('resize',scheduleTxViewport);
window.visualViewport?.addEventListener('scroll',scheduleTxViewport);
// Solo los campos editables requieren compensar el teclado. Desplazar un botón
// entre pointerdown y click puede cancelar el toque en WebKit.
txDialog.addEventListener('focusin',e=>{if(e.target.matches('input,textarea,select'))requestAnimationFrame(()=>keepTxFieldVisible());});
resizeTxViewport();
document.querySelectorAll('[data-close]').forEach(b => b.onclick = () => b.closest('dialog').close());

/* Re-dibuja sin perder el campo al que el usuario pasó con Tab o clic */
function keepFocus(render){
  setTimeout(() => {
    const a = document.activeElement, key = a && (a.dataset.bud ? `[data-bud="${a.dataset.bud}"]`
      : a.dataset.act && a.closest('.cat-row') ? `.cat-row[data-id="${a.closest('.cat-row').dataset.id}"] [data-act="${a.dataset.act}"]` : null);
    const pos = key && a.selectionStart != null ? [a.selectionStart, a.selectionEnd] : null;
    render();
    const el = key && document.querySelector(key);
    if (el){ el.focus({preventScroll:true}); try{ if (pos) el.setSelectionRange(...pos); else el.select && el.select(); }catch(e){} }
  }, 0);
}

// Siempre registra un movimiento; cada sección agrega lo suyo desde su cabecera.
function updateCreationControls(){
 const button=$('#fab'),tab=activeTab();
 const inline=fabDock.matches&&tab==='movs'&&movView==='cal';
 // Con barra lateral, el alta vive arriba del menú y no ocupa un margen propio.
 const side=document.documentElement.dataset.desktopNav==='side'&&$('#desktopSidebar .side-create');
 const parent=inline?$('#tab-movs>.toolbar'):side||document.body;
 if(button.parentElement!==parent){
  const focused=document.activeElement===button;
  if(inline||side)parent.append(button);
  else parent.insertBefore(button,$('#toTop').nextSibling);
  button.classList.toggle('calendar-create',inline);
  showFloatingNew();
  if(focused)button.focus({preventScroll:true});
 }
 button.hidden=tab==='settings'&&!side;
 document.documentElement.toggleAttribute('data-fab',!button.hidden);
 document.documentElement.toggleAttribute('data-fab-floating',!button.hidden&&!inline);
 button.title='Nuevo movimiento';button.setAttribute('aria-label',button.title);if(shortcutOn){button.title+=' (N)';button.setAttribute('aria-keyshortcuts','n');}else button.removeAttribute('aria-keyshortcuts');
}
