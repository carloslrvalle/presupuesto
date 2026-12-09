// Presentación de escritorio: los controles conservan sus eventos y sus datos.
const desktopSurface=matchMedia('(min-width:601px) and (min-height:501px), (min-width:961px), (min-width:601px) and (pointer:fine)');
const desktopSidebarSpace=matchMedia('(min-width:1050px)');
// Barra lateral adaptada del Sidebar nav de Motion Brew (sin React); el plegado usa los resortes de «Sidebar collapse» (designbookmark.com).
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
// Un solo icono: la flecha gira con su propio resorte y señala hacia dónde irá; se puede revertir a medio giro.
sidebarToggle.innerHTML='<svg class="vi" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="18" height="18" x="3" y="3" rx="2"/><path d="M9 3v18"/><path class="toggle-chevron" d="m16 15-3-3 3-3"/></svg>';
desktopSidebar.querySelector('.desktop-sidebar-head').append(sidebarToggle);
// Plegado con resortes críticamente amortiguados (SPRING en ui.js): uno para el ancho visible (barra y página lo siguen),
// otro para girar la flecha y uno por nombre, que al abrir arranca en cascada (30 ms por fila, 150 ms como máximo) y al cerrar todos a la vez.
// El ancho no se anima: la barra toma el mayor de los dos anchos una sola vez y un recorte (clip-path) muestra la parte visible.
const sidebarChevron=sidebarToggle.querySelector('.toggle-chevron');
const sidebarTurn=spring(0,SPRING.turn,x=>{sidebarChevron.style.transform=`rotate(${180*x}deg)`;});
const sidebarWidth=Object.assign(spring(0,SPRING.width,()=>{}),{eps:.25}); // un cuarto de píxel: la cola invisible retrasaba el cierre ~700 ms
const sidebarLabels=new Map();
let sidebarSlide=null;
function sidebarLabelSpring(node){
 if(!sidebarLabels.has(node))sidebarLabels.set(node,Object.assign(spring(1,SPRING.label,o=>{node.style.opacity=o;node.style.translate=`${(1-o)*-10}px 0`;}),{eps:.01}));
 return sidebarLabels.get(node);
}
function slideSidebar(rail,moving,before,settle){
 const fresh=!sidebarSlide,fromWidth=fresh?before.width:sidebarWidth.x,toWidth=desktopSidebar.offsetWidth,box=Math.max(fromWidth,toWidth),radius=getComputedStyle(desktopSidebar).borderTopRightRadius;
 const css=getComputedStyle(document.documentElement),slotPx=parseFloat(css.getPropertyValue('--side-slot'))||36,padPx=parseFloat(css.getPropertyValue('--side-pad'))||11;
 const shifts=moving.map((node,i)=>before.left[i]-node.getBoundingClientRect().left);
 const labels=[...desktopSidebar.querySelectorAll('#tabs .tb-t,.nav-section>span,.desktop-brand-host,.desktop-profile-host :is(.prof-nm,.prof-mail)')];
 const clear=()=>{
  springStop(sidebarWidth);labels.forEach(node=>springStop(sidebarLabelSpring(node)));
  desktopSidebar.style.width='';desktopSidebar.style.clipPath='';sidebarToggle.style.transform='';moving.forEach(node=>node.style.translate='');
  labels.forEach(node=>{node.style.opacity='';node.style.translate='';});
  desktopSidebar.classList.remove('no-motion');sidebarSlide=null;
 };
 sidebarSlide={rail,clear};
 desktopSidebar.classList.add('no-motion');
 sidebarWidth.x=fromWidth;desktopSidebar.style.width=box+'px';
 sidebarWidth.render=w=>{
  // La barra y la página se desplazan juntas: p es la parte del camino que falta (1 al empezar, 0 al llegar).
  const p=fromWidth===toWidth?0:(w-toWidth)/(fromWidth-toWidth);
  desktopSidebar.style.clipPath=`inset(0 ${Math.max(0,box-w)}px 0 0 round ${radius})`;
  moving.forEach((node,i)=>node.style.translate=`${shifts[i]*p}px 0`);
  sidebarToggle.style.transform=`translateX(${Math.max(0,w-slotPx-2*(padPx+1))}px)`;
 };
 // Termina cuando el ancho y todos los nombres se asientan.
 const finish=()=>{if(sidebarSlide?.clear===clear&&!springs.has(sidebarWidth)&&labels.every(node=>!springs.has(sidebarLabelSpring(node))&&sidebarLabelSpring(node).t===(rail?0:1))){clear();settle();}};
 sidebarWidth.done=finish;
 sidebarWidth.render(fromWidth);
 springTo(sidebarWidth,toWidth);
 springTo(sidebarTurn,rail?1:0);
 labels.forEach((node,i)=>{
  const s=sidebarLabelSpring(node);
  if(fresh){s.x=s.t=rail?1:0;s.v=0;}
  s.done=finish;
  if(rail)return springTo(s,0);
  s.render(s.x);
  setTimeout(()=>{if(sidebarSlide?.rail===false)springTo(s,1);},Math.min(i*30,150));
 });
}
function applySidebarMode(animate=false){
 const root=document.documentElement,rail=sidebarCollapsed||!desktopSidebarSpace.matches;
 const smooth=animate&&!reduceMotion()&&root.dataset.desktopNav==='side'&&root.hasAttribute('data-sidebar-rail')!==rail;
 const moving=[$('.topbar'),$('main.wrap'),desktopSidebar];
 // Medidas con el desplazamiento en curso: un clic a medio camino parte de donde está todo.
 const before=smooth?{width:desktopSidebar.offsetWidth,left:moving.map(node=>node.getBoundingClientRect().left)}:null;
 // Sin transiciones CSS en la barra: el ancho final se mide al instante y los resortes mueven cada cuadro.
 desktopSidebar.classList.add('no-motion');
 if(smooth){desktopSidebar.style.width='';desktopSidebar.style.clipPath='';moving.forEach(node=>node.style.translate='');}
 else{sidebarSlide?.clear();springStop(sidebarTurn);sidebarTurn.x=sidebarTurn.t=rail?1:0;sidebarTurn.render(sidebarTurn.x);}
 // Mientras la barra cambia de ancho, el ResizeObserver no recalcula alturas en cada cuadro (20–40 ms cada vez entrecortaban el plegado): se sincroniza al empezar y al terminar.
 clearTimeout(desktopSidebar._slideEnd);desktopSidebar._sliding=smooth;
 root.toggleAttribute('data-sidebar-rail',rail);
 // Barra estrecha: arriba solo el botón de plegar (cápsula de 60 × 60, como la cabecera); «Nuevo movimiento» encabeza el menú.
 const create=desktopSidebar.querySelector('.desktop-create-host');
 if(rail)desktopSidebar.querySelector('.desktop-side-main').prepend(create);else desktopSidebar.querySelector('.desktop-sidebar-head').after(create);
 create.after(desktopSidebar.querySelector('.desktop-period-host')); // el período sigue a «Nuevo movimiento» en las dos anchuras
 // Cambian de cápsula y de forma: se ocultan durante el cambio de ancho y aparecen con la última fila de la cascada (150 ms).
 if(smooth)[create,create.nextElementSibling].forEach(node=>node.animate([{opacity:0},{opacity:1}],{duration:150,delay:150,easing:'cubic-bezier(.23,1,.32,1)',fill:'backwards'}));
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
 if(!smooth)requestAnimationFrame(()=>desktopSidebar.classList.remove('no-motion'));
 // Las medidas pesadas (60–300 ms) esperan a que el ancho y la cascada de nombres se asienten: hechas a medio camino la congelaban.
 const settle=()=>{desktopSidebar._sliding=false;desktopSidebar.classList.remove('sliding');if(smooth){syncSidebarHeight();if(activeTab()==='dashboard')renderActivity(false);}moveTabInd(false);fitMetricValues();};
 if(smooth)slideSidebar(rail,moving,before,settle);else desktopSidebar._slideEnd=setTimeout(settle,0);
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
 const finePointer=matchMedia('(hover:hover) and (pointer:fine)'); // en pantalla táctil, un toque dejaba la píldora pegada
 tabs.addEventListener('pointerover',event=>{
  const button=event.target.closest('#tabs>button');
  if(!button||document.documentElement.dataset.desktopNav!=='side'||!finePointer.matches)return;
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
// Globo de la barra plegada: el primero espera 300 ms (un paso del puntero no lo abre) y entra en 125 ms;
// mientras hay uno abierto, el siguiente aparece al instante y sin animación. Con teclado, siempre al instante.
let navTipTimer=0,navTipWarm=0; // tibio: hasta 300 ms después de cerrarse, el siguiente globo sigue siendo instantáneo
function showNavTip(row,now=false){
 if(!document.documentElement.hasAttribute('data-sidebar-rail')||document.documentElement.dataset.desktopNav!=='side')return hideNavTip();
 clearTimeout(navTipTimer);
 const open=navTip.classList.contains('show')||performance.now()<navTipWarm;
 if(!open&&!now){navTipTimer=setTimeout(()=>showNavTip(row,true),300);return;}
 const tab=row.dataset.tab||'settings',box=row.getBoundingClientRect();
 // El calendario de la barra plegada muestra el período elegido en lugar de una nota fija.
 const month=row.id==='monthLabel';
 navTip.innerHTML=month?`<b>Período</b><small>${esc(row.textContent.trim())}</small>`:`<b>${esc(row.getAttribute('aria-label'))}</b><small>${esc(desktopNavNotes[tab]||'')}</small>`;
 navTip.classList.toggle('instant',open||reduceMotion());
 navTip.style.transform=`translate(${box.right+14}px,${box.top+box.height/2-navTip.offsetHeight/2}px)`;
 navTip.classList.add('show');
}
function hideNavTip(){clearTimeout(navTipTimer);if(navTip.classList.contains('show'))navTipWarm=performance.now()+300;navTip.classList.remove('show','instant');}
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
// Las filas suben en cascada la primera vez que se muestra la barra: sin espera y con un tope de 150 ms (antes la navegación quedaba invisible ~0,7 s).
if(desktopSurface.matches&&!reduceMotion())desktopSidebar.querySelectorAll('.desktop-sidebar-head,.desktop-create-host,.desktop-period-host,.nav-section,#tabs>button,.desktop-sidebar-footer').forEach((row,i)=>row.animate([{opacity:0,transform:'translateY(6px)'},{opacity:1,transform:'none'}],{duration:MOTION.panel,delay:Math.min(i,5)*30,easing:MOTION.ease,fill:'backwards'}));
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
