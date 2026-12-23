// Presentación móvil: reutiliza navegación, perfiles y cálculos existentes.
const mobileLayout = matchMedia('(max-width:600px), (max-width:960px) and (max-height:500px) and (pointer:coarse)');
const mobileNav = document.createElement('nav');
mobileNav.id = 'mobileNav';
mobileNav.setAttribute('aria-label', 'Navegación móvil');
const mobileNavItem = (tab, label, icon) => `<button type="button" data-mobile-tab="${tab}" aria-label="${label}" title="${label}"><span class="mobile-nav-glyph">${ic(icon)}</span></button>`;
// «+» exactamente al centro: dos destinos a cada lado.
mobileNav.innerHTML = mobileNavItem('dashboard', 'Inicio', 'house')
  + mobileNavItem('budget', 'Presupuesto', 'wallet')
  + `<button type="button" id="mobileNew" aria-label="Nuevo movimiento" title="Nuevo movimiento"><span class="mobile-nav-glyph">${ic('plus')}</span></button>`
  + mobileNavItem('shop', 'Lista de compras', 'shopping-cart')
  + `<button type="button" id="mobileMoreButton" aria-label="Más opciones" title="Más opciones" aria-haspopup="dialog" aria-expanded="false" aria-controls="mobileMore"><span class="mobile-nav-glyph">${ic('menu')}</span></button>`;
// El punto de la sección activa es uno solo y se desliza de una a otra.
const mobileNavDot = document.createElement('span');
mobileNavDot.className = 'mobile-nav-dot';
mobileNavDot.setAttribute('aria-hidden', 'true');
mobileNav.append(mobileNavDot);
document.body.append(mobileNav);
function placeMobileNavDot(animate = true){
  const active = mobileNav.querySelector('button[aria-current=page]'), shown = mobileNavDot.classList.contains('on');
  mobileNavDot.classList.toggle('on', !!active);
  if (!active?.offsetWidth) return;
  const zoom = Number(getComputedStyle(document.documentElement).zoom) || 1, box = active.getBoundingClientRect(), nav = mobileNav.getBoundingClientRect();
  const geometry = {left: (box.left + box.width / 2 - nav.left) / zoom - 2 + 'px', top: (box.bottom - nav.top) / zoom - 6 + 'px'};
  if (animate && shown) moveIndicator(mobileNavDot, geometry, undefined, MOTION.panel);
  else { mobileNavDot._motion?.cancel(); Object.assign(mobileNavDot.style, geometry); }
}
// Borde de lente: un mapa SVG (rojo = horizontal, verde = vertical, centro neutro) curva lo que pasa por detrás de la barra.
// Solo Chromium dibuja filtros SVG en backdrop-filter, y solo él tiene userAgentData; los demás conservan el desenfoque.
const dockLens = navigator.userAgentData && document.body.appendChild(document.createElement('div'));
function shapeDockLens(){
  const w = mobileNav.offsetWidth, h = mobileNav.offsetHeight, size = w + '×' + h;
  if (!dockLens || !w || dockLens.dataset.size === size) return;
  dockLens.dataset.size = size;
  const area = `width="${w}" height="${h}"`, ramp = (id, color, end) => `<linearGradient id="${id}" x2="${end[0]}" y2="${end[1]}"><stop stop-color="${color}"/><stop offset="1"/></linearGradient>`;
  const map = `<svg xmlns="http://www.w3.org/2000/svg" ${area}>${ramp('x','#f00',[1,0])}${ramp('y','#0f0',[0,1])}<filter id="b"><feGaussianBlur stdDeviation="5"/></filter>`
    + `<rect ${area} fill="url(#x)"/><rect ${area} fill="url(#y)" style="mix-blend-mode:screen"/><rect x="8" y="8" width="${w - 16}" height="${h - 16}" rx="${h / 2 - 8}" fill="#808000" filter="url(#b)"/></svg>`;
  dockLens.innerHTML = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><filter id="dockLens" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB"><feImage ${area} href="data:image/svg+xml,${encodeURIComponent(map)}" result="map"/><feDisplacementMap in="SourceGraphic" in2="map" scale="44" xChannelSelector="R" yChannelSelector="G"/></filter></svg>`;
  mobileNav.style.setProperty('--dock-filter', 'blur(5px) url(#dockLens) saturate(1.8)');
}
new ResizeObserver(() => { shapeDockLens(); if (!mobileNavDot._motion) placeMobileNavDot(false); }).observe(mobileNav);
const mobileMore = document.createElement('dialog');
mobileMore.id = 'mobileMore';
mobileMore.className = 'mobile-more';
mobileMore.setAttribute('aria-labelledby', 'mobileMoreTitle');
const mobileDestinations = [['movs','Movimientos','list'],['goals','Metas','target'],['analysis','Análisis','chart-line'],['both','Ambos','users'],['cats','Categorías','tags'],['settings','Ajustes','settings']];
mobileMore.innerHTML = `<div class="dlg-head"><h2 id="mobileMoreTitle">Más opciones</h2><button type="button" class="iconbtn" aria-label="Cerrar opciones">${ic('x')}</button></div><div class="mobile-more-list">`
  + mobileDestinations.map(([tab,label,icon]) => `<button type="button" data-mobile-destination="${tab}">${ic(icon)}<span>${label}${tab==='both'?'<small>Resumen de los dos perfiles</small>':''}</span>${ic('chevron-right')}</button>`).join('') + '</div>';
document.body.append(mobileMore);

function updateMobileNavigation(current = activeTab()) {
  if (current !== 'dashboard' && mobileMovementPanel) setMobileMovementPanel('');
  mobileNav.querySelectorAll('[data-mobile-tab]').forEach(button => {
    const active = button.dataset.mobileTab === current;
    button.classList.toggle('active', active);
    if (active) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
  });
  const more = $('#mobileMoreButton');
  const secondary = mobileDestinations.some(([tab]) => tab === current);
  more.classList.toggle('active', secondary);
  if (secondary) more.setAttribute('aria-current', 'page');
  else more.removeAttribute('aria-current');
  mobileMore.querySelectorAll('[data-mobile-destination]').forEach(button => {
    if (button.dataset.mobileDestination === current) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
  });
  placeMobileNavDot();
}

function navigateMobile(tab) {
  const from = activeTab();
  if (from === tab && !bothMode) {
    window.scrollTo({top:0, behavior:reduceMotion() ? 'instant' : 'smooth'});
    return;
  }
  tabScroll[from] = window.scrollY;
  // La barra marca el destino en el cuadro del toque; la sección, que tarda más en dibujarse, entra en el cuadro siguiente.
  updateMobileNavigation(tab);
  requestAnimationFrame(() => setTimeout(() => {
    if (tab === 'both') {
      if (bothMode) showTab('both', tabScroll.both || 0);
      else switchProfile('both');
    }
    else if (tab === 'movs') { showTab('movs'); focusMobileHistory(); } // la lista vive en Inicio: salta directo a ella
    else showTab(tab, tabScroll[tab] || 0);
  }));
}

mobileNav.addEventListener('click', event => {
  const button = event.target.closest('[data-mobile-tab]');
  if (button) navigateMobile(button.dataset.mobileTab);
});
// Flechas izquierda/derecha recorren la barra sin activar.
mobileNav.addEventListener('keydown', event => {
  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
  const items = [...mobileNav.querySelectorAll('button:not(:disabled)')], index = items.indexOf(document.activeElement);
  if (index < 0) return;
  event.preventDefault();
  items[(index + (event.key === 'ArrowRight' ? 1 : -1) + items.length) % items.length].focus();
});

// Prototipo de alta: los mismos campos y validaciones, con opciones secundarias plegadas.
const txHeader=txDialog.querySelector('.dlg-head'),txBody=txDialog.querySelector('.dlg-body');
const mobileTxOptions=document.createElement('button');
mobileTxOptions.type='button';mobileTxOptions.id='mobileTxOptions';mobileTxOptions.className='mobile-only iconbtn';
mobileTxOptions.setAttribute('aria-label','Más opciones del movimiento');mobileTxOptions.setAttribute('aria-expanded','false');
mobileTxOptions.setAttribute('aria-controls','mobileTxExtras');
mobileTxOptions.innerHTML=ic('settings');txHeader.append(mobileTxOptions);
const mobileTxNote=document.createElement('button');
mobileTxNote.id='mobileTxNote';mobileTxNote.type='button';mobileTxNote.className='mobile-only btn';
mobileTxNote.innerHTML=ic('pencil')+'<span>Agregar nota</span>';txBody.append(mobileTxNote);
const mobileTxMeta=document.createElement('div');mobileTxMeta.className='mobile-only mobile-tx-meta';
const mobileTxCategory=document.createElement('button');mobileTxCategory.type='button';mobileTxCategory.id='mobileTxCategory';mobileTxCategory.className='btn';mobileTxCategory.setAttribute('aria-expanded','false');
mobileTxMeta.append(mobileTxCategory);
// Las cuatro categorías más usadas, a un toque; el resto está en el selector.
const mobileTxQuickCats=document.createElement('div');mobileTxQuickCats.className='mobile-only mobile-tx-cats';
mobileTxQuickCats.setAttribute('role','group');mobileTxQuickCats.setAttribute('aria-label','Categorías más usadas');
mobileTxQuickCats.addEventListener('click',event=>{
  const button=event.target.closest('[data-quick-cat]');if(!button)return;
  selCat=button.dataset.quickCat;if(!txMethodExplicit)selMethod=null;renderTxChips();
});
txBody.append(mobileTxQuickCats,mobileTxMeta);
const mobileTxExtras=document.createElement('div');mobileTxExtras.id='mobileTxExtras';mobileTxExtras.className='mobile-only mobile-tx-extras';txBody.append(mobileTxExtras);
const mobileTxDone=document.createElement('button');mobileTxDone.type='button';mobileTxDone.id='mobileTxDone';mobileTxDone.className='mobile-only btn';mobileTxDone.textContent='Listo';
txDialog.querySelector('.dlg-foot').append(mobileTxDone);
const txCategoryField=$('#fCatChips').closest('.field'),txNoteField=$('#fDesc').closest('.field');
const txCategoryAnchor=document.createComment('Posición del selector de categorías en escritorio');txCategoryField.before(txCategoryAnchor);
const mobileTxViewport=document.createElement('div');mobileTxViewport.className='mobile-tx-panel-viewport';
txCategoryField.classList.add('tx-category-panel');txNoteField.classList.add('tx-note-field');
txCategoryField.id='mobileTxCategoryPanel';mobileTxCategory.setAttribute('aria-controls',txCategoryField.id);
const txMethodField=$('#fMethodChips').closest('.field');
// Lupa y «+» en la cabecera de Categoría: la búsqueda y el alta de categoría no ocupan espacio fijo.
const txCategoryHeadTools=document.createElement('span');txCategoryHeadTools.className='mobile-only tx-category-head-tools';
txCategoryHeadTools.innerHTML=`<button type="button" class="iconbtn" id="txCategorySearchToggle" aria-label="Buscar categoría" aria-expanded="false" aria-controls="txCategorySearchBox">${ic('search')}</button><button type="button" class="iconbtn" id="txCategoryAdd" aria-label="Nueva categoría" aria-controls="txCategoryEditor">${ic('plus')}</button>`;
txCategoryField.querySelector('.tx-field-head').append(txCategoryHeadTools);
$('#txCategorySearchToggle').onclick=()=>{
  txCategorySearchOpen=!txCategorySearchOpen;
  $('#txCategorySearchToggle').setAttribute('aria-expanded',String(txCategorySearchOpen));
  if(!txCategorySearchOpen)$('#txCategorySearch').value='';
  renderTxChips();
  if(txCategorySearchOpen)$('#txCategorySearch').focus();
};
$('#txCategoryAdd').onclick=()=>{openTxCategoryEditor();$('#txCategoryEditor').scrollIntoView({block:'nearest'});};
const txNodes=[[$('#txSeg'),txHeader],[$('#fDateField'),mobileTxMeta],[txNoteField,txBody],[txMethodField,mobileTxExtras],[$('#fGoalField'),mobileTxExtras],[$('#txQuick'),mobileTxExtras],[$('#txDelete'),mobileTxExtras],[$('#txDup'),mobileTxExtras]].map(([node,parent])=>{
  const anchor=document.createComment('Posición del campo en escritorio');node.before(anchor);return {node,parent,anchor};
});
// Teclado del monto inspirado en Dime (github.com/rafsoh/dimeApp, NumberPad): 1–9, punto, 0 y ✓ para guardar.
// El importe se escribe sin el teclado del sistema; el campo sigue siendo #fAmount, así el guardado no cambia.
const mobileTxKeypad=document.createElement('div');
mobileTxKeypad.id='mobileTxKeypad';mobileTxKeypad.className='mobile-tx-keypad';
mobileTxKeypad.setAttribute('role','group');mobileTxKeypad.setAttribute('aria-label','Teclado del monto');
mobileTxKeypad.innerHTML=['1','2','3','4','5','6','7','8','9','.','0'].map(k=>`<button type="button" data-key="${k}"${k==='.'?' aria-label="Punto decimal"':''}>${k}</button>`).join('')
  +`<button type="submit" class="keypad-submit btn primary" aria-label="Guardar">${ic('check')}</button>`;
const mobileTxKeypadSlot=document.createElement('div');
mobileTxKeypadSlot.className='mobile-only mobile-tx-keypad-slot';
mobileTxKeypadSlot.append(mobileTxKeypad,mobileTxViewport);
txBody.append(mobileTxKeypadSlot);
const mobileTxBackspace=document.createElement('button');
mobileTxBackspace.type='button';mobileTxBackspace.id='mobileTxBackspace';mobileTxBackspace.className='mobile-only iconbtn';
mobileTxBackspace.setAttribute('aria-label','Borrar último dígito');
VICONS.delete='<path d="M10 5a2 2 0 0 0-1.344.519l-6.328 5.74a1 1 0 0 0 0 1.481l6.328 5.741A2 2 0 0 0 10 19h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2z"/><path d="m12 9 6 6"/><path d="m18 9-6 6"/>';
mobileTxBackspace.innerHTML=svgIcon('delete','currentColor');
$('#fAmount').closest('.tx-amount').append(mobileTxBackspace);
const TX_KEYPAD_MAX_INTEGER=8; // como Dime: hasta 99,999,999.99
function setKeypadAmount(value){
  const amount=$('#fAmount');amount.value=value;
  amount.dispatchEvent(new Event('input',{bubbles:true}));
}
function markTxInvalid(field){
  clearTimeout(field._invalidTimer);
  field.classList.add('tx-invalid');
  field._invalidTimer=setTimeout(()=>field.classList.remove('tx-invalid'),MOTION.signal);
}
function nudgeAmount(){markTxInvalid($('#fAmount').closest('.tx-amount'));}
function pressKeypad(key){
  let value=$('#fAmount').value;
  const [whole,decimals]=value.split('.');
  if(key==='.'){if(decimals!==undefined)return nudgeAmount();value=(whole||'0')+'.';}
  else if(decimals!==undefined){if(decimals.length>=2)return nudgeAmount();value+=key;}
  else{
    const next=whole==='0'?key:whole+key;
    if(next.length>TX_KEYPAD_MAX_INTEGER)return nudgeAmount();
    value=next;
  }
  if(navigator.userActivation?.isActive)navigator.vibrate?.(6);
  setKeypadAmount(value);
}
function eraseKeypad(){const value=$('#fAmount').value;if(!value)return nudgeAmount();setKeypadAmount(value.slice(0,-1));}
mobileTxKeypad.addEventListener('click',event=>{const key=event.target.closest('[data-key]');if(key)pressKeypad(key.dataset.key);});
mobileTxBackspace.onclick=eraseKeypad;
// Mantener pulsado borrar vacía el monto.
let txEraseHold=0;
mobileTxBackspace.addEventListener('pointerdown',()=>{clearTimeout(txEraseHold);txEraseHold=setTimeout(()=>{txEraseHold=-1;setKeypadAmount('');},550);});
for(const type of ['pointerup','pointerleave','pointercancel'])mobileTxBackspace.addEventListener(type,()=>{if(txEraseHold>0)clearTimeout(txEraseHold);});
mobileTxBackspace.addEventListener('click',event=>{if(txEraseHold===-1){txEraseHold=0;event.stopImmediatePropagation();}},true);
// Teclado físico o lector de pantalla: dígitos, punto/coma, retroceso y Enter.
txDialog.addEventListener('keydown',event=>{
  if(!txDialog.classList.contains('tx-mobile-simple')||event.ctrlKey||event.metaKey||event.altKey)return;
  if(event.target.matches('input:not(#fAmount),textarea,select')||txDialog.matches('.category-open,.options-open'))return;
  if(/^[0-9]$/.test(event.key)){event.preventDefault();pressKeypad(event.key);}
  else if(event.key==='.'||event.key===','){event.preventDefault();pressKeypad('.');}
  else if(event.key==='Backspace'){event.preventDefault();eraseKeypad();}
});
// Señala el campo que falta y conserva el aviso del formulario.
$('#txForm').addEventListener('submit',()=>{
  if(!txDialog.classList.contains('tx-mobile-simple'))return;
  if(!(parseFloat($('#fAmount').value)>0))nudgeAmount();
  else if(!selCat)markTxInvalid(mobileTxCategory);
},true);
$('#fAmount').addEventListener('input',event=>event.target.closest('.tx-amount').classList.remove('tx-invalid'));
function positionMobileTx(){
  txDialog.classList.toggle('tx-mobile-simple',mobileLayout.matches);
  const amount=$('#fAmount'),value=amount.value;
  if(mobileLayout.matches){amount.type='text';amount.readOnly=true;amount.inputMode='none';amount.placeholder='0';}
  else{amount.type='number';amount.readOnly=false;amount.inputMode='decimal';amount.placeholder='0.00';amount.value=amountField(parseFloat(value)||0);}
  for(const {node,parent,anchor} of txNodes){if(mobileLayout.matches)parent.append(node);else anchor.after(node);}
  if(mobileLayout.matches)mobileTxViewport.append(txCategoryField,mobileTxExtras);else txCategoryAnchor.after(txCategoryField);
  if(!mobileLayout.matches){
    $('#fDate').value=$('#fDate').value;
    for(const node of [txCategoryField,mobileTxExtras,txNoteField,mobileTxNote,mobileTxMeta])node.inert=false;
    $('#fAmount').tabIndex=0;txDialog.classList.remove('category-open','options-open','tx-panel-instant');
  }
  syncMobileTxUI();
}
function syncMobileTxUI(){
  if(!mobileLayout.matches)return;
  if(selCat)mobileTxCategory.classList.remove('tx-invalid');
  const category=getCat(selCat),picking=txDialog.classList.contains('category-open');
  // La píldora toma el color de la categoría y conserva su nombre con el selector abierto; el chevrón gira para cerrarlo.
  const pill=`${selCat?iconHTML(category.icon,category.color):ic('tag')}<span>${selCat?esc(category.name):L('Elegir categoría','Choose category')}</span>${ic('chevron-down')}`;
  if(mobileTxCategory._pill!==pill)mobileTxCategory.innerHTML=mobileTxCategory._pill=pill;
  const frequent=contributionGoal?[]:txCategoryOrder(catsActive(txType)).slice(0,4);
  mobileTxQuickCats.hidden=frequent.length<2;
  const quick=frequent.map(c=>`<button type="button" data-quick-cat="${esc(c.id)}" aria-pressed="false">${iconHTML(c.icon,c.color)}<span>${esc(c.name)}</span></button>`).join('');
  if(mobileTxQuickCats._markup!==quick)mobileTxQuickCats.innerHTML=mobileTxQuickCats._markup=quick;
  for(const button of mobileTxQuickCats.children)button.setAttribute('aria-pressed',String(button.dataset.quickCat===selCat));
  mobileTxCategory.classList.toggle('closing',picking);
  mobileTxCategory.classList.toggle('unset',!selCat);
  mobileTxCategory.setAttribute('aria-label',picking?'Cerrar categorías':'Categoría: '+(selCat?category.name:'Elegir'));
  txDialog.querySelector('.dlg-foot [type=submit]').textContent=editingId?'Guardar cambios':txType==='income'?'Guardar ingreso':'Guardar gasto';
  const amountField=$('#fAmount'),characters=Math.max(1,(amountField.value||'0').length),amountBox=amountField.closest('.tx-amount');
  amountField.style.setProperty('--amount-characters',String(characters));
  // El importe se reduce para caber en una línea, como el escalado mínimo de Dime.
  // Cerrada no tiene ancho, y leerlo obligaría a recalcular la página en cada paso de la apertura.
  const width=txDialog.open?amountBox.clientWidth:0,room=Math.max(120,width-130);
  amountField.style.fontSize=width?Math.round(Math.max(26,Math.min(60,room/(characters*.62))))+'px':'';
  const date=$('#fDate').value;
  const shortDate=date?Number(date.slice(8,10))+' '+L(MONTHS_ES[Number(date.slice(5,7))-1].toLowerCase(),MONTHS_ES[Number(date.slice(5,7))-1])+(date.slice(0,4)===todayISO().slice(0,4)?'':' '+date.slice(0,4)):'';
  const dateLabel=date===todayISO()?L('Hoy, ','Today, ')+shortDate:shortDate,trigger=$('#fDateField .dp-trigger');
  if(trigger.querySelector('.dp-l')?.textContent!==dateLabel)trigger.innerHTML=ic('calendar')+`<span class="dp-l">${esc(dateLabel)}</span>`;
  mobileTxNote.hidden=txDialog.classList.contains('note-open');
}
function prepareMobileTxUI(){
  for(const field of txDialog.querySelectorAll('.tx-invalid'))field.classList.remove('tx-invalid');
  txDialog.classList.remove('category-open','options-open');
  txDialog.classList.toggle('note-open',!!$('#fDesc').value);
  mobileTxOptions.setAttribute('aria-expanded','false');mobileTxCategory.setAttribute('aria-expanded','false');
  requestAnimationFrame(()=>{txCategoryField.scrollTop=0;mobileTxExtras.scrollTop=0;}); // con la hoja ya abierta: antes obligaba a un recálculo más
  setMobileTxPanel(txDialog.classList.contains('needs-saving-category')?'category':null,{focus:false});
  syncMobileTxUI();
}
function setMobileTxPanel(panel,{focus=true}={}){
  if(!mobileLayout.matches){positionMobileTx();return;}
  const amount=$('#fAmount');
  if(focus&&(!panel||document.activeElement.matches('input,textarea')&&document.activeElement!==amount))amount.focus({preventScroll:true});
  // El selector ocupa el lugar del teclado propio. Con el teclado del sistema abierto (búsqueda) usa todo el cuerpo y se cierra con Listo.
  txDialog.classList.toggle('category-open',panel==='category');
  txDialog.classList.toggle('options-open',panel==='options');
  // El panel comparte la caja del teclado y sigue sus cambios de tamaño.
  txCategoryField.inert=panel!=='category';mobileTxExtras.inert=panel!=='options';
  mobileTxCategory.setAttribute('aria-expanded',String(panel==='category'));
  mobileTxOptions.setAttribute('aria-expanded',String(panel==='options'));
  mobileTxDone.inert=!panel;
  amount.tabIndex=panel?-1:0;
  mobileTxKeypad.inert=!!panel;
  // Como en Dime, el selector muestra todas las categorías en la cuadrícula.
  if(panel==='category'&&!txCategoryExpanded){txCategoryExpanded=true;renderTxChips();}
  syncMobileTxUI();
  txDialog.classList.toggle('tx-panel-instant',reduceMotion());
  dpClose();
  // El selector ocupa el cuerpo desde arriba; su capa recortada evita cambiar el ancho útil al aparecer o desaparecer.
  // El importe permanece montado y enfocado bajo el selector; tocar una categoría no cierra el teclado.
  if(focus&&panel&&reduceMotion())(panel==='category'&&!$('#txAllCategories').hidden?$('#txAllCategories'):mobileTxOptions).focus({preventScroll:true});
}
// Cancelar el foco automático del botón evita el ciclo de ocultar y abrir el teclado al tocar selectores.
const txKeepKeyboardButtons='#mobileTxKeypad button,.mobile-tx-cats button,#txCategoryAdd,#mobileTxBackspace,#mobileTxCategory,#mobileTxOptions,#mobileTxDone,#txAllCategories,#txNewCategory,#txCancelCategory,#txCreateCategory,#txSeg button,#fCatChips [data-cat],#fMethodChips [data-method],#fGoalChips [data-goal],#txQuick button';
txDialog.addEventListener('mousedown',event=>{
  if(!mobileLayout.matches||event.button>0||!event.target.closest(txKeepKeyboardButtons))return;
  if(txDialog.contains(document.activeElement)&&document.activeElement.matches('input:not([type=hidden]),textarea'))event.preventDefault();
});
mobileTxDone.onclick=()=>setMobileTxPanel(null);
// Escape cierra primero el panel abierto y conserva el borrador; el siguiente cierra el alta.
txDialog.addEventListener('keydown',event=>{
  if(event.key!=='Escape'||event.defaultPrevented||!mobileLayout.matches||!txDialog.matches('.category-open,.options-open'))return;
  const opener=txDialog.classList.contains('category-open')?mobileTxCategory:mobileTxOptions;
  event.preventDefault();event.stopPropagation();
  setMobileTxPanel(null,{focus:false});opener.focus({preventScroll:true});
});
txDialog.addEventListener('close',()=>{if(dpS?.anchor.closest('dialog')===txDialog)dpClose();});
txDialog.addEventListener('click',event=>{
  if(!mobileLayout.matches||!txDialog.open||event.target===txDialog)return;
  const note=$('#fDesc');
  if(txDialog.classList.contains('note-open')&&!note.value&&!event.target.closest('.tx-note-field,#mobileTxNote')){
    note.blur();txDialog.classList.remove('note-open');syncMobileTxUI();
  }
  if(!txDialog.matches('.category-open,.options-open'))return;
  if(event.target.closest('.mobile-tx-panel-viewport,#mobileTxOptions,#mobileTxCategory,#mobileTxDone,[data-close]'))return;
  setMobileTxPanel(null,{focus:false});
},true);
mobileTxNote.onclick=()=>{txDialog.classList.add('note-open');syncMobileTxUI();$('#fDesc').focus({preventScroll:true});};
mobileTxOptions.onclick=()=>setMobileTxPanel(txDialog.classList.contains('options-open')?null:'options');
mobileTxCategory.onclick=()=>setMobileTxPanel(txDialog.classList.contains('category-open')?null:'category');
$('#fCatChips').addEventListener('click',event=>{
  if(!mobileLayout.matches||!event.target.closest('[data-cat]'))return;
  syncMobileTxUI();setMobileTxPanel(null);
});
$('#fAmount').addEventListener('input',syncMobileTxUI);
$('#fAmount').addEventListener('focus',syncMobileTxUI); // ya abierta la hoja, se mide el ancho real del importe
window.addEventListener('resize',()=>{if(txDialog.open)syncMobileTxUI();});
$('#fDate').addEventListener('change',syncMobileTxUI);
mobileLayout.addEventListener('change',positionMobileTx);
positionMobileTx();
if(mobileLayout.matches){$('#fltScope').value=defaultMovementScope();$('#fltType').value='expense';}
// El tipo es del selector de Resumen solo en móvil; en PC vuelve a «Todos».
mobileLayout.addEventListener('change',({matches})=>{$('#fltType').value=matches?'expense':'';});
$('#mobileNew').onclick = () => {
  openTx(null, movementsVisible() && movView==='cal' && calSel ? {date:calSel} : {});
};
$('#mobileMoreButton').onclick = () => {
  updateMobileNavigation();
  mobileMore.showModal();
  $('#mobileMoreButton').setAttribute('aria-expanded', 'true');
};
mobileMore.querySelector('.dlg-head button').onclick = () => mobileMore.close();
mobileMore.addEventListener('click', event => {
  if (event.target === mobileMore) {
    const bounds = mobileMore.getBoundingClientRect();
    if (event.clientY < bounds.top || event.clientY > bounds.bottom || event.clientX < bounds.left || event.clientX > bounds.right) mobileMore.close();
  }
  const button = event.target.closest('[data-mobile-destination]');
  if (!button) return;
  mobileMore.close();
  navigateMobile(button.dataset.mobileDestination);
});
mobileMore.addEventListener('close', () => {
  if (mobileMore.open) return;
  $('#mobileMoreButton').setAttribute('aria-expanded', 'false');
  if (mobileLayout.matches) $('#mobileMoreButton').focus({preventScroll:true});
});
mobileLayout.addEventListener('change', () => {
  if (!mobileLayout.matches && mobileMore.open) mobileMore.close();
});

const mobileHomeMetrics = $('#tab-dashboard .dashboard-kpis');
const mobileHomeSelector = document.createElement('div');
mobileHomeSelector.className = 'seg mobile-only mobile-home-selector';
mobileHomeSelector.setAttribute('role', 'group');
mobileHomeSelector.setAttribute('aria-label', 'Serie de la gráfica y de Movimientos');
// Todo compara las dos series; Gastos e Ingresos además filtran la lista de abajo.
// Gastos primero; Todo al final. La píldora de tinta lleva una copia de las etiquetas en blanco que se mueve al revés:
// el texto cambia de color justo en el borde de la píldora y todo va en transform (fluido aunque la lista se redibuje).
mobileHomeSelector.innerHTML = `<span class="home-seg-ind" aria-hidden="true"><span class="home-seg-labels"><span>Gastos</span><span>Ingresos</span><span>Todo</span></span></span><button type="button" data-home-kind="expense" class="active" aria-pressed="true" aria-controls="mobileHomeChart movBody">Gastos</button>
  <button type="button" data-home-kind="income" aria-pressed="false" aria-controls="mobileHomeChart movBody">Ingresos</button>
  <button type="button" data-home-kind="both" aria-pressed="false" aria-controls="mobileHomeChart movBody">Todo</button>`;
const homeSegIndicator = mobileHomeSelector.firstElementChild;
function moveHomeSegIndicator(animate = true, active = mobileHomeSelector.querySelector('button.active')){
  if (!active?.offsetWidth) return;
  const zoom = Number(getComputedStyle(document.documentElement).zoom) || 1, box = active.getBoundingClientRect();
  // Con el borde real (clientLeft redondea a enteros y la píldora quedaba corrida un tercio de píxel).
  const x = (box.left - mobileHomeSelector.getBoundingClientRect().left) / zoom - parseFloat(getComputedStyle(mobileHomeSelector).borderLeftWidth), labels = homeSegIndicator.firstElementChild;
  homeSegIndicator.classList.toggle('instant', !animate || !homeSegIndicator.style.width || reduceMotion());
  homeSegIndicator.style.width = box.width / zoom + 'px';
  homeSegIndicator.style.transform = `translateX(${x}px)`;
  labels.style.width = mobileHomeSelector.clientWidth + 'px';
  labels.style.transform = `translateX(${-x}px)`;
}
new ResizeObserver(() => requestAnimationFrame(() => moveHomeSegIndicator(false))).observe(mobileHomeSelector);
// Las cifras llevan el rótulo de PC con su alcance («Gastos del mes») y la variación en una pastilla.
for (const card of ['.k-exp','.k-inc']){
  const details = mobileHomeMetrics.querySelector(card);
  const summary = details.querySelector('summary');
  const value = summary.querySelector('.value');
  value.insertAdjacentHTML('afterend','<span class="home-scope mobile-only"></span>');
  summary.insertAdjacentHTML('beforeend','<span class="home-delta mobile-only"></span>');
  const parts = [...summary.children].filter(part => !part.matches('.metric-chevron'));
  const mobileCard = document.createElement('div');
  mobileCard.className = `card kpi home-metric ${card.slice(1)}`;
  function placeHomeMetric(){
    // La cifra comparte los mismos nodos en móvil y PC, conservando sus IDs.
    if (mobileLayout.matches){
      if (mobileCard.isConnected) return;
      details.replaceWith(mobileCard);
      mobileCard.append(...parts, details);
    }else if (mobileCard.isConnected){
      summary.prepend(...parts);
      mobileCard.replaceWith(details);
    }
  }
  placeHomeMetric();
  mobileLayout.addEventListener('change', placeHomeMetric);
}
const mobileHomeChart = document.createElement('div');
mobileHomeChart.id = 'mobileHomeChart';
mobileHomeChart.className = 'mobile-only mobile-home-trend';
mobileHomeMetrics.dataset.homeKind = 'expense';
mobileHomeMetrics.append(mobileHomeSelector, mobileHomeChart);
$('#mobileHomeSync').onclick = () => $('#syncBadge').click();
$('#mobileHomeSync').innerHTML = ic('cloud'); // nube con punto de estado: se lee como «guardado», no como un punto suelto
const mobileHistory = $('#tab-movs');
const desktopHistoryAnchor = document.createComment('Posición de Movimientos en escritorio');
mobileHistory.before(desktopHistoryAnchor);
const mobileHistoryHeader = document.createElement('div');
mobileHistoryHeader.className = 'mobile-only mobile-history-header';
mobileHistoryHeader.innerHTML = '<h2 id="mobileHistoryHeading" class="section-title" tabindex="-1">Movimientos</h2><span class="small muted"></span>';
mobileHistory.prepend(mobileHistoryHeader);
const mobileHistoryHeading = mobileHistoryHeader.firstElementChild;
const mobileHistoryScope = mobileHistoryHeader.lastElementChild;
function positionMobileHistory(){
  const embedded = mobileLayout.matches;
  const wasActive = mobileHistory.classList.contains('active');
  mobileHistory.classList.toggle('tab', !embedded);
  if (embedded){
    mobileHistory.classList.remove('active');
    mobileHistory.setAttribute('aria-labelledby', mobileHistoryHeading.id);
    mobileHomeMetrics.after(mobileHistory);
    if (wasActive) showTab('movs');
  }else{
    mobileHistory.removeAttribute('aria-labelledby');
    desktopHistoryAnchor.after(mobileHistory);
  }
}
function focusMobileHistory(){
  mobileHistoryHeading.focus({preventScroll:true});
  const top = mobileHistory.getBoundingClientRect().top + window.scrollY - $('.topbar').getBoundingClientRect().height - 8;
  window.scrollTo({top, behavior:'instant'});
}
positionMobileHistory();
mobileLayout.addEventListener('change', positionMobileHistory);
// El foco nativo de WebKit puede quedar dentro de la reserva de la barra fija.
function keepMobileFocusAboveDock({target}){
  if (!mobileLayout.matches || !target.matches(':focus-visible')) return;
  const reserved = parseFloat(getComputedStyle(document.body, '::before').height);
  if (target.getBoundingClientRect().bottom > innerHeight - reserved) {
    target.scrollIntoView({block:'center', behavior:'instant'});
  }
}
mobileHistory.addEventListener('focusin', keepMobileFocusAboveDock);
$('#goalsGrid').addEventListener('focusin', keepMobileFocusAboveDock);
let mobileHomeSeriesKey = '';
const mobileHomePlots = new Map();
let mobileHomeWeeks = [], mobileHomeWeek = -1, mobileHomeLastWeek = -1, mobileHomeTotals = [0, 0];
function selectMobileHomeWeek(index){
  const week = mobileHomeWeeks[index], readout = mobileHomeChart.querySelector('.mobile-home-readout');
  if (!week || !readout) return;
  markMobileChartWeek(mobileHomeChart, index);
  readout.querySelector('span').textContent = week.label ? (week.cumulative?'Hasta ':'')+week.label : week.cumulative ? `Al ${weekDate(week.end)}` : weekRange(week);
  readout.querySelector('strong').innerHTML = week.values.length > 1
    ? `<span class="pos">+ ${fmt(week.values[1])}</span><span>− ${fmt(week.values[0])}</span>`
    : week.own ? L(`${fmt(week.own[0])} en la semana`, `${fmt(week.own[0])} that week`) : fmt(week.values[0]);
  // La cifra va bajo la semana elegida, sin salirse de los márgenes; la fecha queda solo para lectores de pantalla.
  const strong = readout.querySelector('strong');
  readout.style.setProperty('--x', (index + .5) / mobileHomeWeeks.length * 100 + '%');
  if (strong.offsetWidth) readout.style.setProperty('--w', strong.offsetWidth + 'px');
  mobileHomeWeek = index;
  if (mobileHomeMetrics.dataset.homeKind === 'both') showMobileHomeWeekTotals(week, index !== mobileHomeLastWeek);
}
// En Todo la lectura bajo el gráfico se oculta: las cifras de arriba pasan a lo acumulado hasta la semana elegida.
// En la última semana con datos ese acumulado es el total del período, así que vuelven el rótulo y la variación.
function showMobileHomeWeekTotals(week, picked){
  const until = week.label ? L('hasta ', 'through ') + week.label : L('al ', 'through ') + weekDate(week.end);
  [['.k-exp', '#kExpense', L('Gastos', 'Spending')], ['.k-inc', '#kIncome', L('Ingresos', 'Income')]].forEach(([card, value, name], i) => {
    const box = mobileHomeMetrics.querySelector(card), scope = box.querySelector('.home-scope');
    scope.textContent = picked ? name + ' ' + until : scope.dataset.label;
    box.querySelector('.home-delta').hidden = picked;
    countUp($(value), picked ? week.values[i ? 1 : 0] : mobileHomeTotals[i]);
  });
}
function revealMobileHomeChart(){
  motionAnimate(mobileHomeChart.querySelector('svg'), [{opacity:.65,clipPath:'inset(0 50% 0 0)'}, {opacity:1,clipPath:'inset(0)'}], 'data');
}
function homeChartPeriods(scope,txs){
  if(scope==='month'||scope==='cycle')return mobilePeriodWeeks(scope==='cycle');
  const years=[...new Set(txs.map(t=>t.date.slice(0,4)))].sort(), today=todayISO();
  if(scope==='all'&&years.length>1)return years.map(year=>({start:year+'-01-01',end:year+'-12-31',label:year}));
  const year=scope==='year'?currentMonth.slice(0,4):years[0];
  if(!year)return [];
  return Array.from({length:12},(_,i)=>{
    const m=year+'-'+String(i+1).padStart(2,'0');
    return {start:m+'-01',end:dateFor(m,31),label:monthShort(m)};
  }).filter(period=>period.start<=today);
}
function renderMobileHomeChart(txs,scope=cycleView()?'cycle':'month',filtered=false){
  if (!homeSegIndicator.style.width) requestAnimationFrame(() => moveHomeSegIndicator(false));
  const kind = mobileHomeMetrics.dataset.homeKind;
  const kinds = kind === 'both' ? ['expense','income'] : [kind];
  // Gastos excluye ahorro y aportes; en Ambos, gasto e ingreso comparten escala.
  const byKind = kinds.map(k => txs.filter(t => t.type === k && (k === 'income' || !isSavingTx(t))));
  mobileHomeTotals = [spendSum(txs), sum(txs.filter(t=>t.type==='income'))];
  countUp($('#kExpense'),mobileHomeTotals[0]);
  countUp($('#kIncome'),mobileHomeTotals[1]);
  const longRange=scope==='all'||scope==='year';
  const series = homeChartPeriods(scope,txs).map(week => ({...week, values: byKind.map(list => weekTotal(list, week))}));
  // Acumulado, como un saldo que crece: la última semana suele tener uno o dos días y, suelta, parecía una caída.
  if (kind === 'both' || !longRange){
    const accumulated = kinds.map(() => 0);
    for (const period of series){ period.cumulative = true; period.own = period.values; period.values = period.values.map((v,i) => accumulated[i] += v); }
  }
  // En Todo las cifras ya están arriba: la lectura bajo el gráfico se oculta y sus 22 px pasan al trazo.
  const width = 360, height = (parseFloat(getComputedStyle(mobileHomeChart).getPropertyValue('--home-plot-height')) || 200) + (kind === 'both' ? 22 : 0);
  // Los gastos se leen contra su presupuesto: la línea a trazos es el tope del período.
  const limit = kind === 'expense' && !longRange && !filtered && scope === (cycleView()?'cycle':'month') ? planSpendTotal(currentMonth) : 0;
  const key = JSON.stringify([kind, height, scope, filtered, series, limit]);
  if (mobileHomeSeriesKey === key){ if (kind === 'both' && mobileHomeWeek >= 0) selectMobileHomeWeek(mobileHomeWeek); return; }
  mobileHomeSeriesKey = key;
  mobileHomeWeeks = series;
  const focused = document.activeElement?.closest('[data-home-week]');
  const animate = mobileLayout.matches && activeTab() === 'dashboard' && !reduceMotion();
  const oldPlot = mobileHomeChart.querySelector('svg');
  oldPlot?._motion?.cancel();
  if (oldPlot) oldPlot._motion = null;
  const max = Math.max(0, ...series.flatMap(week => week.values));
  const noun = kind === 'both' ? 'movimientos' : kind === 'income' ? 'ingresos' : 'gastos';
  // El selector ya dice Gastos o Ingresos: el rótulo solo nombra el período. En Todo hay dos cifras y cada una lleva su nombre.
  const current = periodWhen(currentMonth) === 'now';
  const only = kind !== 'both' && {cycle:tr(current?'Este ciclo':'Del ciclo'),month:tr(current?'Este mes':'Del mes'),year:tr('Todo el año'),all:tr('Todo el historial')}[scope];
  for (const [card, name, en] of [['.k-exp','Gastos','Spending'],['.k-inc','Ingresos','Income']]){
    const label = only || {cycle:L(name+' del ciclo',en+' this cycle'),month:L(name+' del mes',en+' this month'),year:L(name+' del año',en+' this year'),all:L(name+' del historial','All '+en.toLowerCase())}[scope];
    const scopeLabel = mobileHomeMetrics.querySelector(card+' .home-scope');
    scopeLabel.textContent = scopeLabel.dataset.label = label+(filtered?' · '+tr('Filtrado'):'');
    mobileHomeMetrics.querySelector(card+' .home-delta').hidden = false;
    // Igual que en PC, frente al período anterior. Con filtros u otro alcance no hay un período anterior comparable.
    const income = card === '.k-inc', comparable = !longRange && !filtered && scope === (cycleView()?'cycle':'month');
    const {pm, cut, txs:before} = comparable ? planCompare(currentMonth) : {txs:[]};
    mobileHomeMetrics.querySelector(card+' .home-delta').innerHTML = comparable
      ? deltaTxt(income ? sum(txs.filter(t=>t.type==='income')) : spendSum(txs), income ? sum(before.filter(t=>t.type==='income')) : spendSum(before), income ? 'income' : 'expense', pm, cut) : '';
  }
  if (!max){
    // Sin datos no hay gráfico: el historial de abajo ya muestra el estado vacío con su acción.
    mobileHomeChart.replaceChildren();
    if (focused) mobileHomeSelector.querySelector('.active').focus({preventScroll:true});
    return;
  }
  const cached = mobileHomePlots.get(kind);
  if (cached?.key === key){
    mobileHomeChart.replaceChildren(...cached.nodes);
  }else{
    const label = kind === 'both' ? 'Ingresos y gastos acumulados' : !longRange ? `${kind === 'income' ? 'Ingresos acumulados' : 'Gastos acumulados'}` : `${kind === 'income' ? 'Ingresos' : 'Gastos'} por ${longRange?(series[0]?.label?.length===4?'año':'mes'):'semana'}`;
    const weekLabel = week => kind === 'both' ? `hasta ${week.label||weekDate(week.end)}, ingresos ${fmt(week.values[1])}, gastos ${fmt(week.values[0])}` : fmt(week.values[0]);
    const {svg, steps, limitY} = mobileTrendSvg(width, height, kinds, series, label, limit);
    mobileHomeChart.innerHTML = `<div class="mobile-home-plot" style="height:${height}px">
      ${svg}
      ${limitY == null ? '' : `<span class="mobile-home-scale limit" style="top:${limitY}px">${L('Presupuesto', 'Budget')} ${compactS(limit)}</span>`}
      ${steps.map(([v,y]) => `<span class="mobile-home-scale" style="top:${y}px" aria-hidden="true">${compactS(v)}</span>`).join('')}
      <div class="mobile-home-weeks" role="group" aria-label="${label}" style="--week-count:${series.length}">
        ${series.map((week,i) => `<button type="button" data-home-week="${i}" aria-label="${week.label||weekRange(week)}: ${weekLabel(week)}"><span aria-hidden="true">${periodTick(week)}</span></button>`).join('')}
      </div>
    </div><div class="mobile-home-readout" role="status"><span class="visually-hidden"></span><strong></strong></div>`;
    mobileHomePlots.set(kind, {key, nodes:[...mobileHomeChart.children]});
  }
  mobileHomeLastWeek = Math.max(0, series.findLastIndex(week => week.values.some(Boolean)));
  const selected = focused ? Math.min(Number(focused.dataset.homeWeek),series.length-1) : mobileHomeLastWeek;
  selectMobileHomeWeek(selected);
  if (focused) mobileHomeChart.querySelector(`[data-home-week="${selected}"]`).focus({preventScroll:true});
  if (animate) revealMobileHomeChart();
}
mobileHomeChart.addEventListener('click', event => {
  const button = event.target.closest('[data-home-week]');
  if (button) selectMobileHomeWeek(Number(button.dataset.homeWeek));
});
function markMobileChartWeek(chart, index){
  chart.querySelectorAll('.mobile-home-weeks button').forEach((button, i) => {
    button.setAttribute('aria-pressed', String(i === index));
  });
  chart.querySelectorAll('.mobile-home-plot [data-week]').forEach(mark => {
    mark.classList.toggle('active', Number(mark.dataset.week) === index);
  });
}
function stepMobileChartWeek(event, selectWeek){
  const group = event.target.closest('.mobile-home-weeks');
  const direction = {ArrowLeft:-1, ArrowRight:1}[event.key];
  if (!group || !direction) return;
  event.preventDefault();
  const buttons = [...group.querySelectorAll('button')];
  const index = Math.max(0, Math.min(buttons.length - 1, buttons.indexOf(event.target) + direction));
  selectWeek?.(index);
  buttons[index].focus();
}
mobileHomeChart.addEventListener('keydown', event => stepMobileChartWeek(event, selectMobileHomeWeek));
mobileHomeSelector.onclick = event => {
  const button = event.target.closest('[data-home-kind]');
  if (!button || button.classList.contains('active')) return;
  // La píldora arranca en este cuadro; el filtro redibuja gráfico y lista después del primer cuadro, para no retrasar
  // su salida. El temporizador de respaldo cubre pestañas sin cuadros (en segundo plano no hay requestAnimationFrame).
  mobileHomeSelector.querySelectorAll('button').forEach(b => b.classList.toggle('active', b === button));
  moveHomeSegIndicator(true, button);
  let done = false;
  const apply = () => {
    if (done) return; done = true;
    // El tipo de #fltType es la única fuente: renderMovs sincroniza selector y gráfica.
    const type = $('#fltType');
    type.value = button.dataset.homeKind === 'both' ? '' : button.dataset.homeKind;
    type.dispatchEvent(new Event('change', {bubbles:true}));
  };
  requestAnimationFrame(() => setTimeout(apply));
  setTimeout(apply, 120);
};

function placeMobileToolIndicator(indicator, button){
  const visible = indicator.style.opacity === '1';
  if (button?.offsetWidth){
    const bounds = indicator.parentElement.getBoundingClientRect();
    const box = button.getBoundingClientRect();
    const zoom = Number(getComputedStyle(document.documentElement).zoom) || 1;
    const geometry = {left:(box.left-bounds.left)/zoom+'px', width:box.width/zoom+'px'};
    if (!visible) Object.assign(indicator.style,geometry);
    else if (indicator.style.left !== geometry.left || indicator.style.width !== geometry.width){
      moveIndicator(indicator,geometry);
    }
  }else if (visible){
    indicator._motion?.cancel();
    indicator._motion = null;
  }
  indicator.style.opacity = button?.offsetWidth ? '1' : '0';
}

const mobileBudgetView = document.createElement('section');
VICONS['sliders-horizontal'] = '<path d="M10 5H3"/><path d="M12 19H3"/><path d="M14 3v4"/><path d="M16 17v4"/><path d="M21 12h-9"/><path d="M21 19h-5"/><path d="M21 5h-7"/><path d="M8 10v4"/><path d="M8 12H3"/>';
mobileBudgetView.id = 'mobileBudgetView';
mobileBudgetView.className = 'mobile-only';
mobileBudgetView.setAttribute('aria-labelledby', 'desktopSectionTitle');
// Lo único que resume el plan es «Presupuesto usado»: cuánto se gastó, su porcentaje y lo que queda.
mobileBudgetView.innerHTML = `<div id="mobileBudgetGauge" class="mobile-budget-summary"><div aria-live="polite" aria-atomic="true">
 <span id="mobileBudgetLabel" class="mbs-label"></span>
 <div class="mbs-line"><strong id="mobileBudgetTotal" class="mbs-amount"></strong><b id="mobileBudgetPct" class="mbs-pct"></b></div>
 </div><div id="mobileBudgetMeter"></div><p id="mobileBudgetHint" class="mbs-facts"></p></div>
 <div class="mobile-budget-card">
 <h2 id="mobileBudgetTitle" class="section-title">Gastos</h2>
 <div class="mobile-list-tools mobile-budget-tools" role="group" aria-label="Opciones de presupuestos">
  <span class="mobile-tool-ind" aria-hidden="true"></span>
  <button type="button" data-budget-tool="list" aria-label="Listado de presupuestos" aria-pressed="true" title="Mostrar todos">${ic('list')}</button>
  <button type="button" data-budget-tool="search" aria-label="Buscar presupuestos" aria-expanded="false" aria-controls="mobileBudgetSearch" title="Buscar">${ic('search')}</button>
  <button type="button" data-budget-tool="filter" aria-label="Filtrar presupuestos" aria-expanded="false" aria-controls="mobileBudgetFilters" title="Filtrar">${ic('sliders-horizontal')}</button>
 </div>
 <div id="mobileBudgetPanels"><div id="mobileBudgetSearch" class="search-box mobile-list-search" hidden>${ic('search')}<input type="search" placeholder="Buscar categoría" aria-label="Buscar categoría de presupuesto"></div>
 <div id="mobileBudgetFilters" hidden>
  <select id="mobileBudgetState" aria-label="Estado del presupuesto">
   <option value="all">Todas las categorías</option>
   <option value="over">Con exceso</option>
   <option value="unplanned">Sin presupuesto</option>
  </select>
 </div></div>
 <div class="mobile-budget-head" aria-hidden="true"><span>Categoría</span><span>Disponible</span></div>
 <div class="mobile-budget-categories" id="mobileBudgetCategories"></div>
 <p id="mobileBudgetEmpty" class="small muted" role="status" hidden></p></div>`;
$('#tab-budget .bud-grid').before(mobileBudgetView);
$('#tab-budget').addEventListener('focusin', keepMobileFocusAboveDock);
const mobileBudgetSearch = $('#mobileBudgetSearch input');
const mobileBudgetFilters = $('#mobileBudgetFilters');
const mobileBudgetState = $('#mobileBudgetState');
const budgetStateControl = enhanceSelect(mobileBudgetState);
const budgetToolIndicator = $('.mobile-budget-tools .mobile-tool-ind');
let mobileBudgetPanel = '';
const budgetPanelRegion = $('#mobileBudgetPanels');
function updateBudgetToolIndicator(){
  placeMobileToolIndicator(budgetToolIndicator,$(`[data-budget-tool="${mobileBudgetPanel || 'list'}"]`));
}
new ResizeObserver(updateBudgetToolIndicator).observe(budgetToolIndicator.parentElement);

function updateMobileBudgetList(){
  const query = searchText(mobileBudgetSearch.value.trim());
  const mobileBudgetFilter = mobileBudgetState.value;
  const rows = [...$('#mobileBudgetCategories').querySelectorAll('[data-budget-state]')];
  for (const row of rows) {
    const name = row.querySelector('.mobile-budget-tile-copy>b').textContent;
    row.hidden = !searchText(name).includes(query) || (mobileBudgetFilter !== 'all' && row.dataset.budgetState !== mobileBudgetFilter);
  }
  const group = mobileBudgetView.querySelector('.mobile-budget-group');
  if (group) group.hidden = !group.matches(':has(~ [data-budget-state]:not([hidden]))');
  const empty = $('#mobileBudgetEmpty');
  empty.hidden = rows.some(row => !row.hidden);
  if (!empty.hidden) empty.textContent = rows.length ? 'No hay presupuestos que coincidan.' : 'Crea categorías de gasto para distribuir tu presupuesto.';
  $('[data-budget-tool=search]').classList.toggle('has-value', Boolean(query));
  $('[data-budget-tool=filter]').classList.toggle('has-value', mobileBudgetFilter !== 'all');
}
function setMobileBudgetPanel(panel,animate=false){
  mobileBudgetPanel = panel;
  updateInlinePanel(budgetPanelRegion,panel,animate,()=>{
    $('#mobileBudgetSearch').hidden = panel !== 'search';
    mobileBudgetFilters.hidden = panel !== 'filter';
    if(animate && panel==='search')mobileBudgetSearch.focus();
    if(animate && panel==='filter')budgetStateControl.querySelector('button').focus();
  });
  $('[data-budget-tool=list]').setAttribute('aria-pressed', String(!panel));
  for (const tool of ['search','filter']) {
    $(`[data-budget-tool="${tool}"]`).setAttribute('aria-expanded', String(panel === tool));
  }
  if (panel !== 'filter') budgetStateControl._close();
  updateBudgetToolIndicator();
}
mobileBudgetSearch.addEventListener('input', updateMobileBudgetList);
mobileBudgetState.addEventListener('change', updateMobileBudgetList);
mobileBudgetView.addEventListener('click', event => {
  const tool = event.target.closest('[data-budget-tool]')?.dataset.budgetTool;
  if (!tool) return;
  if (tool === 'list') {
    mobileBudgetSearch.value = '';
    mobileBudgetState.value = 'all';
    updateMobileBudgetList();
  }
  setMobileBudgetPanel(tool === 'list' || tool === mobileBudgetPanel ? '' : tool,true);
});
mobileBudgetView.addEventListener('keydown', event => {
  if (event.key !== 'Escape' || event.defaultPrevented || !mobileBudgetPanel) return;
  const tool = $(`[data-budget-tool="${mobileBudgetPanel}"]`);
  event.preventDefault();
  setMobileBudgetPanel('');
  tool.focus({preventScroll:true});
});

// Como en PC: los botones del plan van en la tarjeta de Gastos; Ingresos y Meta de ahorro son las tarjetas siguientes.
const mobileBudgetTools = [[$('#tab-budget .budget-actions'),mobileBudgetView.querySelector('.mobile-budget-card')], [$('#tab-budget .bud-side'),mobileBudgetView]].map(([node,parent]) => {
  const anchor = document.createComment('Posición de las opciones de presupuesto en escritorio');
  node.before(anchor);
  return {node,parent,anchor};
});
function positionMobileBudgetOptions(){
  for (const {node,parent,anchor} of mobileBudgetTools){
    if (mobileLayout.matches) parent.append(node);
    else anchor.after(node);
  }
}
mobileLayout.addEventListener('change', positionMobileBudgetOptions);
positionMobileBudgetOptions();

function renderMobileBudget(){
  const m = currentMonth;
  const cycle = cycleView();
  const startMonth = cycle ? cyclePeriod(m).start.slice(0,7) : m;
  const rows = budgetInOrder(budgetRows(m,'expense'));
  const spendRows = rows.filter(row => !row.saving);
  const budget = spendRows.reduce((total,row) => total+row.budget,0), real = spendRows.reduce((total,row) => total+row.real,0);
  const left = budget - real, planned = budget > 0, over = planned && left < -.005;
  $('#mobileBudgetLabel').textContent = !planned ? 'Gastado' : over ? 'Exceso' : 'Disponible';
  countUp($('#mobileBudgetTotal'), planned ? Math.abs(left) : real);
  $('#mobileBudgetTotal').classList.toggle('neg', over);
  const pct = $('#mobileBudgetPct');
  pct.innerHTML = planned ? `${pctTxt(real / budget * 100)} <small>usado</small>` : '';
  pct.classList.toggle('neg', over);
  const meter = $('#mobileBudgetMeter'), meterFill = visiblePlanFill(meter);
  meter.innerHTML = budgetMeter(budget, real);
  revealPlanMeter(meter, meterFill);
  $('#mobileBudgetHint').innerHTML = planned
    ? `<span>Gastado <b>${fmt(real)}</b></span><span>Presupuesto <b>${fmt(budget)}</b></span>`
    : '<span>Toca una categoría para asignar un monto.</span>';
  const tile = ({c,saving,budget,real}) => {
    const left = budget-real, pct = budget>0?real/budget*100:0;
    const over = !saving && budget>0 && left<-.005;
    const editable = Boolean(c.id) && !isArch(c,startMonth), tag=editable?'button':'div';
    const action = editable ? `type="button" data-mobile-budget-edit="${esc(c.id)}" aria-description="Editar presupuesto"` : '';
    const caption = budgetCaption(real,budget,saving);
    const state = over ? ' over' : saving ? ' saving' : pct>=85 && left>.005 ? ' warn' : '';
    // El signo y el tono son los de la columna «Disponible» de PC.
    const amount = !budget ? (real?fmt(real):editable?`<span class="mobile-budget-set">${L('Asignar','Set')}</span>`:'—') : over ? '− '+fmt(-left) : saving&&left<-.005 ? '+ '+fmt(-left) : fmt(Math.abs(left));
    // Fila compacta: icono, nombre y gasto frente al plan a la izquierda; lo que queda y su estado a la derecha; barra al pie.
    return `<${tag} ${action} class="mobile-budget-tile${over?' over':''}" data-budget-state="${over?'over':budget?'planned':'unplanned'}"><span class="ico" aria-hidden="true" style="background:${soft(c.color)}">${iconHTML(c.icon,c.color)}</span><span class="mobile-budget-tile-copy"><b>${esc(c.name)}</b><span class="mobile-budget-tile-meta">${budget?`${fmt(real)} <span>de ${fmt(budget)} · ${pctTxt(pct)}</span>`:''}</span></span><span class="mobile-budget-tile-amount"><strong${over?' class="neg"':saving&&budget&&left<=.005?' class="sv"':''}>${amount}</strong>${caption&&`<span class="mobile-budget-tile-caption">${caption}</span>`}</span>${budget||real?`<span class="mobile-budget-tile-track${state}" aria-hidden="true"><i style="width:${Math.min(100,Math.max(0,pct))}%"></i></span>`:''}</${tag}>`;
  };
  const savingRows = rows.filter(row => row.saving);
  $('#mobileBudgetCategories').innerHTML = spendRows.map(tile).join('') + (savingRows.length ? '<h3 class="mobile-budget-group">Ahorro · no cuenta como gasto</h3>' + savingRows.map(tile).join('') : '');
  updateMobileBudgetList();
}

const mobileBudgetEditor = document.createElement('dialog');
mobileBudgetEditor.id = 'mobileBudgetEditor';
mobileBudgetEditor.setAttribute('aria-labelledby','mobileBudgetEditorTitle');
mobileBudgetEditor.innerHTML = `<form novalidate><div class="dlg-head"><h3 id="mobileBudgetEditorTitle">Editar presupuesto</h3><button type="button" class="iconbtn" aria-label="Cerrar">${ic('x')}</button></div><div class="dlg-body"><p id="mobileBudgetEditorCategory"></p><div class="field"><label for="mobileBudgetAmount">Presupuesto en soles</label><div class="budget-amount-field"><span aria-hidden="true">S/</span><input id="mobileBudgetAmount" type="text" data-money inputmode="decimal" min="0" max="99999999.99" placeholder="0" autocomplete="off"></div></div><p class="small muted">Se aplica al período que estás viendo.</p></div><div class="dlg-foot"><button type="button" class="btn" data-mobile-budget-cancel>Cancelar</button><button type="submit" class="btn primary">Guardar</button></div></form>`;
document.body.append(mobileBudgetEditor);
let mobileBudgetDraft = null;
mobileBudgetView.addEventListener('click', event => {
  const button = event.target.closest('[data-mobile-budget-edit]');
  if (!button) return;
  const id = button.dataset.mobileBudgetEdit;
  mobileBudgetDraft = {id,profile:activeProfile,month:currentMonth,cycle:cycleView()?cycleDay():null};
  $('#mobileBudgetEditorCategory').textContent = getCat(id).name;
  $('#mobileBudgetAmount').value = amountGrouped(planBudget(currentMonth,id));
  mobileBudgetEditor.showModal();
});
mobileBudgetEditor.querySelector('.dlg-head button').onclick = () => mobileBudgetEditor.close();
mobileBudgetEditor.querySelector('[data-mobile-budget-cancel]').onclick = () => mobileBudgetEditor.close();
mobileBudgetEditor.querySelector('form').onsubmit = event => {
  event.preventDefault();
  const draft = mobileBudgetDraft;
  if (!draft || draft.profile!==activeProfile || draft.month!==currentMonth || draft.cycle!==(cycleView()?cycleDay():null) || !state.categories.some(c=>c.id===draft.id)){
    mobileBudgetEditor.close();toast('El período o perfil cambió. Abre el presupuesto de nuevo.');return;
  }
  const input = $('#mobileBudgetAmount'), issue = input.value.trim() === '' ? 'Ingresa el monto.' : amountError(input,'');
  if (issue) return fieldError(input, issue);
  if (!saveBudgetAmount(draft.id,parseAmount(input.value),mobileBudgetEditor)) return;
  mobileBudgetEditor.close();renderAll();
};
mobileBudgetEditor.addEventListener('close', () => {
  const id = mobileBudgetDraft?.id;
  if (id && mobileLayout.matches) {
    const row = [...mobileBudgetView.querySelectorAll('[data-mobile-budget-edit]:not([hidden])')].find(button=>button.dataset.mobileBudgetEdit===id);
    (row || $(`[data-budget-tool="${mobileBudgetPanel || 'list'}"]`)).focus({preventScroll:true});
  }
  mobileBudgetDraft = null;
});

const mobileMovementTools = document.createElement('div');
mobileMovementTools.className = 'mobile-only mobile-movement-tools';
mobileMovementTools.setAttribute('role','group');
mobileMovementTools.setAttribute('aria-label','Opciones de la lista');
mobileMovementTools.innerHTML = [
  ['search','Buscar movimientos','movementSearch','search'],
  ['filters','Filtros y totales','movExtraFilters movSummary','sliders-horizontal']
].map(([panel,label,controlled,icon]) => `<button type="button" class="iconbtn" data-movement-tool="${panel}" title="${label}" aria-label="${label}" aria-expanded="false" aria-controls="${controlled}">${ic(icon)}</button>`).join('');
$('#btnSelect').before(mobileMovementTools);
const movementToolbar = $('#movementToolbar');
movementToolbar.classList.add('mobile-list-tools');
let mobileMovementPanel = '';
const movementPanels = {search:$('#movementSearch'), filters:$('#movExtraFilters'), details:$('#movSummary')};
movementPanels.search.classList.add('mobile-list-search');
const movementFilters = $('#movementFilters');
const movementSummaryHome = movementPanels.details.parentElement;
const movementPanelRegion = document.createElement('div');
movementPanelRegion.id = 'mobileMovementPanels';
function updateInlinePanel(region,panel,animate,render){
  const smooth=animate&&mobileLayout.matches&&!reduceMotion();
  const previous=region._visiblePanel;
  const from=smooth?motionHeight(region):0;
  const opacity=smooth?getComputedStyle(region).opacity:1;
  region._motion?.cancel();
  region._motion=null;
  const show=()=>{
    region._visiblePanel=panel;
    region.inert=false;
    render();
  };
  const animateTo=(visibleOpacity,duration)=>{
    const to=motionHeight(region);
    if(to>0)motionAnimate(region,[
      {height:from+'px',opacity:visibleOpacity,overflow:'clip'},
      {height:to+'px',opacity:1,overflow:'clip'}
    ],'popup',MOTION.ease,{duration});
  };
  if(smooth&&previous&&!panel&&from>0){
    region.inert=true;
    const duration=MOTION.popup;
    const exit=motionAnimate(region,[
      {height:from+'px',opacity,overflow:'clip'},
      {height:'0px',opacity:0,overflow:'clip'}
    ],'popup',MOTION.ease,{duration,fill:'forwards'});
    exit.onfinish=()=>{
      if(region._motion!==exit)return;
      exit.cancel();
      region._motion=null;
      show();
    };
    return;
  }
  show();
  if(smooth&&panel)animateTo(from?opacity:0,MOTION.popup);
}
function setMobileMovementPanel(panel, animate = false){
  const compact = mobileLayout.matches;
  mobileMovementPanel = panel;
  updateInlinePanel(movementPanelRegion,panel,animate,()=>{
    movementFilters.hidden = compact && !['search','filters'].includes(panel);
    movementFilters.dataset.panel = panel;
    movementPanels.search.hidden = compact && panel !== 'search';
    // Los totales acompañan a los filtros.
    movementPanels.details.hidden = compact && panel !== 'filters';
    setMovementFiltersOpen(panel === 'filters');
    if(animate && panel==='search')$('#fltText').focus();
    if(animate && panel==='filters')$('#movExtraFilters .fsel-btn')?.focus();
  });
  mobileMovementTools.querySelectorAll('[data-movement-tool]').forEach(button => {
    button.setAttribute('aria-expanded',String(button.dataset.movementTool === panel));
  });
}

function syncMobileMovementTools(){
  mobileMovementTools.hidden = movView !== 'list';
  if (mobileLayout.matches && movView !== 'list') setMobileMovementPanel('');
}
function positionMovementPanels(){
  // Buscar, filtrar y seleccionar comparten píldora en el móvil; en PC, «Seleccionar» va suelto.
  (mobileLayout.matches ? mobileMovementTools : movementToolbar).append($('#btnSelect'));
  if (mobileLayout.matches){
    if (!movementPanelRegion.isConnected) movementFilters.before(movementPanelRegion);
    movementPanelRegion.append(movementFilters, movementPanels.details);
  }else{
    movementPanelRegion.before(movementFilters);
    movementPanelRegion.remove();
    movementSummaryHome.prepend(movementPanels.details);
  }
  setMobileMovementPanel('');
  syncMobileMovementTools();
}
if (mobileLayout.matches) positionMovementPanels();
mobileLayout.addEventListener('change', positionMovementPanels);
mobileMovementTools.addEventListener('click', event => {
  const button = event.target.closest('[data-movement-tool]');
  if (!button) return;
  const panel = button.dataset.movementTool;
  setMobileMovementPanel(mobileMovementPanel === panel ? '' : panel, true);
});
$('#tab-movs').addEventListener('keydown', event => {
  if (event.key !== 'Escape' || event.defaultPrevented || !mobileMovementPanel) return;
  const button = mobileMovementTools.querySelector('[aria-expanded=true]');
  event.preventDefault();
  setMobileMovementPanel('');
  button?.focus({preventScroll:true});
});
document.addEventListener('click',event=>{
  if(!mobileLayout.matches||document.querySelector('dialog:modal'))return;
  const target=event.target;
  if(activeTab()==='dashboard'&&mobileMovementPanel&&!target.closest('#movementToolbar,#mobileMovementPanels'))setMobileMovementPanel('',true);
  if(activeTab()==='budget'&&mobileBudgetPanel&&!target.closest('.mobile-budget-tools,#mobileBudgetPanels'))setMobileBudgetPanel('',true);
},true);


const weekDate = date => date.slice(8,10)+'/'+date.slice(5,7);
const weekRange = ({start,end}) => start === end ? weekDate(start) : weekDate(start)+'–'+weekDate(end);
// Bajo la curva: «1–7», el mes («Dic») o el año.
const periodTick = ({start,end,label}) => label ? (label.length > 4 ? label.slice(0,3) : label) : [...new Set([start,end].map(date => Number(date.slice(8))))].join('–');
const weekTotal = (transactions, {start,end}) => sum(transactions.filter(t => t.date >= start && t.date <= end));

function mobilePeriodWeeks(cycle, whole = false){
  const period = cycle ? cyclePeriod(currentMonth) : {start:dateFor(currentMonth,1),end:dateFor(currentMonth,daysIn(currentMonth))};
  const today = todayISO();
  const lastDate = !whole && today < period.end ? today : period.end;
  const weeks = [];
  // Las semanas terminan en domingo. La parte futura no pertenece a la serie realizada; «whole» la incluye.
  for (let start = period.start; start <= lastDate;){
    const weekday = new Date(start+'T00:00:00Z').getUTCDay();
    const sunday = dateOffset(start,(7-weekday)%7);
    const end = sunday < lastDate ? sunday : lastDate;
    weeks.push({start,end});
    start = dateOffset(end,1);
  }
  return weeks;
}

// El mismo aspecto que «Ingresos y gastos» de PC (1.10.278): curva con halo de borde a borde, relleno que cae hasta cero, escala
// en línea punteada y un solo punto, el de la semana elegida. Una serie sola va en tinta; en Ambos, ingresos en tinta y gastos en gris.
function mobileTrendSvg(width, height, kinds, periods, label, limit = 0){
  const {min, max} = lineRange(periods.flatMap(({values}) => values).concat(limit || [])), top = 8;
  const y = v => top + (max - v) * (height - top) / (max - min), x = i => (i + .5) * width / periods.length;
  const steps = niceSteps(max).map(v => [v, y(v)]).filter(([, at]) => at > top + 16 && at < height - 40 && (!limit || Math.abs(at - y(limit)) > 20));
  const lines = kinds.map((kind, s) => ({kind, color:`var(--${kind}-chart)`, high:Math.max(...periods.map(({values}) => values[s])),
    points:periods.map(({values}, i) => ({x:x(i), y:y(values[s])}))})).map(line => ({...line, path:trendLine(line.points, width)}));
  const mark = (name, i, point) => `<path class="${name}" data-week="${i}" d="M${point.x} ${point.y}h.01" vector-effect="non-scaling-stroke"/>`;
  const svg = `<svg viewBox="0 0 ${width} ${height}" preserveAspectRatio="none" role="img" aria-label="${esc(label)}">
    <defs><clipPath id="mobileHomeOverExpense"><path d="${lines[0].path} V0 H0 Z"/></clipPath>${lines.map(({kind, color, high}) =>
      `<linearGradient id="mobileHomeFade-${kind}" x1="0" x2="0" y1="${Math.min(y(high), y(0) - 1)}" y2="${y(0)}" gradientUnits="userSpaceOnUse">${washStops(color)}</linearGradient>`).join('')}</defs>
    ${periods.map((_, i) => `<path class="mobile-home-guide" data-week="${i}" d="M${x(i)} ${Math.min(height - 34, ...lines.map(({points}) => points[i].y))}V${height - 34}" vector-effect="non-scaling-stroke"/>`).join('')}
    ${lines.map(({kind, path}, s) => `<path class="mobile-weekly-area" d="${path} V${y(0)} H0 Z" fill="url(#mobileHomeFade-${kind})"${s ? ' clip-path="url(#mobileHomeOverExpense)"' : ''}/>`).join('')}
    ${steps.map(([, at]) => `<path class="mobile-home-grid" d="M0 ${at}H${width}" vector-effect="non-scaling-stroke"/>`).join('')}
    ${limit ? `<path class="mobile-home-limit" d="M0 ${y(limit)}H${width}" vector-effect="non-scaling-stroke"/>` : ''}
    ${lines.map(({kind, color, path, points}) => `<g class="mobile-home-series" data-kind="${kind}" style="color:${color}">
      <path class="mobile-weekly-line" d="${path}" fill="none" vector-effect="non-scaling-stroke"/>
      ${points.map((point, i) => mark('mobile-home-core', i, point) + mark('mobile-home-point', i, point)).join('')}
    </g>`).join('')}
  </svg>`;
  return {svg, steps, limitY: limit ? y(limit) : null};
}

function syncMobileHomeKind(){
  const kind = $('#fltType').value || 'both';
  const previous = mobileHomeMetrics.dataset.homeKind;
  if (previous === kind) return false;
  moveHomeSegIndicator(true,mobileHomeSelector.querySelector(`button[data-home-kind="${kind}"]`));
  mobileHomeMetrics.dataset.homeKind = kind;
  for (const option of mobileHomeSelector.querySelectorAll('button')){
    const on = option.dataset.homeKind === kind;
    option.classList.toggle('active', on);
    option.setAttribute('aria-pressed', String(on));
  }
  // Sin esperar un fotograma: así ninguna cifra conserva el tamaño del modo anterior.
  fitMetricValues();
  return true;
}
function renderMobileMovements(scope, filterCount){
  requestAnimationFrame(moveViewInd); // coloca la píldora de Lista/Calendario al mostrarse Resumen
  // El período de la cabecera ya se ve arriba: el alcance solo se nombra cuando es otro.
  mobileHistoryScope.textContent = scope === defaultMovementScope() ? '' : scope === 'all' ? 'Todo el historial' : scope === 'cycle' ? 'Ciclo de sueldo' : scope === 'year' ? currentMonth.slice(0,4) : monthLong(currentMonth);
  mobileMovementTools.querySelector('[data-movement-tool=search]').classList.toggle('has-value',Boolean($('#fltText').value.trim()));
  const filters = mobileMovementTools.querySelector('[data-movement-tool=filters]');
  filters.classList.toggle('has-value',filterCount > 0);
  filters.setAttribute('aria-label',filterCount ? `Filtros y totales, ${plural(filterCount,'activo')}` : 'Filtros y totales');
}
