// Presentación de escritorio: los controles conservan sus eventos y sus datos.
const desktopSurface=matchMedia('(min-width:601px) and (min-height:501px), (min-width:961px), (min-width:601px) and (pointer:fine)');
const desktopSidebarSpace=matchMedia('(min-width:1050px)');
// Barra lateral sin animaciones: se reescribirá aparte.
const desktopSidebar=document.createElement('aside');
desktopSidebar.id='desktopSidebar';desktopSidebar.setAttribute('aria-label','Menú lateral');
// Dos cápsulas: arriba marca, «Nuevo movimiento» y fechas; abajo navegación y cuenta.
desktopSidebar.innerHTML='<div class="desktop-side-top"><div class="desktop-sidebar-head"><div class="desktop-brand-host"></div></div><div class="desktop-create-host"></div><div class="desktop-period-host"></div></div><div class="desktop-side-main"><div class="desktop-navigation-host"></div><div class="desktop-sidebar-footer"><div class="desktop-profile-host"></div></div></div>';
document.body.append(desktopSidebar);
const desktopSettings=document.createElement('button');
desktopSettings.type='button';desktopSettings.className='desktop-settings';desktopSettings.setAttribute('aria-label','Ajustes');
desktopSettings.innerHTML=ic('settings');
desktopSettings.onclick=()=>$('#btnSettings').click();
// Pie: cuenta arriba; debajo, ajustes y el cambio rápido de modo claro u oscuro.
const desktopFooterTools=document.createElement('div');desktopFooterTools.className='desktop-footer-tools';
const desktopThemeSwitch=document.createElement('div');desktopThemeSwitch.className='desktop-theme-switch';desktopThemeSwitch.setAttribute('role','group');desktopThemeSwitch.setAttribute('aria-label','Modo de color');
desktopThemeSwitch.innerHTML=[['light','Modo claro','sun'],['dark','Modo oscuro','moon']].map(([id,name,icon])=>`<button type="button" data-quick-theme="${id}" aria-label="${name}" title="${name}">${ic(icon)}</button>`).join('');
desktopThemeSwitch.onclick=event=>{
 const button=event.target.closest('[data-quick-theme]');
 if(!button||button.getAttribute('aria-pressed')==='true')return;
 applyTheme(button.dataset.quickTheme);
};
desktopFooterTools.append(desktopSettings,desktopThemeSwitch);
desktopSidebar.querySelector('.desktop-sidebar-footer').append(desktopFooterTools);
// Notas del globo en la barra estrecha.
const desktopNavNotes={dashboard:'Resumen del período',movs:'Lista y calendario',budget:'Plan frente a gasto',goals:'Ahorro por objetivo',analysis:'El año en cifras',cats:'Gastos e ingresos',settings:'Datos y apariencia'};
// Contraer a iconos: preferencia de este dispositivo; bajo 1050 px la barra queda siempre en iconos.
const sidebarKey='budgetPlanner.sidebar';
let sidebarCollapsed=false;
try{sidebarCollapsed=localData.readText(sidebarKey)==='collapsed';}catch(e){/* Sin almacenamiento: barra completa. */}
const sidebarToggle=document.createElement('button');
sidebarToggle.type='button';sidebarToggle.className='desktop-sidebar-toggle';sidebarToggle.setAttribute('aria-controls','desktopSidebar');
sidebarToggle.innerHTML='<svg class="vi" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="18" height="18" x="3" y="3" rx="2"/><path d="M9 3v18"/><path class="toggle-chevron" d="m16 15-3-3 3-3"/></svg>';
desktopSidebar.querySelector('.desktop-sidebar-head').append(sidebarToggle);
function applySidebarMode(){
 const rail=sidebarCollapsed||!desktopSidebarSpace.matches;
 document.documentElement.toggleAttribute('data-sidebar-rail',rail);
 // Barra estrecha: arriba solo el botón de plegar; «Nuevo movimiento» encabeza el menú.
 const create=desktopSidebar.querySelector('.desktop-create-host');
 if(rail)desktopSidebar.querySelector('.desktop-side-main').prepend(create);else desktopSidebar.querySelector('.desktop-sidebar-head').after(create);
 create.after(desktopSidebar.querySelector('.desktop-period-host')); // el período sigue a «Nuevo movimiento» en las dos anchuras
 positionHomePeriod();
 sidebarToggle.hidden=!desktopSidebarSpace.matches;
 sidebarToggle.setAttribute('aria-expanded',String(!rail));
 const label=rail?'Expandir menú':'Contraer menú';
 sidebarToggle.setAttribute('aria-label',label);sidebarToggle.title=label;
 hideNavTip();
 queueSidebarSync();requestAnimationFrame(()=>{moveTabInd(false);fitMetricValues();});
}
sidebarToggle.onclick=()=>{
 sidebarCollapsed=!sidebarCollapsed;
 try{localData.writeText(sidebarKey,sidebarCollapsed?'collapsed':'expanded');}catch(e){/* La preferencia dura solo esta sesión. */}
 applySidebarMode();
};
desktopSidebarSpace.addEventListener('change',()=>applySidebarMode());
// Secciones del menú y teclado.
{
 const tabs=$('#tabs'),section=(name,before)=>{const title=document.createElement('div');title.className='nav-section';title.setAttribute('aria-hidden','true');title.innerHTML=`<span>${name}</span>`;tabs.insertBefore(title,before);};
 section('General',tabs.querySelector('[data-tab="dashboard"]'));
 section('Herramientas',tabs.querySelector('[data-tab="analysis"]'));
 // Flechas arriba y abajo recorren las filas; Inicio y Fin van a los extremos.
 desktopSidebar.addEventListener('keydown',event=>{
  const rows=[...desktopSidebar.querySelectorAll('#tabs>button,.desktop-settings')].filter(row=>row.offsetParent),at=rows.indexOf(event.target);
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
 // El calendario de la barra plegada muestra el período elegido en lugar de una nota fija.
 const month=row.id==='monthLabel';
 navTip.innerHTML=month?`<b>Período</b><small>${esc(row.textContent.trim())}</small>`:`<b>${esc(row.getAttribute('aria-label'))}</b><small>${esc(desktopNavNotes[tab]||'')}</small>`;
 navTip.style.transform=`translate(${box.right+14}px,${box.top+box.height/2-navTip.offsetHeight/2}px)`;
 navTip.classList.add('show');
}
function hideNavTip(){clearTimeout(navTipTimer);navTip.classList.remove('show');}
desktopSidebar.addEventListener('pointerover',event=>{const row=event.target.closest('#tabs>button,.desktop-settings,#monthLabel');if(row)showNavTip(row);else hideNavTip();});
desktopSidebar.addEventListener('pointerleave',hideNavTip);
desktopSidebar.addEventListener('focusin',event=>{const row=event.target.closest('#tabs>button,.desktop-settings,#monthLabel');if(row&&row.matches(':focus-visible'))showNavTip(row,true);});
desktopSidebar.addEventListener('focusout',hideNavTip);
desktopSidebar.addEventListener('click',event=>{if(event.target.closest('#monthLabel'))hideNavTip();});
// En PC la navegación es siempre lateral; el título de la sección encabeza la cabecera.
const desktopSectionTitle=document.createElement('h1');
desktopSectionTitle.id='desktopSectionTitle';
$('.topbar>.wrap').prepend(desktopSectionTitle);
const mobileGreeting=document.createElement('div');
mobileGreeting.className='mobile-only mobile-greeting';
mobileGreeting.innerHTML='<span class="home-hello">Hola,</span><span class="home-name"></span>';
desktopSectionTitle.after(mobileGreeting);
const desktopSectionNames={settings:'Ajustes',both:'Ambos'};
const desktopNodes=[[$('#tabs'),desktopSidebar.querySelector('.desktop-navigation-host')],[$('.top-pair'),desktopSidebar.querySelector('.desktop-profile-host')],[$('.topbar .brand'),desktopSidebar.querySelector('.desktop-brand-host')]].map(([node,parent])=>{
 const anchor=document.createComment('Posición de la navegación superior');node.before(anchor);return {node,parent,anchor};
});
// En teléfono, perfil y estado de guardado viven al inicio de Ajustes.
const mobileProfileHost=document.createElement('div');mobileProfileHost.className='mobile-profile-host';
const homePeriodControls = $('#tab-dashboard>[data-plan-controls]');
const homePeriodAnchor = document.createComment('Período de Inicio');
homePeriodControls.before(homePeriodAnchor);
const monthNavNode = $('#monthLabel').closest('.month-nav'), monthNavAnchor = document.createComment('Selector de mes'), periodHost = desktopSidebar.querySelector('.desktop-period-host');
monthNavNode.before(monthNavAnchor);
function positionHomePeriod() {
 // En PC el período y el selector de mes viven siempre en la barra, bajo «Nuevo movimiento», plegada o no.
 const root = document.documentElement, inHeader = root.dataset.desktopNav === 'side', monthNav = monthNavNode;
 if (inHeader) { if (monthNav.parentElement !== periodHost) periodHost.append(monthNav); }
 else if (monthNav.previousSibling !== monthNavAnchor) monthNavAnchor.after(monthNav);
 if (inHeader && homePeriodControls.nextElementSibling !== monthNav) monthNav.before(homePeriodControls);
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
 // Un solo h1: Inicio oculta la cabecera, así que su título pasa a la sección, solo para lectores de pantalla.
 const home=tab==='dashboard';desktopSectionTitle.classList.toggle('visually-hidden',home);
 if(home){if(homeName)desktopSectionTitle.textContent=homeName;$('#tab-dashboard').prepend(desktopSectionTitle);}else $('.topbar>.wrap').prepend(desktopSectionTitle);
 // Inicio va sin cabecera y el resto con ella: el alto de la página cambia aunque la página mida igual.
 queueSidebarSync();
 mobileGreeting.lastElementChild.textContent=profOf(activeProfile).name;
 // Fila de cuenta: el correo con sesión; sin ella, este dispositivo.
 const chip=$('#profChip');let mail=chip.querySelector('.prof-mail');
 if(!mail){mail=document.createElement('span');mail.className='prof-mail';$('#profNm').after(mail);}
 const address=(typeof sessionActive==='function'&&sessionActive()&&readSession()?.email)||'Este dispositivo',at=address.indexOf('@')+1;
 // Cambio rápido de modo: marca el modo que se ve ahora (también cuando sigue al sistema).
 const shown=typeof curTheme==='function'?curTheme().id:'light';
 desktopThemeSwitch.querySelectorAll('[data-quick-theme]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.quickTheme===shown)));
 desktopThemeSwitch.dataset.mode=shown;
 // Contadores del menú, como en la referencia: movimientos del período, metas propias y categorías activas.
 if(typeof planTx==='function'){
  const counts={movs:planTx(currentMonth).length,goals:state.goals.length,cats:state.categories.filter(c=>!isArch(c,currentMonth)).length};
  for(const [tab,n] of Object.entries(counts)){
   const row=$(`#tabs [data-tab="${tab}"]`);let badge=row.querySelector('.tb-n');
   if(!badge){badge=document.createElement('span');badge.className='tb-n';badge.setAttribute('aria-hidden','true');row.append(badge);}
   badge.textContent=n||'';
  }
 }
 // Punto de corte después de «@»: en la barra angosta el correo baja de línea en vez de recortarse.
 if(mail.title!==address){mail.title=address;mail.replaceChildren(...(at?[address.slice(0,at),document.createElement('wbr'),address.slice(at)]:[address]));}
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
// La barra mide lo mismo que la página (cabecera visible y contenido) y nunca menos que su propio contenido.
// En Inicio con la barra ancha, la cápsula de arriba y las cuatro cifras comparten alto: el mayor de los dos.
let sidebarSyncing=false;
// Inicio cabe en la ventana: «Movimientos recientes» llega al pie de la barra y muestra solo las filas enteras que caben.
function fitRecent(root,page,top,inset){
 const recent=$('#tab-dashboard>.dashboard-activity'),list=$('#topExp');
 if(!recent)return;
 recent.style.height='';list.querySelectorAll(':scope>[data-fit-hidden]').forEach(row=>{row.hidden=false;row.removeAttribute('data-fit-hidden');});
 if(!(typeof activeTab==='function'&&activeTab()==='dashboard'&&recent.offsetParent))return;
 const rows=[...list.children].filter(row=>!row.hidden);
 if(rows.length<2)return;
 const header=top.offsetParent?top.getBoundingClientRect():null,start=(header||page.getBoundingClientRect()).top+scrollY;
 const end=page.getBoundingClientRect().bottom+scrollY,spare=innerHeight-2*inset-(end-start);
 const row=rows[0].offsetHeight,chrome=recent.offsetHeight-list.offsetHeight;
 // Mínimo dos filas: en ventanas más bajas la página se desplaza en lugar de apretar la lista.
 const height=Math.max(chrome+row*2,recent.offsetHeight+spare);
 const fit=Math.max(2,Math.min(rows.length,Math.floor((height-chrome)/row)));
 rows.slice(fit).forEach(item=>{item.hidden=true;item.dataset.fitHidden='';});
 recent.style.height=height+'px';
}
// Una medida por cuadro como máximo: resize, ResizeObserver y cada render la pedían por separado y forzaban varios layouts seguidos.
function queueSidebarSync(){queueSidebarSync.frame||=requestAnimationFrame(()=>{queueSidebarSync.frame=0;syncSidebarHeight();});}
function syncSidebarHeight(){
 if(sidebarSyncing)return;sidebarSyncing=true;
 const root=document.documentElement,page=$('main.wrap'),top=$('.topbar'),capsule=desktopSidebar.querySelector('.desktop-side-top'),kpis=$('#tab-dashboard>.dashboard-kpis');
 // Sin el alto mínimo anterior: fitRecent mide el alto natural de la página, no el de la ventana.
 capsule.style.minHeight='';page.style.minHeight='';kpis.style.removeProperty('--kpi-h');desktopSidebar.style.removeProperty('--side-h');
 if(root.dataset.desktopNav!=='side'){sidebarSyncing=false;return;}
 if(!root.hasAttribute('data-sidebar-rail')&&typeof activeTab==='function'&&activeTab()==='dashboard'&&kpis.offsetParent){
  const closed=[...kpis.children].filter(card=>card.matches('.kpi')&&!card.open).map(card=>card.offsetHeight);
  if(closed.length){const height=Math.max(capsule.offsetHeight,...closed);capsule.style.minHeight=height+'px';kpis.style.setProperty('--kpi-h',height+'px');}
 }
 const inset=parseFloat(getComputedStyle(root).getPropertyValue('--sidebar-inset'))||12;
 fitRecent(root,page,top,inset);
 const natural=desktopSidebar.offsetHeight,header=top.offsetParent?top.getBoundingClientRect():null,main=page.getBoundingClientRect();
 // Cada sección llena la ventana como Inicio: con poco contenido la cápsula no se encoge ni queda centrada.
 const offset=header?main.top-header.top:0;
 page.style.minHeight=Math.max(0,Math.ceil(natural-offset),Math.floor(innerHeight-2*inset-offset))+'px';
 // Alto desde la cabecera sin su posición: con el alto nuevo el cuerpo deja de centrarla y sube.
 const box=page.getBoundingClientRect(),height=header?offset+box.height:box.height;
 desktopSidebar.style.setProperty('--side-h',Math.min(height,innerHeight-2*inset)+'px');
 sidebarSyncing=false;
}
{
 const ro=new ResizeObserver(queueSidebarSync);
 [$('main.wrap'),$('.topbar'),desktopSidebar.querySelector('.desktop-side-top')].forEach(node=>ro.observe(node));
 addEventListener('resize',queueSidebarSync);
 syncSidebarHeight();
}
