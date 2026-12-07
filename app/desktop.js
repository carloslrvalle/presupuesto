// Presentación de escritorio: los controles conservan sus eventos y sus datos.
const desktopSurface=matchMedia('(min-width:601px) and (min-height:501px), (min-width:961px), (min-width:601px) and (pointer:fine)');
const desktopSidebarSpace=matchMedia('(min-width:1050px)');
// Barra lateral adaptada del Sidebar nav de Motion Brew (sin React): 256 px con nombres o 64 px solo con iconos.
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
 const id=button.dataset.quickTheme,root=document.documentElement;
 if(!document.startViewTransition||reduceMotion())return applyTheme(id);
 // El nuevo modo se revela en círculo desde el botón: dice de dónde viene el cambio.
 const box=button.getBoundingClientRect(),x=box.left+box.width/2,y=box.top+box.height/2,radius=Math.hypot(Math.max(x,innerWidth-x),Math.max(y,innerHeight-y));
 root.dataset.themeReveal='';
 const transition=document.startViewTransition(()=>applyTheme(id));
 transition.ready.then(()=>root.animate({clipPath:[`circle(0px at ${x}px ${y}px)`,`circle(${radius}px at ${x}px ${y}px)`]},{duration:560,easing:'cubic-bezier(.22,1,.36,1)',pseudoElement:'::view-transition-new(root)'})).catch(()=>{});
 transition.finished.finally(()=>delete root.dataset.themeReveal);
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
// Un solo icono: la flecha gira con la barra (misma curva y duración) y señala hacia dónde irá; se puede revertir a medio giro.
sidebarToggle.innerHTML='<svg class="vi" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="18" height="18" x="3" y="3" rx="2"/><path d="M9 3v18"/><path class="toggle-chevron" d="m16 15-3-3 3-3"/></svg>';
desktopSidebar.querySelector('.desktop-sidebar-head').append(sidebarToggle);
function applySidebarMode(animate=false){
 const root=document.documentElement,rail=sidebarCollapsed||!desktopSidebarSpace.matches;
 const smooth=animate&&!reduceMotion()&&root.dataset.desktopNav==='side'&&root.hasAttribute('data-sidebar-rail')!==rail;
 const moving=[$('.topbar'),$('main.wrap')];
 const before=smooth?moving.map(node=>node.getBoundingClientRect().left):[];
 if(!smooth)desktopSidebar.classList.add('no-motion');
 // Mientras la barra cambia de ancho, el ResizeObserver no recalcula alturas en cada cuadro (20–40 ms cada vez entrecortaban el plegado): se sincroniza al empezar y al terminar.
 clearTimeout(desktopSidebar._slideEnd);desktopSidebar._sliding=smooth;
 root.toggleAttribute('data-sidebar-rail',rail);
 // Barra estrecha: arriba solo el botón de plegar (cápsula de 60 × 60, como la cabecera); «Nuevo movimiento» encabeza el menú.
 const create=desktopSidebar.querySelector('.desktop-create-host');
 if(rail)desktopSidebar.querySelector('.desktop-side-main').prepend(create);else desktopSidebar.querySelector('.desktop-sidebar-head').after(create);
 create.after(desktopSidebar.querySelector('.desktop-period-host')); // el período sigue a «Nuevo movimiento» en las dos anchuras
 // Cambian de cápsula y de forma: se ocultan durante el cambio de ancho y aparecen ya en su sitio (antes saltaban a la vista).
 if(smooth)[create,create.nextElementSibling].forEach(node=>node.animate([{opacity:0},{opacity:0,offset:.5},{opacity:1}],{duration:MOTION.panel*1.75,easing:'ease-out'}));
 positionHomePeriod();
 sidebarToggle.hidden=!desktopSidebarSpace.matches;
 sidebarToggle.setAttribute('aria-expanded',String(!rail));
 const label=rail?'Expandir menú':'Contraer menú';
 sidebarToggle.setAttribute('aria-label',label);sidebarToggle.title=label;
 hideNavTip();
 // La cápsula de arriba deja de medir lo que las cifras de Inicio al plegarse (y vuelve al abrirse).
 // Con animación, el clic solo quita o repone ese alto (guardado al plegar): medir todo aquí bloqueaba 55–75 ms el primer cuadro. La medida completa llega al terminar.
 if(smooth){
  const capsule=desktopSidebar.querySelector('.desktop-side-top'),kpis=$('#tab-dashboard>.dashboard-kpis');
  if(rail){desktopSidebar._capsuleMin=capsule.style.minHeight;capsule.style.minHeight='';kpis?.style.removeProperty('--kpi-h');}
  else if(desktopSidebar._capsuleMin&&activeTab()==='dashboard'){capsule.style.minHeight=desktopSidebar._capsuleMin;kpis?.style.setProperty('--kpi-h',desktopSidebar._capsuleMin);}
  desktopSidebar.classList.add('sliding');
 }else requestAnimationFrame(syncSidebarHeight);
 if(smooth){
  // La barra cambia su ancho con CSS; el contenido toma su sitio final y se desliza desde el anterior.
  const css=getComputedStyle(root),timing={duration:parseFloat(css.getPropertyValue('--sidebar-move'))||MOTION.panel,easing:css.getPropertyValue('--sidebar-spring').trim()||MOTION.ease};
  moving.forEach((node,index)=>{
   const dx=before[index]-node.getBoundingClientRect().left;
   if(Math.abs(dx)>.5)node.animate([{transform:`translateX(${dx}px)`},{transform:'none'}],timing);
  });
 }else requestAnimationFrame(()=>desktopSidebar.classList.remove('no-motion'));
 // El indicador espera a que la barra termine de cambiar de ancho.
 // Las medidas pesadas (60–300 ms) esperan también a la cascada de nombres: hechas a los 240 ms la congelaban a medias.
 const settle=()=>{desktopSidebar._sliding=false;desktopSidebar.classList.remove('sliding');if(smooth){syncSidebarHeight();if(activeTab()==='dashboard'){renderActivity(false);document.querySelectorAll('#tab-dashboard .dashboard-kpis .value,#activityCard :is([data-act=total],.act-n)').forEach(spinValue);}}moveTabInd(false);fitMetricValues();};
 desktopSidebar._slideEnd=setTimeout(()=>{
  if(!smooth)return settle();
  const token=desktopSidebar._slideEnd;
  Promise.allSettled(desktopSidebar.getAnimations({subtree:true}).filter(animation=>animation.effect?.getComputedTiming().endTime!==Infinity).map(animation=>animation.finished)).then(()=>{if(desktopSidebar._slideEnd===token)settle();});
 },smooth?MOTION.panel:0);
}
sidebarToggle.onclick=()=>{
 sidebarCollapsed=!sidebarCollapsed;
 try{localData.writeText(sidebarKey,sidebarCollapsed?'collapsed':'expanded');}catch(e){/* La preferencia dura solo esta sesión. */}
 applySidebarMode(true);
};
desktopSidebarSpace.addEventListener('change',()=>applySidebarMode());
// Secciones, puntero suave, iconos que se dibujan al apuntar y globo único en la barra estrecha.
{
 const tabs=$('#tabs'),section=(name,before)=>{const title=document.createElement('div');title.className='nav-section';title.setAttribute('aria-hidden','true');title.innerHTML=`<span>${name}</span>`;tabs.insertBefore(title,before);};
 section('General',tabs.querySelector('[data-tab="dashboard"]'));
 section('Herramientas',tabs.querySelector('[data-tab="analysis"]'));
 tabs.querySelectorAll(':scope>button').forEach((button,i)=>{button.style.setProperty('--i',i);});
 const hover=document.createElement('span');hover.className='nav-hover';hover.setAttribute('aria-hidden','true');tabs.prepend(hover);
 tabs.addEventListener('pointerover',event=>{
  const button=event.target.closest('#tabs>button');
  if(!button||document.documentElement.dataset.desktopNav!=='side')return;
  hover.style.transform=`translateY(${button.offsetTop}px)`;hover.style.height=button.offsetHeight+'px';hover.classList.add('show');
 });
 tabs.addEventListener('pointerleave',()=>hover.classList.remove('show'));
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
function showNavTip(row){
 if(!document.documentElement.hasAttribute('data-sidebar-rail')||document.documentElement.dataset.desktopNav!=='side')return hideNavTip();
 const tab=row.dataset.tab||'settings',box=row.getBoundingClientRect();
 // El calendario de la barra plegada muestra el período elegido en lugar de una nota fija.
 const month=row.id==='monthLabel';
 navTip.innerHTML=month?`<b>Período</b><small>${esc(row.textContent.trim())}</small>`:`<b>${esc(row.getAttribute('aria-label'))}</b><small>${esc(desktopNavNotes[tab]||'')}</small>`;
 const y=box.top+box.height/2-navTip.offsetHeight/2,x=box.right+14;
 // El globo salta de fila en fila con resorte; al aparecer, nace en su sitio.
 if(!navTip.classList.contains('show'))navTip.style.transition='none';
 navTip.style.transform=`translate(${x}px,${y}px)`;
 navTip.offsetWidth;navTip.style.transition='';
 navTip.classList.add('show');
}
function hideNavTip(){navTip.classList.remove('show');}
desktopSidebar.addEventListener('pointerover',event=>{const row=event.target.closest('#tabs>button,.desktop-settings,#monthLabel');if(row)showNavTip(row);else hideNavTip();});
desktopSidebar.addEventListener('pointerleave',hideNavTip);
desktopSidebar.addEventListener('focusin',event=>{const row=event.target.closest('#tabs>button,.desktop-settings,#monthLabel');if(row&&row.matches(':focus-visible'))showNavTip(row);});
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
 requestAnimationFrame(syncSidebarHeight);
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
 requestAnimationFrame(syncSidebarHeight);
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
// Las filas suben en cascada la primera vez que se muestra la barra.
if(desktopSurface.matches&&!reduceMotion())desktopSidebar.querySelectorAll('.desktop-sidebar-head,.desktop-create-host,.desktop-period-host,.nav-section,#tabs>button,.desktop-sidebar-footer').forEach((row,i)=>row.animate([{opacity:0,transform:'translateY(6px)'},{opacity:1,transform:'none'}],{duration:MOTION.panel,delay:300+i*30,easing:MOTION.ease,fill:'backwards'}));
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
 const ro=new ResizeObserver(()=>{if(!desktopSidebar._sliding)requestAnimationFrame(syncSidebarHeight);});
 [$('main.wrap'),$('.topbar'),desktopSidebar.querySelector('.desktop-side-top')].forEach(node=>ro.observe(node));
 addEventListener('resize',syncSidebarHeight);
 syncSidebarHeight();
}
