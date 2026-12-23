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
// Compras, Metas, Categorías y Ajustes no dependen del mes, y Análisis va por año: no muestran el período ni lo cambian al deslizar.
const PERIODLESS_TABS=['shop','goals','cats','settings','analysis'];
function planningHeader(){
 const bothCycles=bothMode&&bothUsesCycles();
 const compact=mobileLayout.matches;
 $('#monthLabel').closest('.month-nav').hidden=PERIODLESS_TABS.includes(activeTab());
 // El año de Análisis ocupa el sitio del período en la cabecera; al salir vuelve a su sección.
 const yearNav=$('#tab-analysis .year-nav')||$('.topbar .year-nav'),yearHome=activeTab()==='analysis'?$('#monthLabel').closest('.head-right'):$('#tab-analysis .analysis-toolbar');
 if(yearNav&&yearNav.parentElement!==yearHome)yearHome.append(yearNav);
 const cy=cycleView(),headerCycle=displayedCycle();
 // Las vistas por mes no usan el ciclo: ahí solo se muestra el mes. Metas no muestra ninguno de los dos.
 const modeControl=$('.topbar [data-plan-controls]');if(modeControl)modeControl.hidden=activeTab()==='goals'||cycleEnabled()&&!headerCycle;
 const monthLabel=$('#monthLabel');
 // Un ciclo se nombra por sus fechas: el mes de cierre solo contradice el día de hoy.
 const range=headerCycle?shortPeriodLabel(currentMonth):'';
 monthLabel.toggleAttribute('data-cycle',headerCycle);
 if(headerCycle&&compact){
  // El año va arriba, junto a «Ciclo»: así la píldora cabe a 320 px sin partir el nombre.
  const [,dates,year='']=range.match(/^(.*?),?(?: (\d{4}))?$/);
  monthLabel.innerHTML=`<span class="month-cycle"><small>${tr('Ciclo')} ${year}</small><span>${dates}</span></span>`;
 }
 else monthLabel.textContent=bothCycles?'Cierre · '+monthShort(currentMonth):range||monthLong(currentMonth);
 monthLabel.title=bothCycles?'Elegir mes de cierre de los períodos de ambos usuarios':headerCycle?cycleLabel(currentMonth):'Elegir mes';
 if(compact){
   monthLabel.setAttribute('aria-label',(range?tr('Ciclo')+' '+range:monthLabel.textContent)+', elegir período');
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
// «15 dic – 14 ene»; el año de cierre aparece solo si no es el actual.
function shortPeriodLabel(m){const p=cyclePeriod(m),y=p.end.slice(0,4);return fmtDayMonth(p.start)+' – '+fmtDayMonth(p.end)+(y===todayISO().slice(0,4)?'':L(' ',', ')+y);}
function renderPeriodControls(){
 const cy=cycleEnabled();
 document.querySelectorAll('[data-plan-controls]').forEach(el=>{
  el.dataset.periodMode=cy?'cycle':'calendar';
  el.innerHTML=`<button type="button" class="btn period-trigger" data-period-open aria-haspopup="dialog" aria-controls="periodDialog">${ic('calendar-days')}<span>${cy?'Ciclo de sueldo':'Mes calendario'}</span>${ic('chevron-down')}</button>${cy?`<span class="period-range" title="${cycleLabel(currentMonth)}">${shortPeriodLabel(currentMonth)}</span>`:''}`;
 });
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
function openPeriodEditor(fromHeader=false){
 periodDraft={enabled:cycleEnabled(),day:cycleDay(),fromHeader};renderPeriodEditor();
 $('#periodDialog').showModal();
}
document.addEventListener('click',e=>{const trigger=e.target.closest('[data-period-open]');if(trigger)openPeriodEditor();});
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
 // Como la Meta de ahorro mensual: primero la cifra contra la meta, después los ajustes.
 const done=sv.pct&&sv.saved>=sv.target-.005,w=sv.pct&&sv.target>0?Math.max(0,Math.min(100,sv.saved/sv.target*100)):0,rate=sv.rate!=null?`Ahorras el ${sv.rate.toFixed(1)}% de tus ingresos.`:'';
 const status=`<div class="sv-prog${done?' done':''}"><div class="sv-amt"><b${sv.saved<0?' class="neg"':''}>${fmt(sv.saved)}</b><span class="muted">${sv.pct?'de '+fmt(sv.target):'ahorrados en el ciclo'}</span>${done?'<span class="sv-badge">Cumplida</span>':''}</div>${sv.pct?`<div class="bar"><span style="width:${w}%"></span></div>`:''}${rate?`<div class="sv-tip">${rate}</div>`:''}</div>`;
 $('#budSave').innerHTML=`<h2 class="section-title">Meta de ahorro del ciclo</h2>${status}<div class="sv-form"><label class="sv-l" for="svPct">Meta</label><div class="sv-c"><span class="sv-in"><input type="number" id="svPct" min="0" max="100" step="1" value="${sv.pct||''}" placeholder="20"><i>%</i></span></div><span class="sv-l">Aplica a</span><label class="check sv-c"><input type="checkbox" id="svAll"${own?'':' checked'}><span>Meta general${own?' · excepción en este ciclo':''}</span></label><span class="sv-l">Cuenta como ahorro</span><div class="seg sv-c"><button type="button" data-svmode="set" class="${mode==='set'?'active':''}">Lo que separo</button><button type="button" data-svmode="left" class="${mode==='left'?'active':''}">Lo que sobra</button></div></div>`;
}

const hexLum = hex => { const h = String(hex || '').replace('#',''); if (h.length !== 6) return .4;
  const [r,g,b] = [0,2,4].map(i => parseInt(h.substr(i,2),16) / 255).map(v => v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4));
  return .2126 * r + .7152 * g + .0722 * b; };
// Tokens de color en OKLCH (1.10.230). JS calcula en hex (contraste, mezclas, Chart.js, datos guardados);
// escribe OKLCH en las variables CSS y las lee de vuelta en hex. Ida y vuelta exacta en los 16,7 M colores sRGB.
const oklchNum = (v, d) => String(+v.toFixed(d)).replace(/^(-?)0\./, '$1.');
const toOklch = v => { if (!/^#[\da-f]{6}$/i.test(v)) return v;
  const lin = c => c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4, n = parseInt(v.slice(1), 16);
  const [r, g, b] = [n >> 16, n >> 8 & 255, n & 255].map(c => lin(c / 255));
  const l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b), m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b), s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b);
  const L = .2104542553 * l + .793617785 * m - .0040720468 * s, A = 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, B = .0259040371 * l + .7827717662 * m - .808675766 * s;
  let C = Math.hypot(A, B), H = (Math.atan2(B, A) * 180 / Math.PI + 360) % 360; if (C < .0002){ C = 0; H = 0; }
  return `oklch(${oklchNum(L, 5)} ${oklchNum(C, 5)} ${oklchNum(H, 2)})`; };
const oklchHex = v => { const p = String(v).match(/^oklch\(\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)/); if (!p) return v;
  const L = +p[1], C = +p[2], H = +p[3] * Math.PI / 180, A = C * Math.cos(H), B = C * Math.sin(H);
  const l = (L + .3963377774 * A + .2158037573 * B) ** 3, m = (L - .1055613458 * A - .0638541728 * B) ** 3, s = (L - .0894841775 * A - 1.291485548 * B) ** 3;
  const gam = c => c <= .0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - .055;
  return '#' + [4.0767416621 * l - 3.3077115913 * m + .2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s, -.0041960863 * l - .7034186147 * m + 1.707614701 * s]
    .map(c => Math.round(Math.min(1, Math.max(0, gam(c))) * 255).toString(16).padStart(2, '0')).join(''); };
// Estilo que guarda los colores hex como OKLCH; el resto de valores pasa igual.
const oklchStyle = style => ({ setProperty: (k, v) => style.setProperty(k, toOklch(v)), removeProperty: k => style.removeProperty(k) });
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
VICONS.menu = '<path d="M4 6h16"/><path d="M4 12h16"/><path d="M4 18h16"/>';
VICONS['chevron-up'] = '<path d="m18 15-6-6-6 6"/>';
VICONS['chart-spline'] = '<path d="M3 3v16a2 2 0 0 0 2 2h16"/><path d="M7 16c.5-2 1.5-7 4-7 2 0 2 3 4 3 2.5 0 4.5-5 5-7"/>';
VICONS.ellipsis = '<circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/>';
// Pack de iconos (Ajustes → Apariencia). Lucide va en VICONS; Phosphor y MingCute se cargan aparte con los mismos nombres.
const ICON_PACKS_INFO = [{id:'lucide',name:'Lucide',note:'Trazo fino de 2 px.'},{id:'ph',name:'Phosphor',note:'Trazo redondo con un segundo tono suave.'},{id:'mc',name:'MingCute',note:'Formas redondeadas y amables.'}];
const iconPackKey = 'budgetPlanner.icons';
let iconPack = 'lucide';
try { const v = localData.readText(iconPackKey); if (ICON_PACKS_INFO.some(p => p.id === v)) iconPack = v; } catch (e) { /* Sin preferencia: Lucide. */ }
const svgIcon = (name, stroke, pack = iconPack) => {
  name = VICONS[name] ? name : 'circle-help';
  const set = window.ICON_PACKS?.[pack], d = set?.i[name];
  if (d) return `<svg class="vi vi-pack" data-i="${name}" viewBox="${set.vb}" fill="${stroke}" aria-hidden="true">${Array.isArray(d) ? `<path d="${d[0]}" opacity=".2"/><path d="${d[1]}"/>` : `<path d="${d}"/>`}</svg>`;
  return `<svg class="vi" data-i="${name}" viewBox="0 0 24 24" fill="none" stroke="${stroke}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${VICONS[name]}</svg>`;
};
const loadIconPack = id => id === 'lucide' || window.ICON_PACKS?.[id] ? Promise.resolve() : new Promise((ok, fail) => {
  const s = document.createElement('script'); s.src = './app/icons-' + id + '.js'; s.onload = ok; s.onerror = fail; document.head.append(s);
});
// Redibuja los iconos ya puestos (los del HTML no traen data-i: se reconocen por su dibujo de Lucide).
let lucideByBody;
function paintIcons(root = document){
  if (!lucideByBody){ const t = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); lucideByBody = new Map(Object.keys(VICONS).map(k => { t.innerHTML = VICONS[k]; return [t.innerHTML, k]; })); }
  const tpl = document.createElement('template');
  for (const el of root.querySelectorAll('svg.vi')){
    if (el.closest('.icon-pack-sample')) continue; // muestras de Ajustes: cada una en su pack
    const name = el.dataset.i || lucideByBody.get(el.innerHTML); if (!name) continue;
    tpl.innerHTML = svgIcon(name, 'currentColor'); const n = tpl.content.firstElementChild;
    for (const a of ['viewBox','fill','stroke','stroke-width','stroke-linecap','stroke-linejoin']) n.hasAttribute(a) ? el.setAttribute(a, n.getAttribute(a)) : el.removeAttribute(a);
    el.classList.toggle('vi-pack', n.classList.contains('vi-pack')); el.dataset.i = name; el.innerHTML = n.innerHTML;
  }
}
if (iconPack !== 'lucide') loadIconPack(iconPack).then(() => paintIcons()).catch(() => { iconPack = 'lucide'; });
// Ícono de categoría/meta: emoji o vectorial, siempre en currentColor (el contenedor decide el color)
function iconHTML(icon){
  if (!icon) icon = 'svg:circle-help';
  if (!isV(icon)) return esc(icon);
  return svgIcon(icon.slice(4), 'currentColor');
}
const iconText = c => isV(c.icon) ? c.name : c.icon + ' ' + c.name; // para <option> y leyendas de gráficos
// Íconos de la interfaz (pestañas, tarjetas): emoji o vectorial según Ajustes
const UI_MAP = {'👥':'users','🔤':'type','📊':'chart-pie','🧾':'receipt','🎯':'target','🔁':'repeat','🐷':'piggy-bank','📈':'chart-line','🏷️':'tags','⚙️':'settings','⬇️':'arrow-down','⬆️':'arrow-up','⚖️':'scale','🔮':'telescope','💸':'trending-down','💰':'wallet','💾':'save','☁️':'cloud','💳':'credit-card','🧹':'triangle-alert','🎨':'palette','📥':'download','❓':'circle-help','🗑️':'trash-2'};
const ic = n => svgIcon(n, 'currentColor');
const pctTxt = p => p > 999 ? '+999%' : Math.round(p) + '%';
const plural = (n, w) => `${n.toLocaleString('es-PE')} ${w}${n === 1 ? '' : 's'}`;
// Variaciones con flecha: más de 999 % no dice nada nuevo.
const deltaPct = p => (p > 999 ? '>999' : Math.round(p)) + '%';
// Estado vacío: ícono en el color del tema + texto + acción opcional. row=true para cuadros pequeños
function emptyBox(icon, text, act, label, row, cls){
  const b = act ? `<button class="btn sm" data-empty="${act}">${ic({budget:'target',clear:'x'}[act] || 'plus')} ${label}</button>` : '';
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
  else if (a === 'clear') $('#movFilterClear').click();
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
  let v = _cv.get(n); if (v === undefined){ v = oklchHex(_cv.cs.getPropertyValue(n).trim()); _cv.set(n, v); } return v; };
// El teclado responde de inmediato; el puntero conserva las transiciones del componente.
const reducedMotionPreference = matchMedia('(prefers-reduced-motion: reduce)');
function finishNavigationMotion(){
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
// Al elegir en un selector flotante, un segundo toque caía sobre lo que hay debajo (la ✕ de la hoja, el teclado propio): se ignora hasta que termina de retirarse.
let tapShield=null;
function shieldTaps(el){tapShield={box:el.getBoundingClientRect(),until:performance.now()+MOTION.panel+300};}
for(const type of ['pointerdown','mousedown','click'])document.addEventListener(type,event=>{
 if(!tapShield)return;
 if(performance.now()>tapShield.until){tapShield=null;return;}
 const {left,right,top,bottom}=tapShield.box;
 if(type==='click'&&!event.detail||event.clientX<left||event.clientX>right||event.clientY<top||event.clientY>bottom)return;
 event.preventDefault();event.stopImmediatePropagation();
},true);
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
 // Con algo escrito, el clic fuera no descarta el borrador: se cierra con Cancelar, la ✕ o Escape.
 if(dialog._draft){motionAnimate(dialog,[{scale:1},{scale:1.012},{scale:1}]);return;}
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
   const animation=d.animate([from,to],{duration:parseFloat(end.transitionDuration)*1000||MOTION.panel,easing:MOTION.ease});d._exit=animation;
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
/* ---------- Errores junto al campo y borradores ---------- */
// El aviso va bajo el campo, dentro del diálogo: un toast quedaría detrás del velo. Se retira al corregir.
function fieldError(input,message){
 const field=input.closest('.field'),id=input.id+'Error';
 let note=document.getElementById(id);
 if(!note){note=document.createElement('p');note.id=id;note.className='field-error';note.setAttribute('role','alert');motionResize(input.closest('.dlg-body')||field,()=>{note.textContent='\u00a0';field.append(note);});}
 if(note.textContent!==message){note.textContent=message;motionAnimate(note,[{opacity:0,transform:'translateY(-4px)'},{opacity:1,transform:'none'}]);}
 input.setAttribute('aria-invalid','true');input.setAttribute('aria-describedby',id);
 input.closest('details:not([open])')?.setAttribute('open','');
 input.focus();
}
function clearFieldErrors(root){
 // Los avisos fijos del HTML (span) solo se vacían: su diálogo los vuelve a usar.
 for(const note of root.querySelectorAll('.field-error'))note.matches('p')?note.remove():note.textContent='';
 for(const input of root.querySelectorAll('[aria-invalid]')){input.removeAttribute('aria-invalid');if(!document.getElementById(input.getAttribute('aria-describedby')))input.removeAttribute('aria-describedby');}
}
// Mensaje para un importe no válido, o '' si es correcto. empty: aviso si falta ('' = opcional).
function amountError(input,empty='Ingresa el monto.'){
 const text=input.value.trim(),value=text[0]==='-'?-1:parseAmount(text);
 if(input.validity.badInput)return 'Ingresa un número válido.';
 if(!text)return empty;
 if(Number.isNaN(value))return /^\d+[.,]\d{3,}$/.test(text)?'Usa como máximo 2 decimales.':'Ingresa un número válido.';
 if(input.max&&value>Number(input.max))return 'El monto es demasiado alto.';
 return value<Number(input.min)||empty&&!(value>0)?(empty?'El monto debe ser mayor que 0.':'El monto no puede ser negativo.'):'';
}
// Importes: sin comas al editar y con separador de miles en reposo. En el plan de Presupuesto, la salida la atiende su tabla.
document.addEventListener('focusin',event=>{
 const input=event.target.closest?.('.budget-input,[data-money]');if(!input?.value.includes(','))return;
 const all=input.selectionStart===0&&input.selectionEnd===input.value.length;
 input.value=amountField(parseAmount(input.value))||input.value;
 if(all)input.select();
});
document.addEventListener('focusout',event=>{
 const input=event.target.closest?.('[data-money]'),amount=input?.value.trim()?parseAmount(input.value):NaN;
 if(!Number.isNaN(amount))input.value=amountGrouped(amount)||'0';
});
for(const type of ['input','change'])document.addEventListener(type,event=>{
 const dialog=event.target.closest?.('dialog');
 if(!dialog?.querySelector('form'))return;
 const field=event.target.closest('.field');if(field?.querySelector('.field-error'))motionResize(field.closest('.dlg-body')||field,()=>clearFieldErrors(field));
 if(event.target.type!=='search')dialog._draft=true;
},true);
// Un grupo de opciones es una sola parada de Tab y se recorre con las flechas; con select, la flecha también elige.
function arrowGroup(box,item,select=false){
 box.addEventListener('keydown',event=>{
  const items=[...box.querySelectorAll(item)],index=items.indexOf(event.target.closest(item));
  if(index<0||event.ctrlKey||event.metaKey||event.altKey)return;
  const columns=Math.max(1,items.findIndex(x=>x.offsetTop>items[0].offsetTop));
  const step={ArrowRight:1,ArrowLeft:-1,ArrowDown:columns,ArrowUp:-columns}[event.key];
  if(!step)return;
  event.preventDefault();
  const next=items[index+step];if(!next)return;
  for(const x of items)x.tabIndex=x===next?0:-1;
  next.focus();if(select)next.click();
 });
}

// Lo mismo para la entrada de hojas y diálogos (transiciones CSS de [open] y ::backdrop).
const nativeShowModal=HTMLDialogElement.prototype.showModal;
HTMLDialogElement.prototype.showModal=function(){
 this._draft=false;clearFieldErrors(this);
 nativeShowModal.call(this);
 queueMicrotask(()=>{if(this.open)for(const a of this.getAnimations())if(a instanceof CSSTransition&&a.transitionProperty!=='visibility')holdUntilPainted(a);}); // visible ya: su primer pintado ocurre antes del recorrido
};
function revealContent(el,kind='fast'){
 return motionAnimate(el,[{opacity:.9,translate:'0 3px'},{opacity:1,translate:'none'}],kind);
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
function revealGoalProgress(){
 if(reduceMotion())return;
 for(const fill of document.querySelectorAll('#goalsGrid .goal-progress>span')){
  if(!fill.closest('.goal-done-group:not([open])'))motionAnimate(fill,[{clipPath:'inset(0 100% 0 0)'},{clipPath:'inset(0)'}],'data');
 }
}
// Realce neutro de lo recién guardado (800 ms); repetirlo reinicia la señal sin mover nada.
function markSaved(target){
 if(!target)return;
 clearTimeout(target._savedMarkTimer);
 if(target.classList.contains('movement-saved')){
  const signal=target.getAnimations({subtree:true}).find(animation=>animation.animationName==='movementSaved');
  if(signal){signal.currentTime=0;signal.play();}
 }
 target.classList.add('movement-saved');
 target._savedMarkTimer=setTimeout(()=>target.classList.remove('movement-saved'),MOTION.signal);
}
function motionHeight(el){
 return el.getBoundingClientRect().height/(Number(getComputedStyle(document.documentElement).zoom)||1);
}
// Un bloque que cambia de contenido pasa de un alto al otro; un cambio a medio camino sigue desde el alto visible.
function motionResize(el,change){
 const from=motionHeight(el);
 change();
 el._resize?.cancel();el._resize=null;
 const to=motionHeight(el);
 if(reduceMotion()||!from||Math.abs(from-to)<1)return;
 const animation=el.animate([{height:from+'px'},{height:to+'px'}],{duration:MOTION.panel,easing:MOTION.ease});
 el._resize=animation;animation.onfinish=()=>{if(el._resize===animation)el._resize=null;};
}
// Opciones que solo cambian de elegida conservan sus botones: así el color se funde y el clic no se corta.
function paintOptions(box,html){
 const base=html.replace(/ active(?=")| aria-pressed="\w+"| tabindex="-?\d"/g,'');
 if(box._options===base&&box.children.length){
  const next=document.createElement('template');next.innerHTML=html;
  [...next.content.children].forEach((option,i)=>{
   const button=box.children[i];button.className=option.className;
   for(const name of ['aria-pressed','tabindex'])if(option.hasAttribute(name))button.setAttribute(name,option.getAttribute(name));
  });
  return;
 }
 const key=button=>Object.values(button.dataset)[0],before=new Set([...box.children].map(key));
 box.innerHTML=html;box._options=base;
 if(before.size&&box.closest('dialog[open]'))for(const button of box.children)if(!before.has(key(button)))motionAnimate(button,[{opacity:0},{opacity:1}],'panel');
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
 const summary=e.target.closest('summary');if(!summary||e.target.closest('summary button'))return;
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
 const range=document.createRange();range.selectNodeContents(el);
 const width=range.getBoundingClientRect().width/zoom;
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
 document.querySelectorAll('.tab.active .kpi .value,.tab.active #mobileBudgetTotal,.tab.active #budgetOverview b,.tab.active #analysisAvailable').forEach(el=>fitMetricValue(el));
 // Los indicadores del grupo comparten tamaño, incluso si un importe necesita ajustarse.
 // En Inicio móvil la cifra de la serie manda: se iguala aparte de Saldo y Tasa de ahorro.
 ['.home-metric>.value','.dashboard-kpis .metric-disclosure .value','#budgetOverview>div>b'].forEach(group=>{
  const values=[...document.querySelectorAll(`.tab.active ${group}`)].filter(el=>el.getBoundingClientRect().width>0);
  const size=Math.min(...values.map(el=>parseFloat(getComputedStyle(el).fontSize)));
  if(Number.isFinite(size))values.forEach(el=>el.style.fontSize=size+'px');
 });
}
window.addEventListener('resize',()=>requestAnimationFrame(fitMetricValues));
if(document.fonts){document.fonts.ready.then(fitMetricValues);document.fonts.addEventListener('loadingdone',fitMetricValues);}
// Todos los importes pasan por aquí: NumberFlow (vendor/number-flow.js) gira los dígitos que cambian.
// Solo anima si la cifra ya estaba a la vista; al entrar en una sección o con teclado se escribe quieta.
const FLOW_FORMAT = {money:{style:'currency',currency:'PEN',signDisplay:'never'}, pct:{minimumFractionDigits:1,maximumFractionDigits:1,signDisplay:'never'}};
function countUp(el, to, kind = 'money', cls){
  if (!el) return;
  if (cls !== undefined) el.className = cls;
  flowNumber(el, to, kind);
  fitMetricValue(el);
}
// La cifra sola, sin medir ni ajustar su tamaño: para los importes de fila.
function flowNumber(el, to, kind = 'money'){
  let flow = el.querySelector(':scope>number-flow');
  if (!flow){
    flow = document.createElement('number-flow');
    flow.locales = 'es-PE'; flow.format = FLOW_FORMAT[kind]; flow.numberSuffix = kind === 'pct' ? '%' : '';
    el.replaceChildren(flow);
  }
  flow.numberPrefix = to < 0 ? '− ' : ''; // el mismo signo que fmt()
  flow.transformTiming = flow.spinTiming = {duration:MOTION.number, easing:MOTION.ease};
  const visible = el.getClientRects().length > 0;
  flow.animated = !reduceMotion() && visible && flow._seen && performance.now() - (showTab.enteredAt || 0) > MOTION.panel;
  flow._seen = visible; // una cifra que reaparece no gira desde el valor que tenía oculta
  if (flow.value !== to) flow.update(to); // con el mismo valor NumberFlow igual corregiría su ancho con animación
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
  const t = $('#toast'), failed=localSaveFailed&&!/^⚠|no se pudo|no válid|inválid|^ingresa|^elige|^ponle|^primero|^la url|vacía|cancelada/i.test(String(msg)), raw = failed?'No se pudo guardar en este dispositivo. Mantén la app abierta y vuelve a intentar.':String(msg)+(opt.saved&&!opt.timed?(syncOn()?(sync.pending?' · Guardado aquí; pendiente de la nube.':' · Confirmado en la nube.'):' · Guardado en este dispositivo.'):'') , err = !opt.saved&&/^⚠|no se pudo|no válid|inválid|^ingresa|^elige|^ponle|^primero|^la url|vacía|cancelada/i.test(raw);
  const text = raw.replace(EMOJI_RE, '').replace(/\s{2,}/g, ' ').trim();
  if(failed)opt={};
  // Errores y avisos con acción quedan hasta cerrarlos (WCAG 2.2.1); el resto se va solo. timed: la acción también está en la lista, así que no hace falta retener el aviso.
  const sticky = err || !!opt.action && !opt.timed, dur = opt.timed ? 8000 : Math.min(5000, 2200 + text.length * 25);
  t.querySelector('.t-msg').textContent = text;
  t.querySelector('.t-ic').innerHTML = ic(err ? 'circle-alert' : opt.icon || 'circle-check');
  const act = t.querySelector('.t-act'); act.hidden = !opt.action; act.inert = !opt.action; act.textContent = opt.action || '';
  const close = t.querySelector('.t-close'); if (!close.firstChild) close.innerHTML = ic('x');
  close.hidden = !sticky; close.inert = !sticky;
  const dismiss = () => { t.classList.remove('show', 'has-action', 'sticky'); act.inert = true; close.inert = true; };
  close.onclick = () => { clearTimeout(t._h); dismiss(); };
  t._dismiss = sticky ? dismiss : null;
  t._close = () => { clearTimeout(t._h); dismiss(); };
  t.style.translate = '';
  act.onclick = opt.action ? () => { clearTimeout(t._h); dismiss(); opt.onAction?.(); } : null;
  t.classList.toggle('err', err); t.classList.toggle('neutral', !err && !!opt.icon); t.classList.toggle('has-action', !!opt.action); t.classList.toggle('sticky', sticky); t.style.setProperty('--t-dur', dur + 'ms');
  // Reinicia el progreso si llegan varios seguidos, conservando la posición del aviso.
  const progress=t.querySelector('.t-bar');progress.style.animation='none';void progress.offsetWidth;progress.style.animation='';t.classList.add('show');
  clearTimeout(t._h); if (!sticky) t._h = setTimeout(dismiss, dur);
}

// Deslizar el aviso hacia abajo lo cierra; un gesto rápido basta aunque recorra poco.
(() => {
  const t = $('#toast'); let drag = null;
  t.addEventListener('pointerdown', e => {
    if (!t.classList.contains('show') || !e.isPrimary || e.target.closest('button')) return;
    drag = {id:e.pointerId, y:e.clientY, time:e.timeStamp, dy:0};
    t.setPointerCapture(e.pointerId); t.style.transition = 'none';
  });
  t.addEventListener('pointermove', e => {
    if (drag?.id !== e.pointerId) return;
    const dy = e.clientY - drag.y;
    drag.dy = dy > 0 ? dy : dy / (1 - dy / 40); // hacia arriba frena en lugar de chocar
    t.style.translate = `0 ${drag.dy}px`;
  });
  const release = e => {
    if (drag?.id !== e.pointerId) return;
    const {dy, time} = drag; drag = null; t.style.transition = '';
    if (e.type === 'pointerup' && (dy > 40 || dy / Math.max(1, e.timeStamp - time) > .11)) t._close();
    else t.style.translate = '';
  };
  t.addEventListener('pointerup', release); t.addEventListener('pointercancel', release);
})();

/* ---------- Confirmación con el estilo de la app ---------- */
// Devuelve true (Aceptar), false (Cancelar) o null (cerrado con Esc)
const cfDialog = $('#confirmDialog'); let cfResolve = null;
function ask({title, msg = '', ok = 'Eliminar', cancel = 'Cancelar', danger = true, icon, iconColor}){
  if (cfResolve){ const r = cfResolve; cfResolve = null; r(null); }
  $('#cfTitle').textContent = title; $('#cfMsg').textContent = msg;
  const ci = icon || (danger ? '🗑️' : '❓');
  $('#cfIco').innerHTML = UI_MAP[ci] ? ic(UI_MAP[ci]) : iconHTML(ci, iconColor);
  $('#cfIco').style.background = iconColor && !UI_MAP[ci] ? soft(iconColor) : danger ? 'var(--destructive-soft)' : 'var(--primary-soft)';
  $('#cfIco').style.color = danger ? 'var(--destructive)' : 'var(--primary)';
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

// El CSS lee estos estados en <html>: un «:has()» desde la raíz obliga a revisar toda la página en cada cambio.
document.documentElement.dataset.section = 'dashboard';
let modalScroll = null;
new MutationObserver(() => {
  const open = !!document.querySelector('dialog[open]');
  if (open === !!modalScroll) return;
  document.documentElement.toggleAttribute('data-modal', open);
  // En iPhone, enfocar el importe al abrir la hoja lleva la página al inicio: al cerrar vuelve a donde estaba.
  if (open) modalScroll = {y:window.scrollY, tab:activeTab()};
  else { const {y, tab, moved} = modalScroll; modalScroll = null; if (moved && tab === activeTab()) window.scrollTo({top:y, behavior:'instant'}); }
}).observe(document.body, {subtree:true, attributes:true, attributeFilter:['open']});

window.addEventListener('scroll', () => {
  if (!modalScroll || Math.abs(window.scrollY - modalScroll.y) < 1) return;
  modalScroll.moved = true;
  // Sin teclado del sistema no hay nada que revelar: la página vuelve en el acto y no se ve el salto.
  const field = document.activeElement;
  if (!field?.matches('input,textarea') || field.readOnly) window.scrollTo({top:modalScroll.y, behavior:'instant'});
}, {passive:true});

/* ---------- Tabs y mes ---------- */
function showTab(name, scrollTop = 0){
  if (name !== activeTab()) $('#toast')._dismiss?.(); // un aviso fijo se cierra cuando la persona cambia de sección
  const embeddedMovements = name === 'movs' && mobileLayout.matches;
  if (embeddedMovements) name = 'dashboard';
  closeHelp();
  syncPlanningNavigation(name);
  if (typeof selMode !== 'undefined' && selMode) setSelMode(false);
  // Desde «Ambos» cualquier pestaña normal vuelve al usuario activo (Ajustes se puede abrir en ambos modos)
  if (bothMode && name !== 'both' && name !== 'settings'){ bothMode = false; document.body.classList.remove('both-on'); renderProfileUI(); dirty = new Set(Object.keys(VIEWS)); }
  const b = $(`#tabs button[data-tab="${name}"]`), prevTab = activeTab(), entering = prevTab !== name;
  const section = $('#tab-' + name), tabIndicator = $('#tabInd');
  const played = showTab.played ||= new Set(), firstVisit = entering && !played.has(name);
  if (entering) showTab.enteredAt = performance.now();
  played.add(name); // la sección en que abre la app ya mostró su entrada
  const previousHomePlot=name==='dashboard'&&mobileLayout.matches?mobileHomeChart.querySelector('svg'):null;
  const existingAnalysis = name === 'analysis' ? chYear : null;
  if (entering) {
    if (prevTab === 'analysis' && chYear) {
      chYear.stop();
      finishAnalysisTrace(chYear);
    }
  }
  if(entering && !mobileLayout.matches && document.documentElement.dataset.desktopNav!=='side' && tabBar.querySelector('button.active'))tabIndicator._navigationRect=tabIndicator.getBoundingClientRect();
  for (const button of document.querySelectorAll('#tabs button[data-tab]')) {
    button.classList.toggle('active', button === b);
    if (button === b) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
  }
  $('#btnSettings').classList.toggle('active', name === 'settings');
  document.documentElement.dataset.section = name;
  document.querySelectorAll('.tab').forEach(s => {
    s.classList.toggle('active', s === section);
    if(s !== section && s._motion){s._motion.cancel();s._motion=null;}
  });
  // En el móvil la sección cambia en seco, como una barra de pestañas nativa: un fundido sobre el dibujo de la sección nueva se veía a saltos.
  if(entering && showTab.booted && section && !reduceMotion() && !mobileLayout.matches){section._motion?.cancel();section._motion=section.animate([{opacity:0},{opacity:1}],{duration:220,easing:'cubic-bezier(.2,0,0,1)'});}
  showTab.booted=true;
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
    // Las secciones se visitan decenas de veces al día: sus gráficos entran solo la primera vez por sesión; después, los datos se leen quietos.
    if (firstVisit) {
      if (name === 'dashboard' && !mobileLayout.matches) { revealDashboardCards(); document.querySelectorAll('.metric-trend>svg').forEach(revealTrend); }
      if (name === 'budget') revealPlanMeter($(mobileLayout.matches ? '#mobileBudgetMeter' : '#budgetOverview'));
      if (name === 'goals') revealGoalProgress();
      if (name === 'dashboard' && !mobileLayout.matches) revealColumns($('#evoColumns'));
      if (name === 'dashboard' && mobileLayout.matches && mobileHomeChart.querySelector('svg') === previousHomePlot) revealMobileHomeChart();
      if (name === 'both') revealBoth();
      if (name === 'analysis' && chYear && chYear === existingAnalysis && chYear.$analysisTrace.progress === 1) replayAnalysisTrace();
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
// Cifras recalculadas en su sitio: el texto final se escribe de inmediato, sin efecto.
function tickChanges(root, selector, render){ render(); }
// Hojas inferiores en teléfono: arrastrar el asa o la cabecera hacia abajo equivale a Esc (respeta diálogos que impiden cancelar).
// En el ítem de compras la foto y los campos ocupan casi toda la hoja: también se cierra tirando de ellos si el contenido está arriba.
(() => {
  const pullSheet = $('#shopDialog');
  const phone = matchMedia('(max-width:700px), (max-width:960px) and (max-height:500px) and (pointer:coarse)');
  let drag = null;
  function stopSheet(dialog, keepPosition = false){
    const motion = dialog._sheetMotion;
    if (motion) cancelAnimationFrame(motion.raf);
    delete dialog._sheetMotion;
    dialog.classList.remove('sheet-dragging','sheet-settling');
    if (!keepPosition){
      dialog.style.removeProperty('transform');
      // Cerrada por arrastre, el fondo se queda donde lo dejó el dedo hasta desaparecer.
      if (!dialog.classList.contains('sheet-dismissed')) dialog.style.removeProperty('--sheet-progress');
    }
    return motion;
  }
  // Posición de la hoja y, en --sheet-progress, cuánto se aclara el fondo.
  function placeSheet(dialog, position){
    dialog.style.transform = 'translateY('+position+'px)';
    dialog.style.setProperty('--sheet-progress', Math.min(1, Math.max(0, position/dialog.offsetHeight)).toFixed(3));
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
      placeSheet(dialog, motion.position);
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
    if (!dialog || outsideDialog(event,dialog)) return;
    const pull = event.pointerType === 'touch' && dialog === pullSheet && !event.target.closest('.dlg-head') && atTop(event.target);
    if (!pull && event.target.closest('button,input,select,textarea,a,label,[contenteditable]')) return;
    const handle = pull ? event.target : event.target.closest('.dlg-head,.pp-h,.shop-hero') || (event.target === dialog ? dialog : null);
    if (!handle) return;
    const {transform,translate} = getComputedStyle(dialog);
    const y = translate.split(' ')[1] || '0';
    const offset = y.endsWith('%') ? parseFloat(y)*dialog.offsetHeight/100 : parseFloat(y);
    const position = dialog._sheetMotion?.position ?? ((transform === 'none' ? 0 : new DOMMatrixReadOnly(transform).m42)+offset);
    drag = {dialog, handle, pull, id:event.pointerId, startY:event.clientY, startX:event.clientX, startPosition:position, position, moved:false, samples:[{time:event.timeStamp,position}]};
    // Al tirar del contenido, la hoja no se toca hasta que el dedo baja: así un toque sigue enfocando el campo.
    if (!pull || dialog._sheetMotion) beginDrag();
    if (event.isTrusted && !pull) handle.setPointerCapture(event.pointerId);
  });
  function atTop(node){
    for (; node && node !== pullSheet; node = node.parentElement) if (node.scrollTop > 0) return false;
    return true;
  }
  function beginDrag(){
    drag.begun = true;
    stopSheet(drag.dialog, true);
    drag.dialog.classList.add('sheet-dragging');
    placeSheet(drag.dialog, drag.position);
  }
  // El navegador desplaza el contenido salvo que el primer movimiento vaya hacia abajo. Solo en esta hoja: no puede ser pasivo.
  pullSheet.addEventListener('touchmove', event => {
    if (!drag?.pull) return;
    if (!drag.moved){
      const touch = event.touches[0], dy = touch.clientY-drag.startY, dx = Math.abs(touch.clientX-drag.startX);
      if (!dy && !dx) return;
      if (event.touches.length>1 || dy<=0 || dx>dy){
        const {dialog, position, begun} = drag;
        drag = null;
        if (begun) springSheet(dialog,position,0,false);
        return;
      }
    }
    if (event.cancelable) event.preventDefault();
  }, {passive:false});
  document.addEventListener('pointermove', event => {
    if (!drag || event.pointerId !== drag.id) return;
    let distance = event.clientY-drag.startY;
    if (!drag.moved){
      if (Math.abs(distance)<8 || Math.abs(distance)<Math.abs(event.clientX-drag.startX) || (drag.pull && distance<0)) return;
      drag.moved = true;
      if (drag.pull){ drag.startY = event.clientY; distance = 0; if (!drag.begun) beginDrag(); }
    }
    const height = drag.dialog.offsetHeight;
    let position = drag.startPosition+distance;
    if (position<0) position = position*height*.55/(height+.55*Math.abs(position));
    else if (position>height){
      const excess = position-height;
      position = height+excess*height*.55/(height+.55*excess);
    }
    drag.position = position;
    recordPosition(event, position);
    placeSheet(drag.dialog, position);
  });
  function releaseSheet(event){
    if (!drag || event.pointerId !== drag.id) return;
    const current = drag;
    const cancelled = event.type !== 'pointerup';
    if (!cancelled) recordPosition(event,current.position);
    drag = null;
    if (current.handle.hasPointerCapture(current.id)) current.handle.releasePointerCapture(current.id);
    if (current.pull && !current.begun) return;
    const first = current.samples[0], last = current.samples.at(-1);
    const startTime = Math.max(first.time,last.time-80);
    const second = current.samples[1] || first;
    const fraction = second.time>first.time ? Math.min(1,(startTime-first.time)/(second.time-first.time)) : 0;
    const startPosition = first.position+(second.position-first.position)*fraction;
    const elapsed = Math.max(1,last.time-startTime);
    const velocity = cancelled ? 0 : (last.position-startPosition)*1000/elapsed;
    const projected = current.position+(velocity/1000)*.998/(1-.998);
    // Con algo escrito, tirar del contenido no descarta el borrador: la hoja vuelve a su sitio.
    const wantsClose = !cancelled && current.moved && !(current.pull && current.dialog._draft) && current.position>10 && projected>current.dialog.offsetHeight*(current.pull ? .3 : .5); // desde un campo queda menos recorrido que desde la cabecera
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
    event.target.style.removeProperty('--sheet-progress');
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
 const animation=indicator.animate([{transform:'translate('+x+'px,'+y+'px) scale('+sx+','+sy+')'},{transform:'none'}],{duration,easing:cssVar('--motion-tab-ease')||MOTION.ease});
 indicator._motion=animation;
 animation.onfinish=()=>{if(indicator._motion===animation)indicator._motion=null;};
}
function moveTabInd(animate=true){
  const b = $('#tabs button.active'), ind = $('#tabInd'), previous=ind._navigationRect;
  delete ind._navigationRect;
  // En la barra lateral la fila elegida lleva su propio fondo: no hay pieza que medir.
  if(floatingTabs.matches||document.documentElement.dataset.desktopNav==='side'){ind._motion?.cancel();ind._motion=null;return;}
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
  if (!direction || document.documentElement.dataset.motionInput === 'keyboard') return; // con teclado el mes cambia al instante, ni siquiera se funde: mantener Re Pág no acumula transiciones
  for (const node of nodes) if (node?.isConnected) node.animate(reduceMotion() ? [{opacity:.4},{opacity:1}] :
    [{transform:`translateX(${direction * 18}px)`, filter:'blur(3px)', opacity:.3},{transform:'none', filter:'blur(0)', opacity:1}],
    {duration:MOTION.panel, easing:MOTION.ease});
}
// Esc cierra un aviso fijo cuando no hay diálogo ni menú abierto que lo use.
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!e.defaultPrevented&&!document.querySelector('dialog[open],details[open].cat-actions'))$('#toast')._dismiss?.();});
