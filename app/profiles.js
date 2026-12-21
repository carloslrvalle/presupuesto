// Presupuesto: profiles.js — ver README.md del proyecto para responsabilidades y orden de carga.
/* ---------- Usuarios: cambiar de perfil, editarlos y vista «Ambos» ---------- */
function avatarHTML(pr){ return /^data:image\//.test(pr.photo || '') ? `<img src="${esc(pr.photo)}" alt="">` : iconHTML(pr.icon || 'svg:user', pr.color); }
function avatarBox(pr, cls = ''){ return `<span class="prof-av ${cls}" style="background:${pr.photo ? 'transparent' : soft(pr.color)}">${avatarHTML(pr)}</span>`; }
function renderProfileUI(){
  const chip = $('#profChip'); if (!chip) return;
  document.body.classList.toggle('no-partner', !hasPartner());
  if (bothMode){ $('#profAv').className = 'prof-av both'; $('#profAv').style.background = ''; $('#profAv').innerHTML = ic('users'); $('#profNm').textContent = 'Ambos'; }
  else { const pr = profOf(activeProfile); $('#profAv').className = 'prof-av'; $('#profAv').style.background = pr.photo ? 'transparent' : soft(pr.color); $('#profAv').innerHTML = avatarHTML(pr); $('#profNm').textContent = pr.name; }
  $('#profNm').title = $('#profNm').textContent;
  $('#profCv').innerHTML = ic('chevron-down'); chip.title = 'Usuario: ' + (bothMode ? 'Ambos' : profOf(activeProfile).name) + ' · tocar para cambiar';
  chip.setAttribute('aria-label','Cambiar de usuario. Actual: '+(bothMode?'Ambos':profOf(activeProfile).name));
  const pr = profOf(activeProfile);
  mobileProfileTrigger.innerHTML = avatarBox(pr);
  mobileProfileTrigger.setAttribute('aria-label', 'Cambiar de usuario. Actual: ' + pr.name);
  if (typeof updateDesktopNavigation === 'function') updateDesktopNavigation();
  if ($('#tab-settings').classList.contains('active')) renderProfEdit();
}
const profMenu = document.createElement('div'); profMenu.className = 'prof-menu'; profMenu.hidden = true; profMenu.id = 'profileMenu'; profMenu.setAttribute('role', 'menu'); profMenu.setAttribute('aria-label', 'Cambiar de usuario'); document.body.appendChild(profMenu);
function renderProfMenu(){
  const on = id => !bothMode && id === activeProfile;
  profMenu.innerHTML = '<div class="prof-menu-heading" aria-hidden="true">Usuarios</div>'
    + profiles.list.filter(pr => !account || pr.id === 'p1').map(pr => `<button type="button" role="menuitemradio" aria-checked="${on(pr.id)}" tabindex="-1" data-prof="${esc(pr.id)}" class="${on(pr.id) ? 'on' : ''}">${avatarBox(pr)}<span class="prof-menu-copy"><span class="prof-menu-name">${esc(pr.name)}</span></span>${on(pr.id) ? ic('check') : ''}</button>`).join('')
    + (hasPartner() ? `<button type="button" role="menuitemradio" aria-checked="${bothMode}" tabindex="-1" data-prof="both" class="${bothMode ? 'on' : ''}"><span class="prof-av both">${ic('users')}</span><span class="prof-menu-copy"><span class="prof-menu-name">Ambos</span><small>Solo lectura</small></span>${bothMode ? ic('check') : ''}</button>` : '') + '<hr role="separator">'
    + `<button type="button" role="menuitem" tabindex="-1" data-prof="edit"><span class="prof-av plain">${ic('pencil')}</span><span class="prof-menu-copy"><span class="prof-menu-name">${account ? 'Perfil y círculo' : 'Editar usuarios'}</span></span></button>`;
}
const profileTrigger = $('#profChip');
const mobileProfileTrigger = $('#mobileHomeProfile');
let profileMenuAnchor = profileTrigger;
let profilePositionFrame=0;
function closeProfMenu(restoreFocus = false){
  cancelAnimationFrame(profilePositionFrame);profilePositionFrame=0;
  profMenu.hidden = true;
  profMenu.inert = true;
  profileMenuAnchor.setAttribute('aria-expanded', 'false');
  if (restoreFocus) profileMenuAnchor.focus({preventScroll:true});
}
function openProfMenu(last = false, anchor = profileTrigger){
  if (!profMenu.hidden && profileMenuAnchor !== anchor) closeProfMenu();
  profileMenuAnchor = anchor;
  renderProfMenu();
  profMenu.hidden = false;
  profMenu.inert = false;
  profMenu.scrollTop=0;
  positionProfMenu();
  anchor.setAttribute('aria-expanded', 'true');
  const items = profMenu.querySelectorAll('button');
  items[last ? items.length - 1 : 0]?.focus({preventScroll:true});
}
function positionProfMenu(){
  if(profMenu.hidden)return;
  const zoom=Number(getComputedStyle(document.documentElement).zoom)||1,r=profileMenuAnchor.getBoundingClientRect(),scrollTop=profMenu.scrollTop;
  profMenu.style.width=Math.max(0,Math.min(288,(innerWidth-16)/zoom))+'px';
  profMenu.style.maxHeight='none';
  const w=profMenu.offsetWidth*zoom,h=profMenu.offsetHeight*zoom;
  const below=Math.max(0,innerHeight-r.bottom-16),above=Math.max(0,r.top-16),openAbove=h>below&&above>below;
  const available=openAbove?above:below;
  profMenu.style.maxHeight=available/zoom+'px';
  const height=Math.min(h,available),targetLeft=profileMenuAnchor===mobileProfileTrigger||profileMenuAnchor.closest('#desktopSidebar')?r.left:r.right-w;
  const left=Math.max(8,Math.min(innerWidth-w-8,targetLeft));
  const top=Math.max(8,Math.min(innerHeight-height-8,openAbove?r.top-height-8:r.bottom+8));
  profMenu.style.left=left/zoom+'px';profMenu.style.top=top/zoom+'px';
  profMenu.style.transformOrigin=Math.max(0,Math.min(w,r.left+r.width/2-left))/zoom+'px '+(openAbove?'bottom':'top');
  profMenu.scrollTop=scrollTop;
}
document.addEventListener('scroll',event=>{
  if(profMenu.hidden||profMenu.contains(event.target)||profilePositionFrame)return;
  profilePositionFrame=requestAnimationFrame(()=>{profilePositionFrame=0;positionProfMenu();});
},{capture:true,passive:true});
for (const trigger of [profileTrigger, mobileProfileTrigger]){
  trigger.setAttribute('aria-haspopup', 'menu');
  trigger.setAttribute('aria-controls', profMenu.id);
  trigger.setAttribute('aria-expanded', 'false');
  trigger.onclick = e => {
    e.stopPropagation();
    if (profMenu.hidden || profileMenuAnchor !== trigger) openProfMenu(false, trigger);
    else closeProfMenu(true);
  };
  trigger.addEventListener('keydown', e => {
    if (!['ArrowDown','ArrowUp'].includes(e.key)) return;
    e.preventDefault();
    openProfMenu(e.key === 'ArrowUp', trigger);
  });
}
$('#bothBody').addEventListener('click',e=>{
  if(!e.target.closest('[data-choose-profile]'))return;
  e.stopPropagation();
  profileTrigger.scrollIntoView({block:'nearest'});
  profileTrigger.click();
});
document.addEventListener('click', e => { if (!profMenu.hidden && !profMenu.contains(e.target)) closeProfMenu(); });
profMenu.addEventListener('keydown', e => {
  if (e.key === 'Tab'){ closeProfMenu(true); return; }
  if (e.key === 'Escape'){ e.preventDefault(); closeProfMenu(true); return; }
  if (!['ArrowDown','ArrowUp','Home','End'].includes(e.key)) return;
  e.preventDefault();
  const items = [...profMenu.querySelectorAll('button')], current = items.indexOf(document.activeElement);
  const next = e.key === 'Home' ? 0 : e.key === 'End' ? items.length - 1 : (current + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
  items[next]?.focus();
});
window.addEventListener('resize', () => { if (!profMenu.hidden) closeProfMenu(true); });
profMenu.addEventListener('click', e => {
  const b = e.target.closest('[data-prof]'); if (!b) return; closeProfMenu(true);
  const id = b.dataset.prof;
  if (id === 'edit'){ showTab('settings'); openSettingsSection('users', true); return; }
  switchProfile(id);
});
function loadProfileState(){
  localRecovery=null;state = readState();
  if (!state.categories || !state.categories.length) state.categories = seed().categories;
  state.settings = state.settings || {methods:[]}; state.recurring = state.recurring || []; state.goals = state.goals || [];
  normalizeCategoryData(state);
  if (!state.updatedAt) saveLocal();
  _txIdx = null; _snapRec = snapState();
  if(localRecovery)setTimeout(showLocalRecovery,0);
}
let switching = false;
async function switchProfile(id){
  if (switching) return;
  if (id === 'both'){ if (!bothMode && hasPartner()) enterBoth(); return; }
  if (bothMode && id === activeProfile){ bothMode = false; document.body.classList.remove('both-on'); renderProfileUI(); showTab('dashboard'); renderAll(); return; }
  // Con sesión solo se editan los datos propios.
  if (account || id === activeProfile) return;
  switching = true;
  try {
    if (document.querySelector('dialog[open]')) return;
    if(!saveLocal())return;saveSync();
    const wasCycle = cycleView();
    const calendarMonth = wasCycle ? cycleCalendarMonths[activeProfile] || thisMonth() : currentMonth;
    if (wasCycle) cycleSelectedMonths[activeProfile] = currentMonth;
    activeProfile = id; try { localData.writeText(ACT_KEY, id); } catch(e){}
    const bp = (sync.byProf || {})[id] || {}; sync.rev = Number(bp.rev) || 0; sync.pending = !!bp.pending; sync.lastSync = bp.lastSync || 0;
    loadProfileState(); _doneSet = null; _oth = null; otherAt = 0;
    $('#settingsMethods').resetEditor();
    if (selMode) setSelMode(false);
    cycleCalendarMonths[id] = calendarMonth;
    currentMonth = cycleView() ? cycleSelectedMonths[id] || cycleMonthForDate() : calendarMonth;
    monthInput.value = currentMonth;
    if (bothMode){ bothMode = false; document.body.classList.remove('both-on'); }
    document.querySelectorAll('number-flow').forEach(flow => flow.remove()); // las cifras de otro perfil no giran hacia las nuevas
    renderProfileUI(); if (activeTab() === 'both') showTab('dashboard'); renderAll(); updateSyncInfo();
    setBadge();
    toast(`Ahora ves: ${profOf(id).name}`, {icon:'user'});
  } finally { switching = false; }
}
// Edición de usuarios en Ajustes
let photoFor = null;
function renderProfEdit(){
  renderSettingsHome();
  const box = $('#profEdit'); if (!box) return;
  renderCircle();
  box.innerHTML = profiles.list.filter(pr => !account || pr.id === 'p1').map(pr => `<div class="pe-row" data-pid="${esc(pr.id)}">
    <button type="button" class="prof-av lg" data-pe="icon" title="Cambiar ícono" style="background:${pr.photo ? 'transparent' : soft(pr.color)}">${avatarHTML(pr)}</button>
    <input type="text" class="pe-name" data-pe="name" maxlength="60" value="${esc(pr.name)}" aria-label="Nombre del usuario">
    <button type="button" class="btn sm" data-pe="photo" title="${pr.photo ? 'Cambiar foto' : 'Usar una foto'}">${ic('camera')}<span class="hide-m">${pr.photo ? 'Cambiar foto' : 'Foto'}</span></button>
    ${pr.photo ? `<button type="button" class="btn sm ghost" data-pe="nophoto" title="Quitar foto y usar ícono">${ic('x')}</button>` : ''}
    ${!account && !bothMode && pr.id === activeProfile ? '<span class="pe-cur">En uso</span>' : ''}</div>`).join('');
}
function commitProfiles(){ if (account) profiles.pending = true; saveProfiles(true); renderProfileUI(); renderProfEdit(); pushProfile(); }
// Envía el perfil propio. Si falla, queda pendiente para la siguiente sincronización.
async function pushProfile(){
  if (!syncOn() || !profiles.pending) return;
  const {name, icon = '', color = '', photo = ''} = profOf('p1'), stamp = profiles.u;
  let error = null;
  try { await rpc('save_profile', {profile:{name, icon, color, photo}}); }
  catch(err){ if (err.code !== 'INVALID') return; error = err; }
  if (profiles.u === stamp){ profiles.pending = false; saveProfiles(); }
  if (error) toast('⚠️ No se pudo guardar tu perfil en la nube: ' + error.message.replace(/\.?$/, '.') + ' Corrige el nombre o la foto en Ajustes → Perfil y círculo y vuelve a guardar.');
}
/* ---------- Círculo ---------- */
// Adopta el círculo que informa el servidor. Si la otra persona ya no está, borra su copia de este dispositivo.
function applyCircle({me, circle, people}){
  if (me !== account || !Array.isArray(people) || localTabChanged) return;
  const before = JSON.stringify(profiles), previous = readProfiles(), fallback = PROF_DEFAULT().list;
  const mine = people.find(x => x.id === account)?.profile, other = people.find(x => x.id !== account);
  const toLocal = (profile, base) => ({id:base.id, name:profile?.name || base.name, icon:profile?.icon || base.icon, color:profile?.color || base.color, photo:profile?.photo || ''});
  const next = {...previous, circle:circle || null, partner:other?.id || null,
    list:[previous.pending || !mine ? previous.list.find(x => x.id === 'p1') : toLocal(mine, fallback[0]), toLocal(other?.profile, fallback[1])]};
  try { validateProfilesData(next); } catch(e){ return; }
  if (next.partner !== (previous.partner || null)){ localData.remove(storeKey('p2')); otherAt = 0; circleInvite = null; $('#circleStatus').textContent = ''; }
  profiles = next;
  if (JSON.stringify(next) === before) return;
  saveProfiles(); _oth = null; dirty.add('goals'); dirty.add('both');
  if (bothMode && !hasPartner()) switchProfile(activeProfile);
  renderProfileUI(); renderSettingsHome();
  if (activeTab() === 'goals') renderView('goals'); else if (bothMode) renderBoth();
}
let circleInvite = null;
function renderCircle(){
  const box = $('#circleBox'); box.hidden = !account; if (!account) return;
  const {circle, partner} = profiles, name = profOf('p2').name, key = JSON.stringify([circle, partner, name, circleInvite]);
  // Solo se redibuja si cambió, para no borrar lo que se está escribiendo.
  if (box.dataset.key === key) return;
  box.dataset.key = key;
  const form = (action, field, label, button, extra) => `<form class="conn-row" data-circle="${action}"><input type="text" name="${field}" aria-label="${label}" placeholder="${label}" required autocomplete="off" ${extra}><button type="submit" class="btn">${button}</button></form>`;
  $('#circleBody').innerHTML = !circle
    ? `<div class="conn-h">${ic('users')}<span>Círculo</span></div>
      <p class="small muted">Comparte «Ambos» y las metas con otra persona. Cada quien verá <b>todos los datos</b> del otro, incluidos sus movimientos, pero no podrá cambiarlos.</p>
      ${form('create_circle', 'name', 'Nombre del círculo', 'Crear', 'maxlength="40"')}${form('join_circle', 'code', 'Código de invitación', 'Unirme', 'maxlength="20" autocapitalize="characters" spellcheck="false"')}`
    : `<div class="conn-h">${ic('users')}<span>${esc(circle.name)}</span></div>
      <p class="small muted">${partner ? 'Compartes «Ambos» y las metas con ' + esc(name) + '. Cada quien ve todos los datos del otro, pero no puede cambiarlos.' : 'Invita a otra persona. Al unirse, cada quien verá <b>todos los datos</b> del otro, incluidos sus movimientos.'}</p>
      ${!partner && circleInvite ? `<div class="conn-row"><input type="text" id="circleCode" readonly aria-label="Código de invitación" value="${esc(circleInvite.code)}"><button type="button" class="btn" data-circle-act="copy">Copiar</button></div>
      <p class="small muted">Sirve una sola vez. Un código nuevo reemplaza al anterior. Vence: ${esc(new Date(circleInvite.expiresAt).toLocaleString(LOCALE, {day:'numeric', month:'short', hour:'2-digit', minute:'2-digit'}))}</p>` : ''}
      <div class="conn-row">${partner ? '' : `<button type="button" class="btn" data-circle-act="invite">${circleInvite ? 'Otro código' : 'Invitar'}</button>`}<button type="button" class="btn ghost" data-circle-act="leave">Salir del círculo</button></div>`;
}
async function circleAction(name, body, done){
  const box = $('#circleBox'), status = $('#circleStatus');
  if (box.getAttribute('aria-busy') === 'true') return;
  box.setAttribute('aria-busy', 'true'); status.textContent = 'Guardando…';
  try {
    const j = await rpc(name, body);
    circleSeq++;
    if (name === 'create_invite') circleInvite = {code:j.code, expiresAt:j.expiresAt};
    else applyCircle(j);
    renderCircle(); status.textContent = done;
    if (name === 'join_circle') refreshOther(true);
  } catch(err){ status.textContent = err.message; }
  finally { box.setAttribute('aria-busy', 'false'); }
}
$('#circleBox').addEventListener('submit', async e => {
  e.preventDefault();
  const form = e.target, value = form.querySelector('input').value.trim(); if (!value) return;
  if (form.dataset.circle === 'create_circle') return circleAction('create_circle', {name:value}, 'Círculo creado. Ya puedes invitar.');
  if (await ask({title:'¿Unirte a este círculo?', msg:'Tú y la otra persona verán todos los datos del otro, incluidos los movimientos. Nadie podrá cambiar los datos del otro.', ok:'Unirme', danger:false, icon:'svg:users'}))
    circleAction('join_circle', {code:value}, 'Te uniste al círculo.');
});
$('#circleBox').addEventListener('click', async e => {
  const act = e.target.closest('[data-circle-act]')?.dataset.circleAct;
  if (act === 'invite') circleAction('create_invite', {}, 'Comparte el código solo con la persona que quieres invitar.');
  else if (act === 'copy'){
    const input = $('#circleCode');
    try { await navigator.clipboard.writeText(input.value); toast('Código copiado', {icon:'check'}); }
    catch(err){ input.focus(); input.select(); toast('Mantén presionado el código para copiarlo'); }
  } else if (act === 'leave' && await ask({title:'¿Salir del círculo?', msg:'Dejarán de ver los datos del otro. Cada quien conserva los suyos. Para volver hará falta otra invitación.', ok:'Salir', icon:'svg:users'}))
    circleAction('leave_circle', {}, 'Saliste del círculo.');
});
$('#profEdit').addEventListener('click', e => {
  const b = e.target.closest('[data-pe]'), row = e.target.closest('[data-pid]'); if (!b || !row) return;
  const pr = profOf(row.dataset.pid);
  if (b.dataset.pe === 'icon') openIcon(icon => { pr.icon = icon; pr.photo = ''; commitProfiles(); }, {color:pr.color, soft:true, onColor: col => { pr.color = col; commitProfiles(); }}, pr.icon || 'svg:user');
  else if (b.dataset.pe === 'photo'){ photoFor = pr.id; $('#profPhoto').value = ''; $('#profPhoto').click(); }
  else if (b.dataset.pe === 'nophoto'){ pr.photo = ''; commitProfiles(); }
});
$('#profEdit').addEventListener('change', e => {
  const i = e.target.closest('[data-pe="name"]'); if (!i) return;
  const pr = profOf(i.closest('[data-pid]').dataset.pid), v = i.value.trim().slice(0, 60) || PROF_DEFAULT().list.find(x => x.id === pr.id).name;
  if (v !== pr.name){ pr.name = v; commitProfiles(); toast('Nombre actualizado', {icon:'user'}); }
});
// La foto se reduce a 160 × 160 px para que viaje liviana a la nube
function readPhoto(file){ return new Promise((res, rej) => { const img = new Image(), url = URL.createObjectURL(file);
  img.onload = () => { const S = 160, c = document.createElement('canvas'); c.width = c.height = S; const k = Math.max(S / img.width, S / img.height), w = img.width * k, h = img.height * k;
    c.getContext('2d').drawImage(img, (S - w) / 2, (S - h) / 2, w, h); URL.revokeObjectURL(url); res(c.toDataURL('image/jpeg', .82)); };
  img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('img')); }; img.src = url; }); }
$('#profPhoto').addEventListener('change', async e => {
  const f = e.target.files && e.target.files[0]; if (!f || !photoFor) return;
  try { const pr = profOf(photoFor); pr.photo = await readPhoto(f); commitProfiles(); toast('Foto actualizada', {icon:'camera'}); }
  catch(err){ toast('⚠️ No se pudo leer esa imagen'); }
});
// Vista «Ambos»: resumen de solo lectura que suma a los dos usuarios
function profileState(id){ if (id === activeProfile) return state; try { const r = localData.readText(storeKey(id)); return r ? cleanState(JSON.parse(r)) : null; } catch(e){ return null; } }
function withState(st, fn){ const prev = state; state = st; _txIdx = null; try { return fn(); } finally { state = prev; _txIdx = null; } }
let chBoth = null, bothPeriodMode='profiles';
function bothUsesCycles(){return bothPeriodMode==='profiles'&&profiles.list.some(pr=>profileState(pr.id)?.settings?.budgetCycle?.enabled===true);}
function bothPeriod(m){
 const cycle=bothPeriodMode==='profiles'&&cycleEnabled();
 const period=cycle?cyclePeriod(m):{start:m+'-01',end:dateFor(m,31)};
 return {...period,cycle,label:cycle?'Ciclo · '+cycleLabel(m):'Mes calendario · '+monthLong(m)};
}
document.addEventListener('click',e=>{const button=e.target.closest('[data-both-period]');if(!button)return;bothPeriodMode=button.dataset.bothPeriod;renderBoth();planningHeader();enhanceAccessibility();document.querySelector(`[data-both-period="${bothPeriodMode}"]`)?.focus({preventScroll:true});});
function bothProfileColors(){
  const base=cssVar('--primary'),surface=cssVar('--surface');
  const ratio=(a,b)=>(Math.max(hexLum(a),hexLum(b))+.05)/(Math.min(hexLum(a),hexLum(b))+.05);
  let second=base;for(let amount=.4;amount>=0;amount-=.05){second=mixHex(base,surface,amount);if(ratio(second,surface)>=3.1)break;}
  return [base,second];
}
function sharedGoalsCard(){
  const sts = {}; profiles.list.forEach(pr => sts[pr.id] = profileState(pr.id));
  const list = profiles.list.flatMap(pr => ((sts[pr.id] && sts[pr.id].goals) || []).filter(g => g.shared).map(g => ({g, owner:pr.id})));
  if (!list.length) return '';
  const today = todayISO();
  const colors=bothProfileColors();
  return `<div class="card both-goals"><h3 class="section-title">Metas compartidas</h3>${list.map(({g, owner}) => {
    const sp = {p1:0, p2:0}; profiles.list.forEach(pr => { const st = sts[pr.id]; if (st) sp[pr.id] += sum((st.transactions || []).filter(t => t.goalId === g.id && !(t.date > today))); });
    sp[owner] += Number(g.initial || 0);
    const tot = sp.p1 + sp.p2, saved = tot - goalOut(g), tg = Number(g.target) || 0, pct = tg ? Math.max(0,Math.min(100,saved/tg*100)) : 0;
    return `<div class="bg-row"><div class="ico" style="background:${soft(g.color)}">${iconHTML(g.icon, g.color)}</div><div style="min-width:0">
      <div class="bg-top"><b>${esc(g.name)}</b></div>
      <div class="both-goal-summary"><strong>${fmt(saved)}</strong><span class="muted">de ${fmt(tg)}</span><b>${tg ? goalPct(saved, tg) : 0}%</b></div>
      <div class="gsp-bar">${profiles.list.map((pr,i) => `<i style="width:${tot ? pct*sp[pr.id]/tot : 0}%;background:${colors[i]}"></i>`).join('')}</div>
      <div class="both-goal-contributions">${profiles.list.map((pr,i) => `<div><span><i style="background:${colors[i]}"></i>${esc(pr.name)}</span><b>${fmt(sp[pr.id])}</b><small>${tot>0?(sp[pr.id]/tot*100).toFixed(1)+'% del acumulado':'Sin aportes'}</small></div>`).join('')}</div>${goalOut(g)>0?`<div class="small muted">Retirado: ${fmt(goalOut(g))}</div>`:''}</div></div>`; }).join('')}</div>`;
}
async function enterBoth(){
  if(cycleView())cycleSelectedMonths[activeProfile]=currentMonth;
  bothMode = true; document.body.classList.add('both-on'); renderProfileUI(); showTab('both');
  refreshOther(true);
}
// La nube guarda los métodos fuera de settings: se rearma la copia local igual que applyRemote, sin perder métodos ni ajustes locales.
function otherStateFromRemote(id,data,prev=profileState(id)||{}){
  validateStateData(data);
  const d = cleanState(SyncCore.clone(data)), settings = {...(prev.settings || {})};
  if (d.settings && typeof d.settings === 'object') SYNC_SETTINGS.forEach(k => { if (Object.prototype.hasOwnProperty.call(d.settings, k)) settings[k] = d.settings[k]; else delete settings[k]; });
  if (Array.isArray(d.methods)) settings.methods = d.methods; else if (!Array.isArray(settings.methods)) settings.methods = [];
  const out = {...prev, categories:d.categories, transactions:d.transactions || [], budgets:d.budgets || {}, recurring:Array.isArray(d.recurring) ? d.recurring : (prev.recurring || []), goals:Array.isArray(d.goals) ? d.goals : (prev.goals || []), meta:d.meta && typeof d.meta === 'object' ? d.meta : (prev.meta || {}), settings, updatedAt:d.updatedAt || Date.now()};
  if (d.rev != null) out.rev = d.rev;
  delete out.methods; return out;
}
// Trae la copia de solo lectura de la otra persona (para «Ambos» y las metas compartidas), como máximo cada minuto
let otherAt = 0;
async function refreshOther(force){
  const person = profiles.partner, key = storeKey('p2');
  if (!syncOn() || !person || localTabChanged || (!force && Date.now() - otherAt < 60000)) return;
  try {
    const before = localData.readText(key);
    otherAt = Date.now();
    const {data} = await callCloud({action:'load', person});
    const saved = profileState('p2');
    if (localTabChanged || profiles.partner !== person || localData.readText(key) !== before || emptySyncData(data) || Number(data.rev) < Number(saved?.rev || 0)) return;
    const next = JSON.stringify(otherStateFromRemote('p2', data, saved || {}));
    if (next === before) return;
    try { localData.writeText(key, next); } catch(e){ localSaveFailed = true; setBadge('err', 'No se pudo guardar aquí'); updateSyncInfo(); return; }
    _oth = null; dirty.add('goals'); dirty.add('both');
    if (bothMode) renderBoth(); else if (activeTab() === 'goals') renderView('goals');
  } catch(err){
    // Ya no comparten un círculo: la carga propia actualiza el estado y borra la copia.
    if (err.code === 'FORBIDDEN') callCloud({action:'load'}).catch(() => {});
  }
}
function renderBoth(){
  const m = currentMonth, box = $('#bothBody'); if (!box) return;
  const cycles=bothUsesCycles(),hasCycles=profiles.list.some(pr=>profileState(pr.id)?.settings?.budgetCycle?.enabled===true);
  planningHeader();
  const opened=new Set([...box.querySelectorAll('[data-both-metric][open]')].map(d=>d.dataset.bothMetric)),extraOpen=box.querySelector('#bothExtra')?.open,colors=bothProfileColors();
  const months = Array.from({length:6}, (_, i) => shiftMonth(m, i - 5));
  const rows = profiles.list.map(pr => {
    const st = profileState(pr.id);
    if (!st) return {pr, empty:true, inc:0, exp:0, result:0, saved:0, rate:null, series:months.map(() => 0), top:[]};
    return withState(st, () => {
      const period=bothPeriod(m),txs=period.cycle?cycleTx(m):txOfMonth(m),inc=sum(txs.filter(t=>t.type==='income')),exp=spendSum(txs),sv=period.cycle?cycleSavings(m):savingsOf(m),balance=period.cycle?cycleBalance(m):balanceOfMonth(m);
      const periods=months.map(mm=>bothPeriod(mm)),series=months.map((mm,i)=>spendSum(periods[i].cycle?cycleTx(mm):txOfMonth(mm)));
      const top = txs.filter(t => t.type === 'expense' && !isSavingTx(t)).map(t => { const c = categoryOfTx(t); return {t, c:{name:c.name, icon:c.icon, color:c.color}}; });
      return {pr,period,periods,inc,exp,result:balance.result,cash:balance.total,previous:balance.previous,saved:sv.saved||0,rate:rateWaits(sv.rate,inc,period.cycle?cycleTotal(m,'income'):totalBudget(m,'income'),todayISO()>=period.start&&todayISO()<=period.end)?null:sv.rate,series,top};
    });
  });
  const T = k => rows.reduce((a, r) => a + (r[k] || 0), 0), inc = T('inc'), exp = T('exp'), result = T('result'), saved = T('saved'), bal = T('cash');
  const perProfile=(key,total,percentage=false)=>rows.map(r=>`<div class="metric-detail-row"><span>${esc(r.pr.name)}</span><b>${fmt(r[key]||0)}${percentage&&total>0?` <small>${((r[key]||0)/total*100).toFixed(1)}%</small>`:''}</b></div>`).join('');
  const apart = Math.max(0, inc - exp - result), note = text => `<small class="both-note">${text}</small>`;
  const kpi = (key, label, val, sub, cls, hint = '') => `<details class="card kpi metric-disclosure ${cls}" data-both-metric="${esc(key)}"${opened.has(key)?' open':''}><summary><div class="label">${label}</div><div class="value">${val}</div>${hint && note(hint)}<span class="metric-chevron" aria-hidden="true">${ic('chevron-down')}</span></summary><div class="metric-expanded"><div class="metric-details">${sub}</div></div></details>`;
  const top = rows.flatMap(r => r.top.map(x => ({...x, pr:r.pr}))).sort((a, b) => b.t.amount - a.t.amount).slice(0, 5), shared = sharedGoalsCard();
  const profilePeriods=cycles?`<dl class="both-period-list" aria-label="Períodos por usuario">${rows.map(({pr,period})=>`<div><dt>${esc(pr.name)}</dt><dd>${period?esc(period.label):'Sin datos disponibles'}</dd></div>`).join('')}</dl>`:'';
  box.innerHTML = `<div class="both-head"><div><h2 class="mobile-only section-title">Ambos</h2><p class="small muted">${cycles?'Cierre · '+monthLong(m)+' · ':''}Solo lectura</p></div><button type="button" class="btn ghost" data-choose-profile>${ic('users')} Elegir perfil</button></div>
    ${hasCycles?`<div class="both-period-controls"><div class="seg" role="group" aria-label="Períodos de Ambos"><button type="button" data-both-period="profiles" aria-pressed="${bothPeriodMode==='profiles'}" class="${bothPeriodMode==='profiles'?'active':''}">Según cada usuario</button><button type="button" data-both-period="calendar" aria-pressed="${bothPeriodMode==='calendar'}" class="${bothPeriodMode==='calendar'?'active':''}">Mes calendario</button></div><p class="small muted">${cycles?'Se suman los períodos de cada usuario.':'Ambos usuarios se comparan del primer al último día del mes.'} Solo cuentan movimientos realizados.</p>${profilePeriods}</div>`:''}
    <div class="period-overview"><div><span>Resultado conjunto ${cycles?'de los períodos':'del mes'}</span><strong class="${result<0?'neg':''}">${fmt(result)}</strong><small>${apart > .005 ? L(`Ingresos − gastos − ${fmt(apart)} que separaron como ahorro`, `Income − expenses − ${fmt(apart)} set aside as savings`) : L('Ingresos − gastos', 'Income − expenses')}</small></div></div>
    <div class="kpis dashboard-kpis both-kpis">
      ${kpi('Ingresos de ambos', 'Ingresos', fmt(inc), perProfile('inc',inc,true), 'k-inc', cycles ? L('De los períodos', 'In these periods') : L('Del mes', 'This month'))}
      ${kpi('Gastos de ambos', 'Gastos', fmt(exp), perProfile('exp',exp,true), 'k-exp', L('Sin contar el ahorro', 'Savings not included'))}
      ${kpi('Saldo acumulado conjunto', mobileLayout.matches ? L('Saldo','Balance') : 'Saldo acumulado', `<span class="${bal < 0 ? 'neg' : ''}">${fmt(bal)}</span>`,perProfile('cash',bal)+`<p class="small muted">${cycles?'Cada saldo se calcula hasta el final de su propio período.':'Saldos acumulados hasta el final del mes.'} Los movimientos futuros no se incluyen.</p><div class="metric-detail-row"><span>Saldo anterior</span><b>${fmt(T('previous'))}</b></div><div class="metric-detail-row"><span>Resultado ${cycles?'de los períodos':'del mes'}</span><b>${fmt(result)}</b></div>`, 'k-balance', L('Con lo que ya tenían', 'Including what you had'))}
      ${kpi('Ahorro conjunto', 'Ahorro', fmt(saved),perProfile('saved',saved)+`<div class="small muted">${inc > 0 ? `${(saved / inc * 100).toFixed(1)}% de los ingresos de ambos` : 'Sin ingresos registrados'}</div>`, 'k-save', Math.abs(saved - (inc - exp)) < .01 ? L('Ingresos − gastos', 'Income − expenses') : L('Lo que separaron', 'What you set aside'))}
    </div>
    <div class="grid2 top">
      <div><h2 class="section-title">Por usuario</h2><div class="both-users">${rows.map(r => `<div class="bu-row" data-both-profile="${esc(r.pr.id)}">${avatarBox(r.pr)}<div class="bu-identity"><b class="bu-name">${esc(r.pr.name)}</b>${cycles||!r.period?`<p class="both-user-period">${r.period?esc(r.period.label):'Sin datos disponibles'}</p>`:''}</div>
        <dl class="bu-stats"><div><dt>Ingresos</dt><dd>${fmt(r.inc)}</dd></div><div><dt>Gastos</dt><dd>${fmt(r.exp)}</dd></div><div><dt>Resultado</dt><dd class="${r.result < 0 ? 'neg' : ''}">${fmt(r.result)}</dd></div><div><dt>Tasa de ahorro</dt><dd>${r.rate != null ? r.rate.toFixed(1).replace('-', '− ') + '%' : '—'}</dd></div></dl></div>`).join('')}</div>
        <div class="both-share"><h3 class="section-title">Participación en los gastos</h3>${exp>0?`<div class="bu-share" aria-hidden="true">${rows.map((r,i) => `<i style="width:${(r.exp / exp * 100).toFixed(1)}%;background:${colors[i]}"></i>`).join('')}</div><div class="both-share-legend">${rows.map((r,i)=>`<div><span><i style="background:${colors[i]}"></i>${esc(r.pr.name)}</span><b>${(r.exp/exp*100).toFixed(1)}%</b></div>`).join('')}</div>`:'<p class="muted small">Sin gastos en el período.</p>'}</div></div>
      <section class="report-chart both-chart" aria-labelledby="bothChartTitle"><h2 class="section-title" id="bothChartTitle">Evolución de gastos</h2><p class="small muted">Últimos 6 ${cycles?'cierres según el período de cada usuario':'meses'}</p><div class="chart-wrap" id="bothWrap"><canvas id="chBoth"></canvas></div><div class="desktop-chart-values" id="bothEvolutionValues"></div></section>
    </div>
    <details class="both-extra" id="bothExtra"${extraOpen?' open':''}><summary><span>${shared?'Metas compartidas y mayores gastos':'Mayores gastos'}</span>${ic('chevron-down')}</summary><div class="both-bottom">${shared}
    <div class="card both-top"><h3 class="section-title">Mayores gastos ${cycles?'de los períodos':'del mes'}</h3>${top.length ? top.map(x => `<div class="prow"><span class="ico" style="background:${soft(x.c.color)}" aria-hidden="true">${iconHTML(x.c.icon,x.c.color)}</span><div class="pn"><b>${esc(x.t.desc || x.c.name)}</b><span>${esc(x.pr.name)} · ${esc(x.c.name)}</span><time datetime="${esc(x.t.date)}">${fmtDateLong(x.t.date)}</time></div><b class="both-top-amount">${fmt(x.t.amount)}</b></div>`).join('') : '<div class="small muted">Aún no hay gastos en los períodos seleccionados.</div>'}</div></div></details>`;
  renderDesktopChartValues($('#bothEvolutionValues'), months.map(monthShort), rows.map(r=>({label:r.pr.name,data:r.series,periods:cycles?r.periods:null})));
  requestAnimationFrame(fitMetricValues);
  // Al cambiar de mes, las columnas parten de las alturas anteriores.
  const previous = chartMorph && !reduceMotion() ? chBoth?.data.datasets.map(d => d.data) : null;
  if (chBoth){ chBoth.destroy(); chBoth = null; }
  if (!rows.some(row=>row.series.some(Boolean))){
    $('#bothWrap').innerHTML = emptyBox('chart-column','Aún no hay gastos registrados en estos períodos.');
    return;
  }
  if (!loadChartFor($('#bothWrap'))) return;
  chartTheme();
  const background=cssVar('--bg');
  const datasets=rows.map((r,i)=>{
    const ink=financialChartColor(colors[i],background);
    return {
      label:r.pr.name, data:r.series, periods:r.periods,
      backgroundColor:({chart,type,raw,active})=>{
        if(type!=='data'||!chart.chartArea||!raw||active)return ink;
        return barFade(chart,raw,ink);
      },
      hoverBackgroundColor:ink, borderRadius:4, borderSkipped:'start', maxBarThickness:24, barPercentage:.85, categoryPercentage:.7
    };
  });
  chBoth = new Chart($('#chBoth'), {type:'bar', plugins:[legendGap],
    data:{labels:months.map(m=>innerWidth<=700?monthShort(m).slice(0,3):monthShort(m)), datasets:previous?.length === datasets.length ? datasets.map((d,i) => ({...d,data:previous[i]})) : datasets},
    options:{maintainAspectRatio:false, animation:previous ? false : stagger(), interaction:{mode:'index', intersect:false},
      plugins:{legend:LEGEND, tooltip:{callbacks:{label: c => [` ${c.dataset.label}: ${fmt(c.parsed.y)}`,c.dataset.periods?.[c.dataIndex]?.label||'Sin datos disponibles'], footer: items => 'Total: ' + fmt(items.reduce((a, i) => a + i.parsed.y, 0))}}},
      scales:{x:{stacked:false, grid:{display:false}, border:{display:false}}, y:{stacked:false, beginAtZero:true, afterBuildTicks:trimTicks, grid:chartGrid('--bg'), border:{display:false}, ticks:{callback:compactS, maxTicksLimit:5, padding:8}}}}});
  if (previous) {
    chBoth.options.animation = stagger();
    chBoth.data.datasets.forEach((d,i) => { d.data = rows[i].series; });
    chBoth.update();
  }
}
