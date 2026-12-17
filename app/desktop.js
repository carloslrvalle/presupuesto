// Presentación de escritorio: los controles conservan sus eventos y sus datos.
const desktopSurface=matchMedia('(min-width:601px) and (min-height:501px), (min-width:961px), (min-width:601px) and (pointer:fine)');
const desktopSidebarSpace=matchMedia('(min-width:1050px)');
// Barra lateral (1.10.220): una sola superficie fija a la altura de la ventana. Arriba plegar y «Nuevo movimiento»,
// luego las seis secciones y, al pie, cuenta, ajustes y modo de color. El período vive en la cabecera de la página.
const desktopSidebar=document.createElement('aside');
desktopSidebar.id='desktopSidebar';desktopSidebar.setAttribute('aria-label','Menú lateral');
desktopSidebar.innerHTML='<div class="side-head"></div><div class="side-create"></div><div class="side-nav"></div><div class="side-foot"><div class="side-account"></div></div>';
document.body.append(desktopSidebar);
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
// Abierta, la cabeza es la de un gato echado: la cabeza baja 2.6 px hasta apoyar la barbilla en el suelo, lomo que sube hasta la cadera, muslo marcado como hueco (igual que los ojos) y cola en el suelo.
// Medidas en px de la cabecera: la cabeza ocupa x 5.8–34.3, y 8.3–31.9; el ojo derecho x 24.9–28.5, y 21.3–24.9. Nada se dibuja detrás de los ojos.
sideBrand.innerHTML='<span class="side-logo"><svg aria-hidden="true"><use href="#cat-mark"/></svg></span><svg class="side-cat-body" viewBox="0 0 104 40" aria-hidden="true"><defs><mask id="sideCatThigh" maskUnits="userSpaceOnUse" x="0" y="0" width="104" height="40"><rect width="104" height="40" fill="#fff"/><path d="M57.5 34.5C55.5 27.5 60 22 66.5 22C71.5 22 75 25 75.8 28.5" fill="none" stroke="#000" stroke-width="1.4" stroke-linecap="round"/></mask></defs><path mask="url(#sideCatThigh)" d="M30 17.5C36 17 42 16.4 48 15.6C55 14.6 61 13.2 67 13.4C75 13.7 80.5 19 80.5 25C80.5 30 78.5 34.5 73 34.5H33C30.6 34.5 28.8 33.6 27.8 32.2Z"/><path class="side-cat-tail" d="M77 32.2C86 34.6 93 33 95 27.5C96.2 24 94 21.6 91.5 22.8"/></svg>';
desktopSidebar.querySelector('.side-head').append(sideBrand,sidebarToggle);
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
// Plegado en --motion-panel con --motion-data-ease (excepción documentada en DESIGN.md), solo con translate y opacity (1.10.264).
// Antes la barra animaba su ancho: eso obliga a todo el plegado a ir en el hilo principal, y el nuevo ancho de la página
// (gráficos, Actividad, recientes) ocupaba dos o tres cuadros de 50 a 240 ms: el movimiento esperaba y luego saltaba.
// Ahora la barra mide el mayor de los dos anchos mientras dura el plegado y se recorta como una ventana: la barra se desliza
// hacia la izquierda y su contenido hacia la derecha la misma distancia, así el borde derecho avanza y nada se mueve dentro.
// Todo va en el compositor: aunque la página tarde en ajustar su nuevo ancho, la barra y la página siguen al paso.
let sidebarAnims=[];
function finishSidebarMotion(){
 for(const a of sidebarAnims)a.cancel();
 sidebarAnims=[];
 desktopSidebar.style.width='';
 desktopSidebar.classList.remove('switching');
}
sidebarToggle.onclick=()=>{
 const catBody=sideBrand.querySelector('.side-cat-body'),catStyle=getComputedStyle(catBody),catFrom={clipPath:catStyle.clipPath,translate:catStyle.translate};
 const catHead=sideBrand.querySelector('.side-logo>svg'),headFrom={translate:getComputedStyle(catHead).translate};
 const page=$('main.wrap'),fromLeft=page.getBoundingClientRect().left,side=desktopSidebar.getBoundingClientRect(),zoom=Number(getComputedStyle(document.documentElement).zoom)||1;
 // Un clic a mitad de camino parte de donde se ve todo ahora: el contenido está corrido inner px dentro de la ventana.
 const inner0=sidebarAnims.length?parseFloat(getComputedStyle(desktopSidebar.firstElementChild).translate)||0:0;
 const fromSide=side.left/zoom+inner0,fromWidth=side.width/zoom-inner0;
 finishSidebarMotion();
 sidebarCollapsed=!sidebarCollapsed;
 try{localData.writeText(sidebarKey,sidebarCollapsed?'collapsed':'expanded');}catch(e){/* La preferencia dura solo esta sesión. */}
 // La clase va en la barra y no en <html>: así quitarla al final no recalcula los estilos de toda la página.
 const motion=!reduceMotion();
 desktopSidebar.classList.toggle('switching',motion);
 applySidebarMode();
 if(!motion)return;
 const toWidth=desktopSidebar.offsetWidth,wide=Math.max(fromWidth,toWidth);
 // En pantallas anchas el marco se centra: al plegar, la barra también cambia de sitio y no solo de ancho.
 const sideDx=fromSide-desktopSidebar.getBoundingClientRect().left/zoom;
 const dx=(fromLeft-page.getBoundingClientRect().left)/zoom,timing={duration:MOTION.panel,easing:MOTION.dataEase,fill:'forwards'};
 desktopSidebar.style.width=wide+'px';
 const anims=sidebarAnims=[desktopSidebar.animate([{translate:(sideDx+fromWidth-wide)+'px 0'},{translate:(toWidth-wide)+'px 0'}],timing)];
 const inner=[{translate:(wide-fromWidth)+'px 0'},{translate:(wide-toWidth)+'px 0'}];
 for(const el of desktopSidebar.children)anims.push(el.animate(inner,timing));
 anims.push(desktopSidebar.animate(inner,{...timing,pseudoElement:'::before'}));
 // El cuerpo del gato va en la misma lista y con la misma curva.
 anims.push(catBody.animate([catFrom,{clipPath:getComputedStyle(catBody).clipPath,translate:getComputedStyle(catBody).translate}],timing),catHead.animate([headFrom,{translate:getComputedStyle(catHead).translate}],timing));
 // El pie y el botón de plegar cambian de forma y de sitio: aparecen en su nuevo lugar con un fundido, sin verse saltar.
 for(const el of [desktopSidebar.querySelector('.side-foot'),...(sidebarCollapsed?[]:[sidebarToggle])])anims.push(el.animate([{opacity:0},{opacity:1}],{...timing,easing:'linear'}));
 if(dx){
  const slide=[{translate:dx+'px 0'},{translate:'0 0'}];
  for(const el of [$('.topbar'),page])anims.push(el.animate(slide,timing));
  anims.push(document.body.animate(slide,{...timing,pseudoElement:'::before'}),document.documentElement.animate(slide,{...timing,pseudoElement:'::after'}));
 }
 // Al terminar se quitan el ancho provisional y las animaciones en la misma tarea: ningún cuadro muestra la barra ancha sin recorte.
 anims[0].finished.then(()=>{if(sidebarAnims===anims)finishSidebarMotion();},()=>{});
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
 const nextTitle=desktopSectionNames[tab]||$(`#tabs [data-tab="${tab}"]`)?.getAttribute('aria-label')||'';
 if(desktopSectionTitle.textContent&&nextTitle!==desktopSectionTitle.textContent&&!reduceMotion())desktopSectionTitle.animate([{opacity:0,translate:'0 4px'},{opacity:1,translate:'0 0'}],{duration:260,easing:'cubic-bezier(.2,0,0,1)'});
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

// Fondo de la sección elegida en la barra abierta: una sola pieza que se desliza a la fila nueva (220 ms, como los filtros de compras).
const sideInd=document.createElement('span');sideInd.className='side-ind';sideInd.setAttribute('aria-hidden','true');$('#tabs').prepend(sideInd);
function placeSideInd(animate=true){
 const b=$('#tabs>button.active');
 if(!b||document.documentElement.dataset.desktopNav!=='side'||!b.offsetHeight){sideInd.classList.remove('ready');return;}
 const geometry={top:b.offsetTop+'px',height:b.offsetHeight+'px'};
 if(animate&&sideInd.classList.contains('ready'))moveIndicator(sideInd,geometry,null,360);
 else{sideInd._motion?.cancel();Object.assign(sideInd.style,geometry);}
 sideInd.classList.add('ready');
}
// Cada cambio de sección mueve al gato una vez: abierta, la cola da un coletazo; plegada, la cabeza se ladea. Se interrumpe con el siguiente.
let catTab=$('#tabs>button.active')?.dataset.tab,catMotion=null;
function nudgeCat(){
 const tab=$('#tabs>button.active')?.dataset.tab;if(!tab||tab===catTab)return;catTab=tab;
 if(reduceMotion()||document.documentElement.dataset.desktopNav!=='side')return;
 catMotion?.cancel();
 const rail=document.documentElement.hasAttribute('data-sidebar-rail');
 const sway='cubic-bezier(.37,0,.63,1)';
 catMotion=rail?sideBrand.querySelector('.side-logo>svg').animate([{rotate:'0deg',easing:sway},{rotate:'-6deg',offset:.4,easing:sway},{rotate:'2deg',offset:.75,easing:sway},{rotate:'0deg'}],{duration:900})
  :sideBrand.querySelector('.side-cat-tail').animate([{rotate:'0deg',easing:sway},{rotate:'-14deg',offset:.4,easing:sway},{rotate:'4deg',offset:.75,easing:sway},{rotate:'0deg'}],{duration:1000});
}
new MutationObserver(list=>{if(list.some(r=>r.target!==sideInd)){placeSideInd();nudgeCat();}}).observe($('#tabs'),{subtree:true,attributeFilter:['class']});
new ResizeObserver(()=>placeSideInd(false)).observe($('#tabs'));
placeSideInd(false);
