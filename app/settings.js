// Presupuesto: settings.js — ver README.md del proyecto para responsabilidades y orden de carga.
/* ---------- Gestos táctiles y celebraciones ---------- */
VICONS['arrow-left'] = '<path d="m12 19-7-7 7-7"/><path d="M19 12H5"/>';
VICONS.eye = '<path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"/><circle cx="12" cy="12" r="3"/>';
VICONS['eye-off'] = '<path d="M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49"/><path d="M14.084 14.158a3 3 0 0 1-4.242-4.242"/><path d="M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143"/><path d="m2 2 20 20"/>';
VICONS['refresh-cw'] ='<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>';
const isTouchPhone = () => innerWidth <= 600;
// Hoja (diálogo) en el celular: se cierra deslizándola hacia abajo desde su parte superior
// ui.js gestiona el arrastre con Pointer Events para ratón, lápiz y tacto;
// un único controlador respeta cancel y evita cierres duplicados o diferidos.
// Deslizar a los lados cambia de mes; jalar hacia abajo (arriba de todo) sincroniza con la nube
const ptr = document.createElement('div'); ptr.className = 'ptr'; ptr.innerHTML = ic('refresh-cw'); document.body.appendChild(ptr);
let sw = null, ptrBusy = false;
function returnRefreshIndicator(){
  ptr.classList.add('back');
  ptr.style.opacity = 0;
  ptr.style.transform = reduceMotion() ? 'translateY(44px)' : 'translateY(-60px)';
}
function cancelTouchGesture(){
  if (sw?.pull) returnRefreshIndicator();
  sw = null;
}
function hasHScroll(el){ for (let n = el; n && n !== document.body; n = n.parentElement){ const o = getComputedStyle(n).overflowX; if ((o === 'auto' || o === 'scroll') && n.scrollWidth > n.clientWidth + 2) return true; } return false; }
document.addEventListener('touchstart', e => {
  cancelTouchGesture();
  if (e.touches.length !== 1 || !isTouchPhone() || document.querySelector('dialog[open]') || !profMenu.hidden) return;
  const tg = e.target; if (!tg.closest || !tg.closest('main') || tg.closest('input,select,textarea,canvas,.vseg,[contenteditable]')) return;
  const t = e.touches[0]; sw = {x:t.clientX, y:t.clientY, t:Date.now(), top:window.scrollY <= 0, h:!hasHScroll(tg), pull:0};
}, {passive:true});
document.addEventListener('touchmove', e => {
  if (!sw) return; const t = e.touches[0], dx = t.clientX - sw.x, dy = t.clientY - sw.y;
  if (sw.top && !ptrBusy && syncOn() && dy > 0 && dy > Math.abs(dx) * 1.4 && window.scrollY <= 0){
    sw.pull = Math.min(120, dy * .5); ptr.classList.remove('back');
    ptr.style.opacity = Math.min(1, sw.pull / 50);
    ptr.style.transform = reduceMotion() ? 'translateY(44px)' : `translateY(${sw.pull - 20}px) rotate(${sw.pull * 3}deg)`;
  }
}, {passive:true});
document.addEventListener('touchend', e => {
  if (!sw) return; const s0 = sw; sw = null; const t = e.changedTouches[0], dx = t.clientX - s0.x, dy = t.clientY - s0.y;
  if (s0.pull){ if (s0.pull >= 60) pullRefresh(); else returnRefreshIndicator(); return; }
  if (s0.h && Math.abs(dx) > 70 && Math.abs(dy) < 50 && Math.abs(dx) > Math.abs(dy) * 2 && Date.now() - s0.t < 600 && !PERIODLESS_TABS.includes(activeTab()))
    goMonth(shiftMonth(currentMonth, dx < 0 ? 1 : -1));
});
document.addEventListener('touchcancel',cancelTouchGesture,{passive:true});
async function pullRefresh(){
  ptrBusy = true; ptr.classList.add('spin', 'back'); ptr.style.opacity = 1; ptr.style.transform = 'translateY(44px)';
  try { if (sync.pending && !await pushNow()) return toast('Los cambios siguen pendientes de confirmación'); if (!await startupLoad()) return toast('⚠️ No se pudo confirmar la actualización con la nube. Revisa tu conexión y desliza hacia abajo para reintentar.'); otherAt = 0; await refreshOther(true); renderAll(); toast('Actualizado con la nube', {icon:'cloud'}); }
  catch(e){ toast('⚠️ No se pudo actualizar. Revisa tu conexión y desliza hacia abajo para reintentar.'); }
  finally { ptrBusy = false; ptr.classList.remove('spin'); returnRefreshIndicator(); }
}
// Confeti breve (respeta «reducir movimiento»)
function confetti(){
  if (reduceMotion()) return;
  const c = document.createElement('canvas'), dpr = Math.min(2, devicePixelRatio || 1), W = innerWidth, H = innerHeight;
  c.className = 'confetti'; c.width = W * dpr; c.height = H * dpr; document.body.appendChild(c);
  const x = c.getContext('2d'); x.scale(dpr, dpr);
  const cols = [cssVar('--primary'), cssVar('--income'), '#f59e0b', '#ec4899', '#38bdf8', '#a78bfa'].concat(profiles.list.map(p => p.color)).filter(Boolean);
  const P = Array.from({length:150}, (_, i) => ({x:W / 2 + (Math.random() - .5) * W * .25, y:H * .38, vx:(Math.random() - .5) * 13, vy:-Math.random() * 13 - 4, s:5 + Math.random() * 6, r:Math.random() * 6, vr:(Math.random() - .5) * .35, c:cols[i % cols.length]}));
  const t0 = performance.now(), DUR = 2000;
  (function frame(now){ if (reduceMotion()){c.remove();return;} const t = now - t0; x.clearRect(0, 0, W, H);
    P.forEach(p => { p.vy += .33; p.vx *= .985; p.x += p.vx; p.y += p.vy; p.r += p.vr; x.save(); x.globalAlpha = Math.max(0, 1 - t / DUR); x.translate(p.x, p.y); x.rotate(p.r); x.fillStyle = p.c; x.fillRect(-p.s / 2, -p.s / 3, p.s, p.s * .6); x.restore(); });
    if (t < DUR) requestAnimationFrame(frame); else c.remove(); })(t0);
}
// Meta lograda: celebra cuando una meta pasa a completa (no al abrir la app)
let _doneSet = null, pendingGoalCelebration = null;
function playGoalCelebration(){
  const pending=pendingGoalCelebration;
  if(!pending?.ready||bothMode||pending.profile!==activeProfile||pending.tab!==activeTab())return;
  pendingGoalCelebration=null;
  if(myGoals().some(goal=>goal.id===pending.id&&goalDone(goal)))confetti();
}
function checkGoalCelebration(){
  if (bothMode) return;
  if(pendingGoalCelebration?.profile!==activeProfile)pendingGoalCelebration=null;
  const complete=myGoals().filter(goalDone), now=new Set(complete.map(g=>g.id));
  const fresh=_doneSet&&complete.find(g=>!_doneSet.has(g.id));
  if(fresh){
    const pending={id:fresh.id,profile:activeProfile,tab:activeTab(),ready:false};
    pendingGoalCelebration=pending;
    setTimeout(()=>{
      if(bothMode||activeProfile!==pending.profile)return;
      const goal=myGoals().find(g=>g.id===pending.id);
      if(!goal||!goalDone(goal))return;
      pending.ready=true;
      playGoalCelebration();
      toast(`¡Meta cumplida: ${goal.name}!`,{icon:'party-popper'});
    },380);
  }
  _doneSet = now;
}

/* Reorganiza los controles existentes conservando sus eventos y datos. */
function setupSettings(){
 const root=$('#tab-settings'), cards=[...root.querySelectorAll('.card')];
 const [users,themes,backup,connection,methods,danger]=cards;
 root.querySelector('.toolbar').remove(); root.querySelector('.grid2').remove();
 const version=$('#appVer'),install=$('#btnInstall');
 root.replaceChildren();
 root.innerHTML=`<header class="settings-intro"><h2 aria-hidden="true">Ajustes</h2></header>
 <button type="button" class="settings-status" id="settingsStatus"><span class="status-icon">${ic('cloud')}</span><span class="settings-status-copy"><strong id="settingsStatusTitle"></strong><small id="settingsStatusInfo"></small></span>${ic('chevron-right')}</button>
 <div class="settings-layout"><nav class="settings-nav" aria-label="Secciones de ajustes"></nav><div class="settings-content"><div class="settings-home"><h2 class="section-title">Configuración actual</h2><div class="settings-home-rows"><button type="button" class="settings-home-row" data-settings-target="users"><span class="settings-home-icon">${ic('users')}</span><span class="settings-home-copy"><b>${account?'Perfil y círculo':'Usuarios'}</b><span class="settings-home-value" id="settingsHomeUsers"></span></span>${ic('chevron-right')}</button><button type="button" class="settings-home-row" data-settings-target="appearance"><span class="settings-home-icon">${ic('palette')}</span><span class="settings-home-copy"><b>Apariencia</b><span class="settings-home-value" id="settingsHomeAppearance"></span></span>${ic('chevron-right')}</button><button type="button" class="settings-home-row" data-settings-target="methods"><span class="settings-home-icon">${ic('credit-card')}</span><span class="settings-home-copy"><b>Métodos de pago</b><span class="settings-home-value" id="settingsHomeMethods"></span></span>${ic('chevron-right')}</button><button type="button" class="settings-home-row" data-settings-target="data"><span class="settings-home-icon">${ic('cloud')}</span><span class="settings-home-copy"><b>Datos y sincronización</b><span class="settings-home-value" id="settingsHomeData"></span></span>${ic('chevron-right')}</button></div></div></div></div>
 <footer class="settings-footer"></footer>`;
 root.querySelector('.settings-footer').append(version,install);
 const entries=[account?['users','Perfil y círculo','Tu nombre y con quién compartes','users']:['users','Usuarios','Nombres, fotos e íconos','users'],['appearance','Apariencia','Modo y colores de datos','palette'],['methods','Métodos de pago','Organiza cómo pagas','credit-card'],['data','Datos y sincronización','Conexión y respaldos','cloud']];
 const nav=root.querySelector('.settings-nav'),content=root.querySelector('.settings-content');
 for(const [id,title,desc,icon] of entries){
  const button=document.createElement('button');button.type='button';button.dataset.settingsTarget=id;button.setAttribute('aria-controls','settings-panel-'+id);
  button.innerHTML=`<span class="settings-nav-icon">${ic(icon)}</span><span class="settings-nav-copy"><b>${title}</b><small>${desc}</small></span>${ic('chevron-right')}`;nav.append(button);
  const panel=document.createElement('section');panel.id='settings-panel-'+id;panel.className='settings-panel';panel.hidden=true;panel.setAttribute('aria-labelledby','settings-heading-'+id);
  panel.innerHTML=`<div class="settings-panel-head"><button type="button" class="iconbtn settings-back" aria-label="Volver a ajustes">${ic('arrow-left')}</button><h2 class="section-title" id="settings-heading-${id}" tabindex="-1">${title}</h2></div>`;
  panel.querySelector('.settings-back').onclick=()=>openSettingsSection(null,true);content.append(panel);
 }
 const panel=id=>$('#settings-panel-'+id);
 function disclosure(title,card,extra=''){
  const details=document.createElement('details');details.className='settings-disclosure '+extra;
  const summary=document.createElement('summary');summary.textContent=title;details.append(summary);
  const body=document.createElement('div');body.className='settings-disclosure-body';body.append(card);details.append(body);
  details.setExpanded=open=>{
   toggleDisclosure(details,summary,open);
  };
  summary.addEventListener('click',e=>{e.preventDefault();details.setExpanded(details._disclosure?!details._disclosure.open:!details.open);});
  return details;
 }
 users.querySelector('p').textContent=account?'Elige tu nombre, avatar o foto para editarlos. También los verá tu círculo.':'Cada usuario conserva sus propios datos y preferencias. Elige su nombre, avatar o foto para editarlo.';
 users.querySelector('h3').remove();panel('users').append(users);
 const themeDetails=disclosure('Modo de apariencia',themes);
 themeDetails.querySelector('summary').insertAdjacentHTML('beforeend','<small id="settingsThemeName"></small>');
 const fontField=document.createElement('div');fontField.id='settingsFont';fontField.className='settings-font-field';
 fontField.innerHTML='<h3>Fuente de la interfaz</h3><div class="theme-grid" id="fontGrid" role="group" aria-label="Fuente de la interfaz">'+APP_FONTS.map(f=>'<button type="button" class="btn" data-font="'+f.id+'">'+f.name+'</button>').join('')+'</div><p class="small muted"><span id="settingsFontName"></span> Disponibles sin conexión.</p><div class="settings-font-sample"><strong>Resumen del período</strong><span>Alimentación · S/ 1,250.90</span></div>';
 const pairField=document.createElement('div');pairField.id='settingsPair';pairField.className='settings-font-field';
 pairField.innerHTML='<h3>Colores de ingresos y gastos</h3><div class="theme-grid" id="pairGrid" role="group" aria-label="Colores de ingresos y gastos">'+FINANCE_PAIRS.map(p=>'<button type="button" class="btn icon-pack-option" data-finance-pair="'+p.id+'"><span class="pair-sample" aria-hidden="true">'+['chart-2','chart-1'].map(k=>'<i style="--light:'+p.light[k]+';--dark:'+p.dark[k]+'"></i>').join('')+'</span>'+p.name+'</button>').join('')+'</div>';
 pairField.querySelector('#pairGrid').addEventListener('click',e=>{const button=e.target.closest('[data-finance-pair]');if(button){setFinancePair(button.dataset.financePair);fillFinanceForm();}});
 const iconField=document.createElement('div');iconField.id='settingsIcons';iconField.className='settings-font-field';
 iconField.innerHTML='<h3>Íconos de la interfaz</h3><div class="theme-grid" id="iconPackGrid" role="group" aria-label="Íconos de la interfaz">'+ICON_PACKS_INFO.map(p=>'<button type="button" class="btn icon-pack-option" data-icon-pack="'+p.id+'"><span class="icon-pack-sample" aria-hidden="true"></span>'+p.name+'</button>').join('')+'</div><p class="small muted" id="settingsIconsNote"></p>';
 iconField.querySelector('#iconPackGrid').addEventListener('click',e=>{const button=e.target.closest('[data-icon-pack]');if(button)setIconPack(button.dataset.iconPack);});
 const financeForm=document.createElement('form');
 financeForm.className='settings-finance-colors';
 financeForm.innerHTML='<p class="small muted">Personaliza las series y las cifras destacadas de este dispositivo.</p>'+
   '<div class="finance-color-fields">'+FINANCE_COLOR_ROLES.map(([role,label],index)=>
     '<input type="hidden" name="'+role+'"><button type="button" class="finance-color-option" data-finance-color="'+role+'" aria-description="Personalizar color" aria-haspopup="dialog"><span class="finance-color-icon">'+ic(['arrow-down','arrow-up','piggy-bank','scale'][index])+'</span><span class="finance-color-copy"><b>'+label+'</b><small data-finance-hex></small></span><span class="finance-color-value" aria-hidden="true"></span>'+ic('chevron-right')+'</button>').join('')+
   '</div><label class="finance-tone">Intensidad <select name="tone" id="financeTone" aria-label="Intensidad de los colores"><option value="soft">Suave</option><option value="standard">Equilibrada</option><option value="strong">Intensa</option></select></label>'+
   '<div class="finance-color-actions"><button type="submit" class="btn primary" data-retry-colors hidden>Reintentar guardado</button><button type="button" class="btn" data-reset-colors>Restablecer</button></div><p class="small" role="status" hidden></p>';
 const financePanel=disclosure('Colores de gráficos y cifras',financeForm);
 enhanceSelect(financeForm.querySelector('#financeTone'));
 const fields=financeForm.elements, status=financeForm.querySelector('[role=status]');
 let startingColors={};
 function renderFinancePreview(){
   const surface=cssVar('--surface'),dark=isDarkUI();
   for(const [role] of FINANCE_COLOR_ROLES){
     const color=fields.namedItem(role).value, button=financeForm.querySelector('[data-finance-color="'+role+'"]');
     const tone=fields.namedItem('tone').value, series=financialChartColor(color,surface,tone);
     const tint=mixHex(series,surface,dark?.84:.88);
     button.style.setProperty('--preview-color',toOklch(fitThemeColor(series,[surface,cssVar('--surface-2'),cssVar('--bg'),tint],tone==='strong'?5.5:4.65)));
     button.style.setProperty('--preview-soft',toOklch(tint));
     button.querySelector('[data-finance-hex]').textContent=color.toUpperCase();
   }
 }
 function fillFinanceForm(keepEdits=false){
   const palette=themePalette(curTheme());
   for(const [role,,key] of FINANCE_COLOR_ROLES){
     // La primera vez no hay nada escrito que conservar: el campo vacío no cuenta como edición.
     const input=fields.namedItem(role), edited=startingColors[role]!==undefined&&input.value!==startingColors[role];
     startingColors[role]=financeColors.colors[role]||palette[key];
     if(!keepEdits||!edited)input.value=startingColors[role];
   }
   if(!keepEdits)fields.namedItem('tone').value=financeColors.tone;
   renderFinancePreview();
 }
 financeForm.addEventListener('click',event=>{
   const button=event.target.closest('[data-finance-color]');
   if(!button)return;
   const role=button.dataset.financeColor, index=FINANCE_COLOR_ROLES.findIndex(([id])=>id===role);
   button.focus({preventScroll:true});
   openColor(fields.namedItem(role).value,color=>{
     fields.namedItem(role).value=color;
     renderFinancePreview();
     financeForm.requestSubmit();
   },{title:'Color de '+FINANCE_COLOR_ROLES[index][1].toLowerCase(),icon:['arrow-down','arrow-up','piggy-bank','scale'][index]});
 });
 fields.namedItem('tone').addEventListener('change',()=>{
   renderFinancePreview();
   financeForm.requestSubmit();
 });
 function submitFinanceColors(preference,message){
   const saved=saveFinanceColors(preference);
   if(saved)fillFinanceForm();
   status.hidden=false;
   financeForm.querySelector('[data-retry-colors]').hidden=saved;
   status.classList.toggle('neg',!saved);
   status.textContent=saved?message:'No se pudieron guardar los colores. Vuelve a intentarlo.';
 }
 financePanel.querySelector('summary').addEventListener('click',()=>{
   if(!financePanel.open)return;
   fillFinanceForm();
   status.hidden=true;
 });
 // En PC la tarjeta se abre sola, sin clic: las muestras de color se pintan igual.
 financePanel.addEventListener('toggle',()=>{if(financePanel.open)fillFinanceForm(true);});
 themes.querySelector('#themeGrid').addEventListener('click',()=>{
   if(financePanel.open)fillFinanceForm(true);
 });
 financeForm.addEventListener('submit',event=>{
   event.preventDefault();
   const colors={...financeColors.colors};
   for(const [role] of FINANCE_COLOR_ROLES){
     const value=fields.namedItem(role).value;
     if(value!==startingColors[role])colors[role]=value;
   }
   submitFinanceColors({tone:fields.namedItem('tone').value,colors},'Colores aplicados.');
 });
 financeForm.querySelector('[data-reset-colors]').onclick=()=>submitFinanceColors({tone:'standard',colors:{}},'Colores originales restaurados.');
 const soundField=document.createElement('label');soundField.className='check settings-sound';soundField.innerHTML='<input type="checkbox" id="soundToggle"> <span>Sonidos al registrar y marcar</span>';soundField.querySelector('input').checked=soundOn;
 const shortcutField=document.createElement('label');shortcutField.className='check settings-sound settings-shortcut';shortcutField.innerHTML='<input type="checkbox" id="shortcutToggle"> <span>Tecla N para registrar un movimiento</span>';
 const shortcutBox=shortcutField.querySelector('input');shortcutBox.checked=shortcutOn;shortcutBox.onchange=()=>setShortcut(shortcutBox.checked);
 // Par de colores, fuente, iconos y sonidos comparten una tarjeta, como los desplegables vecinos.
 const looks=document.createElement('div');looks.className='card settings-card';looks.append(pairField,fontField,iconField,soundField,shortcutField);
 // El nombre de la app no es un modo de color: va en su propia tarjeta, al final.
 const nameCard=document.createElement('div');nameCard.className='card settings-card';nameCard.append(themes.querySelector('.app-name-field'));
 panel('appearance').append(themeDetails,financePanel,looks,nameCard);
 for(const f of APP_FONTS)fontField.querySelector('[data-font="'+f.id+'"]').style.fontFamily=`"${f.body}", system-ui, sans-serif`;
 fontField.querySelector('#fontGrid').addEventListener('click',e=>{const button=e.target.closest('[data-font]');if(button)setAppFont(button.dataset.font);});
 methods.querySelector('p').textContent='Agrega tus métodos de pago. Elige un nombre para editarlo.';
 methods.querySelector('h3').remove();
 methods.insertAdjacentHTML('beforeend',`<div class="settings-methods" id="settingsMethods"></div><form class="settings-method-add" id="settingsMethodForm"><input type="text" id="settingsMethodName" aria-label="Nombre del método de pago" placeholder="Ej. Transferencia" maxlength="60" required><button class="btn primary" type="submit" id="settingsMethodSubmit">Agregar</button></form><div class="settings-method-help" id="settingsMethodHelp" role="status"></div>`);
 panel('methods').append(methods);
 let editing=null;
 const methodInput=$('#settingsMethodName'),methodSubmit=$('#settingsMethodSubmit'),methodHelp=$('#settingsMethodHelp');
 const resetMethodEditor=()=>{editing=null;methodInput.value='';methodSubmit.textContent='Agregar';methodHelp.textContent='';};
 const refresh=()=>{dirty.add('movs');renderSettingsOverview();};
 $('#settingsMethodForm').onsubmit=e=>{e.preventDefault();const name=methodInput.value.trim(),list=state.settings.methods||[];
  const index=editing?.profile===activeProfile?list.indexOf(editing.name):-1;
  if(editing&&index<0){resetMethodEditor();methodHelp.textContent='El método cambió. Vuelve a seleccionarlo.';return;}
  if(!name||name.includes(',')){methodHelp.textContent='Escribe un nombre sin comas.';return;}
  if(list.some((m,i)=>i!==index&&m.toLocaleLowerCase()===name.toLocaleLowerCase())){methodHelp.textContent='Este método ya existe.';return;}
  const old=editing?.name;
  if(!saveChange(()=>{
   const methods=state.settings.methods??=[];
   if(index<0){methods.push(name);return;}
   // El nombre nuevo llega también a los movimientos que ya usaban el método.
   methods[index]=name;for(const t of [...state.transactions,...(state.recurring||[])])if(t.method===old)t.method=name;
  }))return;
  resetMethodEditor();if(old)renderAll();refresh();toast('Métodos de pago actualizados');
 };
 $('#settingsMethods').onclick=e=>{const button=e.target.closest('button');if(!button)return;const i=Number(button.dataset.index),profile=activeProfile;
  if(button.dataset.action==='remove'){const name=state.settings.methods[i];if(!saveChange(()=>{state.settings.methods.splice(i,1);}))return;resetMethodEditor();refresh();
   toast(`«${name}» eliminado`,{icon:'trash-2',action:'Deshacer',onAction:()=>{if(profile!==activeProfile||localTabChanged)return;saveChange(()=>{const list=state.settings.methods??=[];if(!list.some(m=>m.toLocaleLowerCase()===name.toLocaleLowerCase()))list.splice(Math.min(i,list.length),0,name);});refresh();}});}
  else{editing={profile,name:state.settings.methods[i]};methodInput.value=editing.name;methodSubmit.textContent='Guardar';methodInput.focus();methodHelp.textContent='El nombre también cambiará en los movimientos que ya lo usan.';}
 };
 $('#settingsMethods').resetEditor=resetMethodEditor;
 panel('data').append(connection,backup,danger);
 const stack=connection.querySelector('.stack');
 const advanced=document.createElement('div');advanced.append($('#btnSyncPush'),$('#btnSyncPull'),$('#btnSignOutOthers'));advanced.className='toolbar';
 const advancedDetails=disclosure('Opciones avanzadas',advanced);advancedDetails.id='settingsSyncAdvanced';
 connection.querySelector('p').textContent=account?'Tus cambios se guardan en este dispositivo y se sincronizan con la nube cuando hay conexión.':'Inicia sesión para usar tu cuenta en varios dispositivos. Se abrirá con sus propios datos; los de este dispositivo se quedan aquí y no se mezclan.';
 const emptyToolbar=stack.querySelector('.toolbar');if(emptyToolbar)emptyToolbar.remove();
 // Mostrar u ocultar la contraseña con un ícono dentro del campo.
 const pw=$('#accountPassword'),pwWrap=document.createElement('div');pwWrap.className='settings-password';pw.before(pwWrap);
 pwWrap.append(pw);pwWrap.insertAdjacentHTML('beforeend','<button class="iconbtn" type="button" id="settingsShowKey" aria-pressed="false" aria-label="Mostrar contraseña">'+ic('eye')+'</button>');
 $('#settingsShowKey').onclick=e=>{const show=pw.type==='password',b=e.currentTarget;pw.type=show?'text':'password';b.innerHTML=ic(show?'eye-off':'eye');b.setAttribute('aria-label',show?'Ocultar contraseña':'Mostrar contraseña');b.setAttribute('aria-pressed',String(show));};
 stack.append(advancedDetails);
 backup.querySelector('p').textContent='Descarga una copia para conservarla o restaura un respaldo anterior.';
 danger.querySelector('p').textContent='Borra los movimientos y los presupuestos, incluida la base, y los retiros de tus metas. Se conservan tus categorías, metas, lista de compras y ajustes. Con sincronización automática, el borrado también se enviará a la nube. Exporta un respaldo antes de continuar.';
 panel('data').append(connection,disclosure('Respaldos y exportación',backup),disclosure('Eliminar datos',danger,'settings-danger'));
 root.addEventListener('click',e=>{const b=e.target.closest('[data-settings-target]');if(b)openSettingsSection(b.dataset.settingsTarget,true);});
 $('#settingsStatus').onclick=()=>{
  openSettingsSection('data',true);
  if(!sessionActive())$('#accountEmail').focus({preventScroll:true});
 };
 new MutationObserver(()=>renderSettingsStatus()).observe($('#syncInfo'),{childList:true,characterData:true,subtree:true});
 new MutationObserver(()=>renderSettingsOverview()).observe($('#themeGrid'),{childList:true});
}
function openSettingsSection(id,focus=false){
 const root=$('#tab-settings');
 // En PC la lista y el detalle van juntos: sin sección pedida se abre la primera.
 if(!id&&!mobileLayout.matches&&innerWidth>700)id='users';
 const previous=root.dataset.settingsView||null,changed=previous!==id;
 if(id)root.dataset.settingsView=id;else delete root.dataset.settingsView;
 root.querySelectorAll('.settings-panel').forEach(p=>{p.hidden=p.id!=='settings-panel-'+id;});
 root.querySelector('.settings-home').hidden=!!id;
 root.querySelectorAll('[data-settings-target]').forEach(b=>{if(b.dataset.settingsTarget===id)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');});
 const target=id?$('#settings-panel-'+id):root.querySelector('.settings-home');
 if(changed)revealContent(target);
 // El círculo pudo cambiar desde otro dispositivo.
 if(changed&&id==='users')startupSync();
 if(focus){if(id)$('#settings-heading-'+id).focus({preventScroll:true});else(root.querySelector(`.settings-home [data-settings-target="${previous}"]`)||root.querySelector('.settings-home [data-settings-target]')).focus({preventScroll:true});}
}
function renderSettingsStatus(){
 if(!$('#settingsStatusTitle'))return;
 const check = $('#btnSyncCheck');
 check.hidden = !syncOn();
 const result = $('#syncCheckResult');
 if (result.textContent && syncCheckScope !== syncScope()) result.textContent = '';
 const local=!account&&!$('#syncBadge').classList.contains('err');
 $('#settingsStatusTitle').textContent=account&&!sessionActive()?'Inicia sesión de nuevo':$('#syncBadge').classList.contains('err')?'Revisa el guardado':local?'Guardado en este dispositivo':sync.pending?'Cambios pendientes de sincronizar':sync.lastSync?'Nube conectada':'Esperando la primera sincronización';
 $('#settingsStatusInfo').textContent=local?'Iniciar sesión o gestionar respaldos':$('#syncInfo').textContent;
 // La fila «Datos y sincronización» ya abre el mismo panel: la tarjeta solo aparece cuando hay algo que atender.
 $('#settingsStatus').hidden=!((account&&!sessionActive())||$('#syncBadge').classList.contains('err')||sync.pending);renderSettingsHome();
}
function renderSettingsHome(){
 if(!$('#settingsHomeUsers'))return;
 $('#settingsHomeUsers').textContent=visibleProfiles().map(p=>p.name).join(' · ');
 $('#settingsHomeAppearance').textContent=appearanceModeName();
 const methods=state.settings.methods||[];
 $('#settingsHomeMethods').textContent=methods.length?methods.slice(0,3).join(' · ')+(methods.length>3?' · +'+(methods.length-3):''):'Sin métodos definidos';
 $('#settingsHomeData').textContent=!syncOn()?'Datos en este dispositivo · Sin iniciar sesión':$('#syncBadge').classList.contains('err')?'Revisar conexión con la nube':sync.pending?'Nube · Cambios pendientes':sync.lastSync?'Nube · Última sincronización '+new Date(sync.lastSync).toLocaleString(LOCALE,{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}):'Nube · Esperando sincronización';
}
function renderSettingsOverview(){
 if(!$('#settingsThemeName'))return;
 $('#settingsThemeName').textContent=appearanceModeName();
 renderSettingsPair();renderSettingsFont();renderSettingsIcons();
 renderSettingsHome();
 $('#settingsMethods').innerHTML=(state.settings.methods||[]).map((m,i)=>`<span class="settings-method-chip"><button type="button" data-index="${i}" data-action="edit" aria-label="Editar ${esc(m)}">${esc(m)}</button><button type="button" data-index="${i}" data-action="remove" aria-label="Eliminar ${esc(m)}">${ic('x')}</button></span>`).join('')||'<p class="small muted">Aún no agregaste métodos de pago.</p>';
 renderSettingsStatus();
}
// Cada opción muestra tres iconos en su propio pack; los packs se cargan al abrir Ajustes.
let iconSamplesLoaded=false;
function renderSettingsIcons(){
 const field=$('#settingsIcons');if(!field)return;
 for(const button of field.querySelectorAll('[data-icon-pack]')){
  const id=button.dataset.iconPack,on=id===iconPack;button.classList.toggle('primary',on);button.setAttribute('aria-pressed',on);
  button.querySelector('.icon-pack-sample').innerHTML=['wallet','shopping-cart','utensils'].map(n=>svgIcon(n,'currentColor',id)).join('');
 }
 $('#settingsIconsNote').textContent=(ICON_PACKS_INFO.find(p=>p.id===iconPack)||ICON_PACKS_INFO[0]).note;
 if(!iconSamplesLoaded){iconSamplesLoaded=true;Promise.all(ICON_PACKS_INFO.map(p=>loadIconPack(p.id).catch(()=>{}))).then(renderSettingsIcons);}
}
function renderSettingsPair(){
 for(const button of $('#pairGrid').querySelectorAll('button')){const on=button.dataset.financePair===activeFinancePair();button.classList.toggle('primary',on);button.setAttribute('aria-pressed',on);}
}
function renderSettingsFont(){
 const font = currentFont();
 for (const button of $('#settingsFont').querySelectorAll('[data-font]')){const on=button.dataset.font===font.id;button.classList.toggle('primary',on);button.setAttribute('aria-pressed',on);}
 $('#settingsFontName').textContent = font.note;
}
