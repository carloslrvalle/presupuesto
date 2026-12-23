// Presentación de escritorio: los controles conservan sus eventos y sus datos.
const desktopSurface=matchMedia('(min-width:601px) and (min-height:501px), (min-width:961px), (min-width:601px) and (pointer:fine)');
const desktopSidebarSpace=matchMedia('(min-width:1050px)');
// Barra lateral (1.10.220): una sola superficie fija a la altura de la ventana. Arriba plegar y «Nuevo movimiento»,
// luego las seis secciones y, al pie, cuenta, ajustes y modo de color. El período vive en la cabecera de la página.
const desktopSidebar=document.createElement('aside');
desktopSidebar.id='desktopSidebar';desktopSidebar.setAttribute('aria-label','Menú lateral');
desktopSidebar.innerHTML='<span class="side-capsule" aria-hidden="true"></span><div class="side-head"></div><div class="side-create"></div><div class="side-nav"></div><div class="side-foot"><div class="side-account"></div></div>';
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
sideBrand.innerHTML='<span class="side-logo"><svg aria-hidden="true"><use href="#cat-mark"/></svg></span><span class="side-cat-body"><svg viewBox="0 0 104 40" aria-hidden="true"><defs><mask id="sideCatThigh" maskUnits="userSpaceOnUse" x="0" y="0" width="104" height="40"><rect width="104" height="40" fill="#fff"/><path d="M57.5 34.5C55.5 27.5 60 22 66.5 22C71.5 22 75 25 75.8 28.5" fill="none" stroke="#000" stroke-width="1.4" stroke-linecap="round"/></mask></defs><path mask="url(#sideCatThigh)" d="M30 17.5C36 17 42 16.4 48 15.6C55 14.6 61 13.2 67 13.4C75 13.7 80.5 19 80.5 25C80.5 30 78.5 34.5 73 34.5H33C30.6 34.5 28.8 33.6 27.8 32.2Z"/></svg></span><span class="side-cat-tail"><svg viewBox="0 0 104 40" aria-hidden="true"><path d="M77 32.2C86 34.6 93 33 95 27.5C96.2 24 94 21.6 91.5 22.8"/></svg></span>';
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
// Plegado (1.10.293): todo se mueve con translate, scale y opacity en el compositor, con --side-motion y --side-ease.
// La barra mide el mayor de los dos anchos mientras dura y se recorta como una ventana: ella se desliza y su contenido
// recorre lo mismo al revés. Lo que debe acortarse sin perder su borde redondo («Nuevo movimiento», la cápsula, la fila elegida)
// lleva dos ventanas redondas, una fija y otra que se desliza: donde coinciden queda la pieza al ancho justo.
let sidebarAnims=[],sidebarFlap=null,cardFlaps=[],openClips=[];
function finishSidebarMotion(){
 for(const a of sidebarAnims)a.cancel();
 sidebarAnims=[];
 sidebarFlap?.remove();sidebarFlap=null;
 for(const flap of cardFlaps){flap.closest('.side-unframed')?.classList.remove('side-unframed');flap.remove();}
 for(const el of openClips)el.classList.remove('side-open');
 cardFlaps=[];openClips=[];
 desktopSidebar.style.width='';
 desktopSidebar.classList.remove('switching');
}
// Piezas a la vista de la sección, cada una con la que la contiene. Baja por los contenedores sin fondo ni borde hasta las tarjetas;
// en las anchas sigue hasta sus columnas, porque lo alineado a la derecha es lo que saltaría con el cambio de ancho. «edge» es el lado que su texto mantiene fijo.
function pageBlocks(){
 // Movimientos y Análisis dibujan el marco de su tarjeta con un ::before de la rejilla.
 const framed=el=>{const b=getComputedStyle(el,'::before');return b.content!=='none'&&b.position==='static'&&b.borderTopWidth!=='0px'&&b;};
 const skin=(s,frame)=>({frame,width:frame?parseFloat(s.width)+2:0,line:s.borderTopColor,fill:s.backgroundColor==='rgba(0, 0, 0, 0)'?'':s.backgroundColor,radius:parseFloat(s.borderTopRightRadius)||0});
 const out=[],clips=out.clips=[],moving=new Set(sidebarAnims.map(a=>a.effect.target));
 (function visit(parent,holder,depth){
  for(const el of parent.children){
   const r=el.getBoundingClientRect();
   if(getComputedStyle(el).display==='contents'){visit(el,holder,depth+1);continue;}
   if(!r.width||!r.height||r.bottom<0||r.top>innerHeight||el.matches('hr'))continue;
   const s=getComputedStyle(el);
   if(s.position==='absolute'||s.position==='fixed'||(s.translate!=='none'&&!moving.has(el))||s.visibility!=='visible'||s.opacity==='0')continue;
   const frame=framed(el),box=s.backgroundColor!=='rgba(0, 0, 0, 0)'||s.borderTopWidth!=='0px'||s.borderBottomWidth!=='0px'||s.borderTopLeftRadius!=='0px'||s.boxShadow!=='none'||frame;
   const opens=depth<8&&r.width>230&&el instanceof HTMLElement&&el.childElementCount&&!el.matches('.act-grid')&&(/flex|grid/.test(s.display)||![...el.childNodes].some(n=>n.nodeType===3?n.data.trim():n.nodeType===1&&getComputedStyle(n).display==='inline'));
   const own=box||!opens?out.push({el,holder,edge:/^(right|end)$/.test(s.textAlign)?'right':'left',card:opens&&(frame||s.borderLeftWidth!=='0px'&&s.borderRightWidth!=='0px'&&!el.matches('.kpi'))&&skin(frame||s,!!frame)})&&out.at(-1):holder;
   // Las cifras de Inicio quedan recortadas: su línea llega hasta las esquinas.
   if(opens&&s.overflowX!=='visible'&&!el.scrollTop&&!el.scrollLeft&&!el.matches('.kpi'))clips.push(el);
   if(opens)visit(el,own,depth+1);
  }
 })($('main.wrap'),null,0);
 return out;
}
// Prolonga una tarjeta por la derecha con su mismo fondo y borde, detrás de su contenido. Si el marco es un ::before, dos solapas lo reemplazan mientras dura.
function growCard(card,{frame,line,fill,radius},gap,{width,height},move,px){
 // Lo que se añade a un <details> cerrado no se pinta: va en su cabecera.
 const home=card.matches('details:not([open])')?card.firstElementChild:card;
 const piece=(side,size)=>{
  const el=document.createElement('span');el.className='card-flap '+side;el.setAttribute('aria-hidden','true');
  el.style.cssText=`width:${size}px;border-color:${line};border-radius:${side==='end'?`0 ${radius}px ${radius}px 0`:`${radius}px 0 0 ${radius}px`};background-color:${fill};${frame?`inset:0 auto auto ${side==='end'?width-size:0}px;height:${height}px`:''}`;
  home.append(el);cardFlaps.push(el);return el;
 };
 if(frame){card.classList.add('side-unframed');piece('start',width-radius);}
 move(piece('end',Math.min(width-radius,gap+radius+2)),[px(gap),px(0)]);
}
sidebarToggle.onclick=()=>{
 const motion=!reduceMotion()&&document.documentElement.dir!=='rtl',zoom=Number(getComputedStyle(document.documentElement).zoom)||1;
 const box=el=>{const r=el.getBoundingClientRect();return {left:r.left/zoom,right:r.right/zoom,top:r.top/zoom,width:r.width/zoom};};
 const shiftX=el=>parseFloat(getComputedStyle(el).translate)||0;
 const page=$('main.wrap'),create=$('#desktopSidebar .side-create'),fab=$('#fab'),foot=$('#desktopSidebar .side-foot'),rule=$('#tabs .side-rule');
 const [catBody,catTail,catHead]=['.side-cat-body','.side-cat-tail','.side-logo'].map(q=>sideBrand.querySelector(q));
 const pose=el=>{const s=getComputedStyle(el);return {translate:s.translate,scale:s.scale};};
 // Lo que se ve ahora, también a mitad de otro plegado: de ahí parte cada pieza.
 const inner0=shiftX(create),side0=box(desktopSidebar),fromSide=side0.left+inner0,fromWidth=side0.width-inner0;
 const page0=box(page);if(sidebarFlap)page0.left+=shiftX(sidebarFlap);
 const blocks=motion?pageBlocks():[],inPage=motion?[...[...$('.topbar>.wrap').children].map(el=>({el,edge:'left'})),...blocks]:[];
 for(const p of inPage)p.from=box(p.el);
 const inSide=[create,$('#desktopSidebar .side-nav'),sidebarToggle,sideBrand,foot.querySelector('.side-account'),...foot.querySelectorAll('.side-tools button')].map(el=>[el,box(el)]);
 const cat0=[catBody,catTail,catHead].map(pose),catFade=getComputedStyle(catBody).opacity,tailTurn=getComputedStyle(catTail).rotate,[brandFade,toggleFade]=[sideBrand,sidebarToggle].map(el=>getComputedStyle(el).opacity);
 finishSidebarMotion();
 sidebarCollapsed=!sidebarCollapsed;
 try{localData.writeText(sidebarKey,sidebarCollapsed?'collapsed':'expanded');}catch(e){/* La preferencia dura solo esta sesión. */}
 // La clase va en la barra y no en <html>: así quitarla al final no recalcula los estilos de toda la página.
 desktopSidebar.classList.toggle('switching',motion);
 applySidebarMode();
 if(!motion)return;
 const css=getComputedStyle(desktopSidebar),timing={duration:parseFloat(css.getPropertyValue('--side-motion')),easing:css.getPropertyValue('--side-ease').trim(),fill:'forwards'};
 const toWidth=desktopSidebar.offsetWidth,wide=Math.max(fromWidth,toWidth),px=(x,y=0)=>({translate:x+'px '+y+'px'});
 desktopSidebar.style.width=wide+'px';
 // En pantallas anchas el marco se centra: al plegar, la barra también cambia de sitio y no solo de ancho.
 const sideDx=fromSide-box(desktopSidebar).left,anims=sidebarAnims=[];
 // En un <svg>, Chrome solo lleva al compositor «transform», no «translate».
 const move=(el,frames,options,turn='')=>{if(el)anims.push(el.animate(el instanceof SVGElement?frames.map(f=>({transform:`translate(${f.translate.replace(' ',',')}) ${turn}`})):frames,{...timing,...options}));};
 const cap=[px(fromWidth-wide),px(toWidth-wide)],inner=[px(wide-fromWidth),px(wide-toWidth)];
 const line=trim=>[fromWidth,toWidth].map(w=>({scale:(w-trim)/(wide-trim)+' 1'}));
 // Todas las medidas antes de la primera animación: así el navegador calcula la página una sola vez.
 for(const p of inPage){p.to=box(p.el);if(p.card?.frame){const f=getComputedStyle(p.el,'::before');p.size={width:parseFloat(f.width)+2,height:parseFloat(f.height)+2};}
  if(p.el instanceof SVGElement)p.turn=getComputedStyle(p.el).transform.replace('none','');}
 const page1=box(page),sideTo=inSide.map(([el])=>box(el)),cat1=[catBody,catTail,catHead].map(pose);
 const opening=!sidebarCollapsed,left=page0.left-page1.left,right=page0.right-page1.right,pageDx=opening?right:left;
 move(desktopSidebar,[px(sideDx+fromWidth-wide),px(toWidth-wide)]);
 // Cada fila y cada icono va de su sitio anterior al nuevo; «Nuevo movimiento» y el menú son hijos directos y suman el recorrido de la ventana.
 const direct=new Set(desktopSidebar.children);
 inSide.forEach(([el,from],i)=>{
  const dx=from.width?from.left-sideTo[i].left-sideDx:0,dy=from.width?from.top-sideTo[i].top:0;
  if(direct.has(el))move(el,[px(wide-fromWidth,dy),px(wide-toWidth)]);
  else if(Math.abs(dx)>.5||Math.abs(dy)>.5)move(el,[px(dx,dy),px(0)]);
 });
 for(const el of desktopSidebar.children)if(!inSide.some(([known])=>known===el))move(el,inner);
 move(fab,cap);move(fab.querySelector('.vi'),inner);move(fab,inner,{pseudoElement:'::after'});
 move(sideInd,cap,{pseudoElement:'::before'});move(desktopSidebar.querySelector('.side-capsule'),cap,{pseudoElement:'::before'});
 move(rule,line(40));move(foot,line(20),{pseudoElement:'::after'});
 // El botón y la cabeza comparten la casilla de la barra plegada: cada uno parte de la opacidad con la que se veía bajo el puntero.
 const quick={duration:MOTION.fast,easing:'linear'};
 move(sidebarToggle,[{opacity:toggleFade},{opacity:opening?1:0}],quick);move(sideBrand,[{opacity:brandFade},{opacity:1}],quick);
 // El gato: el cuerpo se recoge detrás de la cabeza con la cola pegada a la cadera; al abrir, la cola llega un poco después y se asienta.
 [catBody,catTail,catHead].forEach((el,i)=>move(el,[cat0[i],cat1[i]]));
 const fade=opening?[{opacity:catFade},{opacity:1,offset:.2},{opacity:1}]:[{opacity:catFade},{opacity:catFade,offset:.35},{opacity:0,offset:.6},{opacity:0}];
 for(const el of [catBody,catTail])move(el,fade,{easing:'linear'});
 catMotion?.cancel();
 catMotion=catTail.animate(opening?[{rotate:tailTurn,offset:0}]:[{rotate:tailTurn},{rotate:getComputedStyle(catTail).rotate}],opening?{duration:timing.duration*1.8,easing:cssVar('--motion-spring')}:timing);
 // La página. Al plegar se desliza entera y lo que sobra queda fuera de la pantalla. Al abrir, su borde derecho ya está en su sitio
 // y una solapa del mismo fondo cubre lo que aún no cede a la izquierda. Cada tarjeta parte de donde estaba: ninguna salta.
 move(page,[px(pageDx),px(0)]);
 if(opening){sidebarFlap=document.createElement('span');sidebarFlap.className='side-flap';page.append(sidebarFlap);move(sidebarFlap,[px(left-right),px(0)]);}
 for(const p of inPage){
  // Los contenedores van antes que su contenido: cada pieza recorre solo lo que no recorre ya la que la contiene.
  const seen=p.from.width&&p.to.width,base=p.holder||{dx:page.contains(p.el)?pageDx:0,dy:0};
  p.dx=seen?p.from[p.edge]-p.to[p.edge]:base.dx;p.dy=seen?p.from.top-p.to.top:base.dy;
  const dx=p.dx-base.dx,dy=p.dy-base.dy,size=p.size||p.to,gap=(p.size?p.card.width:p.from.width)-size.width,grows=opening&&seen&&p.card&&gap>.5;
  if(grows||Math.abs(dx)>.5||Math.abs(dy)>.5)move(p.el,[px(dx,dy),px(0)],null,p.turn);
  // Al abrir, la tarjeta ya mide su ancho nuevo y lo alineado a la derecha aún viene de más lejos: una solapa igual a ella la prolonga
  // hasta su borde anterior, y así ningún importe asoma fuera.
  if(grows)growCard(p.el,p.card,gap,size,move,px);
 }
 if(opening){openClips=blocks.clips;for(const el of openClips)el.classList.add('side-open');}
 // Todo espera en su sitio mientras el navegador dibuja las piezas en su ancho nuevo; arranca tras dos cuadros seguidos sin retraso
 // (unos 35 ms; la primera vez, algo más). Si arrancara antes, esos cuadros se perderían a mitad del recorrido.
 const cast=[...anims,catMotion];
 for(const a of cast)a.pause();
 let last=performance.now(),calm=0,tries=0;
 requestAnimationFrame(function start(){
  if(sidebarAnims!==anims)return;
  const now=performance.now();calm=now-last<40?calm+1:0;last=now;
  if(calm>1||++tries>11)for(const a of cast)a.play();else requestAnimationFrame(start);
 });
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
// Lo que agrega cada sección, junto a su título; «+» siempre registra un movimiento.
const sectionNew=document.createElement('button');
sectionNew.type='button';sectionNew.id='sectionNew';sectionNew.className='btn';sectionNew.hidden=true;
const sectionNewActions={goals:['Nueva meta',()=>openGoal()],shop:['Nuevo ítem',()=>openShop()],cats:['Nueva categoría',()=>openNewCategory('expense')]};
sectionNew.onclick=()=>sectionNewActions[activeTab()]?.[1]();
$('.topbar .head-right').prepend(sectionNew);
// De quién son los datos: bajo el título de Inicio en el teléfono.
const mobileOwner=document.createElement('span');
mobileOwner.className='mobile-only mobile-owner';
$('#tab-dashboard>.mobile-view-heading').after(mobileOwner);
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
 positionHomePeriod();
 const active=activeTab()==='settings';desktopSettings.classList.toggle('active',active);
 if(active)desktopSettings.setAttribute('aria-current','page');else desktopSettings.removeAttribute('aria-current');
 if(active&&!$('#tab-settings').dataset.settingsView)openSettingsSection(null);
 const tab=activeTab();
 const nextTitle=desktopSectionNames[tab]||$(`#tabs [data-tab="${tab}"]`)?.getAttribute('aria-label')||'';
 if(desktopSectionTitle.textContent&&nextTitle!==desktopSectionTitle.textContent&&!reduceMotion()&&!mobileLayout.matches)desktopSectionTitle.animate([{opacity:0,translate:'0 4px'},{opacity:1,translate:'0 0'}],{duration:260,easing:'cubic-bezier(.2,0,0,1)'});
 desktopSectionTitle.textContent=nextTitle;
 const create=sectionNewActions[tab];sectionNew.hidden=!create;if(create)sectionNew.innerHTML=`${ic('plus')} ${create[0]}`;
 queueRecentFit();
 mobileOwner.textContent=profOf(activeProfile).name;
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
 // Las cifras de Inicio son tarjetas fijas: no se despliegan ni reciben foco.
 document.querySelectorAll('#tab-dashboard .dashboard-kpis>.metric-disclosure').forEach(card=>{const summary=card.querySelector('summary');if(side||mobileLayout.matches){card.open=false;summary.tabIndex=-1;}else summary.removeAttribute('tabindex');});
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
 const [recent,spend]=document.querySelectorAll('#tab-dashboard>.dashboard-activity'),list=$('#topExp'),shares=$('#spendList'),page=$('main.wrap'),top=$('.topbar');
 if(!spend)return;
 const keep=(box,count)=>[...box.children].forEach((row,i)=>{row.hidden=i>=count;});
 recent.style.height=shares.style.gridTemplateRows='';keep(list,Infinity);keep(shares,Infinity);
 if(document.documentElement.dataset.desktopNav!=='side'||!(typeof activeTab==='function'&&activeTab()==='dashboard'&&recent.offsetParent))return;
 spend.style.alignSelf='start'; // Sin estirarse, para conocer el alto natural de sus filas.
 const rows=list.children,tall=e=>e?Math.ceil(e.getBoundingClientRect().height):0,shareRow=tall(shares.firstElementChild),beside=spend.offsetTop===recent.offsetTop;
 spend.style.alignSelf='';
 // En una columna la página ya se desplaza: cuatro filas en cada tarjeta, sin llenar la ventana.
 if(!beside){keep(list,4);return keep(shares,4);}
 if(rows.length<2)return keep(shares,4);
 keep(shares,0); // La página se mide sin la segunda lista.
 const inset=parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--sidebar-inset'))||12;
 const header=top.offsetParent?top.getBoundingClientRect():null,start=(header||page.getBoundingClientRect()).top+scrollY;
 const end=page.getBoundingClientRect().bottom+scrollY,spare=innerHeight-2*inset-(end-start);
 // El relleno de la lista es holgura para el resalte, no lugar para filas.
 const pad=getComputedStyle(list),row=Math.max(tall(rows[0]),shares.querySelector('[data-spend]')?shareRow:0),chrome=recent.offsetHeight-list.offsetHeight+parseFloat(pad.paddingTop)+parseFloat(pad.paddingBottom);
 // Mínimo dos filas: en ventanas más bajas la página se desplaza en lugar de apretar la lista.
 const height=Math.max(chrome+row*2,recent.offsetHeight+spare);
 const fit=Math.max(2,Math.min(rows.length,Math.floor((height-chrome)/row)));
 // Las dos listas muestran las mismas filas, una frente a otra; con menos categorías, el resto queda libre abajo.
 keep(list,fit);keep(shares,fit);
 if(shares.querySelector('[data-spend]'))shares.style.gridTemplateRows=`repeat(${fit},minmax(0,1fr))`;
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
 catMotion=rail?sideBrand.querySelector('.side-logo').animate([{rotate:'0deg',easing:sway},{rotate:'-6deg',offset:.4,easing:sway},{rotate:'2deg',offset:.75,easing:sway},{rotate:'0deg'}],{duration:900})
  :sideBrand.querySelector('.side-cat-tail').animate([{rotate:'0deg',easing:sway},{rotate:'-14deg',offset:.4,easing:sway},{rotate:'4deg',offset:.75,easing:sway},{rotate:'0deg'}],{duration:1000});
}
new MutationObserver(list=>{if(list.some(r=>r.target!==sideInd)){placeSideInd();nudgeCat();}}).observe($('#tabs'),{subtree:true,attributeFilter:['class']});
new ResizeObserver(()=>placeSideInd(false)).observe($('#tabs'));
placeSideInd(false);
