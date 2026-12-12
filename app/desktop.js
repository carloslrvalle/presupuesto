// Presentación de escritorio: los controles conservan sus eventos y sus datos.
const desktopSurface=matchMedia('(min-width:601px) and (min-height:501px), (min-width:961px), (min-width:601px) and (pointer:fine)');
const desktopSidebarSpace=matchMedia('(min-width:1050px)');
// Barra lateral (1.10.220): una sola superficie fija a la altura de la ventana. Arriba plegar y «Nuevo movimiento»,
// luego las seis secciones y, al pie, cuenta, ajustes y modo de color. El período vive en la cabecera de la página.
const desktopSidebar=document.createElement('aside');
desktopSidebar.id='desktopSidebar';desktopSidebar.setAttribute('aria-label','Menú lateral');
desktopSidebar.innerHTML='<div class="side-head"></div><div class="side-create"></div><div class="side-nav"></div><div class="side-foot"><div class="side-account"></div></div>';
document.body.append(desktopSidebar);
const sideCreate=desktopSidebar.querySelector('.side-create');
const desktopSettings=document.createElement('button');
desktopSettings.type='button';desktopSettings.className='side-settings';desktopSettings.setAttribute('aria-label','Ajustes');
desktopSettings.innerHTML=ic('settings');
desktopSettings.onclick=()=>$('#btnSettings').click();
// Pie: cuenta arriba; debajo, ajustes y el cambio rápido de modo claro u oscuro.
const desktopFooterTools=document.createElement('div');desktopFooterTools.className='side-tools';
const desktopThemeSwitch=document.createElement('div');desktopThemeSwitch.className='side-theme';desktopThemeSwitch.setAttribute('role','group');desktopThemeSwitch.setAttribute('aria-label','Modo de color');
desktopThemeSwitch.innerHTML=[['light','Modo claro','sun'],['dark','Modo oscuro','moon']].map(([id,name,icon])=>`<button type="button" data-quick-theme="${id}" aria-label="${name}" title="${name}">${ic(icon)}</button>`).join('');
desktopThemeSwitch.onclick=event=>{
 const button=event.target.closest('[data-quick-theme]');
 if(!button||button.getAttribute('aria-pressed')==='true')return;
 applyTheme(button.dataset.quickTheme);
};
desktopFooterTools.append(desktopSettings,desktopThemeSwitch);
desktopSidebar.querySelector('.side-foot').append(desktopFooterTools);
// Notas del globo en la barra plegada.
const desktopNavNotes={dashboard:'Resumen del período',movs:'Lista y calendario',budget:'Plan frente a gasto',goals:'Ahorro por objetivo',analysis:'El año en cifras',cats:'Gastos e ingresos',settings:'Datos y apariencia'};
// Plegar a iconos: preferencia de este dispositivo; bajo 1050 px la barra queda siempre plegada.
const sidebarKey='budgetPlanner.sidebar';
let sidebarCollapsed=false;
try{sidebarCollapsed=localData.readText(sidebarKey)==='collapsed';}catch(e){/* Sin almacenamiento: barra abierta. */}
const sidebarToggle=document.createElement('button');
sidebarToggle.type='button';sidebarToggle.className='side-toggle';sidebarToggle.setAttribute('aria-controls','desktopSidebar');
sidebarToggle.innerHTML='<svg class="vi" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="18" height="18" x="3" y="3" rx="2"/><path d="M9 3v18"/><path class="toggle-chevron" d="m16 15-3-3 3-3"/></svg>';
// Marca: la cabeza del gato del icono de la app, redibujada simétrica y más redonda con formas geométricas
// Un solo trazado: ojos y nariz son huecos, sin máscara. Mismo trazado que icon.svg. Toma el color del texto.
const sideBrand=document.createElement('div');sideBrand.className='side-brand';
sideBrand.innerHTML='<span class="side-logo"><svg viewBox="31 47 440 440" aria-hidden="true"><path fill="currentColor" d="M251 150C362 150 446 206 446 290C446 372 360 424 251 424C142 424 56 372 56 290C56 206 140 150 251 150ZM56 290C56 226 62 150 88 110C100 95 122 92 142 101C170 114 194 136 216 164L150 260ZM446 290L352 260L286 164C308 136 332 114 360 101C380 92 402 95 414 110C440 150 446 226 446 290ZM218.4 277.6A53.6 53.6 0 0 0 129.6 277.6A15 15 0 0 0 154.4 294.4A23.6 23.6 0 0 1 193.6 294.4A15 15 0 0 0 218.4 277.6ZM372.4 277.6A53.6 53.6 0 0 0 283.6 277.6A15 15 0 0 0 308.4 294.4A23.6 23.6 0 0 1 347.6 294.4A15 15 0 0 0 372.4 277.6ZM241.2 302Q228 302 236.7 311.9L242.3 318.1Q251 328 259.7 318.1L265.3 311.9Q274 302 260.8 302Z"/></svg></span><span class="side-name">Presupuesto</span>';
desktopSidebar.querySelector('.side-head').append(sideBrand,sidebarToggle);
const SIDEBAR_MS=180;
function applySidebarMode(){
 const rail=sidebarCollapsed||!desktopSidebarSpace.matches;
 document.documentElement.toggleAttribute('data-sidebar-rail',rail);
 sidebarToggle.hidden=!desktopSidebarSpace.matches;
 sidebarToggle.setAttribute('aria-expanded',String(!rail));
 const label=rail?'Expandir menú':'Contraer menú';
 sidebarToggle.setAttribute('aria-label',label);sidebarToggle.title=label;
 hideNavTip();
 requestAnimationFrame(fitMetricValues);
}
// Plegado de 180 ms (excepción documentada en DESIGN.md): la barra anima su ancho y la página se desliza como un bloque.
// La página toma su ancho final de una vez, así los gráficos se ajustan una sola vez y no en cada cuadro.
sidebarToggle.onclick=()=>{
 const page=$('main.wrap'),fromWidth=desktopSidebar.offsetWidth,fromLeft=page.getBoundingClientRect().left;
 sidebarCollapsed=!sidebarCollapsed;
 try{localData.writeText(sidebarKey,sidebarCollapsed?'collapsed':'expanded');}catch(e){/* La preferencia dura solo esta sesión. */}
 applySidebarMode();
 if(reduceMotion())return;
 const zoom=Number(getComputedStyle(document.documentElement).zoom)||1;
 const dx=(fromLeft-page.getBoundingClientRect().left)/zoom,timing={duration:SIDEBAR_MS,easing:MOTION.ease};
 desktopSidebar.animate([{width:fromWidth+'px'},{width:desktopSidebar.offsetWidth+'px'}],timing);
 if(!dx)return;
 const slide=[{translate:dx+'px 0'},{translate:'0 0'}];
 for(const el of [$('.topbar'),page])el.animate(slide,timing);
 document.body.animate(slide,{...timing,pseudoElement:'::before'});
 document.documentElement.animate(slide,{...timing,pseudoElement:'::after'});
};
desktopSidebarSpace.addEventListener('change',()=>applySidebarMode());
// Separador entre las secciones del día a día y las herramientas; flechas para recorrer el menú.
{
 const tabs=$('#tabs'),rule=document.createElement('hr');rule.className='side-rule';
 tabs.insertBefore(rule,tabs.querySelector('[data-tab="analysis"]'));
 // Flechas arriba y abajo recorren las filas; Inicio y Fin van a los extremos.
 desktopSidebar.addEventListener('keydown',event=>{
  const rows=[...desktopSidebar.querySelectorAll('#tabs>button,.side-settings')].filter(row=>row.offsetParent),at=rows.indexOf(event.target);
  if(at<0||!['ArrowUp','ArrowDown','Home','End'].includes(event.key))return;
  event.preventDefault();
  const next=event.key==='Home'?0:event.key==='End'?rows.length-1:Math.max(0,Math.min(rows.length-1,at+(event.key==='ArrowDown'?1:-1)));
  rows[next].focus();
 });
}
const navTip=document.createElement('div');navTip.className='nav-tip';navTip.setAttribute('aria-hidden','true');document.body.append(navTip);
// Globo de la barra plegada: espera 300 ms con el puntero (un paso no lo abre); con teclado, al instante.
let navTipTimer=0;
function showNavTip(row,now=false){
 if(!document.documentElement.hasAttribute('data-sidebar-rail')||document.documentElement.dataset.desktopNav!=='side')return hideNavTip();
 clearTimeout(navTipTimer);
 if(!navTip.classList.contains('show')&&!now){navTipTimer=setTimeout(()=>showNavTip(row,true),300);return;}
 const tab=row.dataset.tab||'settings',box=row.getBoundingClientRect();
 navTip.innerHTML=`<b>${esc(row.getAttribute('aria-label'))}</b><small>${esc(desktopNavNotes[tab]||'')}</small>`;
 navTip.style.transform=`translate(${box.right+12}px,${box.top+box.height/2-navTip.offsetHeight/2}px)`;
 navTip.classList.add('show');
}
function hideNavTip(){clearTimeout(navTipTimer);navTip.classList.remove('show');}
const navTipRow=target=>target.closest('#tabs>button,.side-settings');
desktopSidebar.addEventListener('pointerover',event=>{if(event.pointerType==='touch')return;const row=navTipRow(event.target);if(row)showNavTip(row);else hideNavTip();});
desktopSidebar.addEventListener('pointerleave',hideNavTip);
desktopSidebar.addEventListener('focusin',event=>{const row=navTipRow(event.target);if(row&&row.matches(':focus-visible'))showNavTip(row,true);});
desktopSidebar.addEventListener('focusout',hideNavTip);
// En PC la navegación es siempre lateral; el título de la sección encabeza la cabecera.
const desktopSectionTitle=document.createElement('h1');
desktopSectionTitle.id='desktopSectionTitle';
$('.topbar>.wrap').prepend(desktopSectionTitle);
const mobileGreeting=document.createElement('div');
mobileGreeting.className='mobile-only mobile-greeting';
mobileGreeting.innerHTML='<span class="home-hello">Hola,</span><span class="home-name"></span>';
desktopSectionTitle.after(mobileGreeting);
const desktopSectionNames={settings:'Ajustes',both:'Ambos'};
const desktopNodes=[[$('#tabs'),desktopSidebar.querySelector('.side-nav')],[$('.top-pair'),desktopSidebar.querySelector('.side-account')]].map(([node,parent])=>{
 const anchor=document.createComment('Posición de la navegación superior');node.before(anchor);return {node,parent,anchor};
});
// En teléfono, perfil y estado de guardado viven al inicio de Ajustes.
const mobileProfileHost=document.createElement('div');mobileProfileHost.className='mobile-profile-host';
// Período de Inicio: en PC acompaña al selector de mes en la cabecera (solo muestra el rango del ciclo).
const homePeriodControls = $('#tab-dashboard>[data-plan-controls]');
const homePeriodAnchor = document.createComment('Período de Inicio');
homePeriodControls.before(homePeriodAnchor);
const monthNavNode = $('#monthLabel').closest('.month-nav');
function positionHomePeriod() {
 const inHeader = document.documentElement.dataset.desktopNav === 'side';
 if (inHeader && homePeriodControls.nextElementSibling !== monthNavNode) monthNavNode.before(homePeriodControls);
 else if (!inHeader && homePeriodControls.previousSibling !== homePeriodAnchor) homePeriodAnchor.after(homePeriodControls);
}
function updateDesktopNavigation(){
 const homeTab = $('#tabs [data-tab="dashboard"]'), homeName = desktopSurface.matches ? 'Inicio' : 'Resumen';
 if (homeTab.getAttribute('aria-label') !== homeName) {
  homeTab.setAttribute('aria-label',homeName);
  homeTab.querySelector('.tb-t').textContent = homeName;
 }
 positionHomePeriod();
 const active=activeTab()==='settings';desktopSettings.classList.toggle('active',active);
 if(active)desktopSettings.setAttribute('aria-current','page');else desktopSettings.removeAttribute('aria-current');
 const tab=activeTab();
 desktopSectionTitle.textContent=desktopSectionNames[tab]||$(`#tabs [data-tab="${tab}"]`)?.getAttribute('aria-label')||'';
 queueRecentFit();
 mobileGreeting.lastElementChild.textContent=mobileGreeting.lastElementChild.title=profOf(activeProfile).name;
 // Fila de cuenta: el correo con sesión; sin ella, este dispositivo.
 const chip=$('#profChip');let mail=chip.querySelector('.prof-mail');
 if(!mail){mail=document.createElement('span');mail.className='prof-mail';$('#profNm').after(mail);}
 const address=(typeof sessionActive==='function'&&sessionActive()&&readSession()?.email)||'Este dispositivo';
 if(mail.textContent!==address){mail.textContent=address;mail.title=address;}
 // Cambio rápido de modo: marca el modo que se ve ahora (también cuando sigue al sistema).
 const shown=typeof curTheme==='function'?curTheme().id:'light';
 desktopThemeSwitch.querySelectorAll('[data-quick-theme]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.quickTheme===shown)));
 desktopThemeSwitch.dataset.mode=shown;
}
function positionDesktopNavigation(){
 const side=desktopSurface.matches;
 document.documentElement.dataset.desktopNav=side?'side':'top';
 // En PC las cifras de Inicio son tarjetas fijas: no se despliegan ni reciben foco.
 document.querySelectorAll('#tab-dashboard .dashboard-kpis>.metric-disclosure').forEach(card=>{const summary=card.querySelector('summary');if(side){card.open=false;summary.tabIndex=-1;}else summary.removeAttribute('tabindex');});
 positionHomePeriod();
 const focused=document.activeElement;
 for(const {node,parent,anchor} of desktopNodes){
  if(side){if(node.parentElement!==parent)parent.append(node);}
  else if(mobileLayout.matches&&node.matches('.top-pair')){
   if(!mobileProfileHost.isConnected)$('#tab-settings .settings-intro')?.after(mobileProfileHost);
   if(mobileProfileHost.isConnected&&node.parentElement!==mobileProfileHost)mobileProfileHost.append(node);
  }
  else if(node.previousSibling!==anchor)anchor.after(node);
 }
 if(typeof activeTab==='function')updateCreationControls();
 if(focused!==document.activeElement&&focused instanceof HTMLElement)focused.focus({preventScroll:true});
 moveTabInd(false);
 requestAnimationFrame(()=>{moveTabInd(false);fitMetricValues();});
}
desktopSurface.addEventListener('change',positionDesktopNavigation);
mobileLayout.addEventListener('change',()=>{positionDesktopNavigation();updateDesktopNavigation();});
// Las superficies cambian solo al cruzar el umbral de escritorio o teléfono.
positionDesktopNavigation();
applySidebarMode();
// Inicio cabe en la ventana: «Movimientos recientes» llega al pie de la página y muestra solo las filas enteras que caben.
function fitRecent(){
 const recent=$('#tab-dashboard>.dashboard-activity'),list=$('#topExp'),page=$('main.wrap'),top=$('.topbar');
 if(!recent)return;
 recent.style.height='';list.querySelectorAll(':scope>[data-fit-hidden]').forEach(row=>{row.hidden=false;row.removeAttribute('data-fit-hidden');});
 if(document.documentElement.dataset.desktopNav!=='side'||!(typeof activeTab==='function'&&activeTab()==='dashboard'&&recent.offsetParent))return;
 const rows=[...list.children].filter(row=>!row.hidden);
 if(rows.length<2)return;
 const inset=parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--sidebar-inset'))||12;
 const header=top.offsetParent?top.getBoundingClientRect():null,start=(header||page.getBoundingClientRect()).top+scrollY;
 const end=page.getBoundingClientRect().bottom+scrollY,spare=innerHeight-2*inset-(end-start);
 // El relleno de la lista es holgura para el resalte, no lugar para filas.
 const pad=getComputedStyle(list),row=rows[0].offsetHeight,chrome=recent.offsetHeight-list.offsetHeight+parseFloat(pad.paddingTop)+parseFloat(pad.paddingBottom);
 // Mínimo dos filas: en ventanas más bajas la página se desplaza en lugar de apretar la lista.
 const height=Math.max(chrome+row*2,recent.offsetHeight+spare);
 const fit=Math.max(2,Math.min(rows.length,Math.floor((height-chrome)/row)));
 rows.slice(fit).forEach(item=>{item.hidden=true;item.dataset.fitHidden='';});
 recent.style.height=height+'px';
}
// Una medida por cuadro como máximo: resize, ResizeObserver y cada render la piden por separado.
function queueRecentFit(){queueRecentFit.frame||=requestAnimationFrame(()=>{queueRecentFit.frame=0;fitRecent();});}
new ResizeObserver(queueRecentFit).observe($('#tab-dashboard'));
addEventListener('resize',queueRecentFit);
