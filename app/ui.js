// Presupuesto: ui.js — ver README.md del proyecto para responsabilidades y orden de carga.
const cycleCalendarMonths={},cycleSelectedMonths={};
if(cycleEnabled())currentMonth=cycleMonthForDate();
function syncPlanningNavigation(name){
 if(!cycleEnabled())return;
 const was=cycleView(),next=cycleView(name);
 if(was&&!next){cycleSelectedMonths[activeProfile]=currentMonth;currentMonth=cycleCalendarMonths[activeProfile]||thisMonth();}
 else if(!was&&next){cycleCalendarMonths[activeProfile]=currentMonth;currentMonth=cycleSelectedMonths[activeProfile]||cycleMonthForDate();}
 if(was!==next){monthInput.value=currentMonth;dirty=new Set(Object.keys(VIEWS));}
}
function planningHeader(){
 const bothCycles=bothMode&&bothUsesCycles();
 const compact=mobileLayout.matches;
 $('#monthLabel').closest('.month-nav').hidden=!compact&&['analysis','cats','settings'].includes(activeTab());
 const cy=cycleView(),headerCycle=displayedCycle();
 const monthLabel=$('#monthLabel');
 monthLabel.textContent=bothCycles?'Cierre · '+monthShort(currentMonth):headerCycle?'Ciclo · '+monthShort(currentMonth):compact?monthShort(currentMonth):monthLong(currentMonth);
 monthLabel.title=bothCycles?'Elegir mes de cierre de los períodos de ambos usuarios':headerCycle?cycleLabel(currentMonth):'Elegir mes';
 if(compact){
   monthLabel.setAttribute('aria-label',monthLabel.textContent+', elegir período');
   monthLabel.setAttribute('aria-description',bothCycles?'Mes de cierre de ambos usuarios':headerCycle?cycleLabel(currentMonth):monthLong(currentMonth));
 }else{
   monthLabel.removeAttribute('aria-label');
   monthLabel.removeAttribute('aria-description');
 }
 $('#prevM').title=bothCycles?'Cierre anterior':headerCycle?'Ciclo anterior':'Mes anterior';$('#nextM').title=bothCycles?'Cierre siguiente':headerCycle?'Ciclo siguiente':'Mes siguiente';
 const labels=document.querySelectorAll('#tab-dashboard .kpi .label');
 [cy?'Ingresos del ciclo':'Ingresos del mes',cy?'Gastos del ciclo':'Gastos del mes','Saldo acumulado','Tasa de ahorro'].forEach((text,i)=>{if(!labels[i])return;for(const node of labels[i].childNodes)if(node.nodeType===Node.TEXT_NODE&&node.textContent.trim()){node.textContent=text;break;}});
 const copy=$('#btnCopyPrev span');if(copy)copy.textContent=cy?'Copiar ciclo anterior':'Copiar mes anterior';
}
function shortPeriodLabel(m){const p=cyclePeriod(m);return p.start.slice(0,4)!==p.end.slice(0,4)?cycleLabel(m):[p.start,p.end].map(d=>fmtDateLong(d).replace(/\s+\d{4}$/,'')).join(' – ');}
function renderPeriodControls(){
 const cy=cycleEnabled();
 document.querySelectorAll('[data-plan-controls]').forEach(el=>{
  el.dataset.periodMode=cy?'cycle':'calendar';
  el.innerHTML=`<button type="button" class="btn period-trigger" data-period-open aria-haspopup="dialog" aria-controls="periodDialog">${ic('calendar-days')}<span>${cy?'Ciclo · día '+cycleDay():'Mes calendario'}</span>${ic('chevron-down')}</button>${cy?`<span class="period-range" title="${cycleLabel(currentMonth)}">${shortPeriodLabel(currentMonth)}</span>`:''}${el===homePeriodControls?'<button type="button" class="info-tip" aria-label="Ayuda del período" data-tip="El ciclo reúne compras de dos meses en un solo presupuesto. Cada movimiento conserva su fecha y Análisis usa meses calendario.">'+ic('info')+'</button>':''}`;
 });
 const help=$('#tab-budget .toolbar>.info-tip');if(help)help.dataset.tip='Elige mes o ciclo en el calendario. «Copiar mes anterior» trae el plan del período pasado y «Usar como base» lo aplica a los períodos siguientes que no tengan plan propio. Tus movimientos conservan su fecha.';
 planningHeader();
}
let periodDraft=null;
const periodDayGrid=$('#periodDays');
periodDayGrid.innerHTML=Array.from({length:31},(_,index)=>`<button type="button" data-period-day="${index+1}" aria-pressed="false">${index+1}</button>`).join('');
function renderPeriodEditor(){
 const d=periodDraft;
 for(const button of $('#periodBody .period-mode').children){
  const selected=(button.dataset.periodMode==='cycle')===d.enabled;
  button.classList.toggle('active',selected);
  button.setAttribute('aria-pressed',String(selected));
 }
 $('#periodMonthInfo').hidden=d.enabled;
 $('#periodCycleFields').hidden=!d.enabled;
 if(!d.enabled)return;
 for(const button of periodDayGrid.children)button.setAttribute('aria-pressed',String(Number(button.dataset.periodDay)===d.day));
 const {start,end}=cyclePeriod(cycleMonthForDate(todayISO(),d.day),d.day);
 $('#periodExample').textContent=fmtDateLong(start)+' – '+fmtDateLong(end);
 $('#periodShortMonth').hidden=d.day<29;
}
function openPeriodEditor(fromHeader=false,anchor=null){
 periodDraft={enabled:cycleEnabled(),day:cycleDay(),fromHeader};renderPeriodEditor();
 const dialog=$('#periodDialog'),card=anchor?.closest('#desktopSidebar .desktop-period-host');
 // Desde la barra ancha, el período se abre pequeño junto a su tarjeta en lugar de centrado.
 const anchored=Boolean(card);
 dialog.classList.toggle('anchored',anchored);
 dialog.showModal();
 if(anchored){
  const box=card.getBoundingClientRect();
  dialog.style.left=Math.round(card.closest('#desktopSidebar').getBoundingClientRect().right+12)+'px';
  const top=Math.round(Math.max(12,Math.min(box.top,innerHeight-dialog.offsetHeight-12))),from=anchor.offsetParent?anchor.getBoundingClientRect():box;
  dialog.style.top=top+'px';
  // Crece desde la altura del botón, también cuando el borde de la ventana sube el diálogo.
  dialog.style.transformOrigin=`left ${Math.round(from.top+from.height/2-top)}px`;
 }else{dialog.style.left='';dialog.style.top='';dialog.style.transformOrigin='';}
}
document.addEventListener('click',e=>{const trigger=e.target.closest('[data-period-open]');if(trigger)openPeriodEditor(false,trigger);});
document.addEventListener('click',e=>{
 if(!periodDraft||!e.target.closest('#periodDialog'))return;
 const mode=e.target.closest('[data-period-mode]'),day=e.target.closest('[data-period-day]');
 if(mode){periodDraft.enabled=mode.dataset.periodMode==='cycle';renderPeriodEditor();}
 if(day){periodDraft.day=Number(day.dataset.periodDay);renderPeriodEditor();}
 if(e.target.closest('#periodApply')){
  if(!setPlanningMode(periodDraft.enabled,periodDraft.day))return;
  $('#periodDialog').close();
  const trigger = periodDraft.fromHeader ? $('#monthLabel') : activeTab()==='dashboard' ? homePeriodControls.querySelector('[data-period-open]') : $('.tab.active [data-period-open]');
  trigger?.focus({preventScroll:true});
 }
});
function setPlanningMode(enabled,day=cycleDay()){
 const wasEnabled=cycleEnabled(),previousDay=cycleDay(),was=cycleView();
 if(wasEnabled===enabled&&previousDay===day)return true;
 const scope=$('#fltScope'),followPeriod=scope.value===defaultMovementScope();
 if(!saveChange(()=>{
  state.settings.budgetCycle={...cycleConfig(),enabled,day};
  if(wasEnabled!==enabled||day!==previousDay)state.settings.lastClose=enabled?cycleBudgetKey(cycleMonthForDate()):thisMonth();
 },$('#periodDialog')))return false;
 if(was)cycleSelectedMonths[activeProfile]=currentMonth;else cycleCalendarMonths[activeProfile]=currentMonth;
 currentMonth=enabled?cycleMonthForDate():cycleCalendarMonths[activeProfile]||thisMonth();
 cycleSelectedMonths[activeProfile]=enabled?currentMonth:cycleSelectedMonths[activeProfile];monthInput.value=currentMonth;
 if(followPeriod)scope.value=defaultMovementScope();
 renderAll();toast(enabled?'Ciclo activo: '+cycleLabel(currentMonth):'Vista por mes calendario');return true;
}
let planningToday=todayISO();
function refreshPlanningDate(){
 const today=todayISO();if(document.querySelector('dialog[open]')||localRecovery||localTabChanged)return;
 if(today!==planningToday){
  const previous=displayedCycle()?cycleMonthForDate(planningToday):planningToday.slice(0,7);
  planningToday=today;_txIdx=null;
  if(currentMonth===previous){currentMonth=displayedCycle()?cycleMonthForDate(today):thisMonth();monthInput.value=currentMonth;}
  renderAll();maybeMonthClose();
 }

}
window.addEventListener('focus',refreshPlanningDate);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshPlanningDate();});
setInterval(refreshPlanningDate,60000);
document.addEventListener('click',e=>{const b=e.target.closest('[data-plan-mode]');if(b)setPlanningMode(b.dataset.planMode==='cycle');});
document.addEventListener('change',e=>{if(e.target.matches('[data-cycle-day]'))setPlanningMode(true,Number(e.target.value));});
function renderCycleSaveCard(){
 const m=currentMonth,sv=cycleSavings(m),own=(state.settings.savePctM||{})[cycleBudgetKey(m)]!=null,mode=saveMode();
 $('#budSave').innerHTML=`<h2 class="section-title">${ic('piggy-bank')} Meta de ahorro del ciclo</h2><div class="sv-form"><label class="sv-l" for="svPct">Meta</label><div class="sv-c"><span class="sv-in"><input type="number" id="svPct" min="0" max="100" step="1" value="${sv.pct||''}" placeholder="20"><i>%</i></span></div><span class="sv-l">Aplica a</span><label class="check sv-c"><input type="checkbox" id="svAll"${own?'':' checked'}><span>Meta general${own?' · excepción en este ciclo':''}</span></label><span class="sv-l">Cuenta como ahorro</span><div class="seg sv-c"><button type="button" data-svmode="set" class="${mode==='set'?'active':''}">Lo que separo</button><button type="button" data-svmode="left" class="${mode==='left'?'active':''}">Lo que sobra</button></div></div><div class="sv-tip"><b>${fmt(sv.saved)}</b> ${sv.pct?'de '+fmt(sv.target):'ahorrados en el ciclo'}${sv.rate!=null?' · '+sv.rate.toFixed(1)+'%':''}</div>`;
}

const hexLum = hex => { const h = String(hex || '').replace('#',''); if (h.length !== 6) return .4;
  const [r,g,b] = [0,2,4].map(i => parseInt(h.substr(i,2),16) / 255).map(v => v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4));
  return .2126 * r + .7152 * g + .0722 * b; };
const mixHex = (hex, to, t) => { const a = hex.replace('#',''), b = to.replace('#','');
  return '#' + [0,2,4].map(i => Math.round(parseInt(a.substr(i,2),16) * (1 - t) + parseInt(b.substr(i,2),16) * t).toString(16).padStart(2,'0')).join(''); };

// Categorías, metas y perfiles se distinguen por su ícono, no por un color: el color queda para ingresos, gastos, saldo y ahorro (DESIGN.md).
const soft = () => 'var(--icon-tile)';
// Cambia la luminosidad conservando el tono (para que un pastel dé un trazo del mismo color, no gris)
function toneHex(hex, light, minSat){
  let [r,g,b] = [1,3,5].map(i => parseInt(hex.substr(i,2),16) / 255);
  const mx = Math.max(r,g,b), mn = Math.min(r,g,b), d = mx - mn; let h = 0, sat = 0;
  if (d){ sat = d / (1 - Math.abs(mx + mn - 1)); h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; if (h < 0) h += 360; }
  if (d) sat = Math.max(sat, minSat);
  const c = (1 - Math.abs(2 * light - 1)) * sat, x = c * (1 - Math.abs((h / 60) % 2 - 1)), m = light - c / 2;
  const [r1,g1,b1] = h < 60 ? [c,x,0] : h < 120 ? [x,c,0] : h < 180 ? [0,c,x] : h < 240 ? [0,x,c] : h < 300 ? [x,0,c] : [c,0,x];
  return '#' + [r1,g1,b1].map(v => Math.round((v + m) * 255).toString(16).padStart(2,'0')).join('');
}
// El trazo toma la tinta del marco (--icon-ink), igual en claro y oscuro.
const strokeOn = () => 'currentColor';
const isV = ic => typeof ic === 'string' && ic.startsWith('svg:');
VICONS.ellipsis = '<circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/>';
const svgIcon = (name, stroke) => VICONS[name = VICONS[name] ? name : 'circle-help'] ? `<svg class="vi" viewBox="0 0 24 24" fill="none" stroke="${stroke}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${VICONS[name]}</svg>` : '❔';
// Ícono de categoría/meta: emoji o vectorial. solidBg = color de fondo sólido (logo) para elegir trazo blanco u oscuro
function iconHTML(icon, color, solidBg){
  if (!icon) icon = 'svg:circle-help';
  if (!isV(icon)) return esc(icon);
  const stroke = solidBg ? (hexLum(solidBg) > .45 ? '#1b2232' : '#ffffff') : strokeOn(color);
  return svgIcon(icon.slice(4), stroke);
}
const iconText = c => isV(c.icon) ? c.name : c.icon + ' ' + c.name; // para <option> y leyendas de gráficos
// Íconos de la interfaz (pestañas, tarjetas): emoji o vectorial según Ajustes
const UI_MAP = {'👥':'users','🔤':'type','📊':'chart-pie','🧾':'receipt','🎯':'target','🔁':'repeat','🐷':'piggy-bank','📈':'chart-line','🏷️':'tags','⚙️':'settings','⬇️':'arrow-down','⬆️':'arrow-up','⚖️':'scale','🔮':'telescope','💸':'trending-down','💰':'wallet','💾':'save','☁️':'cloud','💳':'credit-card','🧹':'triangle-alert','🎨':'palette','📥':'download','❓':'circle-help','🗑️':'trash-2'};
const ic = n => svgIcon(n, 'currentColor');
const pctTxt = p => p > 999 ? '+999%' : Math.round(p) + '%';
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
// Estado vacío: ícono en el color del tema + texto + acción opcional. row=true para cuadros pequeños
function emptyBox(icon, text, act, label, row, cls){
  const b = act ? `<button class="btn sm" data-empty="${act}">${ic(act === 'budget' ? 'target' : 'plus')} ${label}</button>` : '';
  return row ? `<div class="es-row ${cls || ''}"><div class="empty-ic">${ic(icon)}</div><div class="es-t">${text}</div>${b}</div>`
             : `<div class="empty es ${cls || ''}"><div class="empty-ic">${ic(icon)}</div><div class="es-t">${text}</div>${b}</div>`;
}
const helpPanel = document.createElement('div');
helpPanel.className = 'help-panel';
helpPanel.setAttribute('aria-hidden', 'true');
helpPanel.hidden = true;
document.body.append(helpPanel);
let helpAnchor = null, helpPinned = false, helpTimer = 0, helpDescriptionId = 0;
function describeHelp(){
  for (const button of document.querySelectorAll('.info-tip[data-tip]')){
    let description = document.getElementById(button.getAttribute('aria-describedby'));
    if (!description){
      description = document.createElement('span');
      description.id = 'help-description-' + ++helpDescriptionId;
      description.hidden = true;
      button.after(description);
      button.setAttribute('aria-describedby', description.id);
    }
    description.textContent = button.dataset.tip;
  }
  if (helpAnchor) positionHelp();
}
function closeHelp(){
  clearTimeout(helpTimer);
  helpAnchor?.classList.remove('show');
  helpAnchor = null;
  helpPinned = false;
  helpPanel.hidden = true;
}
function positionHelp(){
  const anchor = helpAnchor.getBoundingClientRect(), viewport = window.visualViewport;
  const left = (viewport?.offsetLeft || 0) + 8, top = (viewport?.offsetTop || 0) + 8;
  const right = left + (viewport?.width || document.documentElement.clientWidth) - 16;
  const bottom = top + (viewport?.height || innerHeight) - 16;
  if (!anchor.width || anchor.bottom < top || anchor.top > bottom){ closeHelp(); return; }
  helpPanel.style.maxWidth = Math.min(324, Math.max(0, right - left)) + 'px';
  helpPanel.style.maxHeight = Math.max(0, bottom - top) + 'px';
  const {width, height} = helpPanel.getBoundingClientRect();
  const below = anchor.bottom + 8, above = anchor.top - height - 8;
  helpPanel.style.left = Math.max(left, Math.min(anchor.left, right - width)) + 'px';
  helpPanel.style.top = Math.max(top, Math.min(below + height <= bottom ? below : above >= top ? above : below, bottom - height)) + 'px';
}
function showHelp(button, pinned = false){
  clearTimeout(helpTimer);
  if (helpAnchor !== button) closeHelp();
  helpAnchor = button;
  helpPinned = pinned;
  helpPanel.textContent = button.dataset.tip;
  helpPanel.hidden = false;
  button.classList.add('show');
  positionHelp();
}
document.addEventListener('click', e => {
  const tip = e.target.closest('.info-tip');
  if (tip){
    if (helpAnchor === tip && helpPinned) closeHelp();
    else showHelp(tip, true);
    return;
  }
  if (!helpPanel.contains(e.target)) closeHelp();
  const go = e.target.closest('[data-gotab]'); if (go){ e.preventDefault(); showTab(go.dataset.gotab); return; }
  const b = e.target.closest('[data-empty]'); if (!b) return;
  const a = b.dataset.empty;
  if (a === 'expense' || a === 'income') openTx(null, {type:a});
  else if (a === 'tx') openTx();
  else if (a === 'calendar-tx') openTx(null, {date:calSel});
  else if (a === 'budget') showTab('budget');
});
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape' || e.defaultPrevented || !helpAnchor) return;
  e.preventDefault();
  closeHelp();
});
document.addEventListener('focusin', e => {
  const tip = e.target.closest('.info-tip');
  if (tip?.matches(':focus-visible')) showHelp(tip);
  else if (helpAnchor && !helpAnchor.contains(e.target)) closeHelp();
});
document.addEventListener('pointerover', e => {
  if (e.pointerType !== 'mouse') return;
  const tip = e.target.closest('.info-tip');
  if (tip && !tip.contains(e.relatedTarget) && !helpPinned) showHelp(tip);
  if (helpPanel.contains(e.target)) clearTimeout(helpTimer);
});
document.addEventListener('pointerout', e => {
  if (e.pointerType !== 'mouse' || !helpAnchor || helpPinned || helpAnchor.matches(':focus-visible')) return;
  if (helpAnchor.contains(e.target) || helpPanel.contains(e.target)){
    clearTimeout(helpTimer);
    helpTimer = setTimeout(closeHelp, 120);
  }
});
function updateHelpPosition(){ if (helpAnchor) positionHelp(); }
document.addEventListener('scroll', updateHelpPosition, {capture:true, passive:true});
window.addEventListener('resize', updateHelpPosition);
window.visualViewport?.addEventListener('resize', updateHelpPosition);
const uiIc = e => ic(UI_MAP[e] || 'circle-help');
function applyUiIcons(){ document.querySelectorAll('.ui-ic').forEach(el => el.innerHTML = uiIc(el.dataset.e)); if (typeof moveTabInd === 'function') moveTabInd(); }
// Lectura de variables CSS con caché: se invalida si cambia el estilo/tema o al terminar la tarea actual
let _cv = null, _cvKey = '';
const cssVar = n => { const de = document.documentElement, k = [...de.attributes].map(x => x.name + '=' + x.value).join('|') + '|' + document.body.className;
  if (!_cv || k !== _cvKey){ _cv = new Map(); _cvKey = k; _cv.cs = getComputedStyle(de); qMicro(() => { _cv = null; }); }
  let v = _cv.get(n); if (v === undefined){ v = _cv.cs.getPropertyValue(n).trim(); _cv.set(n, v); } return v; };
// El teclado responde de inmediato; el puntero conserva las transiciones del componente.
const reducedMotionPreference = matchMedia('(prefers-reduced-motion: reduce)');
function finishNavigationMotion(){
 navigationExit?.finish();
 for(const animation of document.getAnimations()){
  if(animation instanceof CSSAnimation||animation instanceof CSSTransition||animation.playState==='finished')continue;
  if(Number.isFinite(animation.effect?.getComputedTiming().endTime))animation.finish();
 }
 if(typeof Chart==='undefined')return;
 for(const chart of Object.values(Chart.instances)){
  const tracing=chart.$analysisTrace?.progress<1;
  if(!tracing&&!Chart.animator.running(chart))continue;
  if(tracing)finishAnalysisTrace(chart);
  chart.$analysisUpdating=false;
  chart.stop();
  chart.update('none');
 }
}
reducedMotionPreference.addEventListener('change', event => { if(event.matches)finishNavigationMotion(); });
document.addEventListener('keydown',event=>{
 const {dataset}=document.documentElement;
 if(dataset.motionInput==='keyboard'||['Shift','Control','Alt','Meta'].includes(event.key))return;
 dataset.motionInput='keyboard';
 finishNavigationMotion();
},true);
document.addEventListener('pointerdown',()=>{
 const root=document.documentElement;
 if(root.dataset.motionInput !== 'keyboard')return;
 delete root.dataset.motionInput;
 // Al recuperar el puntero, las entradas ya vistas permanecen en su estado final.
 for(const animation of document.getAnimations()){
  if(animation instanceof CSSAnimation && animation.effect.getTiming().iterations !== Infinity)animation.finish();
 }
},true);
const reduceMotion = () => document.documentElement.dataset.motionInput === 'keyboard' || reducedMotionPreference.matches;
function outsideDialog(event,dialog){
 if(event.target!==dialog)return false;
 const {left,right,top,bottom}=dialog.getBoundingClientRect();
 return event.clientX<left||event.clientX>right||event.clientY<top||event.clientY>bottom;
}
let backdropPress=null;
document.addEventListener('pointerdown',event=>{
 const dialog=event.target;
 backdropPress=event.button===0&&dialog instanceof HTMLDialogElement&&dialog.matches(':modal')&&
  outsideDialog(event,dialog)&&!dialog.querySelector('.dp.show,.pp.show')?dialog:null;
},true);
document.addEventListener('pointercancel',()=>{backdropPress=null;},true);
document.addEventListener('click',event=>{
 const dialog=backdropPress;
 backdropPress=null;
 if(!dialog?.open||!event.detail||!outsideDialog(event,dialog))return;
 event.preventDefault();
 if(dialog.requestClose)dialog.requestClose();
 else if(dialog.dispatchEvent(new Event('cancel',{cancelable:true})))dialog.close();
},true);
// El cierre visual de Safari no retiene controles accesibles ni retrasa el cierre nativo.
if(!CSS.supports('overlay','auto')){
 document.addEventListener('close',e=>{if(e.target instanceof HTMLDialogElement&&!e.target.open)e.target.inert=true;},true);
 document.addEventListener('beforetoggle',e=>{
  const d=e.target;if(!(d instanceof HTMLDialogElement))return;
  if(e.newState==='open'){d._exit?.cancel();d._exit=null;d.inert=false;return;}
  const style=getComputedStyle(d),from={opacity:style.opacity,transform:style.transform,translate:style.translate,visibility:'visible'};
  qMicro(()=>{
   if(d.open||reduceMotion())return;
   d._exit?.cancel();d.getAnimations().filter(a=>a instanceof CSSTransition).forEach(a=>a.cancel());
   const end=getComputedStyle(d),to={opacity:end.opacity,transform:end.transform,translate:end.translate,visibility:'visible'};
   const animation=d.animate([from,to],{duration:MOTION.panel,easing:MOTION.ease});d._exit=animation;
   animation.onfinish=()=>{if(d._exit===animation)d._exit=null;};
  });
 },true);
}
// Ritmos compartidos por interacción; los estados financieros no alteran el movimiento.
const MOTION={dataEasing:'easeInOutSine'};
function syncMotionTokens(){
 const styles=getComputedStyle(document.documentElement);
 for(const kind of ['fast','move','popup','tab','panel','number','data','trace','signal'])
  MOTION[kind]=parseFloat(styles.getPropertyValue('--motion-'+kind));
 MOTION.dataEase=styles.getPropertyValue('--motion-data-ease').trim();
 MOTION.ease=styles.getPropertyValue('--motion-ease').trim();
}
syncMotionTokens();
// Resortes de «Sidebar collapse» (designbookmark.com, motion.js): rigidez k y amortiguación c, 4 subpasos por cuadro, cuadro máximo de 1/30 s.
// Auditoría 1.10.218: sin rebote en un panel de datos. 300/35 está críticamente amortiguado (~230 ms); 500/40, rápido y firme.
const SPRING={width:[300,35],turn:[300,35],label:[300,35],highlight:[500,40]};
const springs=new Set();let springLast=0,springRaf=0;
function spring(x,[k,c],render,done){return {x,v:0,t:x,k,c,render,done};}
function springTo(s,t){
 s.t=t;springs.add(s);
 if(!springRaf){springLast=performance.now();springRaf=requestAnimationFrame(springLoop);}
}
function springLoop(now){
 springRaf=0;
 // El sello del cuadro puede ser anterior al arranque: nunca un paso negativo.
 const dt=Math.max(0,Math.min((now-springLast)/1000,1/30))/4;springLast=Math.max(springLast,now);
 if(springs.size)springRaf=requestAnimationFrame(springLoop); // antes de dibujar: un error en un dibujo no detiene los demás resortes
 for(const s of springs){
  for(let i=0;i<4;i++){s.v+=(-s.k*(s.x-s.t)-s.c*s.v)*dt;s.x+=s.v*dt;}
  const rest=Math.abs(s.x-s.t)<(s.eps||.002)&&Math.abs(s.v)<(s.eps||.002)*10; // eps: tolerancia en la unidad del resorte (px, grados…)
  if(rest){s.x=s.t;s.v=0;springs.delete(s);}
  s.render(s.x);
  if(rest)s.done?.();
 }
}
function springStop(s){springs.delete(s);}
matchMedia('(max-width:700px)').addEventListener('change',syncMotionTokens);
// Recorrer un trazado requiere tiempo para seguir su trayectoria, sin frenar los controles.
const motionTraceEase=x=>.5-.5*Math.cos(Math.PI*x);
function motionAnimate(el,frames,kind='move',easing=kind==='data'?MOTION.dataEase:MOTION.ease,options={}){
 if(!el)return;
 if(el._motion){el._motion.cancel();el._motion=null;}
 if(reduceMotion())return;
 const animation=holdUntilPainted(el.animate(frames,{duration:MOTION[kind],easing,...options}));el._motion=animation;
 animation.onfinish=()=>{if(el._motion===animation)el._motion=null;};return animation;
}
// En un teléfono el cuadro que pinta un render pesado dura cientos de ms y se comía el inicio de la animación (se veía a la mitad).
// La animación queda en su primer cuadro y arranca en cuanto llega un cuadro ligero (como máximo 400 ms después).
function holdUntilPainted(animation){
 if(!animation)return animation;
 animation.pause();
 let first=0,last=0;
 const tick=now=>{
  if(animation.playState!=='paused')return;
  first||=now;
  if(last&&now-last<34||now-first>400){animation.play();return;}
  last=now;requestAnimationFrame(tick);
 };
 requestAnimationFrame(tick);
 return animation;
}
// Lo mismo para la entrada de hojas y diálogos (transiciones CSS de [open] y ::backdrop).
const nativeShowModal=HTMLDialogElement.prototype.showModal;
HTMLDialogElement.prototype.showModal=function(){
 nativeShowModal.call(this);
 queueMicrotask(()=>{if(this.open)for(const a of document.getAnimations())if(a instanceof CSSTransition&&a.effect?.target===this&&a.transitionProperty!=='visibility')holdUntilPainted(a);}); // visible ya: su primer pintado ocurre antes del recorrido
};
function revealContent(el,kind='fast'){
 return motionAnimate(el,[{opacity:.9,translate:'0 3px'},{opacity:1,translate:'none'}],kind);
}
let navigationExit=null;
function captureNavigationChange(from,to){
 if(reduceMotion()){navigationExit?.finish();return null;}
 const opacity=from?Number(getComputedStyle(from).opacity):0;
 const pending=navigationExit;
 const targetStyle=pending?.view===to?getComputedStyle(to):null;
 const returning=targetStyle?.visibility==='visible'?Number(targetStyle.opacity):null;
 const delay=pending?Math.max(0,pending.handoff-Number(pending.animation.currentTime)):0;
 // Si el destino anterior aún no aparece, deja acabar la salida que sí está a la vista.
 if(delay&&returning===null&&opacity<=.01)return {delay};
 pending?.finish();
 return {from,rect:from?.getBoundingClientRect(),opacity,returning};
}
function leaveNavigationView(view,rect,opacity){
 if(!view||!rect||rect.bottom<=0||rect.top>=innerHeight||opacity<=.01)return 0;
 const zoom=Number(getComputedStyle(document.documentElement).zoom)||1;
 view.style.setProperty('--view-exit-top',rect.top/zoom+'px');
 view.style.setProperty('--view-exit-left',rect.left/zoom+'px');
 view.style.setProperty('--view-exit-width',rect.width/zoom+'px');
 view.classList.add('view-leaving');
 view.inert=true;
 // Fundido secuencial: las secciones tienen distinta composición y superponerlas se lee como un salto.
 const handoff=MOTION.fast/2;
 const animation=view.animate([
  {opacity,visibility:'visible',easing:MOTION.ease},
  {opacity:0,visibility:'hidden'}
 ],{duration:MOTION.fast,fill:'forwards'});
 const finish=()=>{
  animation.onfinish=null;
  animation.cancel();
  view.classList.remove('view-leaving');
  view.inert=false;
  for(const side of ['top','left','width'])view.style.removeProperty('--view-exit-'+side);
  if(navigationExit?.animation===animation)navigationExit=null;
 };
 navigationExit={view,animation,handoff,finish};
 animation.onfinish=finish;
 return handoff;
}
function revealNavigationView(view,change){
 if(!change||reduceMotion())return;
 const returning=change.returning>0;
 const delay=returning?0:change.delay??leaveNavigationView(change.from,change.rect,change.opacity);
 if(delay){
  // La sección nueva aparece cuando la anterior ya casi no se ve.
  const duration=delay+MOTION.panel;
  motionAnimate(view,[
   {opacity:0},
   {opacity:0,offset:delay/duration,easing:MOTION.ease},
   {opacity:1}
  ],'panel','linear',{duration,fill:'backwards'});
 }else{
  const duration=returning?MOTION.fast:MOTION.panel;
  motionAnimate(view,[{opacity:returning?change.returning:0},{opacity:1}],'panel',MOTION.ease,{duration});
 }
}
// Chart.js guarda la densidad de pantalla al configurar el gráfico: con zoom o en otro monitor dibujaría con la anterior y las líneas se verían escalonadas.
function redrawAtPixelRatio(){
 if(typeof Chart==='undefined')return;
 for(const chart of Object.values(Chart.instances))if(chart.currentDevicePixelRatio!==devicePixelRatio){chart.update('none');chart.resize();}
}
addEventListener('resize',redrawAtPixelRatio);
(function followPixelRatio(){
 matchMedia(`(resolution: ${devicePixelRatio}dppx)`).addEventListener('change',()=>{redrawAtPixelRatio();followPixelRatio();},{once:true});
})();
function replayBarChart(chart){
 if(!chart?.canvas?.offsetWidth)return;
 const animate=!reduceMotion();
 chart.stop();
 chart.resize();
 if(animate){
  if(!chart.options.animation)chart.options.animation=stagger();
  chart.$entered=false;
  chart.reset();
 }
 chart.update(animate?undefined:'none');
}
function revealGoalProgress(){
 if(reduceMotion())return;
 for(const fill of document.querySelectorAll('#goalsGrid .goal-progress>span')){
  if(!fill.closest('.goal-done-group:not([open])'))motionAnimate(fill,[{clipPath:'inset(0 100% 0 0)'},{clipPath:'inset(0)'}],'data');
 }
}
function motionHeight(el){
 return el.getBoundingClientRect().height/(Number(getComputedStyle(document.documentElement).zoom)||1);
}
// Desplegables: la altura y el contenido acompañan la apertura y el cierre; invertir parte del estado visible.
// Restaurado en 1.10.156 (se había retirado en 22d1c2e). Movimiento reducido y teclado cambian al instante.
function toggleDisclosure(details,summary,wanted,animate=true){
 const current=details._disclosure,open=wanted??(current?!current.open:!details.open),from=motionHeight(details);
 const content=summary.nextElementSibling;
 const previousOpacity=current&&content?getComputedStyle(content).opacity:null;
 const previousTransform=current&&content?getComputedStyle(content).transform:null;
 if(current){current.animation.cancel();current.contentAnimation?.cancel();}
 if(!open&&content?.contains(document.activeElement))summary.focus({preventScroll:true});
 if(content)content.inert=!open;
 details.style.overflow='hidden';
 details.open=open;
 const to=motionHeight(details);
 const finish=()=>{details.open=open;details.style.overflow='';details._disclosure=null;};
 if(!animate||reduceMotion()||Math.abs(from-to)<1){finish();return;}
 details.open=true;
 const duration=open?MOTION.panel:MOTION.popup;
 const frames=[{opacity:previousOpacity??(open?0:1),transform:previousTransform??(open?'translateY(-5px)':'none')},{opacity:open?1:0,transform:'none'}];
 const contentAnimation=holdUntilPainted(content?.animate(frames,{duration,easing:MOTION.ease}));
 const animation=holdUntilPainted(details.animate([{height:from+'px'},{height:to+'px'}],{duration,easing:MOTION.ease}));
 details._disclosure={animation,contentAnimation,open};animation.onfinish=finish;
}
function menuDisclosureOpen(details){
 return details.open && !details.hasAttribute('data-menu-closing');
}
function setMenuDisclosure(details,open){
 if(!details||menuDisclosureOpen(details)===open)return;
 const summary=details.querySelector('summary'),menu=summary.nextElementSibling;
 const opacity=details.open?getComputedStyle(menu).opacity:0;
 const transform=details.open?getComputedStyle(menu).transform:'translateY(3px) scale(.98)';
 details._menuMotion?.cancel();
 details._menuMotion=null;
 summary.setAttribute('aria-expanded',String(open));
 if(!open&&menu.contains(document.activeElement))summary.focus({preventScroll:true});
 menu.inert=!open;
 details.toggleAttribute('data-menu-closing',!open);
 if(open)details.open=true;
 if(reduceMotion()){details.open=open;details.removeAttribute('data-menu-closing');return;}
 const animation=holdUntilPainted(menu.animate([{opacity,transform},{opacity:open?1:0,transform:open?'none':'translateY(3px) scale(.98)'}],{duration:MOTION.popup,easing:MOTION.ease,fill:'both'}));
 details._menuMotion=animation;
 animation.onfinish=()=>{
  if(details._menuMotion!==animation)return;
  details.open=open;
  details.removeAttribute('data-menu-closing');
  details._menuMotion=null;
  animation.cancel();
 };
}
document.addEventListener('click',e=>{
 const summary=e.target.closest('summary');if(!summary)return;
 const details=summary.parentElement;
 if(details.tagName!=='DETAILS'||details.matches('.settings-disclosure'))return;
 // En PC las cifras de Inicio son tarjetas fijas (ver positionDesktopNavigation).
 if(document.documentElement.dataset.desktopNav==='side'&&details.matches('#tab-dashboard .dashboard-kpis>.metric-disclosure')){e.preventDefault();return;}
 if(details.matches('.analysis-month-picker,.cat-actions')){
  e.preventDefault();setMenuDisclosure(details,!menuDisclosureOpen(details));return;
 }
 e.preventDefault();toggleDisclosure(details,summary);
});

// Números que cuentan hasta su valor
const numMemo = {};
function fitMetricValue(el){
 if(!el)return;
 el.style.removeProperty('font-size');
 el.style.whiteSpace='nowrap';
 const style=getComputedStyle(el),boxWidth=parseFloat(style.width)||el.offsetWidth;
 const available=boxWidth-(parseFloat(style.paddingLeft)||0)-(parseFloat(style.paddingRight)||0)-(parseFloat(style.borderLeftWidth)||0)-(parseFloat(style.borderRightWidth)||0);
 if(available<=0||!el.getClientRects().length)return;
 const size=parseFloat(style.fontSize);
 // El rango se mide en pantalla; convertirlo al mismo espacio CSS que el ancho disponible.
 const zoom=el.getBoundingClientRect().width/boxWidth||1;
 const columns=el.querySelector('.nf-money-window');
 let renderedWidth;
 if (columns){
  renderedWidth=columns.getBoundingClientRect().right-el.firstElementChild.getBoundingClientRect().left;
 }else{
  const range=document.createRange();range.selectNodeContents(el);
  renderedWidth=range.getBoundingClientRect().width;
 }
 const width=renderedWidth/zoom;
 if(width>available)el.style.fontSize=Math.max(12,size*(available-2)/width)+'px';
}
function updateTextScale(){
 const root=document.documentElement, large=parseFloat(getComputedStyle(root).fontSize)>20;
 if(root.hasAttribute('data-large-text')===large)return;
 root.toggleAttribute('data-large-text',large);
 requestAnimationFrame(()=>{fitMetricValues();moveTabInd();});
}
updateTextScale();
window.addEventListener('resize',updateTextScale);
new MutationObserver(updateTextScale).observe(document.documentElement,{attributes:true,attributeFilter:['style']});
function fitMetricValues(){
 document.querySelectorAll('.tab.active .kpi .value,.tab.active #mobileBudgetTotal').forEach(el=>fitMetricValue(el));
 // Los indicadores del grupo comparten tamaño, incluso si un importe necesita ajustarse.
 document.querySelectorAll('.tab.active .dashboard-kpis,.tab.active .both-kpis').forEach(group=>{
  const values=[...group.querySelectorAll('.value')].filter(el=>el.getBoundingClientRect().width>0);
  const size=Math.min(...values.map(el=>parseFloat(getComputedStyle(el).fontSize)));
  if(Number.isFinite(size))values.forEach(el=>el.style.fontSize=size+'px');
 });
}
window.addEventListener('resize',()=>requestAnimationFrame(fitMetricValues));
if(document.fonts){document.fonts.ready.then(fitMetricValues);document.fonts.addEventListener('loadingdone',fitMetricValues);}
// Las cifras animadas comparten las columnas de dígitos.
function rollKeys(text){
  const first = text.search(/\d/), last = text.length - 1 - [...text].reverse().join('').search(/\d/);
  if (first < 0) return [...text].map((ch, i) => ['p' + i, ch]);
  const core = text.slice(first, last + 1), dot = core.indexOf('.'), int = dot < 0 ? core : core.slice(0, dot), out = [];
  [...text.slice(0, first)].forEach((ch, i) => out.push(['p' + i, ch]));
  [...int].forEach((ch, i) => out.push(['i' + (int.length - 1 - i), ch]));
  if (dot >= 0){ out.push(['dot', '.']); [...core.slice(dot + 1)].forEach((ch, i) => out.push(['f' + i, ch])); }
  [...text.slice(last + 1)].forEach((ch, i) => out.push(['s' + i, ch]));
  return out;
}
function moneyDigitPositions(track, old){
  const columns = new Map([...old].filter(([key]) => !key.startsWith('p')));
  for (const ghost of track.querySelectorAll('.nf-money-ghost')) columns.set(ghost.dataset.key, ghost);
  const style = getComputedStyle(track);
  const scale = new DOMMatrixReadOnly(style.transform === 'none' ? undefined : style.transform).a;
  const fontSize = parseFloat(style.fontSize) * scale;
  const positions = new Map([...columns].map(([key, span]) => {
    const rect = span.getBoundingClientRect();
    const moving = ['running','paused'].includes(span._spin?.playState);
    let offset = null;
    if (span._digit){
      const style = getComputedStyle(span,'::before');
      const rowHeight = parseFloat(style.lineHeight);
      const y = new DOMMatrixReadOnly(style.transform === 'none' ? undefined : style.transform).m42;
      // Conserva el dígito visible si el importe nuevo necesita otro tamaño de texto.
      offset = rowHeight > 0 ? `translateY(${y/rowHeight}lh)` : style.transform;
    }
    return [key,{left:rect.left,width:rect.width, text:span.dataset.glyph ?? span.textContent,
      offset, opacity:Number(getComputedStyle(span).opacity), moving}];
  }));
  return {positions,fontSize};
}
function animateMoneyDigitSpacing(el, track, map, before){
  const reference = map.get('dot');
  if (!before.positions.has('dot') || !reference) return;
  const zoom = el.getBoundingClientRect().width / el.offsetWidth || 1;
  const left = track.getBoundingClientRect().left;
  const scale = before.fontSize/parseFloat(getComputedStyle(track).fontSize);
  const shift = (before.positions.get('dot').left-left-scale*(reference.getBoundingClientRect().left-left))/zoom;
  if (Math.abs(shift) < .1 && Math.abs(scale-1) < .001) return;
  // Las columnas que salen conservan su posición hasta que pasan detrás del símbolo.
  for (const [key, column] of before.positions){
    if (map.has(key)) continue;
    const ghost = document.createElement('span');
    ghost.className = `nf-c nf-money-ghost${column.offset ? ' nf-d' : ''}`;
    ghost._digit = Boolean(column.offset);
    ghost.dataset.key = key;
    ghost.dataset.glyph = column.text;
    ghost.setAttribute('aria-hidden','true');
    ghost.style.left = `${((column.left-left)/zoom-shift)/scale}px`;
    ghost.style.width = `${column.width/(zoom*scale)}px`;
    ghost.style.opacity = column.opacity;
    if (column.offset) ghost.style.setProperty('--nf-ghost-offset',column.offset);
    track.append(ghost);
  }
  const animation = motionAnimate(track,[{transform:`translateX(${shift}px) scale(${scale})`},{transform:'none'}],'number',MOTION.dataEase);
  animation.onfinish = () => {
    if (track._motion !== animation) return;
    track.querySelectorAll('.nf-money-ghost').forEach(ghost => ghost.remove());
    track._motion = null;
  };
}
function rollDigits(el, text, dur){
  const money = el.matches('#mobileBudgetTotal,#kExpense,#kIncome');
  let track = money ? el.querySelector('.nf-money-track') : null;
  const old = (track || el.firstElementChild?.classList.contains('nf-c')) && el.textContent === el._rollText ? el._rollMap : null;
  const pseudo = money && 'pseudoElement' in KeyframeEffect.prototype;
  const before = track && old && dur && el.getClientRects().length ? moneyDigitPositions(track, old) : null;
  if (track){
    track._motion?.cancel();
    track._motion = null;
  }else if (money){
    el.innerHTML = '<span></span><span class="nf-money-window"><span class="nf-money-track"></span></span>';
    track = el.querySelector('.nf-money-track');
  }
  const keys = rollKeys(text), map = new Map();
  el.style.setProperty('--nf-dur', (pseudo ? 0 : dur || 0) + 'ms');
  for (const [key, ch] of keys){
    const digit = /\d/.test(ch); let span = old?.get(key);
    if (!span || span._digit !== digit || (!digit && span.textContent !== ch)){
      const fresh = !span; span = document.createElement('span'); span.className = digit ? 'nf-c nf-d' : 'nf-c'; span._digit = digit;
      if (digit) span.style.setProperty('--n', '0');
      if (fresh && old && dur && !money) span.classList.add('nf-in');
    }
    if (digit){
      span._spin?.cancel();
      if (span.firstElementChild) span.firstElementChild.textContent = ch;
      else {
        const glyph = document.createElement('span');
        glyph.className = 'nf-g';
        glyph.textContent = ch;
        span.append(glyph);
      }
    }else span.textContent = ch;
    span._target = digit ? ch : null;
    map.set(key, span);
  }
  if (track){
    const prefix = [], numbers = [];
    for (const [key, span] of map) (key.startsWith('p') ? prefix : numbers).push(span);
    el.firstElementChild.replaceChildren(...prefix);
    const keep = new Set(numbers);
    for (const span of [...track.children]) if (!keep.has(span)) span.remove();
    let next = track.firstElementChild;
    for (const span of numbers){
      if (span !== next) track.insertBefore(span,next);
      next = span.nextElementSibling;
    }
  }else{
    el.replaceChildren(...map.values());
  }
  fitMetricValue(el); // Mide el formato final antes de desplazar las columnas.
  if (dur && !pseudo) void el.offsetWidth; // pinta las columnas nuevas antes de girarlas
  for (const [key, span] of map){
    const previous = before?.positions.get(key);
    if (span._digit){
      span.style.setProperty('--n',span._target);
      if (pseudo && before && (previous?.moving || previous?.text !== span._target))
        animateDigit(span, previous?.offset || 'translateY(0)', dur);
    }
    if (track && !key.startsWith('p')){
      span._motion?.cancel();
      span._motion = null;
      if (before && previous?.opacity !== 1)
        motionAnimate(span,[{opacity:previous?.opacity ?? 0},{opacity:1}],'number',MOTION.dataEase);
    }
  }
  if (before) animateMoneyDigitSpacing(el,track,map,before);
  el._rollMap = map; el._rollText = el.textContent;
}
const rollsDigits = el => el.matches('#anKpis .value,#tab-dashboard .dashboard-kpis .value') || (mobileLayout.matches && el.id==='mobileBudgetTotal');
function animateDigit(digit, from, duration = MOTION.number, to = 'translateY(calc(var(--n) * -1lh))', easing = MOTION.dataEase){
  digit._spin = holdUntilPainted(digit.animate([{transform:from},{transform:to}],
    {pseudoElement:'::before',duration,easing}));
}
// Cifras de Inicio (PC) con el Sliding Number de Animate UI: cada columna se desliza en línea recta a su dígito
// con un resorte críticamente amortiguado (300/35, ~230 ms, sin pasarse; el `spring.number` 90/50 de Animate UI tardaba ~2,5 s), sin tambor, desenfoque ni escalonado.
// Las columnas que aparecen o se van cambian de ancho con `spring.reflow` (500/40).
const odoMetric = el => !mobileLayout.matches && el.matches('#tab-dashboard .dashboard-kpis .value'); // en teléfono siguen las columnas de rollDigits
SPRING.number = [300,35]; SPRING.reflow = [500,40];
function odometer(el, text, animate){
  if (!el.classList.contains('odo')) {
    el._odo = {cols:new Map(), seps:new Map()};
    el.classList.add('odo'); el.replaceChildren();
  }
  const o = el._odo;
  if (!o.pre) {
    o.pre = Object.assign(document.createElement('span'),{className:'odo-pre'});
    o.suf = Object.assign(document.createElement('span'),{className:'odo-pre'});
    o.probe = Object.assign(document.createElement('span'),{className:'odo-probe',textContent:'0'});
  }
  // «S/ 8,200.00» → prefijo «S/ », cifras 820000 con separadores y sufijo; el signo va en el prefijo.
  // Formato de soles: «,» agrupa y «.» separa decimales; las columnas decimales y la de unidades siempre se ven.
  const [, pre, body = '', suf] = text.match(/^(\D*)([\d.,]*\d)?(\D*)$/) || [, text, '', ''];
  const digits = body.replace(/\D/g,''), minCols = (body.match(/\.(\d+)$/)?.[1].length || 0) + 1;
  o.pre.textContent = pre; o.suf.textContent = suf;
  if (!o.probe.isConnected) el.append(o.probe);
  const em = ch => { o.probe.textContent = ch; const w = o.probe.offsetWidth / (parseFloat(getComputedStyle(el).fontSize) || 16); o.probe.textContent = '0'; return w; };
  if (!o.dw) o.dw = em('0') || .6;
  const sepAt = new Map(); let c = digits.length;
  for (const ch of body) { if (/\d/.test(ch)) c--; else sepAt.set(c, ch); } // separador según la columna a su izquierda
  const need = Math.max(digits.length, minCols, ...[...o.cols.keys()].map(k => k + 1));
  for (let k = 0; k < need; k++) if (!o.cols.has(k)) {
    const col = {c:k, p:10 ** k, el:Object.assign(document.createElement('span'),{className:'odo-col'}), nodes:[]};
    for (let n = 0; n < 3; n++) col.nodes.push(col.el.appendChild(Object.assign(document.createElement('span'),{className:'odo-dg'})));
    const draw = () => odoRender(o, col);
    col.s = spring(0, SPRING.number, draw); col.w = spring(k < minCols ? 1 : 0, SPRING.reflow, draw);
    o.cols.set(k, col);
  }
  for (const [k, ch] of sepAt) {
    let sep = o.seps.get(k);
    if (!sep) o.seps.set(k, sep = Object.assign(document.createElement('span'),{className:'odo-sep'}));
    if (sep.textContent !== ch) { sep.textContent = ch; sep._w = em(ch); }
  }
  const order = [o.pre];
  for (let k = need - 1; k >= 0; k--) { order.push(o.cols.get(k).el); if (o.seps.has(k)) order.push(o.seps.get(k)); }
  order.push(o.suf, o.probe);
  if (order.some((node, i) => el.children[i] !== node)) el.replaceChildren(...order);
  o.minCols = minCols;
  const value = Number(digits) || 0, instant = !animate || reduceMotion();
  for (const col of o.cols.values()) {
    const t = Math.floor(value / col.p), w = col.c < minCols || t > 0 ? 1 : 0;
    if (instant) { for (const [sp, v] of [[col.s, t], [col.w, w]]) { springStop(sp); sp.x = sp.t = v; sp.v = 0; } odoRender(o, col); continue; }
    // Un salto grande da como mucho dos vueltas: se corre por vueltas enteras y el dígito visible no cambia.
    const d = t - col.s.x;
    if (Math.abs(d) > 25) col.s.x += Math.trunc((d - Math.sign(d) * 15) / 10) * 10;
    springTo(col.s, t); springTo(col.w, w);
  }
}
function odoRender(o, col){
  // Tres dígitos por columna (anterior, actual y siguiente), uno por línea: la columna se desliza a ritmo constante.
  const x = col.s.x, base = Math.floor(x);
  col.nodes.forEach((n, k) => {
    const i = base + k, txt = i < 0 || (col.c >= o.minCols && i === 0) ? '' : String(((i % 10) + 10) % 10);
    if (n.textContent !== txt) n.textContent = txt;
    n.style.transform = `translate(-50%,${(i - x).toFixed(4)}em)`;
  });
  const w = Math.max(0, col.w.x), op = Math.min(1, w);
  col.el.style.width = (w * o.dw).toFixed(4) + 'em'; col.el.style.opacity = op;
  const sep = o.seps.get(col.c);
  if (sep) { sep.style.width = (w * sep._w).toFixed(4) + 'em'; sep.style.opacity = op; }
}
// PC: al volver a una sección las cifras no giran (su valor no cambió); solo aparecen con un fundido breve.
function fadeValues(els){
  if (reduceMotion()) return;
  for (const el of els) el.animate([{opacity:0},{opacity:1}],{duration:150,easing:'cubic-bezier(.23,1,.32,1)'});
}
// Reutiliza las columnas montadas. Un cambio de valor en curso tiene prioridad.
function spinValue(el){
  if (!el || reduceMotion() || !('pseudoElement' in KeyframeEffect.prototype)) return;
  const digits = [...el.querySelectorAll('.nf-d:not(.nf-money-ghost)')];
  if (digits.some(digit=>['running','paused'].includes(digit._spin?.playState))) return;
  for (const digit of digits){
    digit._spin?.cancel();
    // Cada columna da una vuelta completa (10 filas) desde su dígito hasta el mismo dígito en la segunda tira:
    // todas avanzan a la vez y a la misma velocidad, así las cifras giran alineadas, también los ceros.
    const row = Number(digit._target) || 0;
    animateDigit(digit,`translateY(-${row}lh)`,MOTION.trace,`translateY(-${row + 10}lh)`,MOTION.ease); // 10 filas en 520 ms con entrada y salida suaves parpadeaban: más tiempo y frenado largo
  }
}
function countUp(el, to, kind = 'money', cls, animateDigits = true){
  if (!el) return;
  if (rollsDigits(el)){
    const key = el.id || el.dataset.k, target = kind === 'pct' ? to.toFixed(1) + '%' : fmt(to), changed = key in numMemo && numMemo[key] !== to;
    if (cls !== undefined) el.className = cls;
    // Las columnas animadas representan un solo importe para el lector de pantalla.
    el.setAttribute('role','img');
    el.setAttribute('aria-label',target);
    numMemo[key] = to; el._countValue = to; el._countTarget = to; el._fitTexts = [target];
    // countUp reasigna className al cambiar de tema o de estado: el odómetro ya montado conserva su clase.
    if (odoMetric(el)) { if (el._odo && el.firstElementChild?.classList.contains('odo-pre')) el.classList.add('odo'); if (el._odoText !== target) { el._odoText = target; odometer(el, target, changed && animateDigits); } fitMetricValue(el); }
    else if (el._odo) { el.classList.remove('odo'); el._odo = el._odoText = null; rollDigits(el, target, 0); }
    else if (el.textContent !== target || !el.firstElementChild) rollDigits(el, target, changed && animateDigits && !reduceMotion() ? MOTION.number : 0);
    else fitMetricValue(el);
    return;
  }
  const key=el.id||el.dataset.k, target=kind==='pct'?to.toFixed(1)+'%':fmt(to);
  if(cls!==undefined)el.className=cls;
  if(el.getAttribute('role')==='img'){
    el.removeAttribute('role');
    el.removeAttribute('aria-label');
  }
  cancelAnimationFrame(el._raf);el._raf=0;
  numMemo[key]=to;el._countValue=to;el._countTarget=to;el._fitTexts=[target];
  if(el.textContent!==target||el.childElementCount)el.textContent=target;
  fitMetricValue(el);
}
// Desvanece una fila antes de quitarla
const fadeOut = el => {
 if(!el||reduceMotion())return Promise.resolve();
 if(el._leaving)return el._leaving;
 const from={opacity:1,transform:'none'},to={opacity:0,transform:'translateY(-3px)'};
 el.classList.add('leaving');el.style.overflow='hidden';
 const animation=el.animate([from,to],{duration:MOTION.panel,easing:MOTION.ease,fill:'forwards'});
 el._leaving=animation.finished.catch(()=>{});return el._leaving;
};

const EMOJI_RE = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B06}\u{2B07}\u{FE0F}\u{200D}]/gu;
function toast(msg, opt = {}){
  const t = $('#toast'), failed=localSaveFailed&&!/^⚠|no se pudo|no válid|inválid|^ingresa|^elige|^ponle|^primero|^la url|vacía|cancelada/i.test(String(msg)), raw = failed?'No se pudo guardar en este dispositivo. Mantén la app abierta y vuelve a intentar.':String(msg)+(/^Movimiento (registrado|actualizado)/.test(String(msg))?(syncOn()?(sync.pending?' · Guardado aquí; pendiente de la nube.':' · Confirmado en la nube.'):' · Guardado en este dispositivo.'):'') , err = /^⚠|no se pudo|no válid|inválid|^ingresa|^elige|^ponle|^primero|^la url|vacía|cancelada/i.test(raw);
  const text = raw.replace(EMOJI_RE, '').replace(/\s{2,}/g, ' ').trim();
  if(failed)opt={};
  const dur = opt.action ? 5000 : Math.min(5000, 2200 + text.length * 25);
  t.querySelector('.t-msg').textContent = text;
  t.querySelector('.t-ic').innerHTML = ic(err ? 'circle-alert' : opt.icon || 'circle-check');
  const act = t.querySelector('.t-act'); act.hidden = !opt.action; act.inert = !opt.action; act.textContent = opt.action || '';
  const dismiss = () => { t.classList.remove('show', 'has-action'); act.inert = true; };
  act.onclick = opt.action ? () => { clearTimeout(t._h); dismiss(); opt.onAction?.(); } : null;
  t.classList.toggle('err', err); t.classList.toggle('neutral', !err && !!opt.icon); t.classList.toggle('has-action', !!opt.action); t.style.setProperty('--t-dur', dur + 'ms');
  // Reinicia el progreso si llegan varios seguidos, conservando la posición del aviso.
  const progress=t.querySelector('.t-bar');progress.style.animation='none';void progress.offsetWidth;progress.style.animation='';t.classList.add('show');
  clearTimeout(t._h); t._h = setTimeout(dismiss, dur);
}

/* ---------- Confirmación con el estilo de la app ---------- */
// Devuelve true (Aceptar), false (Cancelar) o null (cerrado con Esc)
const cfDialog = $('#confirmDialog'); let cfResolve = null;
function ask({title, msg = '', ok = 'Eliminar', cancel = 'Cancelar', danger = true, icon, iconColor}){
  if (cfResolve){ const r = cfResolve; cfResolve = null; r(null); }
  $('#cfTitle').textContent = title; $('#cfMsg').textContent = msg;
  const ci = icon || (danger ? '🗑️' : '❓');
  $('#cfIco').innerHTML = UI_MAP[ci] ? ic(UI_MAP[ci]) : iconHTML(ci, iconColor);
  $('#cfIco').style.background = iconColor && !UI_MAP[ci] ? soft(iconColor) : danger ? 'var(--expense-soft)' : 'var(--primary-soft)';
  $('#cfIco').style.color = danger ? 'var(--expense)' : 'var(--primary)';
  const y = $('#cfYes'); y.textContent = ok; y.className = 'btn ' + (danger ? 'danger-solid' : 'primary');
  $('#cfNo').textContent = cancel;
  cfDialog.showModal(); (danger ? $('#cfNo') : y).focus();
  return new Promise(r => cfResolve = r);
}
function cfDone(v){ if (cfResolve){ const r = cfResolve; cfResolve = null; r(v); } if (cfDialog.open) cfDialog.close(); }
$('#cfYes').onclick = () => cfDone(true);
$('#cfNo').onclick = () => cfDone(false);
// El aviso de un cierre anterior puede llegar con otra confirmación ya abierta.
cfDialog.addEventListener('close', () => { if (!cfDialog.open) cfDone(null); });

/* ---------- Tabs y mes ---------- */
function showTab(name, scrollTop = 0){
  const embeddedMovements = name === 'movs' && mobileLayout.matches;
  if (embeddedMovements) name = 'dashboard';
  closeHelp();
  syncPlanningNavigation(name);
  if (typeof selMode !== 'undefined' && selMode) setSelMode(false);
  // Desde «Ambos» cualquier pestaña normal vuelve al usuario activo (Ajustes se puede abrir en ambos modos)
  if (bothMode && name !== 'both' && name !== 'settings'){ bothMode = false; document.body.classList.remove('both-on'); renderProfileUI(); dirty = new Set(Object.keys(VIEWS)); }
  const b = $(`#tabs button[data-tab="${name}"]`), prevTab = activeTab(), entering = prevTab !== name;
  const section = $('#tab-' + name), tabIndicator = $('#tabInd');
  if (!entering && name === 'dashboard') showTab.homePlayed = true; // la app abrió en Inicio: su entrada ya se vio
  const previousView=entering ? $('#tab-'+prevTab) : null;
  const transition=entering?captureNavigationChange(previousView,section):null;
  const previousHomePlot=name==='dashboard'&&mobileLayout.matches?mobileHomeChart.querySelector('svg'):null;
  const existingBars = name === 'dashboard' ? chBars : name === 'both' ? chBoth : null;
  const existingAnalysis = name === 'analysis' ? chYear : null;
  if (entering) {
    if (prevTab === 'dashboard') chBars?.stop();
    if (prevTab === 'both') chBoth?.stop();
    if (prevTab === 'analysis' && chYear) {
      chYear.stop();
      finishAnalysisTrace(chYear);
    }
  }
  if(entering && !mobileLayout.matches && tabBar.querySelector('button.active'))tabIndicator._navigationRect=tabIndicator.getBoundingClientRect();
  for (const button of document.querySelectorAll('#tabs button[data-tab]')) {
    button.classList.toggle('active', button === b);
    if (button === b) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
  }
  $('#btnSettings').classList.toggle('active', name === 'settings');
  document.querySelectorAll('.tab').forEach(s => {
    s.classList.toggle('active', s === section);
    if(s !== section && s._motion){s._motion.cancel();s._motion=null;}
  });
  const enterMobileBudget = name === 'budget' && entering && mobileLayout.matches;
  if (enterMobileBudget) resetMobileBudgetWeek();
  if (name === 'analysis' && currentMonth !== analysisSelectedMonth) dirty.add(name);
  planningHeader();
  renderView(name);
  if (name === 'dashboard' && mobileLayout.matches) renderView('movs');
  moveTabInd();
  if (b && !mobileLayout.matches && tabBar.scrollWidth > tabBar.clientWidth) {
    const left = b.offsetLeft - (tabBar.clientWidth - b.offsetWidth) / 2;
    tabBar.scrollTo({left:Math.max(0, left), behavior:reduceMotion() ? 'instant' : 'smooth'});
  }
  if (name === 'goals') refreshOther();
  if (name === 'movs') moveViewInd();
  updateCreationControls();
  if (typeof updateMobileNavigation === 'function') updateMobileNavigation();
  if (typeof updateDesktopNavigation === 'function') updateDesktopNavigation();
  if (embeddedMovements) focusMobileHistory();
  else if(window.scrollY !== scrollTop)window.scrollTo({top:scrollTop, behavior:'instant'});
  if (entering) {
    // Al cambiar de sección el scroll salta: la cabecera adopta su fondo en el mismo cuadro. Con transición, el vidrio desaparecía antes que llegara el fondo opaco y la sección saliente se veía a través.
    const header=$('.topbar');
    header.style.transition='none';
    header.classList.toggle('scrolled', window.scrollY > 4);
    requestAnimationFrame(()=>requestAnimationFrame(()=>header.style.transition=''));
  }
  if (entering) {
    revealNavigationView(section,transition);
    if (mobileLayout.matches) {
      if (name === 'dashboard') spinMobileHomeValues();
      if (enterMobileBudget) spinValue($('#mobileBudgetTotal'));
      if (name === 'dashboard' && mobileHomeChart.querySelector('svg') === previousHomePlot) revealMobileHomeChart();
      if (enterMobileBudget) revealBudgetBars(mobileBudgetChart);
    }
    // PC: Inicio se visita decenas de veces al día; las curvas, la ola de Actividad y las barras entran solo la primera vez por sesión.
    const homeIntro = name === 'dashboard' && !mobileLayout.matches && !showTab.homePlayed;
    if (name === 'dashboard' && !mobileLayout.matches) {
      fadeValues($('#tab-dashboard .dashboard-kpis').querySelectorAll('.value'));
      if (homeIntro) { showTab.homePlayed = true; document.querySelectorAll('.metric-trend>svg').forEach(revealTrend); revealActivity($('#activityCard')); }
    }
    if (name === 'budget' && !mobileLayout.matches) { revealPlanMeter($('#budgetOverview')); const mix = $('#dashboardPlanMeter .mix'); if (mix) mixGrow(mix); }
    if (name === 'goals') revealGoalProgress();
    if ((name === 'dashboard' && chBars === existingBars && (mobileLayout.matches || homeIntro)) || (name === 'both' && chBoth === existingBars)) replayBarChart(existingBars);
    if (name === 'analysis') {
      if (chYear && chYear === existingAnalysis && chYear.$analysisTrace.progress === 1) replayAnalysisTrace();
      if (mobileLayout.matches) $('#anKpis').querySelectorAll('.value').forEach(spinValue); else fadeValues($('#anKpis').querySelectorAll('.value'));
    }
    playGoalCelebration();
  }
}
// Barra de pestañas: cada sección recuerda su desplazamiento; tocar la pestaña activa vuelve arriba.
const tabScroll = {};
const tabBar = $('#tabs');
const floatingTabs = matchMedia('(max-width:600px), (max-width:960px) and (max-height:500px) and (pointer:coarse)');
let tabPress = null;

function endTabPress(event){
  if (!tabPress || (event && event.pointerId !== tabPress.id)) return;
  tabPress.button.classList.remove('is-pressed');
  tabPress = null;
}

tabBar.addEventListener('pointerdown', event => {
  const button = event.target.closest('button[data-tab]');
  if (!floatingTabs.matches || !button || !event.isPrimary || event.button !== 0) return;
  endTabPress();
  tabPress = {button, id:event.pointerId, x:event.clientX, y:event.clientY};
  button.classList.add('is-pressed');
});
document.addEventListener('pointermove', event => {
  if (tabPress?.id === event.pointerId && Math.hypot(event.clientX - tabPress.x, event.clientY - tabPress.y) > 10) {
    endTabPress(event);
  }
}, {passive:true});
document.addEventListener('pointerup', endTabPress, true);
document.addEventListener('pointercancel', endTabPress, true);
window.addEventListener('blur', () => endTabPress());
floatingTabs.addEventListener('change', () => endTabPress());

tabBar.addEventListener('click', e => {
  const b = e.target.closest('button[data-tab]'); if (!b) return;
  const from = activeTab(), to = b.dataset.tab;
  if (from === to && !bothMode){ window.scrollTo({top:0, behavior:reduceMotion() ? 'instant' : 'smooth'}); return; }
  tabScroll[from] = window.scrollY;
  showTab(to, tabScroll[to] || 0);
});
// Cifras recalculadas en su sitio: el texto final se escribe de inmediato y solo cambia su aparición.
function tickChanges(root, selector, render){
  const key = (el, i) => (el.closest('table')?.id || '') + ':' + i;
  const before = new Map(); if (root) root.querySelectorAll(selector).forEach((el, i) => before.set(key(el, i), el.textContent));
  render();
  if (!root || reduceMotion()) return;
  root.querySelectorAll(selector).forEach((el, i) => { const b = before.get(key(el, i)); if (b !== undefined && b !== el.textContent){ el.classList.remove('value-tick'); void el.offsetWidth; el.classList.add('value-tick'); el.addEventListener('animationend', () => el.classList.remove('value-tick'), {once:true}); } });
}
// Hojas inferiores en teléfono: arrastrar el asa o la cabecera hacia abajo equivale a Esc (respeta diálogos que impiden cancelar).
(() => {
  const phone = matchMedia('(max-width:700px), (max-width:960px) and (max-height:500px) and (pointer:coarse)');
  let drag = null;
  function stopSheet(dialog, keepPosition = false){
    const motion = dialog._sheetMotion;
    if (motion) cancelAnimationFrame(motion.raf);
    delete dialog._sheetMotion;
    dialog.classList.remove('sheet-dragging','sheet-settling');
    if (!keepPosition) dialog.style.removeProperty('transform');
    return motion;
  }
  function springSheet(dialog, position, velocity, dismiss){
    stopSheet(dialog, true);
    if (!dialog.open) return stopSheet(dialog);
    if (reduceMotion()){
      stopSheet(dialog);
      if (dismiss) dialog.close();
      return;
    }
    const target = dismiss ? dialog.offsetHeight + 24 : 0;
    const damping = dismiss && velocity > 500 ? .8 : 1;
    const omega = 2 * Math.PI / .3;
    const motion = {position, velocity, target, dismiss, raf:0, last:performance.now(), started:performance.now()};
    dialog._sheetMotion = motion;
    dialog.classList.add('sheet-settling');
    function frame(now){
      if (dialog._sheetMotion !== motion) return;
      if (!dialog.open){ stopSheet(dialog); return; }
      if (reduceMotion()){ stopSheet(dialog); if (dismiss) dialog.close(); return; }
      const dt = Math.min(.032, Math.max(0,(now-motion.last)/1000));
      motion.last = now;
      const target=motion.target;
      const x = motion.position-target, v = motion.velocity;
      const decay = Math.exp(-damping*omega*dt);
      if (damping === 1){
        const step = (v+omega*x)*dt;
        motion.position = target+(x+step)*decay;
        motion.velocity = (v-omega*step)*decay;
      } else {
        const frequency = omega*Math.sqrt(1-damping*damping);
        const sine = Math.sin(frequency*dt), cosine = Math.cos(frequency*dt);
        motion.position = target+decay*(x*cosine+(v+damping*omega*x)/frequency*sine);
        motion.velocity = decay*(v*cosine-(damping*omega*v+omega*omega*x)/frequency*sine);
      }
      dialog.style.transform = 'translateY('+motion.position+'px)';
      if ((Math.abs(motion.position-target)<.5 && Math.abs(motion.velocity)<5) || now-motion.started>1500){
        if (dismiss){
          dialog.classList.add('sheet-dismissed');
          stopSheet(dialog);
          dialog.close();
        } else stopSheet(dialog);
        return;
      }
      motion.raf = requestAnimationFrame(frame);
    }
    motion.raf = requestAnimationFrame(frame);
  }
  function recordPosition(event, position){
    const now = event.timeStamp;
    drag.samples.push({time:now, position});
    while (drag.samples.length>2 && drag.samples[1].time<now-80) drag.samples.shift();
  }
  document.addEventListener('pointerdown', event => {
    if (!phone.matches || event.button>0 || drag || (event.isTrusted && !event.isPrimary)) return;
    const dialog = event.target.closest('dialog[open]');
    if (!dialog || outsideDialog(event,dialog) || event.target.closest('button,input,select,textarea,a,label,[contenteditable]')) return;
    const handle = event.target.closest('.dlg-head,.pp-h') || (event.target === dialog ? dialog : null);
    if (!handle) return;
    const {transform,translate} = getComputedStyle(dialog);
    const y = translate.split(' ')[1] || '0';
    const offset = y.endsWith('%') ? parseFloat(y)*dialog.offsetHeight/100 : parseFloat(y);
    const position = dialog._sheetMotion?.position ?? ((transform === 'none' ? 0 : new DOMMatrixReadOnly(transform).m42)+offset);
    stopSheet(dialog, true);
    dialog.classList.add('sheet-dragging');
    dialog.style.transform = 'translateY('+position+'px)';
    drag = {dialog, handle, id:event.pointerId, startY:event.clientY, startX:event.clientX, startPosition:position, position, moved:false, samples:[{time:event.timeStamp,position}]};
    if (event.isTrusted) handle.setPointerCapture(event.pointerId);
  });
  document.addEventListener('pointermove', event => {
    if (!drag || event.pointerId !== drag.id) return;
    const distance = event.clientY-drag.startY;
    if (!drag.moved && (Math.abs(distance)<8 || Math.abs(distance)<Math.abs(event.clientX-drag.startX))) return;
    drag.moved = true;
    const height = drag.dialog.offsetHeight;
    let position = drag.startPosition+distance;
    if (position<0) position = position*height*.55/(height+.55*Math.abs(position));
    else if (position>height){
      const excess = position-height;
      position = height+excess*height*.55/(height+.55*excess);
    }
    drag.position = position;
    recordPosition(event, position);
    drag.dialog.style.transform = 'translateY('+position+'px)';
  });
  function releaseSheet(event){
    if (!drag || event.pointerId !== drag.id) return;
    const current = drag;
    const cancelled = event.type !== 'pointerup';
    if (!cancelled) recordPosition(event,current.position);
    drag = null;
    if (current.handle.hasPointerCapture(current.id)) current.handle.releasePointerCapture(current.id);
    const first = current.samples[0], last = current.samples.at(-1);
    const startTime = Math.max(first.time,last.time-80);
    const second = current.samples[1] || first;
    const fraction = second.time>first.time ? Math.min(1,(startTime-first.time)/(second.time-first.time)) : 0;
    const startPosition = first.position+(second.position-first.position)*fraction;
    const elapsed = Math.max(1,last.time-startTime);
    const velocity = cancelled ? 0 : (last.position-startPosition)*1000/elapsed;
    const projected = current.position+(velocity/1000)*.998/(1-.998);
    const wantsClose = !cancelled && current.moved && current.position>10 && projected>current.dialog.offsetHeight*.5;
    const dismiss = wantsClose && current.dialog.dispatchEvent(new Event('cancel',{cancelable:true}));
    springSheet(current.dialog,current.position,velocity,dismiss);
  }
  document.addEventListener('pointerup',releaseSheet);
  document.addEventListener('pointercancel',releaseSheet);
  document.addEventListener('lostpointercapture',releaseSheet);
  document.addEventListener('close',event=>{
    if (!(event.target instanceof HTMLDialogElement)) return;
    if (drag?.dialog === event.target) drag = null;
    stopSheet(event.target);
  },true);
  document.addEventListener('beforetoggle',event=>{
    if (!(event.target instanceof HTMLDialogElement) || event.newState !== 'open') return;
    stopSheet(event.target);
    event.target.classList.remove('sheet-dismissed');
  },true);
  window.addEventListener('resize',()=>{
    if (drag){
      const current = drag; drag = null;
      if (current.handle.hasPointerCapture(current.id)) current.handle.releasePointerCapture(current.id);
      stopSheet(current.dialog);
    }
    document.querySelectorAll('dialog.sheet-settling').forEach(dialog=>{
      const motion=dialog._sheetMotion;
      if(motion?.dismiss)motion.target=dialog.offsetHeight+24;
    });
  });
})();
$('#btnSettings').onclick = () => { showTab('settings'); openSettingsSection(null); };
// Barras discretas en el calendario y el formulario; el espacio no cambia al ocultarlas.
const scrollThumbTimers = new WeakMap();
document.addEventListener('scroll', e => {
  const el = e.target;
  if (!(el instanceof Element) || !el.matches('.cal-day-scroll,#txDialog .dlg-body')) return;
  el.classList.add('scroll-active');
  clearTimeout(scrollThumbTimers.get(el));
  scrollThumbTimers.set(el, setTimeout(() => {
    el.classList.remove('scroll-active');
    scrollThumbTimers.delete(el);
  }, 800));
}, {capture:true, passive:true});
// Cambia la geometría una vez y anima únicamente su transformación visual.
function moveIndicator(indicator, geometry, previousRect, duration=MOTION.tab){
 const before=previousRect||indicator.getBoundingClientRect();
 indicator._motion?.cancel();indicator._motion=null;
 Object.assign(indicator.style,geometry);
 const after=indicator.getBoundingClientRect();
 if(reduceMotion()||!before.width||!before.height||!after.width||!after.height)return;
 const zoom=Number(getComputedStyle(document.documentElement).zoom)||1;
 const x=(before.left-after.left)/zoom,y=(before.top-after.top)/zoom,sx=before.width/after.width,sy=before.height/after.height;
 if(Math.abs(x)<.5&&Math.abs(y)<.5&&Math.abs(sx-1)<.001&&Math.abs(sy-1)<.001)return;
 // Barra lateral: la píldora sigue a la fila elegida con su propio resorte; p va de 1 (sitio anterior) a 0 (sitio nuevo).
 if(indicator.id==='tabInd'&&document.documentElement.dataset.desktopNav==='side'){
  const s=spring(1,SPRING.highlight,p=>{indicator.style.transform=p?`translate(${x*p}px,${y*p}px) scale(${1+(sx-1)*p},${1+(sy-1)*p})`:'';},()=>{if(indicator._motion===motion)indicator._motion=null;});
  const motion=indicator._motion={cancel(){springStop(s);indicator.style.transform='';}};
  springTo(s,0);
  return;
 }
 const animation=indicator.animate([{transform:'translate('+x+'px,'+y+'px) scale('+sx+','+sy+')'},{transform:'none'}],{duration,easing:cssVar('--motion-tab-ease')||MOTION.ease});
 indicator._motion=animation;
 animation.onfinish=()=>{if(indicator._motion===animation)indicator._motion=null;};
}
function moveTabInd(animate=true){
  const b = $('#tabs button.active'), ind = $('#tabInd'), previous=ind._navigationRect;
  delete ind._navigationRect;
  if(floatingTabs.matches){ind._motion?.cancel();ind._motion=null;return;}
  const wasVisible = ind.style.opacity === '1';
  ind.style.opacity = b ? 1 : 0;
  if (!b) { ind._motion?.cancel();ind._motion=null;return; }
  // La misma pieza sigue la caja completa en la barra superior y en el menú lateral.
  const box=b.getBoundingClientRect(),nav=tabBar.getBoundingClientRect();
  const zoom=Number(getComputedStyle(document.documentElement).zoom)||1;
  const geometry = {
    // offsetLeft/offsetTop ignoran transformaciones: una fila que aún entra animada no desplaza la pieza.
    left: (b.offsetParent===tabBar ? b.offsetLeft : (box.left-nav.left)/zoom-tabBar.clientLeft+tabBar.scrollLeft) + 'px',
    width: box.width/zoom + 'px',
    top: (b.offsetParent===tabBar ? b.offsetTop : (box.top-nav.top)/zoom-tabBar.clientTop+tabBar.scrollTop) + 'px',
    height: box.height/zoom + 'px'
  };
  if(!previous && Object.entries(geometry).every(([key, value]) => ind.style[key] === value))return;
  if(!animate || !wasVisible){ind._motion?.cancel();ind._motion=null;Object.assign(ind.style,geometry);return;}
  moveIndicator(ind, geometry, previous);
}
moveTabInd();
(document.fonts ? document.fonts.ready : Promise.resolve()).then(() => { moveTabInd(); requestAnimationFrame(() => $('#tabInd').classList.add('ready')); });
window.addEventListener('resize',()=>moveTabInd(false));
new ResizeObserver(() => requestAnimationFrame(()=>moveTabInd(false))).observe($('#tabs'));
// La línea y sombra del encabezado solo aparecen al hacer scroll
const topbar = $('.topbar');
const onScroll = () => {
  const y = window.scrollY;
  topbar.classList.toggle('scrolled', y > 4);
  toTop.classList.toggle('show', y > 400);
};
// Volver arriba (solo escritorio, por CSS): devuelve el foco a la pestaña activa porque el botón se oculta.
const toTop = $('#toTop');
toTop.onclick = () => { ($('#tabs button.active') || $('#btnSettings')).focus({preventScroll:true}); window.scrollTo({top:0, behavior:reduceMotion() ? 'instant' : 'smooth'}); };
window.addEventListener('scroll', onScroll, {passive:true}); window.addEventListener('resize',onScroll); onScroll();
const monthInput = $('#month');
monthInput.value = currentMonth;
monthInput.addEventListener('change', () => goMonth(monthInput.value));
// El período cambia en el sitio, sin mover horizontalmente toda la vista.
let chartMorph = false;
function goMonth(v){ if (!v || v === currentMonth) return; currentMonth = v; monthInput.value = v; chartMorph = true; try { renderAll(); } finally { chartMorph = false; } }
$('#prevM').onclick = () => goMonth(shiftMonth(currentMonth, -1));
$('#nextM').onclick = () => goMonth(shiftMonth(currentMonth, 1));

// Calendarios (adaptado del Month calendar de Motion Brew, sin React): un disco gris sigue al puntero y uno de tinta salta con resorte al día elegido.
// Son una sola pieza cada uno, como layoutId: se deslizan entre celdas en vez de aparecer en cada una.
function calendarDisc(grid, kind){
  let disc = grid.querySelector(`:scope>.cal-disc.${kind}`);
  if (!disc){ disc = document.createElement('span'); disc.className = `cal-disc ${kind}`; disc.setAttribute('aria-hidden','true'); grid.prepend(disc); }
  return disc;
}
function placeCalendarDisc(grid, kind, target, animate = true){
  const disc = calendarDisc(grid, kind);
  if (!target || !target.offsetParent){ disc.classList.remove('show'); return; }
  // En rejillas de meses el disco toma la forma de la celda.
  if (grid.classList.contains('months')){ disc.style.width = target.offsetWidth + 'px'; disc.style.height = target.offsetHeight + 'px'; disc.style.borderRadius = getComputedStyle(target).borderRadius; }
  // Medidas de maquetación, no de pantalla: el selector puede estar escalándose al abrirse.
  let x = target.offsetWidth / 2 - disc.offsetWidth / 2, y = target.offsetHeight / 2 - disc.offsetHeight / 2;
  for (let node = target; node && node !== grid; node = node.offsetParent){ x += node.offsetLeft; y += node.offsetTop; if (node.offsetParent !== grid && node.offsetParent) { x += node.offsetParent.clientLeft; y += node.offsetParent.clientTop; } }
  // Al aparecer, nace en su sitio; después viaja.
  if (!animate || !disc.classList.contains('show') || reduceMotion()){ disc.style.transition = 'none'; disc.style.transform = `translate(${x}px,${y}px)`; disc.offsetWidth; disc.style.transition = ''; }
  else disc.style.transform = `translate(${x}px,${y}px)`;
  disc.classList.add('show');
}
function trackCalendarHover(grid, cellSelector, anchor = cell => cell){
  grid.addEventListener('pointerover', event => {
    if (event.pointerType === 'touch') return;
    const cell = event.target.closest(cellSelector);
    if (cell && !cell.disabled) placeCalendarDisc(grid, 'hover', anchor(cell));
  });
  grid.addEventListener('pointerleave', () => calendarDisc(grid, 'hover').classList.remove('show'));
}
// El mes entra desde el lado hacia el que se viaja, con un leve desenfoque; con movimiento reducido solo se funde.
function slideCalendar(nodes, direction){
  if (!direction) return;
  for (const node of nodes) if (node?.isConnected) node.animate(reduceMotion() ? [{opacity:.4},{opacity:1}] :
    [{transform:`translateX(${direction * 18}px)`, filter:'blur(3px)', opacity:.3},{transform:'none', filter:'blur(0)', opacity:1}],
    {duration:MOTION.panel, easing:MOTION.ease});
}
